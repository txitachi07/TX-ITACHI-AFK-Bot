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


const { WorldState } = require('../src/world-state');

test('world observer tracks players and updates their positions', () => {
  const world = new WorldState({ selfName: 'Companion' });
  world.onStartGame({ runtime_entity_id: 1n, player_position: { x: 10, y: 64, z: 10 } });
  world.onAddPlayer({ runtime_id: 2n, username: 'Owner', position: { x: 13, y: 64, z: 14 } });
  let snapshot = world.snapshot();
  assert.equal(snapshot.players[0].name, 'Owner');
  assert.equal(snapshot.players[0].distance, 5);
  world.onMove({ runtime_id: 2n, position: { x: 12, y: 64, z: 10 } });
  snapshot = world.snapshot();
  assert.equal(snapshot.players[0].distance, 2);
  world.onRemove({ entity_id: 2n });
  assert.equal(world.snapshot().players.length, 0);
});

test('world observer tracks own position when runtime id is known', () => {
  const world = new WorldState({ selfName: 'Companion' });
  world.onStartGame({ runtime_entity_id: 1n, player_position: { x: 1, y: 2, z: 3 } });
  world.onMove({ runtime_id: 1n, position: { x: 4, y: 5, z: 6 } });
  assert.deepEqual(world.snapshot().selfPosition, { x: 4, y: 5, z: 6 });
});

const { parseNaturalCommand } = require('../src/command-brain');

test('natural-language brain maps common requests to safe structured intents', () => {
  assert.deepEqual(parseNaturalCommand('collect 32 oak logs'), {
    command: 'gather', arg: '32 oak logs', source: 'collect 32 oak logs'
  });
  assert.deepEqual(parseNaturalCommand('follow AG Ryuma'), {
    command: 'follow', arg: 'AG Ryuma', source: 'follow AG Ryuma'
  });
  assert.deepEqual(parseNaturalCommand('go home'), {
    command: 'home', arg: '', source: 'go home'
  });
  assert.equal(parseNaturalCommand('run an unknown task'), null);
  assert.equal(parseNaturalCommand('x'.repeat(301)), null);
});

test('task router understands natural phrasing without claiming execution', () => {
  const sent = [];
  const saved = [];
  const engine = new TaskEngine({
    memory: { addTask(task){saved.push(task);}, addNote(){}, recentNotes(){return []}, recentTasks(){return []} },
    sendChat: message => sent.push(message),
    getStatus: () => ({status:'online',capabilities:{worldActions:false}}),
    allowedPlayers:['Owner']
  });
  engine.handle('Owner', '!companion collect 32 oak logs');
  assert.match(sent[0], /I understood: gather 32 oak logs/);
  assert.equal(saved[0].command, 'gather');
  assert.equal(saved[0].state, 'blocked');
});
