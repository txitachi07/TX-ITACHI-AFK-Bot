const ACTIONS = [
  { command: 'stop', patterns: [/^(?:stop|cancel|abort)(?: all)?$/i] },
  { command: 'status', patterns: [/^(?:status|how are you|are you online)\??$/i] },
  { command: 'players', patterns: [/^(?:list|show) players$/i, /^who is online\??$/i] },
  { command: 'where', patterns: [/^(?:where are you|your location|position)\??$/i] },
  { command: 'home', patterns: [/^(?:go|return|come back|teleport) (?:to )?home$/i, /^go back to base$/i] },
  { command: 'follow', patterns: [/^(?:follow|come with)\s+(.+)$/i] },
  { command: 'explore', patterns: [/^(?:explore|scout)(?:\s+(.+))?$/i] },
  { command: 'gather', patterns: [/^(?:gather|collect|get|find)\s+(.+)$/i] },
  { command: 'mine', patterns: [/^(?:mine|dig)\s+(.+)$/i] },
  { command: 'craft', patterns: [/^(?:craft|make)\s+(.+)$/i] },
  { command: 'build', patterns: [/^(?:build|construct)\s+(.+)$/i] },
  { command: 'farm', patterns: [/^(?:farm|plant|harvest)\s+(.+)$/i] },
  { command: 'guard', patterns: [/^(?:guard|protect|watch)\s*(.*)$/i] },
  { command: 'say', patterns: [/^(?:say|tell everyone)\s+(.+)$/i] },
  { command: 'remember', patterns: [/^(?:remember|save note)\s+(.+)$/i] },
  { command: 'memory', patterns: [/^(?:memory|what do you remember)\??$/i] },
  { command: 'history', patterns: [/^(?:history|what did you do)\??$/i] },
  { command: 'help', patterns: [/^(?:help|commands)\??$/i] }
];

function parseNaturalCommand(request) {
  const text = String(request || '').trim().replace(/^!companion\s*/i, '');
  if (!text || text.length > 300) return null;
  for (const entry of ACTIONS) {
    for (const pattern of entry.patterns) {
      const match = text.match(pattern);
      if (match) return { command: entry.command, arg: String(match[1] || '').trim(), source: text };
    }
  }
  return null;
}

module.exports = { parseNaturalCommand };
