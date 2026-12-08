export class SoundFX {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.muted = false;
    this.volume = 0.45;
  }

  init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.volume;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setVolume(val) {
    this.volume = Math.max(0, Math.min(1, val));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setValueAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime);
    }
  }

  setMuted(m) {
    this.muted = !!m;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setValueAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime);
    }
  }

  tone(freq, dur, type = 'square', offset = 0, endFreq = null, gainAmt = 0.2) {
    this.init();
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t0 = this.ctx.currentTime + offset;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t0 + dur);
    g.gain.setValueAtTime(gainAmt, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  noise(dur = 0.14, gainAmt = 0.24) {
    this.init();
    if (!this.ctx || !this.masterGain || this.muted) return;
    const sr = this.ctx.sampleRate;
    const buf = this.ctx.createBuffer(1, Math.floor(sr * dur), sr);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 900;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gainAmt, this.ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    src.start();
  }

  playClick() { this.tone(740, 0.04, 'square', 0, 880, 0.12); }
  playConfirm() { this.tone(540, 0.055, 'square', 0, null, 0.14); this.tone(820, 0.075, 'square', 0.055, null, 0.14); }
  playCancel() { this.tone(400, 0.065, 'triangle', 0, 240, 0.14); }

  playHit(eff) {
    this.noise(0.14, 0.26);
    if (eff >= 2) {
      this.tone(480, 0.08, 'sawtooth', 0, 920, 0.2);
      this.tone(680, 0.11, 'square', 0.08, 1140, 0.2);
    } else if (eff < 1) {
      this.tone(210, 0.11, 'triangle', 0, 125, 0.16);
    } else {
      this.tone(300, 0.09, 'square', 0, 145, 0.18);
    }
  }

  playCrit() {
    this.tone(880, 0.06, 'square', 0, 1260, 0.2);
    this.tone(1180, 0.09, 'square', 0.06, 1560, 0.2);
  }

  playStat(up) {
    if (up) {
      this.tone(392, 0.065, 'triangle', 0, null, 0.17);
      this.tone(523, 0.065, 'triangle', 0.065, null, 0.17);
      this.tone(659, 0.11, 'triangle', 0.13, null, 0.17);
    } else {
      this.tone(523, 0.075, 'sawtooth', 0, null, 0.14);
      this.tone(349, 0.11, 'sawtooth', 0.075, null, 0.14);
    }
  }

  playHeal() {
    [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.085, 'sine', i * 0.06, null, 0.17));
  }

  playFaint() {
    this.tone(420, 0.12, 'sawtooth', 0, 260, 0.2);
    this.tone(260, 0.25, 'sawtooth', 0.12, 90, 0.2);
  }

  playShiny() {
    [987, 1318, 1567, 1975].forEach((f, i) => this.tone(f, 0.09, 'triangle', i * 0.055, null, 0.19));
  }

  playLevelUp() {
    [523, 587, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.1, 'square', i * 0.075, null, 0.17));
  }

  playVictory() {
    [523, 659, 784, 1046, 784, 1046].forEach((f, i) => this.tone(f, i === 5 ? 0.34 : 0.1, 'square', i * 0.105, null, 0.17));
  }

  playRouletteTick(pitch = 0) {
    this.tone(620 + (pitch % 4) * 55, 0.03, 'square', 0, 480, 0.09);
  }

  playJackpot() {
    [523, 659, 784, 1046, 1318, 1567, 2093].forEach((f, i) => {
      this.tone(f, i === 6 ? 0.38 : 0.09, 'square', i * 0.07, null, 0.18);
    });
  }

  playStreak() {
    [440, 554, 659, 880].forEach((f, i) => this.tone(f, 0.09, 'triangle', i * 0.065, null, 0.16));
  }

  playTypewriterTick(step = 0) {
    const freq = 520 + (step % 3) * 48;
    this.tone(freq, 0.022, 'square', 0, null, 0.045);
  }

  playSceneTransition(kind = 'fade') {
    if (kind === 'flash') {
      this.tone(440, 0.09, 'triangle', 0, 880, 0.14);
      this.tone(880, 0.14, 'sine', 0.06, 1320, 0.12);
    } else if (kind === 'wipe') {
      this.tone(330, 0.07, 'triangle', 0, 587, 0.11);
    } else {
      this.tone(293, 0.1, 'sine', 0, 392, 0.09);
    }
  }

  playImpactFlash() {
    this.noise(0.12, 0.18);
    this.tone(220, 0.1, 'sawtooth', 0, 110, 0.16);
    this.tone(523, 0.14, 'square', 0.04, 784, 0.15);
  }

  playCinemaTheme(mood = 'adventure') {
    const motifs = {
      oak: [392, 493, 587, 784, 659],
      adventure: [392, 440, 523, 659, 784],
      rival: [330, 392, 349, 493, 523],
      winter: [659, 587, 523, 659, 784, 1046],
      twist: [293, 311, 277, 261, 220],
      boss: [220, 261, 246, 330, 440],
      victory: [523, 659, 784, 1046, 1318]
    };
    const notes = motifs[mood] || motifs.adventure;
    const wave = mood === 'boss' || mood === 'twist' ? 'sawtooth' : (mood === 'winter' ? 'sine' : 'triangle');
    notes.forEach((f, i) => {
      const isLast = i === notes.length - 1;
      this.tone(f, isLast ? 0.34 : 0.13, wave, i * 0.11, null, 0.11);
    });
  }
}
