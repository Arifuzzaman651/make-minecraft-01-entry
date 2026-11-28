// Looking at and changing the world: a voxel raycast for the block under the
// crosshair, and the mining and placing that change the islands.

import * as THREE from '../vendor/three.module.min.js';
import { BLOCKS } from './config.js';

// Amanatides & Woo: walk the grid cell by cell until a solid block is hit.
export function raycastVoxel(world, origin, direction, maxDistance) {
  const dir = direction.clone().normalize();
  let x = Math.floor(origin.x);
  let y = Math.floor(origin.y);
  let z = Math.floor(origin.z);

  const stepX = dir.x > 0 ? 1 : -1;
  const stepY = dir.y > 0 ? 1 : -1;
  const stepZ = dir.z > 0 ? 1 : -1;

  const tDeltaX = dir.x === 0 ? Infinity : Math.abs(1 / dir.x);
  const tDeltaY = dir.y === 0 ? Infinity : Math.abs(1 / dir.y);
  const tDeltaZ = dir.z === 0 ? Infinity : Math.abs(1 / dir.z);

  let tMaxX = dir.x === 0 ? Infinity : ((dir.x > 0 ? x + 1 - origin.x : origin.x - x) / Math.abs(dir.x));
  let tMaxY = dir.y === 0 ? Infinity : ((dir.y > 0 ? y + 1 - origin.y : origin.y - y) / Math.abs(dir.y));
  let tMaxZ = dir.z === 0 ? Infinity : ((dir.z > 0 ? z + 1 - origin.z : origin.z - z) / Math.abs(dir.z));

  let normal = [0, 0, 0];
  let distance = 0;

  if (world.isSolid(x, y, z)) return { x, y, z, normal, distance: 0, place: { x, y: y + 1, z } };

  while (distance <= maxDistance) {
    if (tMaxX < tMaxY && tMaxX < tMaxZ) {
      x += stepX;
      distance = tMaxX;
      normal = [-stepX, 0, 0];
      if (distance > maxDistance) break;
      if (world.isSolid(x, y, z)) return hit(x, y, z, normal, distance);
      tMaxX += tDeltaX;
    } else if (tMaxY < tMaxZ) {
      y += stepY;
      distance = tMaxY;
      normal = [0, -stepY, 0];
      if (distance > maxDistance) break;
      if (world.isSolid(x, y, z)) return hit(x, y, z, normal, distance);
      tMaxY += tDeltaY;
    } else {
      z += stepZ;
      distance = tMaxZ;
      normal = [0, 0, -stepZ];
      if (distance > maxDistance) break;
      if (world.isSolid(x, y, z)) return hit(x, y, z, normal, distance);
      tMaxZ += tDeltaZ;
    }
  }
  return null;
}

function hit(x, y, z, normal, distance) {
  return {
    x, y, z,
    normal,
    distance,
    place: { x: x + normal[0], y: y + normal[1], z: z + normal[2] },
  };
}

export class Builder {
  constructor(world, player, view, audio) {
    this.world = world;
    this.player = player;
    this.view = view;
    this.audio = audio;
    this.cooldown = 0;
  }

  update(dt) {
    this.cooldown = Math.max(0, this.cooldown - dt);
  }

  breakBlock(hit) {
    if (!hit || this.cooldown > 0) return null;
    const id = this.world.get(hit.x, hit.y, hit.z);
    if (id === 0) return null;
    const block = BLOCKS[id];
    this.world.set(hit.x, hit.y, hit.z, 0);
    this.player.mined += 1;
    this.cooldown = 0.2;
    this.audio.mine(id);
    this.view.spawnBurst(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5, id === 6 ? '#6ff0de' : block.side ?? block.top, id === 6 ? 26 : 14, this.player.gSign);
    this.view.punch();
    if (id === 6) {
      this.player.awardShard();
      this.audio.shard();
      return { type: 'shard' };
    }
    this.player.addBlock(id);
    return { type: 'block', id };
  }

  placeBlock(hit, blockId) {
    if (!hit || !hit.place || !blockId) return null;
    const { x, y, z } = hit.place;
    if (this.world.isSolid(x, y, z)) return null;
    if (this.player.overlapsBlock(x, y, z)) return null;
    this.world.set(x, y, z, blockId);
    this.player.placed += 1;
    this.audio.place();
    this.view.punch();
    this.view.spawnBurst(x + 0.5, y + 0.5, z + 0.5, BLOCKS[blockId].side ?? BLOCKS[blockId].top, 6, this.player.gSign);
    return { x, y, z };
  }

  target(camera, player) {
    const direction = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
    return raycastVoxel(this.world, camera.position, direction, 6.6);
  }
}
