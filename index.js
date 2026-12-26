require('dotenv').config();

const express = require('express');
const bedrock = require('bedrock-protocol');
const path = require('node:path');

const config = {
  host: process.env.MC_HOST || 'mcverse.aternos.me',
  port: Number(process.env.MC_PORT || 38318),
  username: process.env.BOT_GAMERTAG || '',
  dashboardPort: Number(process.env.PORT || process.env.DASHBOARD_PORT || 3000),
  dashboardToken: process.env.DASHBOARD_TOKEN || '',
  profilesFolder: process.env.PROFILES_FOLDER || path.join(__dirname, '.auth'),
  reconnect: process.env.AUTO_RECONNECT !== 'false'
};

const state = {
  status: 'starting',
  connected: false,
  spawned: false,
  username: config.username || 'Not configured',
  server: config.host + ':' + config.port,
  startedAt: Date.now(),
  connectedAt: null,
  lastMessage: null,
  lastError: null,
  reconnectAttempts: 0
};

let client = null;
let reconnectTimer = null;
let stopping = false;

function safeStatus() {
  return {
    project: 'MCVerse Companion AI',
    status: state.status,
    connected: state.connected,
    spawned: state.spawned,
    username: state.username,
    server: state.server,
    uptimeSeconds: Math.floor((Date.now() - state.startedAt) / 1000),
    connectedSeconds: state.connectedAt ? Math.floor((Date.now() - state.connectedAt) / 1000) : 0,
    lastMessage: state.lastMessage,
    lastError: state.lastError,
    reconnectAttempts: state.reconnectAttempts,
    capabilities: {
      bedrockConnection: true,
      chat: state.spawned,
      worldPathfinding: false,
      miningCraftingBuilding: false
    }
  };
}

function sendChat(message) {
  if (!client || !state.spawned) throw new Error('Companion is not in the world yet.');
  const clean = String(message || '').trim();
  if (!clean || clean.length > 240) throw new Error('Message must be between 1 and 240 characters.');
  client.queue('text', {
    type: 'chat',
    needs_translation: false,
    source_name: client.username,
    xuid: '',
    platform_chat_id: '',
    filtered_message: clean,
    message: clean
  });
}

function scheduleReconnect() {
  if (stopping || !config.reconnect || reconnectTimer) return;
  state.reconnectAttempts += 1;
  const delay = Math.min(5000 * (2 ** Math.min(state.reconnectAttempts - 1, 5)), 120000);
  state.status = 'reconnecting';
  reconnectTimer = setTimeout(() => {
    reconnectTimer = null;
    connect();
  }, delay);
  console.log('[Companion] Reconnect scheduled in ' + Math.round(delay / 1000) + 's');
}

function connect() {
  if (stopping) return;
  if (!config.username) {
    state.status = 'configuration-required';
    state.lastError = 'Set BOT_GAMERTAG in .env before starting.';
    console.error('[Config] BOT_GAMERTAG is required.');
    return;
  }

  state.status = 'authenticating';
  state.connected = false;
  state.spawned = false;
  console.log('[Companion] Connecting to ' + state.server);

  try {
    client = bedrock.createClient({
      host: config.host,
      port: config.port,
      username: config.username,
      offline: false,
      profilesFolder: config.profilesFolder,
      onMsaCode: (data) => {
        console.log('\n[Microsoft sign-in required]');
        console.log('Open: ' + (data.verification_uri || data.verificationUri || 'the Microsoft device sign-in page'));
        console.log('Enter code: ' + (data.user_code || data.userCode || '(see authentication prompt)'));
        console.log('Do not share this code with anyone.\n');
      }
    });

    client.on('connect', () => {
      state.connected = true;
      state.status = 'connected';
      state.lastError = null;
      console.log('[Companion] Transport connected; waiting for login/spawn.');
    });

    client.on('join', () => {
      state.connected = true;
      state.status = 'joined';
      console.log('[Companion] Authenticated and joined.');
    });

    client.on('spawn', () => {
      state.connected = true;
      state.spawned = true;
      state.status = 'online';
      state.connectedAt = Date.now();
      state.reconnectAttempts = 0;
      state.lastError = null;
      console.log('[Companion] Spawned in MCVerse as ' + config.username);
      try { sendChat('MCVerse Companion AI is online. Type !companion help.'); } catch {}
    });

    client.on('text', (packet) => {
      const message = String(packet.message || '').trim();
      const sender = String(packet.source_name || '').trim();
      if (!message) return;
      state.lastMessage = { sender, message: message.slice(0, 240), at: new Date().toISOString() };

      if (sender && sender !== config.username && message.toLowerCase().startsWith('!companion')) {
        const command = message.toLowerCase().split(/\s+/)[1] || 'help';
        if (command === 'help') {
          sendChat('Commands: !companion help | !companion status');
        } else if (command === 'status') {
          sendChat('MCVerse Companion AI: ' + (state.spawned ? 'online' : state.status) + '. Bedrock chat is ready.');
        }
      }
    });

    client.on('error', (error) => {
      state.lastError = String(error && error.message || error).slice(0, 300);
      console.error('[Companion] Client error:', state.lastError);
    });

    client.on('close', () => {
      state.connected = false;
      state.spawned = false;
      state.status = 'disconnected';
      state.connectedAt = null;
      console.log('[Companion] Connection closed.');
      scheduleReconnect();
    });
  } catch (error) {
    state.lastError = String(error && error.message || error).slice(0, 300);
    state.status = 'error';
    console.error('[Companion] Could not create client:', state.lastError);
    scheduleReconnect();
  }
}

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '8kb' }));

