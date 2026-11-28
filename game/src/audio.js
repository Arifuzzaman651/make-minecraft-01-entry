// Small WebAudio synth: every sound is a shaped oscillator, so the game ships
// no audio files and still answers each action.

export class Audio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    this.ctx = new Ctx();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.32;
    this.master.connect(this.ctx.destination);
  }

  tone({ freq = 440, endFreq = null, dur = 0.12, type = 'sine', gain = 0.5, delay = 0, attack = 0.005 }) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + dur);
    env.gain.setValueAtTime(0.0001, now);
    env.gain.exponentialRampToValueAtTime(gain, now + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(env).connect(this.master);
    osc.start(now);
    osc.stop(now + dur + 0.03);
  }

  noise({ dur = 0.08, gain = 0.25, freq = 900 }) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const length = Math.floor(this.ctx.sampleRate * dur);
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    const env = this.ctx.createGain();
    env.gain.setValueAtTime(gain, now);
    env.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    source.connect(filter).connect(env).connect(this.master);
    source.start(now);
  }

  mine(id) {
    if (id === 6) {
      this.tone({ freq: 880, endFreq: 1320, dur: 0.16, type: 'triangle', gain: 0.35 });
      this.tone({ freq: 1320, dur: 0.2, type: 'sine', gain: 0.18, delay: 0.07 });
      return;
    }
    this.noise({ dur: 0.09, gain: 0.3, freq: id === 3 ? 1500 : 700 });
    this.tone({ freq: id === 3 ? 180 : 120, endFreq: 70, dur: 0.09, type: 'square', gain: 0.12 });
  }

  place() {
    this.tone({ freq: 170, endFreq: 90, dur: 0.1, type: 'triangle', gain: 0.3 });
    this.noise({ dur: 0.06, gain: 0.14, freq: 500 });
  }

  flip(up) {
    this.tone({ freq: up ? 220 : 520, endFreq: up ? 900 : 180, dur: 0.42, type: 'sine', gain: 0.32 });
    this.tone({ freq: up ? 330 : 390, endFreq: up ? 1200 : 120, dur: 0.5, type: 'triangle', gain: 0.12, delay: 0.03 });
  }

  jump() {
    this.tone({ freq: 240, endFreq: 380, dur: 0.09, type: 'sine', gain: 0.12 });
  }

  shard() {
    [660, 880, 1180].forEach((freq, i) => this.tone({ freq, dur: 0.18, type: 'triangle', gain: 0.22, delay: i * 0.06 }));
  }

  deliver() {
    [520, 780].forEach((freq, i) => this.tone({ freq, dur: 0.22, type: 'sine', gain: 0.3, delay: i * 0.07 }));
  }

  hurt() {
    this.tone({ freq: 200, endFreq: 55, dur: 0.5, type: 'sawtooth', gain: 0.3 });
    this.noise({ dur: 0.3, gain: 0.2, freq: 300 });
  }

  win() {
    [523, 659, 784, 1046, 1318].forEach((freq, i) => this.tone({ freq, dur: 0.6, type: 'triangle', gain: 0.28, delay: i * 0.11 }));
  }

  lose() {
    [330, 262, 196, 147].forEach((freq, i) => this.tone({ freq, dur: 0.5, type: 'sine', gain: 0.26, delay: i * 0.14 }));
  }
}
