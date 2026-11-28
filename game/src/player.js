// The player: walking, jumping, mining reach inventory, and the twist itself —
// a flip that turns gravity around so the ceiling becomes the floor.

import * as THREE from '../vendor/three.module.min.js';
import { BLOCKS, GRAVITY, WALK_SPEED, JUMP_SPEED, HOTBAR, START_PACK, SHARDS_TO_WIN, HEARTS } from './config.js';

const PLAYER_HEIGHT = 1.78;
const PLAYER_RADIUS = 0.3;
const EYE_HEIGHT = 1.62;

export class Player {
  constructor(world) {
    this.world = world;
    this.pos = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.yaw = 0;
    this.pitch = -0.06;
    this.flipped = false;
    this.onGround = false;
    this.hearts = HEARTS;
    this.shards = 0;
    this.delivered = 0;
    this.mined = 0;
    this.placed = 0;
    this.age = 0;
    this.bob = 0;
    this.bag = new Map();
    this.selected = 0;
    this.respawn(world.spawn);
    this.loadStartPack();
  }

  get gSign() {
    return this.flipped ? -1 : 1;
  }

  get eye() {
    return new THREE.Vector3(this.pos.x, this.pos.y + EYE_HEIGHT, this.pos.z);
  }

  loadStartPack() {
    for (const [id, count] of START_PACK) this.bag.set(id, count);
  }

  resetForRun() {
    this.bag = new Map();
    this.selected = 0;
    this.hearts = HEARTS;
    this.shards = 0;
    this.delivered = 0;
    this.mined = 0;
    this.placed = 0;
    this.age = 0;
    this.flipped = false;
    this.loadStartPack();
    this.respawn(this.world.spawn);
  }

  respawn(spot, keepGravity = false) {
    this.pos.set(spot.x, spot.y, spot.z);
    this.vel.set(0, 0, 0);
    if (!keepGravity) this.flipped = false;
    this.onGround = false;
  }

  look(dx, dy, sensitivity = 0.0022) {
    const s = this.flipped ? -1 : 1;
    this.yaw -= dx * sensitivity * s;
    this.pitch -= dy * sensitivity * s;
    this.pitch = Math.max(-1.54, Math.min(1.54, this.pitch));
  }

  toggleGravity() {
    this.flipped = !this.flipped;
    this.vel.y *= 0.3;
    this.onGround = false;
    return this.flipped;
  }

  selectedBlock() {
    const slot = HOTBAR[this.selected];
    return slot ? slot.id : 0;
  }

  countOf(id) {
    return this.bag.get(id) ?? 0;
  }

  selectedCount() {
    return this.countOf(this.selectedBlock());
  }

  addBlock(id) {
    if (!BLOCKS[id] || !BLOCKS[id].solid) return false;
    this.bag.set(id, this.countOf(id) + 1);
    return true;
  }

  takeSelected() {
    const id = this.selectedBlock();
    if (this.countOf(id) <= 0) return 0;
    this.bag.set(id, this.countOf(id) - 1);
    return id;
  }

  blocksInside(x, y, z) {
    const minX = Math.floor(this.pos.x - PLAYER_RADIUS);
    const maxX = Math.floor(this.pos.x + PLAYER_RADIUS);
    const minY = Math.floor(this.pos.y + 0.001);
    const maxY = Math.floor(this.pos.y + PLAYER_HEIGHT - 0.001);
    const minZ = Math.floor(this.pos.z - PLAYER_RADIUS);
    const maxZ = Math.floor(this.pos.z + PLAYER_RADIUS);
    return x >= minX && x <= maxX && y >= minY && y <= maxY && z >= minZ && z <= maxZ;
  }

  overlapsBlock(x, y, z) {
    return (
      this.pos.x + PLAYER_RADIUS > x && this.pos.x - PLAYER_RADIUS < x + 1 &&
      this.pos.y + PLAYER_HEIGHT > y && this.pos.y < y + 1 &&
      this.pos.z + PLAYER_RADIUS > z && this.pos.z - PLAYER_RADIUS < z + 1
    );
  }

  collides(world) {
    const minX = Math.floor(this.pos.x - PLAYER_RADIUS);
    const maxX = Math.floor(this.pos.x + PLAYER_RADIUS);
    const minY = Math.floor(this.pos.y + 0.001);
    const maxY = Math.floor(this.pos.y + PLAYER_HEIGHT - 0.001);
    const minZ = Math.floor(this.pos.z - PLAYER_RADIUS);
    const maxZ = Math.floor(this.pos.z + PLAYER_RADIUS);
    for (let x = minX; x <= maxX; x += 1) {
      for (let y = minY; y <= maxY; y += 1) {
        for (let z = minZ; z <= maxZ; z += 1) {
          if (world.isSolid(x, y, z)) return true;
        }
      }
    }
    return false;
  }

  // Move one axis in small steps, stopping at the first solid block.
  stepAxis(world, axis, amount) {
    if (amount === 0) return false;
    const steps = Math.max(1, Math.ceil(Math.abs(amount) / 0.18));
    const part = amount / steps;
    for (let i = 0; i < steps; i += 1) {
      this.pos[axis] += part;
      if (this.collides(world)) {
        this.pos[axis] -= part;
        return true;
      }
    }
    return false;
  }

  update(dt, input, world) {
    this.age += dt;
    const wish = input.wishDirection(this.yaw);
    const accel = this.onGround ? 14 : 5.5;
    const k = Math.min(1, accel * dt);
    this.vel.x += (wish.x * WALK_SPEED - this.vel.x) * k;
    this.vel.z += (wish.z * WALK_SPEED - this.vel.z) * k;

    this.vel.y -= GRAVITY * this.gSign * dt;
    this.vel.y = Math.max(-38, Math.min(38, this.vel.y));

    if (input.takeJump() && this.onGround) {
      this.vel.y = JUMP_SPEED * this.gSign;
      this.onGround = false;
    }

    const gs = this.gSign;
    const hitY = this.stepAxis(world, 'y', this.vel.y * dt);
    if (hitY) {
      // Moving with gravity (down when normal, up when flipped) means landed on a floor.
      const fallingWithGravity = this.vel.y * gs < 0;
      if (fallingWithGravity) this.onGround = true;
      this.vel.y = 0;
    } else {
      this.onGround = false;
    }

    if (this.stepAxis(world, 'x', this.vel.x * dt)) this.vel.x = 0;
    if (this.stepAxis(world, 'z', this.vel.z * dt)) this.vel.z = 0;

    if (this.onGround) {
      const moving = Math.hypot(this.vel.x, this.vel.z);
      this.bob += dt * moving * 1.5;
    }

    if (this.pos.y < -30 || this.pos.y > 112) return 'void';
    return null;
  }

  canDeliver(world) {
    const dx = this.pos.x - world.beacon.x;
    const dy = this.pos.y + 0.9 - world.beacon.y;
    const dz = this.pos.z - world.beacon.z;
    return Math.hypot(dx, dy, dz) < 4.6;
  }

  awardShard() {
    this.shards += 1;
    return this.shards;
  }

  deliveredAll() {
    return this.delivered >= SHARDS_TO_WIN;
  }

  fall() {
    this.hearts -= 1;
    return this.hearts;
  }
}

export { PLAYER_HEIGHT, PLAYER_RADIUS, EYE_HEIGHT };
