// Tumbleyard audio: WebAudio synthesis only — no audio files.
// One clear job: thuds, creaks, snaps and booms that sell the weight.
export class AudioSys {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.master = null;
  }
  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return true;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
      return true;
    } catch {
      return false;
    }
  }
  toggleMute() { this.muted = !this.muted; return this.muted; }
  noiseBurst(dur, freq, gainVal, type = 'lowpass') {
    if (!this.ensure() || this.muted) return;
    const t = this.ctx.currentTime;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const f = this.ctx.createBiquadFilter();
    f.type = type; f.frequency.value = freq;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gainVal, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f); f.connect(g); g.connect(this.master);
    src.start(t); src.stop(t + dur);
  }
  tone(freq0, freq1, dur, gainVal, type = 'sine') {
    if (!this.ensure() || this.muted) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, freq1), t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gainVal, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(this.master);
    o.start(t); o.stop(t + dur);
  }
  thud(strength = 0.6) {
    this.noiseBurst(0.12, 300, 0.5 * strength);
    this.tone(120, 45, 0.14, 0.5 * strength);
  }
  creak() {
    this.tone(180, 90, 0.35, 0.12, 'sawtooth');
  }
  snap() {
    this.noiseBurst(0.06, 2400, 0.35, 'highpass');
    this.tone(700, 180, 0.08, 0.2, 'square');
  }
  pop() {
    this.tone(520, 880, 0.07, 0.18, 'sine');
  }
  boom() {
    this.noiseBurst(0.5, 180, 0.9);
    this.tone(90, 28, 0.5, 0.8);
  }
  win() {
    [523, 659, 784].forEach((f, i) => {
      setTimeout(() => this.tone(f, f, 0.22, 0.25, 'triangle'), i * 110);
    });
  }
  // called from the world when a joint breaks or a hard impact lands
  onJointBreak(stress) {
    if (stress > 0.7) this.creak();
    else this.snap();
  }
}
