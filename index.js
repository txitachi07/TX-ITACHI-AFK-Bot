require('dotenv').config();
const express = require('express');
const bedrock = require('bedrock-protocol');
const path = require('node:path');
const crypto = require('node:crypto');
const { MemoryStore } = require('./src/memory-store');
const { TaskEngine } = require('./src/task-engine');
const { planTask } = require('./src/ai-planner');
const { WorldState } = require('./src/world-state');

const cfg = {
  host: process.env.MC_HOST || 'mcverse.aternos.me',
  port: Number(process.env.MC_PORT || 38318),
  username: process.env.BOT_GAMERTAG || '',
  portHttp: Number(process.env.PORT || process.env.DASHBOARD_PORT || 3000),
  token: process.env.DASHBOARD_TOKEN || '',
  profiles: process.env.PROFILES_FOLDER || path.join(__dirname, '.auth'),
  owners: (process.env.COMMAND_OWNERS || '').split(',').map(x => x.trim()).filter(Boolean),
  reconnect: process.env.AUTO_RECONNECT !== 'false'
};
const memory = new MemoryStore();
const world = new WorldState({ selfName: process.env.BOT_GAMERTAG || '' });
const state = { status:'starting', connected:false, spawned:false, startedAt:Date.now(), connectedAt:null, reconnectAttempts:0, lastError:null, lastChat:null };
let client=null, timer=null, stopped=false;

function status() {
  return {
    project:'MCVerse Companion AI', status:state.status, connected:state.connected, spawned:state.spawned,
    username:cfg.username || 'Not configured', server:cfg.host+':'+cfg.port,
    uptimeSeconds:Math.floor((Date.now()-state.startedAt)/1000),
    connectedSeconds:state.connectedAt ? Math.floor((Date.now()-state.connectedAt)/1000) : 0,
    reconnectAttempts:state.reconnectAttempts, lastError:state.lastError, lastChat:state.lastChat,
    recentTasks:memory.recentTasks(10), recentNotes:memory.recentNotes(10), world:world.snapshot(),
    capabilities:{bedrockConnection:true,chat:state.spawned,worldAwareness:state.spawned,worldActions:false,pathfinding:false,mining:false,crafting:false,building:false}
  };
}
function sendChat(message) {
  if (!client || !state.spawned) throw new Error('Companion is not spawned in the world.');
  const text=String(message||'').trim();
  if(!text || text.length>240) throw new Error('Chat message must be 1–240 characters.');
  client.queue('text',{type:'chat',needs_translation:false,source_name:client.username,xuid:'',platform_chat_id:'',filtered_message:text,message:text});
}
const tasks=new TaskEngine({memory,sendChat,getStatus:status,getWorld:()=>world.snapshot(),allowedPlayers:[...cfg.owners,'dashboard-owner']});

