'use strict';

const bridge = require('flutter-bridge');

console.log('[Minecraft AI Player] Embedded Node.js engine booted.');
bridge.send('engine', 'READY');

bridge.on('ping', (message) => {
  bridge.send('pong', message || 'PONG');
});
