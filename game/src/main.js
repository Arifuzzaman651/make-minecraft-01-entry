// Flipwild's body: builds the world, wires input, HUD, audio and rendering, and
// runs the loop — title, play, pause, a finished run, and the staged shots.

import { World } from './world.js';
import { View } from './render.js';
import { ChunkMesher } from './chunks.js';
import { Player } from './player.js';
import { Input } from './input.js';
import { Hud } from './hud.js';
import { Audio } from './audio.js';
import { Builder } from './interact.js';
import { SHARDS_TO_WIN, HOTBAR } from './config.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(location.search);
const seedValue = Number(params.get('seed'));
const seed = Number.isFinite(seedValue) && seedValue > 0 ? Math.floor(seedValue) : 7;

const canvas = document.getElementById('game');
const world = new World(seed).generate();
const view = new View(canvas, world);
view.buildGlows();
const mesher = new ChunkMesher(world, view.scene);
mesher.rebuildAll();
const player = new Player(world);
const audio = new Audio();
const hud = new Hud({ onPlay: () => beginPlay(), onRestart: () => restartRun() });
const builder = new Builder(world, player, view, audio);

let state = 'title';
let runTime = 0;
let deliverTimer = 0;
let glowDirty = false;
let glowCooldown = 0;
let shotFrames = 0;

const input = new Input(canvas, {
  onCanvasClick: () => {
    audio.ensure();
    if (state === 'title') beginPlay();
    else if (state === 'play' && !input.locked) input.requestLock();
  },
  onLockChange: (locked) => {
    if (locked) {
      if (state === 'paused') {
        state = 'play';
        hud.showPause(false);
      }
      return;
    }
    if (state === 'play') {
      state = 'paused';
      input.mining = false;
      hud.showPause(true);
    }
  },
  onSelect: (index) => selectSlot(index),
  onScroll: (direction) => selectSlot((player.selected + direction + HOTBAR.length) % HOTBAR.length),
  onRestart: () => {
    if (state === 'play' || state === 'paused' || state === 'end') restartRun();
  },
});

// Rebuild only the chunks an edit touched, plus the glow points now and then.
world.listeners.add((x, y, z) => {
  mesher.markDirty(world.dirtyChunksFor(x, y, z));
  glowDirty = true;
});

function selectSlot(index) {
  player.selected = Math.max(0, Math.min(HOTBAR.length - 1, index));
  hud.setHotbar(player);
  view.setHeldBlock(player.selectedBlock());
}

function refreshHud() {
  hud.setHearts(player.hearts);
  hud.setShards(player.delivered, player.shards);
  hud.setGravity(player.flipped);
  hud.setHotbar(player);
  view.setHeldBlock(player.selectedBlock());
}

function beginPlay() {
  audio.ensure();
  state = 'play';
  hud.showTitle(false);
  hud.showPause(false);
  hud.showEnd(false);
  hud.showHud(true);
  refreshHud();
  input.requestLock();
  hud.toast('Press F to flip gravity — the island overhead is yours too', 3800);
}

function resetRun() {
  world.generate();
  mesher.rebuildAll();
  view.buildGlows();
  player.resetForRun();
  builder.cooldown = 0;
  runTime = 0;
  deliverTimer = 0;
  shotFrames = 0;
  glowDirty = false;
  hud.hideResult();
  hud.showHud(true);
  hud.showPause(false);
  hud.showTitle(false);
  refreshHud();
}

function restartRun() {
  resetRun();
  beginPlay();
}

function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

function endRun(result) {
  state = 'end';
  input.mining = false;
  input.releaseLock();
  hud.showPause(false);
  hud.showHud(false);
  view.setHighlight(null);
  hud.showResult(result, {
    delivered: player.delivered,
    mined: player.mined,
    placed: player.placed,
    time: formatTime(runTime),
  });
  if (result === 'win') audio.win();
  else audio.lose();
}