function requireToken(req, res, next) {
  if (!config.dashboardToken) return res.status(503).json({ error: 'Set DASHBOARD_TOKEN in the environment first.' });
  const supplied = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (supplied.length !== config.dashboardToken.length ||
      !require('node:crypto').timingSafeEqual(Buffer.from(supplied), Buffer.from(config.dashboardToken))) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  next();
}

app.get('/api/status', (_req, res) => res.json(safeStatus()));

app.post('/api/chat', requireToken, (req, res) => {
  try {
    sendChat(req.body && req.body.message);
    res.json({ ok: true });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.get('/', (_req, res) => {
  res.type('html').send(`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>MCVerse Companion AI</title>
<style>
:root{color-scheme:dark}*{box-sizing:border-box}body{margin:0;background:#101827;color:#e5edf7;font:16px system-ui,sans-serif;min-height:100vh;padding:24px}
main{max-width:760px;margin:5vh auto;background:#192638;border:1px solid #30445e;border-radius:18px;padding:24px}
h1{margin:0 0 6px;font-size:clamp(24px,5vw,34px)}.muted{color:#9fb0c5}.status{font-size:20px;font-weight:700;margin:20px 0}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:12px}.tile{background:#101b2b;padding:15px;border-radius:12px}
.label{color:#9fb0c5;font-size:12px;text-transform:uppercase;letter-spacing:.08em}.value{font-weight:650;margin-top:6px;overflow-wrap:anywhere}
input,button{font:inherit;border-radius:9px;padding:12px;border:1px solid #405875;background:#0e1928;color:#fff;width:100%}
button{background:#2563eb;border:0;font-weight:700;cursor:pointer;margin-top:10px}form{margin-top:22px;display:grid;gap:10px}
small{color:#9fb0c5}#notice{min-height:24px;color:#a7f3d0}
</style></head><body><main>
<h1>MCVerse Companion AI</h1><div class="muted">Bedrock-native connection dashboard</div>
<div class="status" id="status">Loading status…</div>
<div class="grid">
<div class="tile"><div class="label">Player</div><div class="value" id="player">—</div></div>
<div class="tile"><div class="label">Server</div><div class="value" id="server">—</div></div>
<div class="tile"><div class="label">Uptime</div><div class="value" id="uptime">—</div></div>
<div class="tile"><div class="label">Last chat</div><div class="value" id="chat">—</div></div>
</div>
<form id="chatForm"><label for="token">Dashboard token</label><input id="token" type="password" autocomplete="off" placeholder="DASHBOARD_TOKEN">
<label for="message">Send in-game chat</label><input id="message" maxlength="240" required placeholder="Hello MCVerse!">
<button type="submit">Send message</button><div id="notice" role="status"></div>
</form>
<p class="muted"><small>Stage 1 provides Bedrock sign-in, chat, reconnect handling and status. Autonomous movement, mining, crafting and building are not implemented yet.</small></p>
</main>
<script>
async function refresh(){try{const r=await fetch('/api/status');const s=await r.json();document.getElementById('status').textContent=s.status==='online'?'● Online':'● '+s.status;document.getElementById('player').textContent=s.username;document.getElementById('server').textContent=s.server;document.getElementById('uptime').textContent=Math.floor(s.uptimeSeconds/60)+'m '+s.uptimeSeconds%60+'s';document.getElementById('chat').textContent=s.lastMessage?s.lastMessage.sender+': '+s.lastMessage.message:'No chat received';}catch{document.getElementById('status').textContent='Dashboard API unavailable';}}
document.getElementById('chatForm').addEventListener('submit',async e=>{e.preventDefault();const notice=document.getElementById('notice');notice.textContent='Sending…';try{const r=await fetch('/api/chat',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+document.getElementById('token').value},body:JSON.stringify({message:document.getElementById('message').value})});const data=await r.json();if(!r.ok)throw new Error(data.error||'Request failed');notice.textContent='Message sent.';document.getElementById('message').value='';}catch(err){notice.textContent=err.message;}});
refresh();setInterval(refresh,3000);
</script></body></html>`);
});

app.listen(config.dashboardPort, '0.0.0.0', () => {
  console.log('[Dashboard] Listening on port ' + config.dashboardPort);
  connect();
});

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
function shutdown() {
  stopping = true;
  if (reconnectTimer) clearTimeout(reconnectTimer);
  if (client) {
    try { client.disconnect('Companion shutting down'); } catch {}
  }
  process.exit(0);
}
