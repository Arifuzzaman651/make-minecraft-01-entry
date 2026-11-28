// The world: two mirrored voxel islands, the space between them, and the blocks
// mined and placed during play. Everything is generated from one seed.

import { BLOCKS, LOWER, UPPER, SPAWN, CHUNK, WORLD_LIMIT } from './config.js';
import { mulberry32, hash3, fbm } from './random.js';

const KEY = (x, y, z) => `${x},${y},${z}`;

export class World {
  constructor(seed = 1) {
    this.seed = seed >>> 0;
    this.blocks = new Map();
    this.beacon = { x: 0.5, y: 0, z: 0.5 };
    this.crystalCount = 0;
    this.spawn = { x: SPAWN.x, y: 0, z: SPAWN.z };
    this.listeners = new Set();
  }

  key(x, y, z) {
    return KEY(x, y, z);
  }

  get(x, y, z) {
    if (x < -WORLD_LIMIT || x >= WORLD_LIMIT || z < -WORLD_LIMIT || z >= WORLD_LIMIT) return 0;
    return this.blocks.get(KEY(x, y, z)) ?? 0;
  }

  set(x, y, z, id) {
    const k = KEY(x, y, z);
    if (id === 0) this.blocks.delete(k);
    else this.blocks.set(k, id);
    for (const fn of this.listeners) fn(x, y, z);
  }

  isSolid(x, y, z) {
    const id = this.get(x, y, z);
    return id !== 0 && BLOCKS[id] && BLOCKS[id].solid;
  }

  isAir(x, y, z) {
    return !this.isSolid(x, y, z);
  }

  // Highest solid block in a column, ignoring anything above `ceil`. The default
  // stops below the up island, so meadow queries find the meadow, not the sky.
  topAt(x, z, ceil = 50) {
    for (let y = Math.floor(ceil); y > -40; y -= 1) {
      if (this.isSolid(Math.floor(x), y, Math.floor(z))) return y;
    }
    return -40;
  }

  // Deepest solid block in a column, looking down from `floor` (the underside).
  bottomAt(x, z, floor = 40) {
    for (let y = Math.floor(floor); y < 110; y += 1) {
      if (this.isSolid(Math.floor(x), y, Math.floor(z))) return y;
    }
    return -1;
  }

