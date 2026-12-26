const { parseNaturalCommand } = require('./command-brain');
const ALLOWED = new Set(['status', 'help', 'stop', 'say', 'remember', 'memory', 'history', 'players', 'where', 'follow', 'home', 'explore', 'gather', 'mine', 'craft', 'build', 'farm', 'guard']);

class TaskEngine {
  constructor({ memory, sendChat, getStatus, getWorld = () => ({}), allowedPlayers = [] }) {
    this.memory = memory;
    this.sendChat = sendChat;
    this.getStatus = getStatus;
    this.getWorld = getWorld;
    this.allowedPlayers = new Set(allowedPlayers.map(x => x.toLowerCase()).filter(Boolean));
    this.active = null;
    this.queue = [];
  }
  isAllowed(player) {
    return this.allowedPlayers.has(String(player || '').toLowerCase());
  }
  help() {
    return 'Commands: !companion status | help | say <message> | remember <note> | memory | history | players | where | follow <player> | home | explore | gather <item> | mine <block> | craft <item> | build <description> | farm <crop> | guard <place> | stop. Natural phrases like "collect 32 oak logs" also work.';
  }
  handle(player, raw) {
    const input = String(raw || '').trim();
    if (!input.toLowerCase().startsWith('!companion')) return false;
    if (!this.isAllowed(player)) {
      console.log('[Commands] Ignored command from non-authorized player:', player);
      return true;
    }

    const body = input.replace(/^!companion\s*/i, '').trim();
    const parts = body.split(/\s+/);
    let command = (parts[0] || 'help').toLowerCase();
    let arg = parts.slice(1).join(' ').trim();
    if (!ALLOWED.has(command)) {
      const intent = parseNaturalCommand(body);
      if (!intent) { this.sendChat('I could not understand that task. Use !companion help.'); return true; }
      command = intent.command;
      arg = intent.arg;
    }

    if (command === 'help') return this.sendChat(this.help()), true;
    if (command === 'status') {
      const s = this.getStatus();
      this.sendChat('Status: ' + s.status + '. World actions: ' + (s.capabilities.worldActions ? 'available' : 'not enabled in this build') + '.');
      return true;
    }
    if (command === 'say') {
      if (!arg) return this.sendChat('Usage: !companion say <message>'), true;
      this.sendChat(arg.slice(0, 180));
      this.memory.addTask({ by: player, command, args: arg, state: 'completed', result: 'chat sent' });
      return true;
    }
    if (command === 'remember') {
      if (!arg) return this.sendChat('Usage: !companion remember <note>'), true;
      this.memory.addNote(arg, player);
      this.sendChat('Saved that note to companion memory.');
      return true;
    }
    if (command === 'memory') {
      const notes = this.memory.recentNotes(3);
      this.sendChat(notes.length ? 'Recent memory: ' + notes.map(n => n.text).join(' | ').slice(0, 180) : 'No saved notes yet.');
      return true;
    }
    if (command === 'history') {
      const tasks = this.memory.recentTasks(3);
      this.sendChat(tasks.length ? 'Recent tasks: ' + tasks.map(t => t.command + ':' + t.result).join(' | ').slice(0, 180) : 'No task history yet.');
      return true;
    }
    if (command === 'players') {
      const players = this.getWorld().players || [];
      this.sendChat(players.length ? 'Players detected: ' + players.slice(0, 5).map(p => p.name + (p.distance === null ? '' : ' (' + p.distance + ' blocks)')).join(', ') : 'No other players detected in the current view yet.');
      return true;
    }
    if (command === 'where') {
      const p = this.getWorld().selfPosition;
      this.sendChat(p ? 'My position: X ' + p.x.toFixed(1) + ', Y ' + p.y.toFixed(1) + ', Z ' + p.z.toFixed(1) : 'My position is not available yet; waiting for world position data.');
      return true;
    }
    if (command === 'stop') {
      this.queue = [];
      this.active = null;
      this.memory.addTask({ by: player, command, state: 'completed', result: 'queue cleared' });
      this.sendChat('Stopped queued companion tasks.');
      return true;
    }
    if (['follow','home','explore','gather','mine','craft','build','farm','guard'].includes(command)) {
      const task = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7), by: player, command, args: arg, state: 'blocked', result: 'Intent understood; a tested Bedrock world-action adapter is still required.' };
      this.memory.addTask(task);
      this.sendChat('I understood: ' + command + (arg ? ' ' + arg : '') + '. I cannot perform world actions yet because the Bedrock action adapter is not connected.');
      return true;
    }
    return true;
  }
}
module.exports = { TaskEngine };
