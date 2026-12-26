const test = require('node:test');
const assert = require('node:assert/strict');
const { TaskEngine } = require('../src/task-engine');

test('rejects commands from players outside allowlist', () => {
  const sent = [];
  const engine = new TaskEngine({ memory: { addTask(){}, addNote(){}, recentNotes(){return []}, recentTasks(){return []} }, sendChat: m => sent.push(m), getStatus: () => ({status:'offline'}), allowedPlayers:['Owner'] });
  assert.equal(engine.handle('Guest', '!companion help'), true);
  assert.equal(sent.length, 0);
});

test('help and status are available to authorized player', () => {
  const sent = [];
  const engine = new TaskEngine({ memory: { addTask(){}, addNote(){}, recentNotes(){return []}, recentTasks(){return []} }, sendChat: m => sent.push(m), getStatus: () => ({status:'online',capabilities:{worldActions:false}}), allowedPlayers:['Owner'] });
  engine.handle('Owner', '!companion help');
  engine.handle('Owner', '!companion status');
  assert.equal(sent.length, 2);
  assert.match(sent[0], /follow/);
  assert.match(sent[1], /not enabled/);
});
