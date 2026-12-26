const fs = require('node:fs');
const path = require('node:path');

class MemoryStore {
  constructor(file = path.join(process.cwd(), 'data', 'memory.json')) {
    this.file = file;
    this.data = { version: 1, notes: [], tasks: [] };
    this.load();
  }
  load() {
    try {
      this.data = JSON.parse(fs.readFileSync(this.file, 'utf8'));
      if (!Array.isArray(this.data.notes)) this.data.notes = [];
      if (!Array.isArray(this.data.tasks)) this.data.tasks = [];
    } catch (error) {
      if (error.code !== 'ENOENT') console.error('[Memory] Could not read memory file:', error.message);
    }
  }
  save() {
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    const tmp = this.file + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(this.data, null, 2), { mode: 0o600 });
    fs.renameSync(tmp, this.file);
  }
  addTask(task) {
    this.data.tasks.unshift({ ...task, at: new Date().toISOString() });
    this.data.tasks = this.data.tasks.slice(0, 200);
    this.save();
  }
  addNote(text, author) {
    this.data.notes.unshift({ text: String(text).slice(0, 300), author: String(author).slice(0, 32), at: new Date().toISOString() });
    this.data.notes = this.data.notes.slice(0, 100);
    this.save();
  }
  recentTasks(limit = 20) { return this.data.tasks.slice(0, limit); }
  recentNotes(limit = 20) { return this.data.notes.slice(0, limit); }
}
module.exports = { MemoryStore };
