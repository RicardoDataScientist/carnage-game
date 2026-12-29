(function () {
  window.CarnageGame = window.CarnageGame || {};

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.musicPlaying = false;
      this.musicTimer = null;
      this.step = 0;
      this.bossMode = false;
      this.orbCombo = 0;
      this.lastOrbTime = 0;
    }

    init() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) {
          this.ctx = new AudioCtx();
        }
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    }

    setMuted(muted) {
      this.muted = muted;
      if (muted) {
        this.stopMusic();
      }
    }

    toggleMute() {
      this.muted = !this.muted;
      if (this.muted) {
        this.stopMusic();
      } else {
        this.init();
      }
      return this.muted;
    }

    _playTone(opts) {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime + (opts.delay || 0);
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = opts.type || 'triangle';
      osc.frequency.setValueAtTime(opts.freqStart || 440, now);
      if (opts.freqEnd) {
        osc.frequency.exponentialRampToValueAtTime(
          Math.max(20, opts.freqEnd),
          now + (opts.duration || 0.15)
        );
      }

      const vol = opts.volume ?? 0.14;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(vol, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + (opts.duration || 0.15));

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + (opts.duration || 0.15) + 0.02);
    }

    _playNoise(duration = 0.12, volume = 0.08, highpass = 600, delay = 0) {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime + delay;
      const sampleCount = Math.max(1, Math.floor(this.ctx.sampleRate * duration));
      const buffer = this.ctx.createBuffer(1, sampleCount, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < sampleCount; i++) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / sampleCount);
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.setValueAtTime(highpass, now);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(volume, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      src.start(now);
    }

    jump() {
      this.init();
      this._playTone({ type: 'triangle', freqStart: 250, freqEnd: 560, duration: 0.14, volume: 0.14 });
    }

    doubleJump() {
      this.init();
      this._playTone({ type: 'sine', freqStart: 390, freqEnd: 820, duration: 0.16, volume: 0.14 });
      this._playTone({ type: 'triangle', freqStart: 520, freqEnd: 940, duration: 0.12, volume: 0.09, delay: 0.04 });
    }

    bounce() {
      this.init();
      this._playTone({ type: 'sine', freqStart: 190, freqEnd: 690, duration: 0.22, volume: 0.18 });
      this._playTone({ type: 'triangle', freqStart: 300, freqEnd: 880, duration: 0.18, volume: 0.1, delay: 0.04 });
    }

    whip() {
      this.init();
      this._playNoise(0.11, 0.11, 1200);
      this._playTone({ type: 'sawtooth', freqStart: 620, freqEnd: 180, duration: 0.11, volume: 0.09 });
    }

    grapple() {
      this.init();
      this._playNoise(0.08, 0.09, 1800);
      this._playTone({ type: 'sine', freqStart: 500, freqEnd: 1150, duration: 0.12, volume: 0.12 });
    }

    orb() {
      this.init();
      const now = performance.now();
      if (now - this.lastOrbTime < 900) {
        this.orbCombo = Math.min(8, this.orbCombo + 1);
      } else {
        this.orbCombo = 0;
      }
      this.lastOrbTime = now;
      const base = 520 * Math.pow(1.065, this.orbCombo);
      this._playTone({ type: 'sine', freqStart: base, freqEnd: base * 1.35, duration: 0.11, volume: 0.11 });
    }

    star() {
      this.init();
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((n, idx) => {
        this._playTone({ type: 'triangle', freqStart: n, freqEnd: n * 1.04, duration: 0.18, volume: 0.15, delay: idx * 0.065 });
      });
    }

    heal() {
      this.init();
      this._playTone({ type: 'sine', freqStart: 440, freqEnd: 660, duration: 0.14, volume: 0.13 });
      this._playTone({ type: 'sine', freqStart: 660, freqEnd: 880, duration: 0.18, volume: 0.13, delay: 0.08 });
    }

    giantPowerUp() {
      this.init();
      // Classic joyous ascending superhero growth fanfare!
      const notes = [261.63, 329.63, 392.0, 523.25, 659.25, 783.99, 1046.5];
      notes.forEach((f, i) => {
        this._playTone({
          type: 'triangle',
          freqStart: f,
          freqEnd: f * 1.06,
          duration: 0.15,
          volume: 0.16,
          delay: i * 0.055
        });
      });
    }

    giantShrink() {
      this.init();
      [620, 480, 350, 240].forEach((f, i) => {
        this._playTone({
          type: 'sine',
          freqStart: f,
          freqEnd: f * 0.85,
          duration: 0.12,
          volume: 0.12,
          delay: i * 0.06
        });
      });
    }

    bonk() {
      this.init();
      this._playNoise(0.09, 0.12, 400);
      this._playTone({ type: 'square', freqStart: 280, freqEnd: 110, duration: 0.13, volume: 0.12 });
      this._playTone({ type: 'triangle', freqStart: 520, freqEnd: 740, duration: 0.09, volume: 0.09, delay: 0.04 });
    }

    crateBreak() {
      this.init();
      this._playNoise(0.14, 0.14, 500);
      this._playTone({ type: 'square', freqStart: 220, freqEnd: 95, duration: 0.12, volume: 0.1 });
    }

    hurt() {
      this.init();
      this._playTone({ type: 'sawtooth', freqStart: 260, freqEnd: 110, duration: 0.24, volume: 0.14 });
      this._playTone({ type: 'triangle', freqStart: 190, freqEnd: 90, duration: 0.2, volume: 0.12, delay: 0.06 });
    }

    checkpoint() {
      this.init();
      [440, 554.37, 659.25, 880].forEach((f, i) => {
        this._playTone({ type: 'triangle', freqStart: f, freqEnd: f, duration: 0.16, volume: 0.13, delay: i * 0.06 });
      });
    }

    superActivate() {
      this.init();
      [261.63, 329.63, 392.0, 523.25, 659.25, 783.99].forEach((f, i) => {
        this._playTone({ type: 'sawtooth', freqStart: f, freqEnd: f * 1.12, duration: 0.18, volume: 0.1, delay: i * 0.04 });
      });
      this._playNoise(0.25, 0.12, 900, 0.05);
    }

    bossHit() {
      this.init();
      this._playNoise(0.12, 0.14, 700);
      this._playTone({ type: 'square', freqStart: 360, freqEnd: 140, duration: 0.16, volume: 0.14 });
      this._playTone({ type: 'triangle', freqStart: 700, freqEnd: 920, duration: 0.12, volume: 0.1, delay: 0.05 });
    }

    dinoRoar() {
      this.init();
      this._playTone({ type: 'sawtooth', freqStart: 165, freqEnd: 72, duration: 0.36, volume: 0.15 });
      this._playTone({ type: 'square', freqStart: 120, freqEnd: 58, duration: 0.32, volume: 0.1, delay: 0.04 });
      this._playNoise(0.28, 0.12, 320, 0.02);
    }

    fireBreath() {
      this.init();
      this._playNoise(0.24, 0.13, 950);
      this._playTone({ type: 'sawtooth', freqStart: 280, freqEnd: 120, duration: 0.22, volume: 0.09 });
    }

    tendrilStorm() {
      this.init();
      // Visceral multi-whip symbiote tendril explosion sound!
      this._playNoise(0.32, 0.16, 850);
      [540, 420, 680, 310].forEach((f, i) => {
        this._playTone({
          type: 'sawtooth',
          freqStart: f,
          freqEnd: f * 0.35,
          duration: 0.22,
          volume: 0.11,
          delay: i * 0.045
        });
      });
    }

    webShot() {
      this.init();
      // Classic snappy "THWIP!" wrist web-shooter blast
      this._playNoise(0.085, 0.16, 2600);
      this._playTone({ type: 'triangle', freqStart: 780, freqEnd: 1480, duration: 0.09, volume: 0.12 });
      this._playTone({ type: 'sine', freqStart: 420, freqEnd: 210, duration: 0.07, volume: 0.09, delay: 0.02 });
    }

    webTrap() {
      this.init();
      // Sticky symbiote webbing splat + elastic bind snap
      this._playNoise(0.11, 0.14, 1100);
      this._playTone({ type: 'triangle', freqStart: 320, freqEnd: 640, duration: 0.11, volume: 0.12 });
      this._playTone({ type: 'sine', freqStart: 520, freqEnd: 780, duration: 0.09, volume: 0.1, delay: 0.05 });
    }

    trexWebLocked() {
      this.init();
      // Satisfying 5/5 full lockdown wrap + triumphant chime!
      this._playNoise(0.16, 0.16, 1400);
      [392.0, 523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        this._playTone({
          type: 'triangle',
          freqStart: f,
          freqEnd: f * 1.03,
          duration: 0.16,
          volume: 0.14,
          delay: i * 0.045
        });
      });
    }

    megaExplosion() {
      this.init();
      // Deep Hollywood Kaiju Mecha Explosion: sub-bass shockwave + triple fireball crackle + cyan EMP!
      this._playTone({ type: 'sine', freqStart: 130, freqEnd: 28, duration: 0.65, volume: 0.24 });
      this._playTone({ type: 'sawtooth', freqStart: 95, freqEnd: 24, duration: 0.55, volume: 0.16, delay: 0.04 });
      this._playNoise(0.55, 0.22, 180, 0.0);
      this._playNoise(0.42, 0.18, 420, 0.14);
      this._playNoise(0.38, 0.15, 780, 0.28);
      // Electric cyan reactor discharge + victory sparkle
      this._playTone({ type: 'triangle', freqStart: 880, freqEnd: 220, duration: 0.32, volume: 0.12, delay: 0.08 });
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        this._playTone({ type: 'triangle', freqStart: f, freqEnd: f * 1.02, duration: 0.22, volume: 0.12, delay: 0.36 + i * 0.07 });
      });
    }

    mechaTransform() {
      this.init();
      // Robotic power-up transformation chime + hydraulic lock-in!
      this._playNoise(0.14, 0.14, 1200);
      [220, 330, 440, 660, 880].forEach((f, i) => {
        this._playTone({
          type: 'sawtooth',
          freqStart: f,
          freqEnd: f * 1.08,
          duration: 0.12,
          volume: 0.11,
          delay: i * 0.045
        });
      });
    }

    machineGun() {
      this.init();
      // Punchy arcade gatling rapid-fire burst!
      this._playNoise(0.045, 0.12, 1900);
      this._playTone({ type: 'square', freqStart: 280, freqEnd: 95, duration: 0.05, volume: 0.11 });
    }

    flamethrower() {
      this.init();
      // Roaring continuous flamethrower whoosh
      this._playNoise(0.14, 0.13, 620);
      this._playTone({ type: 'sawtooth', freqStart: 185, freqEnd: 105, duration: 0.13, volume: 0.07 });
    }

    missileLaunch() {
      this.init();
      // Rocket thruster ignition whoosh + rising whistle!
      this._playNoise(0.24, 0.16, 1100);
      this._playTone({ type: 'sawtooth', freqStart: 260, freqEnd: 740, duration: 0.22, volume: 0.11 });
    }

    missileExplode() {
      this.init();
      // Deep punchy comic rocket BOOM!
      this._playTone({ type: 'sine', freqStart: 145, freqEnd: 34, duration: 0.36, volume: 0.22 });
      this._playNoise(0.32, 0.2, 260);
      this._playNoise(0.2, 0.14, 720, 0.06);
    }

    carHit() {
      this.init();
      // Metallic crunch + glass clink!
      this._playNoise(0.11, 0.16, 1300);
      this._playTone({ type: 'square', freqStart: 195, freqEnd: 78, duration: 0.12, volume: 0.13 });
      this._playTone({ type: 'triangle', freqStart: 1120, freqEnd: 760, duration: 0.07, volume: 0.08, delay: 0.02 });
    }

    kamehameha() {
      this.init();
      // Iconic anime charge-up whine -> MASSIVE quad blue laser beam roar!
      this._playTone({ type: 'sine', freqStart: 240, freqEnd: 1320, duration: 0.26, volume: 0.16 });
      this._playTone({ type: 'triangle', freqStart: 360, freqEnd: 1760, duration: 0.26, volume: 0.12, delay: 0.02 });
      // Beam eruption & sustained energy hum
      this._playTone({ type: 'sawtooth', freqStart: 110, freqEnd: 68, duration: 1.4, volume: 0.18, delay: 0.24 });
      this._playTone({ type: 'sine', freqStart: 440, freqEnd: 520, duration: 1.25, volume: 0.14, delay: 0.24 });
      this._playTone({ type: 'triangle', freqStart: 880, freqEnd: 660, duration: 1.15, volume: 0.11, delay: 0.28 });
      this._playNoise(1.3, 0.16, 1600, 0.24);
    }

    superDoubleReady() {
      this.init();
      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
        this._playTone({
          type: 'triangle',
          freqStart: f,
          freqEnd: f * 1.06,
          duration: 0.16,
          volume: 0.13,
          delay: i * 0.045
        });
      });
    }

    bigExplosionCutin() {
      this.init();
      // Dramatic anime time-freeze bass drop + rising orbital charge whine!
      this._playTone({ type: 'sine', freqStart: 180, freqEnd: 32, duration: 0.55, volume: 0.26 });
      this._playNoise(0.22, 0.18, 2200, 0.0);
      [220, 330, 440, 660, 880, 1320].forEach((f, i) => {
        this._playTone({
          type: 'sawtooth',
          freqStart: f,
          freqEnd: f * 1.25,
          duration: 0.28,
          volume: 0.1,
          delay: 0.18 + i * 0.14
        });
      });
    }

    orbitalLaserDrop() {
      this.init();
      // Massive heaven-piercing sky laser pillar impact + roaring energy surge!
      this._playTone({ type: 'sawtooth', freqStart: 920, freqEnd: 72, duration: 0.9, volume: 0.22 });
      this._playTone({ type: 'sine', freqStart: 120, freqEnd: 28, duration: 1.1, volume: 0.28 });
      this._playNoise(1.15, 0.24, 900, 0.0);
      this._playNoise(0.95, 0.2, 240, 0.15);
    }

    bigExplosionBoom() {
      this.init();
      // Colossal skyscraper-shattering seismic explosion + crumbling rubble + victory chord!
      this._playTone({ type: 'sine', freqStart: 110, freqEnd: 22, duration: 1.15, volume: 0.3 });
      this._playTone({ type: 'sawtooth', freqStart: 85, freqEnd: 20, duration: 0.95, volume: 0.2, delay: 0.05 });
      this._playNoise(0.85, 0.26, 160, 0.0);
      this._playNoise(0.75, 0.22, 420, 0.18);
      this._playNoise(0.65, 0.18, 920, 0.34);
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        this._playTone({ type: 'triangle', freqStart: f, freqEnd: f * 1.03, duration: 0.28, volume: 0.14, delay: 0.55 + i * 0.07 });
      });
    }

    iceFreeze() {
      this.init();
      // Crystalline sub-zero freeze snap + frosty chimes!
      this._playNoise(0.16, 0.16, 3600);
      [1567.98, 1318.5, 1046.5, 2093.0].forEach((f, i) => {
        this._playTone({
          type: 'sine',
          freqStart: f,
          freqEnd: f * 0.96,
          duration: 0.22,
          volume: 0.12,
          delay: i * 0.035
        });
      });
    }

    iceShatter() {
      this.init();
      // Crisp shattering ice crystals breaking free!
      this._playNoise(0.14, 0.18, 2800);
      [1760, 1396.9, 1174.66, 987.77].forEach((f, i) => {
        this._playTone({
          type: 'triangle',
          freqStart: f,
          freqEnd: f * 0.65,
          duration: 0.11,
          volume: 0.11,
          delay: i * 0.025
        });
      });
    }

    wolfHowl() {
      this.init();
      // Dramatic Kaiju Ice Wolf howl!
      this._playTone({ type: 'sawtooth', freqStart: 220, freqEnd: 520, duration: 0.34, volume: 0.11 });
      this._playTone({ type: 'triangle', freqStart: 520, freqEnd: 310, duration: 0.38, volume: 0.12, delay: 0.28 });
    }

    lavaSpit() {
      this.init();
      // Bubbling molten magma launch whoosh!
      this._playNoise(0.18, 0.15, 480);
      this._playTone({ type: 'sawtooth', freqStart: 140, freqEnd: 340, duration: 0.16, volume: 0.12 });
      this._playTone({ type: 'sine', freqStart: 320, freqEnd: 150, duration: 0.14, volume: 0.11, delay: 0.08 });
    }

    lavaPartBreak() {
      this.init();
      // Colossal volcanic boulder cracking & tumbling off the Lava Kaiju!
      this._playTone({ type: 'sine', freqStart: 135, freqEnd: 30, duration: 0.58, volume: 0.25 });
      this._playTone({ type: 'sawtooth', freqStart: 185, freqEnd: 48, duration: 0.44, volume: 0.16, delay: 0.03 });
      this._playNoise(0.45, 0.22, 220, 0.0);
      this._playNoise(0.32, 0.18, 920, 0.1);
      [392.0, 523.25, 659.25].forEach((f, i) => {
        this._playTone({ type: 'triangle', freqStart: f, freqEnd: f * 1.05, duration: 0.18, volume: 0.12, delay: 0.18 + i * 0.055 });
      });
    }

    volcanoRoar() {
      this.init();
      // Deep rumbling volcanic Kaiju roar!
      this._playTone({ type: 'sawtooth', freqStart: 115, freqEnd: 46, duration: 0.46, volume: 0.18 });
      this._playTone({ type: 'square', freqStart: 88, freqEnd: 40, duration: 0.42, volume: 0.12, delay: 0.04 });
      this._playNoise(0.36, 0.16, 240, 0.02);
    }

    victory() {
      this.init();
      const melody = [523.25, 659.25, 783.99, 659.25, 1046.5];
      const times = [0, 0.11, 0.22, 0.34, 0.45];
      melody.forEach((f, i) => {
        this._playTone({
          type: 'triangle',
          freqStart: f,
          freqEnd: f * 1.01,
          duration: i === melody.length - 1 ? 0.48 : 0.15,
          volume: 0.16,
          delay: times[i]
        });
      });
    }

    startMusic(isBoss = false) {
      this.bossMode = isBoss;
      if (this.muted) return;
      this.init();
      if (this.musicPlaying) return;
      this.musicPlaying = true;
      this.step = 0;

      // Playful upbeat superhero cartoon synth groove
      const normalLead = [
        392, 0, 440, 493.88, 523.25, 0, 493.88, 440,
        392, 0, 329.63, 392, 440, 0, 392, 0,
        523.25, 0, 587.33, 659.25, 587.33, 0, 523.25, 493.88,
        440, 493.88, 523.25, 0, 392, 0, 0, 0
      ];
      const normalBass = [
        130.81, 0, 130.81, 0, 164.81, 0, 196.0, 0,
        146.83, 0, 146.83, 0, 196.0, 0, 146.83, 0,
        174.61, 0, 174.61, 0, 196.0, 0, 196.0, 0,
        130.81, 0, 164.81, 0, 196.0, 0, 130.81, 0
      ];

      const bossLead = [
        440, 440, 523.25, 0, 587.33, 523.25, 493.88, 0,
        440, 0, 392, 440, 523.25, 0, 493.88, 440,
        659.25, 0, 587.33, 523.25, 587.33, 0, 523.25, 493.88,
        440, 523.25, 659.25, 0, 587.33, 0, 440, 0
      ];
      const bossBass = [
        110, 110, 0, 110, 130.81, 0, 146.83, 0,
        110, 110, 0, 110, 164.81, 0, 146.83, 0,
        130.81, 130.81, 0, 130.81, 146.83, 0, 164.81, 0,
        110, 0, 130.81, 0, 146.83, 0, 164.81, 0
      ];

      this.musicTimer = setInterval(() => {
        if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
        const lead = this.bossMode ? bossLead : normalLead;
        const bass = this.bossMode ? bossBass : normalBass;
        const idx = this.step % lead.length;

        if (lead[idx] > 0) {
          this._playTone({
            type: this.bossMode ? 'square' : 'triangle',
            freqStart: lead[idx],
            freqEnd: lead[idx],
            duration: 0.12,
            volume: this.bossMode ? 0.032 : 0.042
          });
        }
        if (bass[idx] > 0) {
          this._playTone({
            type: 'sine',
            freqStart: bass[idx],
            freqEnd: bass[idx] * 0.98,
            duration: 0.14,
            volume: 0.05
          });
        }
        if (idx % 4 === 2) {
          this._playNoise(0.035, 0.02, 2600);
        }
        this.step++;
      }, 150);
    }

    stopMusic() {
      this.musicPlaying = false;
      if (this.musicTimer) {
        clearInterval(this.musicTimer);
        this.musicTimer = null;
      }
    }
  }

  window.CarnageGame.SoundEngine = SoundEngine;
})();
