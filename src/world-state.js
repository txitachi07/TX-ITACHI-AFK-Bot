class WorldState {
  constructor({ selfName = '' } = {}) {
    this.selfName = String(selfName).toLowerCase();
    this.selfRuntimeId = null;
    this.selfPosition = null;
    this.players = new Map();
    this.entities = new Map();
    this.lastUpdate = null;
  }

  positionOf(packet) {
    const p = packet?.position || packet?.pos || packet?.player_position;
    if (!p) return null;
    const x = Number(p.x), y = Number(p.y), z = Number(p.z);
    return [x, y, z].every(Number.isFinite) ? { x, y, z } : null;
  }

  onStartGame(packet = {}) {
    const runtimeId = packet.runtime_id ?? packet.runtime_entity_id;\n    if (runtimeId !== undefined) this.selfRuntimeId = String(runtimeId);
    const position = this.positionOf(packet);
    if (position) this.selfPosition = position;
    this.touch();
  }

  onAddPlayer(packet = {}) {
    const name = String(packet.username || packet.name || '').trim();
    const runtimeId = packet.runtime_id ?? packet.runtime_entity_id;
    if (!name || runtimeId === undefined) return;
    const entry = {
      id: String(runtimeId),
      name: name.slice(0, 32),
      position: this.positionOf(packet),
      type: 'player',
      seenAt: new Date().toISOString()
    };
    if (name.toLowerCase() === this.selfName) {
      this.selfRuntimeId = entry.id;
      if (entry.position) this.selfPosition = entry.position;
    } else {
      this.players.set(entry.id, entry);
    }
    this.touch();
  }

  onAddEntity(packet = {}) {
    const runtimeId = packet.runtime_id ?? packet.runtime_entity_id;
    if (runtimeId === undefined) return;
    this.entities.set(String(runtimeId), {
      id: String(runtimeId),
      type: String(packet.entity_type ?? packet.type ?? 'unknown'),
      position: this.positionOf(packet),
      seenAt: new Date().toISOString()
    });
    this.touch();
  }

  onMove(packet = {}) {
    const id = String(packet.runtime_id ?? packet.runtime_entity_id ?? '');
    if (!id) return;
    const position = this.positionOf(packet);
    if (!position) return;
    if (id === this.selfRuntimeId) this.selfPosition = position;
    const player = this.players.get(id);
    if (player) {
      player.position = position;
      player.seenAt = new Date().toISOString();
    }
    const entity = this.entities.get(id);
    if (entity) {
      entity.position = position;
      entity.seenAt = new Date().toISOString();
    }
    this.touch();
  }

  onRemove(packet = {}) {
    const id = String(packet.entity_id ?? packet.runtime_id ?? packet.entity_runtime_id ?? '');
    if (!id) return;
    this.players.delete(id);
    this.entities.delete(id);
    this.touch();
  }

  touch() { this.lastUpdate = new Date().toISOString(); }

  distance(position) {
    if (!this.selfPosition || !position) return null;
    const a = this.selfPosition, b = position;
    return Math.round(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) * 10) / 10;
  }

  snapshot() {
    const players = [...this.players.values()].map(p => ({
      name: p.name,
      position: p.position,
      distance: this.distance(p.position),
      seenAt: p.seenAt
    }));
    return {
      selfPosition: this.selfPosition,
      players,
      entityCount: this.entities.size,
      lastUpdate: this.lastUpdate
    };
  }
}

module.exports = { WorldState };
