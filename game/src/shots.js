// Staged scenes for the entry's screenshots: ?shot=start|play|flip|end&seed=N
// sets the world, HUD and camera to the moment the picture should capture, then
// main.js raises window.__shotReady once it has rendered a few frames.

import * as THREE from '../vendor/three.module.min.js';
import { SHARDS_TO_WIN } from './config.js';

function digPatch(world, cx, cz, radius, depth) {
  const top = world.topAt(cx, cz);
  for (let x = cx - radius; x <= cx + radius; x += 1) {
    for (let z = cz - radius; z <= cz + radius; z += 1) {
      for (let y = top; y > top - depth; y -= 1) world.set(x, y, z, 0);
    }
  }
}

function pillar(world, x, z, height, id) {
  const base = world.topAt(x, z) + 1;
  for (let y = 0; y < height; y += 1) world.set(x, base + y, z, id);
  return base;
}

export function stageShot(name, ctx) {
  const { world, view, player, hud, mesher } = ctx;

  hud.showHud(true);
  hud.showTitle(false);
  hud.showEnd(false);
  hud.showPause(false);
  hud.hideResult();
  player.flipped = false;
  player.hearts = 3;
  player.delivered = 0;
  player.shards = 0;
  player.mined = 0;
  player.placed = 0;

  if (name === 'start') {
    hud.showHud(false);
    hud.showTitle(true);
    hud.setShards(0, 0);
    view.setStage({ position: [44, 52, 58], target: [0, 34, -2], fov: 56 });
    return;
  }

  if (name === 'play') {
    // A dug pit, a glow-lit tower and a wood jetty: the work of a run.
    digPatch(world, -6, 8, 2, 4);
    const tower = pillar(world, -3, 4, 4, 3);
    world.set(-3, tower + 4, 4, 7);
    for (let i = 0; i < 6; i += 1) world.set(2 + i, world.topAt(2 + i, 12) + 1, 12, 4);
    world.set(7, world.topAt(7, 12) + 1, 12, 7);
    world.set(-1, world.topAt(-1, 9) + 1, 9, 6);
    mesher.rebuildAll();

    player.pos.set(2.5, world.topAt(2, 3) + 1.02, 3.5);
    player.yaw = -0.6;
    player.pitch = -0.05;
    player.shards = 2;
    player.delivered = 3;
    player.mined = 38;
    player.placed = 21;
    player.bag.set(2, 14);
    player.bag.set(3, 9);
    player.bag.set(4, 11);
    player.bag.set(7, 4);
    hud.setShards(3, 2);
    hud.setHearts(3);
    hud.setGravity(false);
    hud.setHotbar(player);
    hud.toast('Three shards set — five still sleep in the islands', 6000);
    view.setHighlight({ x: -3, y: tower + 3, z: 4, place: null });
    view.setStage({ position: [17, 23, 24], target: [1, 19, 0], fov: 63 });
    return;
  }

  if (name === 'flip') {
    // Standing on the underside of the up island, the meadow hanging below.
    const under = world.bottomAt(2, -4, 44);
    for (let dx = -3; dx <= 3; dx += 1) {
      for (let dz = -3; dz <= 3; dz += 1) {
        world.set(2 + dx, under - 1, -4 + dz, 3);
      }
    }
    world.set(-1, under - 1, -4, 7);
    world.set(2, under - 1, -7, 7);
    world.set(5, under - 1, -4, 7);
    world.set(2, under - 1, -1, 7);
    for (let i = 0; i < 4; i += 1) world.set(7, under - 1 - i, 4, 4);
    world.set(7, under - 4, 4, 7);
    mesher.rebuildAll();

    player.flipped = true;
    player.pos.set(1.5, 62.0, 4.5);
    player.shards = 5;
    player.delivered = 2;
    player.mined = 26;
    player.placed = 12;
    hud.setShards(2, 5);
    hud.setHearts(3);
    hud.setGravity(true);
    hud.setHotbar(player);
    hud.toast('Gravity up — building on the ceiling is fair game', 6000);
    view.setHighlight(null);
    const lamp = new THREE.PointLight('#ffc47e', 150, 40, 1.6);
    lamp.position.set(1, under - 4, -3);
    view.scene.add(lamp);
    view.setStage({ position: [16, under - 10, 20], target: [2, under - 2, -3], roll: Math.PI, fov: 74 });
    return;
  }

  if (name === 'end') {
    player.delivered = SHARDS_TO_WIN;
    player.shards = 0;
    player.mined = 53;
    player.placed = 29;
    hud.showHud(false);
    hud.showResult('win', { delivered: SHARDS_TO_WIN, mined: 53, placed: 29, time: '5:24' });
    view.setStage({ position: [23, 27, 33], target: [0, 19, 0], fov: 58 });
    return;
  }

  hud.showHud(false);
  view.setStage({ position: [40, 45, 50], target: [0, 30, 0], fov: 58 });
}
