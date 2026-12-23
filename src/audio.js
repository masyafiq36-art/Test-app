// Small synthesised sounds, so there are no audio files to download.
export class Sound {
  constructor(enabled) {
    this.enabled = enabled;
  }

  /** Browsers only allow audio after a tap; call this from tap handlers. */
  unlock() {
    if (!this.enabled) return;
    try {
      this.ctx ??= new (window.AudioContext || window.webkitAudioContext)();
      if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
    } catch { /* no audio on this device */ }
  }

  tone(freq, at, length, type = 'triangle', volume = 0.16) {
    if (!this.enabled || this.ctx?.state !== 'running') return;
    const t = this.ctx.currentTime + at;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + length);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + length);
  }

  sizzle() {
    if (!this.enabled || this.ctx?.state !== 'running') return;
    const { ctx } = this;
    if (!this.noise) {
      this.noise = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2;
    }
    const src = ctx.createBufferSource();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    src.buffer = this.noise;
    filter.type = 'highpass';
    filter.frequency.value = 3500;
    gain.gain.value = 0.12;
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start();
  }

  play(name) {
    switch (name) {
      case 'cook': return this.sizzle();
      case 'ready': return this.tone(880, 0, 0.18);
      case 'order': return this.tone(520, 0, 0.09, 'sine', 0.1);
      case 'part': return this.tone(660, 0, 0.12);
      case 'sold': this.tone(988, 0, 0.1, 'square', 0.06); return this.tone(1319, 0.08, 0.28, 'square', 0.06);
      case 'missed': this.tone(260, 0, 0.18); return this.tone(185, 0.15, 0.3);
      case 'no': return this.tone(170, 0, 0.12, 'square', 0.05);
      case 'open': return [523, 659, 784, 1047].forEach((f, i) => this.tone(f, i * 0.09, 0.22));
      case 'closed': return [784, 659, 523].forEach((f, i) => this.tone(f, i * 0.12, 0.28));
      default: return undefined;
    }
  }
}