  generate() {
    this.blocks.clear();
    const rng = mulberry32(this.seed);
    const seed = this.seed;
    this.crystalCount = 0;

    // ---- the down island: a round meadow tapering to a keel of stone
    for (let x = -LOWER.radius - 5; x <= LOWER.radius + 5; x += 1) {
      for (let z = -LOWER.radius - 5; z <= LOWER.radius + 5; z += 1) {
        const d = Math.hypot(x, z);
        const edge = LOWER.radius + 3.4 * (fbm(x * 0.075, z * 0.075, seed) - 0.5);
        if (d > edge) continue;
        const taper = Math.sqrt(Math.max(0, 1 - (d / edge) ** 2));
        const surf = LOWER.surface + Math.round(4.2 * (fbm(x * 0.085 + 4, z * 0.085 + 9, seed + 2) - 0.35) * taper);
        const depth = 3 + Math.round(17 * Math.pow(taper, 0.8) + 2 * fbm(x * 0.16, z * 0.16, seed + 9));
        for (let y = surf - depth; y <= surf; y += 1) {
          let id = 3;
          if (y === surf) id = 1;
          else if (y >= surf - 2) id = 2;
          this.blocks.set(KEY(x, y, z), id);
        }
      }
    }

    // ---- the up island: the same shape turned over, hanging above the first
    for (let x = -UPPER.radius - 5; x <= UPPER.radius + 5; x += 1) {
      for (let z = -UPPER.radius - 5; z <= UPPER.radius + 5; z += 1) {
        const d = Math.hypot(x, z);
        const edge = UPPER.radius + 3.2 * (fbm(x * 0.08 + 21, z * 0.08 + 13, seed + 4) - 0.5);
        if (d > edge) continue;
        const taper = Math.sqrt(Math.max(0, 1 - (d / edge) ** 2));
        const under = UPPER.underside - Math.round(3.4 * (fbm(x * 0.09 + 2, z * 0.09 + 6, seed + 7) - 0.3) * taper);
        const thick = 3 + Math.round(15 * Math.pow(taper, 0.85));
        for (let y = under; y <= under + thick; y += 1) {
          let id = 3;
          if (y <= under + 1) id = 2;
          if (y >= under + thick - 1) id = 1;
          this.blocks.set(KEY(x, y, z), id);
        }
      }
    }

    // ---- crystal veins, seeded so they land in reachable stone
    const scattered = [
      { island: 'lower', count: 26 },
      { island: 'upper', count: 18 },
    ];
    for (const group of scattered) {
      for (let i = 0; i < group.count; i += 1) {
        const prism = group.island === 'lower' ? LOWER : UPPER;
        const angle = rng() * Math.PI * 2;
        const dist = (0.18 + rng() * 0.7) * prism.radius;
        const x = Math.round(Math.cos(angle) * dist);
        const z = Math.round(Math.sin(angle) * dist);
        let y;
        if (group.island === 'lower') {
          const surf = this.topAt(x, z);
          y = surf - 2 - Math.floor(rng() * 7);
        } else {
          const under = this.bottomAt(x, z, UPPER.underside - 12);
          y = under + 2 + Math.floor(rng() * 6);
        }
        const vein = 2 + Math.floor(rng() * 3);
        for (let v = 0; v < vein; v += 1) {
          const vx = x + Math.round((rng() - 0.5) * 2);
          const vy = y + Math.round((rng() - 0.5) * 2);
          const vz = z + Math.round((rng() - 0.5) * 2);
          if (this.get(vx, vy, vz) === 3) {
            this.blocks.set(KEY(vx, vy, vz), 6);
            this.crystalCount += 1;
          }
        }
      }
    }

    // ---- trees on the meadow, and inverted trees hanging from the up island
    for (let i = 0; i < 11; i += 1) {
      const angle = rng() * Math.PI * 2;
      const dist = (0.16 + rng() * 0.62) * LOWER.radius;
      const x = Math.round(Math.cos(angle) * dist);
      const z = Math.round(Math.sin(angle) * dist);
      if (Math.hypot(x, z) < 9.5 || Math.hypot(x, z - 9.5) < 3.5) continue;
      const y = this.topAt(x, z) + 1;
      if (this.get(x, y, z) !== 0) continue;
      const trunk = 3 + Math.floor(rng() * 3);
      for (let t = 0; t < trunk; t += 1) this.blocks.set(KEY(x, y + t, z), 4);
      const crown = y + trunk;
      for (let dx = -2; dx <= 2; dx += 1) {
        for (let dz = -2; dz <= 2; dz += 1) {
          for (let dy = -1; dy <= 1; dy += 1) {
            const r = Math.abs(dx) + Math.abs(dz) + Math.abs(dy);
            if (r > 3) continue;
            const k = KEY(x + dx, crown + dy, z + dz);
            if (this.get(x + dx, crown + dy, z + dz) === 0) this.blocks.set(k, 5);
          }
        }
      }
    }

    for (let i = 0; i < 9; i += 1) {
      const angle = rng() * Math.PI * 2;
      const dist = (0.2 + rng() * 0.6) * UPPER.radius;
      const x = Math.round(Math.cos(angle) * dist);
      const z = Math.round(Math.sin(angle) * dist);
      const y = this.bottomAt(x, z, UPPER.underside - 14);
      if (y < 0) continue;
      const trunk = 3 + Math.floor(rng() * 3);
      for (let t = 1; t <= trunk; t += 1) {
        if (this.get(x, y - t, z) === 0) this.blocks.set(KEY(x, y - t, z), 4);
      }
      const crown = y - trunk - 1;
      for (let dx = -2; dx <= 2; dx += 1) {
        for (let dz = -2; dz <= 2; dz += 1) {
          for (let dy = -1; dy <= 1; dy += 1) {
            if (Math.abs(dx) + Math.abs(dz) + Math.abs(dy) > 3) continue;
            if (this.get(x + dx, crown + dy, z + dz) === 0) this.blocks.set(KEY(x + dx, crown + dy, z + dz), 5);
          }
        }
      }
    }

    // ---- roots dangling from the up island's rim
    for (let i = 0; i < 260; i += 1) {
      const angle = rng() * Math.PI * 2;
      const dist = (0.35 + rng() * 0.65) * UPPER.radius;
      const x = Math.round(Math.cos(angle) * dist);
      const z = Math.round(Math.sin(angle) * dist);
      const under = this.bottomAt(x, z, UPPER.underside - 12);
      if (under < 0) continue;
      for (let r = 1; r <= 1 + Math.floor(rng() * 3); r += 1) {
        if (this.get(x, under - r, z) === 0) this.blocks.set(KEY(x, under - r, z), 8);
      }
    }

    // ---- the beacon on the meadow, where shards are delivered
    const by = this.topAt(0, 0, 44) + 1;
    for (let dx = -1; dx <= 1; dx += 1) {
      for (let dz = -1; dz <= 1; dz += 1) this.blocks.set(KEY(dx, by, dz), 3);
    }
    for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      this.blocks.set(KEY(dx, by + 1, dz), 3);
      this.blocks.set(KEY(dx, by + 2, dz), 7);
    }
    this.blocks.set(KEY(0, by + 1, 0), 6);
    this.blocks.set(KEY(0, by + 2, 0), 7);
    this.blocks.set(KEY(0, by + 3, 0), 6);
    this.beacon = { x: 0.5, y: by + 2.5, z: 0.5 };

    // ---- spawn on the meadow, facing the beacon
    this.spawn = { x: SPAWN.x, y: this.topAt(SPAWN.x, SPAWN.z) + 1.02, z: SPAWN.z };
    return this;
  }

  // Position of the nearest safe stance in a column, used for respawns.
  safeSpot(x, z) {
    const y = this.topAt(x, z);
    return { x: Math.floor(x) + 0.5, y: y + 1.02, z: Math.floor(z) + 0.5 };
  }

  chunkOf(x, y, z) {
    return `${Math.floor(x / CHUNK)},${Math.floor(y / CHUNK)},${Math.floor(z / CHUNK)}`;
  }

  // Chunks that must be rebuilt when one block changes.
  dirtyChunksFor(x, y, z) {
    const set = new Set([this.chunkOf(x, y, z)]);
    if (x % CHUNK === 0) set.add(this.chunkOf(x - 1, y, z));
    if (x % CHUNK === CHUNK - 1) set.add(this.chunkOf(x + 1, y, z));
    if (y % CHUNK === 0) set.add(this.chunkOf(x, y - 1, z));
    if (y % CHUNK === CHUNK - 1) set.add(this.chunkOf(x, y + 1, z));
    if (z % CHUNK === 0) set.add(this.chunkOf(x, y, z - 1));
    if (z % CHUNK === CHUNK - 1) set.add(this.chunkOf(x, y, z + 1));
    return [...set];
  }
}