function reconnect() {
  if(stopped || !cfg.reconnect || timer) return;
  state.reconnectAttempts++;
  const delay=Math.min(5000*(2**Math.min(state.reconnectAttempts-1,5)),120000);
  state.status='reconnecting';
  timer=setTimeout(()=>{timer=null;connect();},delay);
}
function connect() {
  if(stopped) return;
  if(!cfg.username){state.status='configuration-required';state.lastError='Set BOT_GAMERTAG in .env.';return;}
  state.status='authenticating';
  console.log('[Companion] Connecting to '+cfg.host+':'+cfg.port);
  try {
    client=bedrock.createClient({
      host:cfg.host,port:cfg.port,username:cfg.username,offline:false,profilesFolder:cfg.profiles,
      raknetBackend:'jsp-raknet',useRaknetWorkers:false,
      onMsaCode:(data)=>{
        console.log('\n[Microsoft device sign-in]');
        console.log('URL: '+(data.verification_uri||data.verificationUri||'shown by authentication library'));
        console.log('Code: '+(data.user_code||data.userCode||'shown by authentication library'));
        console.log('Only enter this code on the official Microsoft sign-in page. Never share it.\n');
      }
    });
    client.on('connect',()=>{state.connected=true;state.status='connected';state.lastError=null;});
    client.on('join',()=>{state.connected=true;state.status='joined';});
    client.on('spawn',()=>{
      state.connected=true;state.spawned=true;state.status='online';state.connectedAt=Date.now();state.reconnectAttempts=0;state.lastError=null;
      console.log('[Companion] Spawned as '+cfg.username);
      try{sendChat('MCVerse Companion AI online. Use !companion help.');}catch{}
    });
    client.on('start_game', packet => world.onStartGame(packet));
    client.on('add_player', packet => world.onAddPlayer(packet));
    client.on('add_actor', packet => world.onAddEntity(packet));
    client.on('move_player', packet => world.onMove(packet));
    client.on('move_actor_absolute', packet => world.onMove(packet));
    client.on('remove_actor', packet => world.onRemove(packet));
    client.on('remove_entity', packet => world.onRemove(packet));
    client.on('text',(packet)=>{
      const message=String(packet.message||'').trim();
      const sender=String(packet.source_name||'').trim();
      if(!message)return;
      state.lastChat={sender,message:message.slice(0,240),at:new Date().toISOString()};
      if(sender && sender.toLowerCase()!==cfg.username.toLowerCase()) tasks.handle(sender,message);
    });
    client.on('error',(err)=>{state.lastError=String(err?.message||err).slice(0,300);console.error('[Bedrock]',state.lastError);});
    client.on('close',()=>{state.connected=false;state.spawned=false;state.connectedAt=null;state.status='disconnected';reconnect();});
  } catch(err) {
    state.lastError=String(err?.message||err).slice(0,300);state.status='error';console.error('[Connect]',state.lastError);reconnect();
  }
}