function handleVoidFall() {
  const left = player.fall();
  audio.hurt();
  view.shakeCamera(1.2);
  view.spawnBurst(player.pos.x, Math.max(-24, Math.min(106, player.pos.y)), player.pos.z, '#ff9b6b', 26, player.gSign);
  hud.setHearts(left);
  if (left <= 0) {
    endRun('lose');
    return;
  }
  hud.toast(`The void takes an ember — ${left} left. Back to the beacon meadow.`, 3000);
  player.respawn(world.spawn);
  hud.setGravity(false);
}

function stepPlay(dt) {
  const look = input.takeLook();
  if (look.dx !== 0 || look.dy !== 0) player.look(look.dx, look.dy);

  if (input.takeFlip()) {
    const up = player.toggleGravity();
    audio.flip(up);
    view.shakeCamera(0.55);
    hud.setGravity(up);
    hud.toast(up ? 'Gravity up — the wild overhead is your floor' : 'Gravity down — the meadow has you again', 1700);
  }

  const wantsJump = input.jumpQueued && player.onGround;
  const event = player.update(dt, input, world);
  if (wantsJump) audio.jump();
  if (event === 'void') {
    handleVoidFall();
    return;
  }

  builder.update(dt);
  const hit = builder.target(view.camera, player);
  let place = null;
  if (hit && player.selectedCount() > 0 && !world.isSolid(hit.place.x, hit.place.y, hit.place.z) && !player.overlapsBlock(hit.place.x, hit.place.y, hit.place.z)) {
    place = hit.place;
  }
  view.setHighlight(hit ? { ...hit, place } : null);

  if (input.mining && hit) {
    const result = builder.breakBlock(hit);
    if (result?.type === 'shard') {
      hud.setShards(player.delivered, player.shards);
      hud.toast(`Crystal cut — ${player.shards} shard${player.shards === 1 ? '' : 's'} carried to the beacon`, 2400);
    } else if (result?.type === 'block') {
      hud.setHotbar(player);
    }
  }

  if (input.takePlace() && hit) {
    if (player.selectedCount() <= 0) hud.toast('Out of that block — mine more first', 1600);
    else if (!builder.placeBlock(hit, player.selectedBlock())) hud.toast('No room to build there', 1400);
    else hud.setHotbar(player);
  }

  if (player.shards > 0 && player.canDeliver(world)) {
    deliverTimer -= dt;
    if (deliverTimer <= 0) {
      player.shards -= 1;
      player.delivered += 1;
      deliverTimer = 0.32;
      audio.deliver();
      view.spawnBurst(world.beacon.x, world.beacon.y + 0.6, world.beacon.z, '#ffd27a', 22, 1);
      hud.setShards(player.delivered, player.shards);
      if (player.delivered >= SHARDS_TO_WIN) {
        endRun('win');
        return;
      }
      hud.toast(`${player.delivered} of ${SHARDS_TO_WIN} shards set in the beacon`, 1800);
    }
  } else {
    deliverTimer = 0;
  }

  runTime += dt;
  hud.setHotbar(player);
}

function flushGlow(dt) {
  if (!glowDirty) return;
  glowCooldown -= dt;
  if (glowCooldown > 0) return;
  glowCooldown = 0.45;
  glowDirty = false;
  view.buildGlows();
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
  last = now;

  if (state === 'play') {
    stepPlay(dt);
    if (state === 'play') view.update(dt, player);
  } else if (state === 'title') {
    view.orbit(now / 1000);
    view.held.visible = false;
    view.time += dt;
    view.updateParticles(dt);
  } else if (state === 'shot') {
    view.update(dt, player);
    shotFrames += 1;
    if (shotFrames >= 10) window.__shotReady = true;
  } else {
    view.update(dt, player);
  }

  flushGlow(dt);
  mesher.flush(3);
  view.render();
  requestAnimationFrame(frame);
}

hud.setSeed(seed);
hud.showHud(false);
refreshHud();

// A small handle for play-testing in a browser console (and in the entry's checks).
window.__flipwild = { world, player, view, input, builder, hud, get state() { return state; } };

const shotName = params.get('shot');
if (shotName) {
  state = 'shot';
  document.body.dataset.shot = shotName;
  stageShot(shotName, { world, view, player, hud, builder, mesher, seed });
}
requestAnimationFrame(frame);
