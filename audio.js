// Synthesized Web Audio sound effects & cheerful Middle Eastern / Nativity chiptune music
class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.musicTimer = null;
    this.musicMode = 'none';
    this.step = 0;
  }

  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.muted) {
      this.stopMusic();
    } else if (this.lastMode) {
      this.playMusic(this.lastMode);
    }
    return this.muted;
  }

  tone(freq, dur, type = 'triangle', vol = 0.09, slideTo = null, delay = 0) {
    if (this.muted) return;
    this.ensure();
    if (!this.ctx) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), now + dur);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  noise(dur, vol = 0.06, delay = 0) {
    if (this.muted) return;
    this.ensure();
    if (!this.ctx) return;
    const now = this.ctx.currentTime + delay;
    const sampleRate = this.ctx.sampleRate;
    const len = Math.max(1, Math.floor(sampleRate * dur));
    const buffer = this.ctx.createBuffer(1, len, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(900, now);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(now);
  }

  sfxJump() {
    this.tone(240, 0.14, 'triangle', 0.11, 520);
  }

  sfxStomp() {
    this.tone(360, 0.08, 'square', 0.07, 160);
    this.tone(540, 0.12, 'triangle', 0.09, 780, 0.04);
  }

  sfxAttack(kind) {
    if (kind === 'gold') {
      this.tone(740, 0.11, 'triangle', 0.09, 1080);
      this.tone(980, 0.09, 'sine', 0.06, 620, 0.03);
    } else if (kind === 'incense') {
      this.noise(0.14, 0.055);
      this.tone(420, 0.16, 'sine', 0.07, 680);
    } else {
      this.tone(580, 0.1, 'sawtooth', 0.05, 920);
      this.tone(860, 0.08, 'triangle', 0.06, 460, 0.04);
    }
  }

  sfxSpecial() {
    const notes = [523, 659, 784, 1046, 1318];
    notes.forEach((n, i) => this.tone(n, 0.2, 'triangle', 0.08, n * 1.04, i * 0.05));
  }

  sfxCoin() {
    this.tone(880, 0.08, 'sine', 0.085, 988);
    this.tone(1318, 0.16, 'sine', 0.085, 1360, 0.06);
  }

  sfxWater() {
    this.tone(360, 0.08, 'sine', 0.08, 620);
    this.tone(520, 0.11, 'sine', 0.08, 860, 0.05);
    this.tone(740, 0.14, 'sine', 0.06, 1120, 0.1);
  }

  sfxFountain() {
    const arp = [523, 659, 784, 988, 1046, 1318, 1568];
    arp.forEach((n, i) => this.tone(n, 0.24, 'sine', 0.075, n * 1.01, i * 0.065));
  }

  sfxPowerUp() {
    const arp = [392, 523, 659, 784, 1046];
    arp.forEach((n, i) => this.tone(n, 0.16, 'triangle', 0.08, n * 1.02, i * 0.055));
  }

  sfxHurt() {
    this.tone(240, 0.18, 'sawtooth', 0.085, 110);
    this.noise(0.14, 0.05);
  }

  sfxEnemyHit() {
    this.tone(280, 0.09, 'square', 0.06, 140);
  }

  sfxBlockBump() {
    this.tone(190, 0.07, 'square', 0.07, 290);
  }

  sfxBreak() {
    this.noise(0.15, 0.07);
    this.tone(180, 0.12, 'sawtooth', 0.05, 80);
  }

  sfxVictory() {
    const melody = [
      [523, 0.22], [587, 0.16], [523, 0.22], [440, 0.36],
      [659, 0.22], [784, 0.26], [659, 0.22], [523, 0.42],
      [784, 0.24], [880, 0.24], [784, 0.24], [659, 0.32],
      [587, 0.24], [659, 0.24], [523, 0.55],
    ];
    let t = 0;
    for (const [f, d] of melody) {
      this.tone(f, d * 0.92, 'triangle', 0.09, null, t);
      this.tone(f * 0.5, d * 0.9, 'sine', 0.045, null, t);
      t += d;
    }
  }

  sfxGameOver() {
    const notes = [440, 392, 349, 294, 247];
    notes.forEach((f, i) => this.tone(f, 0.28, 'triangle', 0.08, f * 0.96, i * 0.18));
  }

  stopMusic() {
    if (this.musicTimer) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    this.musicMode = 'none';
  }

  playMusic(mode) {
    this.lastMode = mode;
    if (this.muted || this.musicMode === mode) return;
    this.stopMusic();
    this.musicMode = mode;
    this.step = 0;

    // Phrygian dominant inspired bright desert melodies (D Eb F# G A Bb C)
    const patterns = {
      desert: {
        tempo: 185,
        lead: [587, 0, 622, 740, 784, 0, 740, 622, 587, 0, 740, 880, 784, 740, 622, 0],
        bass: [147, 0, 220, 0, 147, 0, 220, 0, 156, 0, 233, 0, 147, 0, 185, 0],
      },
      canyon: {
        tempo: 170,
        lead: [622, 740, 784, 0, 880, 784, 740, 622, 587, 622, 740, 0, 932, 880, 784, 0],
        bass: [147, 147, 220, 0, 156, 156, 233, 0, 147, 0, 220, 0, 165, 0, 220, 0],
      },
      war: {
        tempo: 155,
        lead: [440, 440, 466, 554, 587, 0, 554, 466, 440, 554, 587, 659, 587, 466, 440, 0],
        bass: [110, 0, 110, 165, 110, 0, 110, 175, 117, 0, 147, 0, 110, 0, 165, 0],
      },
      night: {
        tempo: 180,
        lead: [523, 0, 659, 784, 880, 0, 784, 659, 587, 0, 659, 784, 659, 587, 523, 0],
        bass: [131, 0, 196, 0, 175, 0, 262, 0, 147, 0, 220, 0, 196, 0, 131, 0],
      },
      nativity: {
        tempo: 260,
        // Gentle Silent Night inspired motif
        lead: [392, 440, 392, 330, 0, 392, 440, 392, 330, 0, 587, 587, 494, 0, 523, 523, 392, 0],
        bass: [131, 0, 196, 0, 131, 0, 196, 0, 147, 0, 196, 0, 131, 0, 196, 0, 131, 0],
      },
    };

    const p = patterns[mode] || patterns.desert;
    this.musicTimer = setInterval(() => {
      if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
      const i = this.step % p.lead.length;
      const n = p.lead[i];
      const b = p.bass[i % p.bass.length];
      if (n > 0) this.tone(n, (p.tempo / 1000) * 0.85, mode === 'nativity' ? 'sine' : 'triangle', 0.032);
      if (b > 0) this.tone(b, (p.tempo / 1000) * 0.9, 'sine', 0.028);
      if (mode === 'war' && i % 2 === 0) this.noise(0.05, 0.015);
      this.step++;
    }, p.tempo);
  }
}

window.Sound = new SoundEngine();