const app=express();app.disable('x-powered-by');app.use(express.json({limit:'8kb'}));
function auth(req,res,next){
  if(!cfg.token)return res.status(503).json({error:'DASHBOARD_TOKEN is not configured.'});
  const provided=String(req.headers.authorization||'').replace(/^Bearer\s+/i,'');
  const a=Buffer.from(provided),b=Buffer.from(cfg.token);
  if(a.length!==b.length||!crypto.timingSafeEqual(a,b))return res.status(401).json({error:'Unauthorized'});
  next();
}
app.get('/api/status',(_req,res)=>res.json(status()));
app.post('/api/chat',auth,(req,res)=>{try{sendChat(req.body?.message);res.json({ok:true});}catch(e){res.status(400).json({error:e.message});}});
app.post('/api/plan',auth,async(req,res)=>{
  try { const plan=await planTask(req.body?.request,{endpoint:process.env.AI_API_BASE,apiKey:process.env.AI_API_KEY,model:process.env.AI_MODEL}); res.json({ok:true,plan,execution:'not automatic; review and issue an explicit command'}); } catch(e) { res.status(400).json({error:e.message}); }
});
app.post('/api/command',auth,(req,res)=>{
  const command=String(req.body?.command||'').trim();
  if(!command)return res.status(400).json({error:'Command is required.'});
  const result=tasks.handle('dashboard-owner','!companion '+command);
  if(!result)return res.status(400).json({error:'Command not recognized.'});
  res.json({ok:true,note:'Command accepted by task router. World actions remain disabled until a Bedrock world-action adapter is integrated.'});
});
app.get('/app',(_req,res)=>res.sendFile(path.join(__dirname,'public','app.html')));
app.get('/app.webmanifest',(_req,res)=>res.sendFile(path.join(__dirname,'public','app.webmanifest')));
app.get('/app-sw.js',(_req,res)=>res.sendFile(path.join(__dirname,'public','app-sw.js')));
app.get('/',(_req,res)=>res.type('html').send(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>MCVerse Companion AI</title><style>
:root{color-scheme:dark}*{box-sizing:border-box}body{margin:0;padding:22px;background:#101827;color:#e5edf7;font:15px system-ui}main{max-width:900px;margin:4vh auto;background:#192638;border:1px solid #30445e;border-radius:18px;padding:24px}h1{margin:0;font-size:30px}.muted{color:#9fb0c5}.status{font-size:21px;font-weight:700;margin:18px 0}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:12px}.tile{background:#101b2b;padding:14px;border-radius:12px}.label{font-size:11px;color:#9fb0c5;text-transform:uppercase}.value{font-weight:650;margin-top:7px;overflow-wrap:anywhere}input,button{width:100%;padding:12px;border-radius:9px;border:1px solid #405875;background:#0e1928;color:white;font:inherit}button{background:#2563eb;border:0;cursor:pointer;font-weight:700;margin-top:8px}form{display:grid;gap:9px;margin-top:20px}pre{white-space:pre-wrap;overflow-wrap:anywhere;background:#101b2b;padding:12px;border-radius:10px;color:#cbd5e1}#notice{min-height:20px;color:#a7f3d0}</style></head><body><main>
<h1>MCVerse Companion AI</h1><p class="muted">Bedrock companion • status, chat, task memory</p><div class="status" id="status">Loading…</div>
<div class="grid"><div class="tile"><div class="label">Gamertag</div><div class="value" id="player">—</div></div><div class="tile"><div class="label">Server</div><div class="value" id="server">—</div></div><div class="tile"><div class="label">Uptime</div><div class="value" id="uptime">—</div></div><div class="tile"><div class="label">World actions</div><div class="value">Not yet enabled</div></div></div>
<form id="form"><label>Dashboard token</label><input id="token" type="password" autocomplete="off" placeholder="DASHBOARD_TOKEN"><label>Send in-game chat</label><input id="message" maxlength="240" placeholder="Hello MCVerse"><button>Send chat</button><div id="notice"></div></form>
<form id="commandForm"><label>Companion command (e.g. status, remember build a house near spawn)</label><input id="command" placeholder="status"><button>Submit command</button></form>
<h3>Recent task history</h3><pre id="tasks">Loading…</pre><h3>Saved memory</h3><pre id="notes">Loading…</pre>
<p class="muted">World interaction capabilities are reported honestly. Follow, mining, crafting, building and farming require a tested Bedrock world-action adapter; they are not simulated.</p></main>
<script>
const token=()=>document.getElementById('token').value;
async function refresh(){try{const s=await(await fetch('/api/status')).json();document.getElementById('status').textContent=(s.spawned?'● Online':'● '+s.status);document.getElementById('player').textContent=s.username;document.getElementById('server').textContent=s.server;document.getElementById('uptime').textContent=Math.floor(s.uptimeSeconds/60)+'m '+s.uptimeSeconds%60+'s';document.getElementById('tasks').textContent=JSON.stringify(s.recentTasks,null,2);document.getElementById('notes').textContent=JSON.stringify(s.recentNotes,null,2);}catch{document.getElementById('status').textContent='Dashboard unavailable';}}
document.getElementById('form').addEventListener('submit',async e=>{e.preventDefault();const n=document.getElementById('notice');try{const r=await fetch('/api/chat',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+token()},body:JSON.stringify({message:document.getElementById('message').value})});const d=await r.json();if(!r.ok)throw Error(d.error);n.textContent='Chat sent';}catch(x){n.textContent=x.message;}});
document.getElementById('commandForm').addEventListener('submit',async e=>{e.preventDefault();const n=document.getElementById('notice');try{const r=await fetch('/api/command',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+token()},body:JSON.stringify({command:document.getElementById('command').value})});const d=await r.json();if(!r.ok)throw Error(d.error);n.textContent=d.note;}catch(x){n.textContent=x.message;}});
refresh();setInterval(refresh,3000);
</script></body></html>`));
app.listen(cfg.portHttp,'0.0.0.0',()=>{console.log('[Dashboard] Port '+cfg.portHttp);connect();});
function shutdown(){stopped=true;if(timer)clearTimeout(timer);try{client?.disconnect('Shutdown');}catch{}process.exit(0);}
process.on('SIGINT',shutdown);process.on('SIGTERM',shutdown);
