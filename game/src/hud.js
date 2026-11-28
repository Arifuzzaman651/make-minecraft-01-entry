// The DOM layer over the canvas: shard pips, hearts, gravity badge, hotbar,
// toasts, the title screen, the pause card and the run's end card.

import { BLOCKS, HOTBAR, SHARDS_TO_WIN } from './config.js';

export class Hud {
  constructor({ onPlay, onRestart } = {}) {
    this.onPlay = onPlay;
    this.onRestart = onRestart;
    this.el = {
      hud: document.getElementById('hud'),
      pips: document.getElementById('pips'),
      shardText: document.getElementById('shard-text'),
      carried: document.getElementById('carried'),
      hearts: document.getElementById('hearts'),
      gravity: document.getElementById('gravity'),
      hotbar: document.getElementById('hotbar'),
      toast: document.getElementById('toast'),
      title: document.getElementById('title'),
      pause: document.getElementById('pause'),
      end: document.getElementById('end'),
      endKicker: document.getElementById('end-kicker'),
      endTitle: document.getElementById('end-title'),
      endVerdict: document.getElementById('end-verdict'),
      seed: document.getElementById('seed-label'),
      play: document.getElementById('play'),
      restart: document.getElementById('restart'),
      statShards: document.getElementById('stat-shards'),
      statMined: document.getElementById('stat-mined'),
      statPlaced: document.getElementById('stat-placed'),
      statTime: document.getElementById('stat-time'),
    };
    this.toastTimer = null;
    this.lastHotbar = '';

    for (let i = 0; i < SHARDS_TO_WIN; i += 1) {
      const pip = document.createElement('div');
      pip.className = 'pip';
      this.el.pips.appendChild(pip);
    }

    this.el.play.addEventListener('click', () => this.onPlay?.());
    this.el.restart.addEventListener('click', () => this.onRestart?.());
    this.el.pause.addEventListener('click', () => this.onPlay?.());
  }

  setSeed(seed) {
    this.el.seed.textContent = String(seed);
  }

  showTitle(show) {
    this.el.title.classList.toggle('hidden', !show);
  }

  showHud(show) {
    this.el.hud.classList.toggle('hidden', !show);
  }

  showPause(show) {
    this.el.pause.classList.toggle('hidden', !show);
  }

  showEnd(show) {
    this.el.end.classList.toggle('hidden', !show);
  }

  setHearts(hearts, max = 3) {
    this.el.hearts.innerHTML = '';
    for (let i = 0; i < max; i += 1) {
      const heart = document.createElement('div');
      heart.className = `heart${i < hearts ? '' : ' lost'}`;
      this.el.hearts.appendChild(heart);
    }
  }

  setShards(delivered, carried) {
    const pips = this.el.pips.children;
    for (let i = 0; i < pips.length; i += 1) pips[i].classList.toggle('on', i < delivered);
    this.el.shardText.innerHTML = `<b>${delivered}</b> / ${SHARDS_TO_WIN} delivered · <span id="carried">${carried}</span> carried`;
    this.el.carried = document.getElementById('carried');
  }

  setGravity(flipped) {
    const badge = this.el.gravity;
    badge.classList.toggle('up', flipped);
    badge.innerHTML = flipped
      ? '<span class="arrow">↑</span><span>GRAVITY UP · you walk the sky</span>'
      : '<span class="arrow">↓</span><span>GRAVITY DOWN</span>';
  }

  setHotbar(player) {
    const signature = `${player.selected}:${HOTBAR.map((slot) => player.countOf(slot.id)).join(',')}`;
    if (signature === this.lastHotbar) return;
    this.lastHotbar = signature;
    this.el.hotbar.innerHTML = '';
    HOTBAR.forEach((slot, index) => {
      const block = BLOCKS[slot.id];
      const count = player.countOf(slot.id);
      const div = document.createElement('div');
      div.className = `slot${index === player.selected ? ' sel' : ''}`;
      div.innerHTML = `
        <div class="swatch" style="background:${block.side ?? block.top}"></div>
        <div class="k">${index + 1} · ${block.name.toUpperCase()}</div>
        <div class="n">${count}</div>`;
      this.el.hotbar.appendChild(div);
    });
  }

  toast(message, ms = 2200) {
    const toast = this.el.toast;
    toast.textContent = message;
    toast.classList.add('show');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => toast.classList.remove('show'), ms);
  }

  showResult(result, stats) {
    const won = result === 'win';
    this.el.end.classList.toggle('hidden', false);
    this.el.end.querySelector('.card').classList.toggle('win', won);
    this.el.end.querySelector('.card').classList.toggle('lost', !won);
    this.el.endKicker.textContent = won ? 'BEACON LIT' : 'RUN ENDED';
    this.el.endTitle.textContent = won ? 'The islands remember you' : 'The void takes you';
    this.el.endVerdict.textContent = won
      ? 'Eight shards found on both sides of the sky, carried home across a world you turned over. The beacon burns mint again.'
      : 'Three falls into the dark and no embers left. The islands keep their shards — this time.';
    this.el.statShards.textContent = `${stats.delivered}/${SHARDS_TO_WIN}`;
    this.el.statMined.textContent = stats.mined;
    this.el.statPlaced.textContent = stats.placed;
    this.el.statTime.textContent = stats.time;
  }

  hideResult() {
    this.el.end.classList.add('hidden');
  }
}
