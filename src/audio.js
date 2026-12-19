export class HorrorAudio {
  constructor(settings) {
    this.settings = settings;

    this.ctx = null;
    this.master = null;

    this.buffer = null;
    this.ambient = null;

    this.heartTimer = 0;
    this.musicTimer = 0;
    this.breathTimer = 0;
    this.eventTimer = 7;

    this.active = false;
  }

  start() {
    try {
      if (!this.ctx) {
        const Context =
          window.AudioContext || window.webkitAudioContext;

        this.ctx = new Context();

        this.master = this.ctx.createGain();
        this.master.connect(this.ctx.destination);

        this.buffer = this.ctx.createBuffer(
          1,
          this.ctx.sampleRate * 3,
          this.ctx.sampleRate
        );

        const data = this.buffer.getChannelData(0);

        for (let i = 0; i < data.length; i++) {
          data[i] = Math.random() * 2 - 1;
        }

        this.createAmbience();
      }

      this.ctx.resume().catch(() => {});

      this.applySettings();
    } catch (error) {
      console.warn("Audio unavailable", error);
    }
  }

  applySettings() {
    if (!this.master) return;

    this.master.gain.value = this.settings.muted
      ? 0
      : this.settings.volume;
  }

  setActive(active) {
    this.active = active;

    if (this.ambient && this.ctx) {
      this.ambient.gain.setTargetAtTime(
        active ? 0.085 : 0,
        this.ctx.currentTime,
        0.18
      );
    }
  }

  output(node, pan = 0) {
    if (!this.ctx || !this.master) return;

    if (this.ctx.createStereoPanner) {
      const panner = this.ctx.createStereoPanner();

      panner.pan.value = Math.max(-1, Math.min(1, pan));

      node.connect(panner);
      panner.connect(this.master);
    } else {
      node.connect(this.master);
    }
  }

  createAmbience() {
    const source = this.ctx.createBufferSource();

    source.buffer = this.buffer;
    source.loop = true;

    const filter = this.ctx.createBiquadFilter();

    filter.type = "lowpass";
    filter.frequency.value = 115;

    this.ambient = this.ctx.createGain();
    this.ambient.gain.value = 0;

    source.connect(filter);
    filter.connect(this.ambient);
    this.ambient.connect(this.master);

    source.start();
  }

  tone(
    frequency,
    duration,
    volume = 0.1,
    end = frequency,
    type = "sine",
    pan = 0,
    delay = 0
  ) {
    if (!this.ctx || this.settings.muted) return;

    const time = this.ctx.currentTime + delay;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = type;

    osc.frequency.setValueAtTime(
      Math.max(10, frequency),
      time
    );

    osc.frequency.exponentialRampToValueAtTime(
      Math.max(10, end),
      time + duration
    );

    gain.gain.setValueAtTime(0.0001, time);

    gain.gain.linearRampToValueAtTime(
      volume,
      time + 0.012
    );

    gain.gain.exponentialRampToValueAtTime(
      0.0001,
      time + duration
    );

    osc.connect(gain);

    this.output(gain, pan);

    osc.start(time);
    osc.stop(time + duration + 0.03);
  }

  noise(
    duration,
    volume,
    frequency,
    pan = 0,
    delay = 0
  ) {
    if (!this.ctx || this.settings.muted) return;

    const time = this.ctx.currentTime + delay;

    const source = this.ctx.createBufferSource();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    source.buffer = this.buffer;

    filter.type = "lowpass";
    filter.frequency.value = frequency;

    gain.gain.setValueAtTime(volume, time);

    gain.gain.exponentialRampToValueAtTime(
      0.0001,
      time + duration
    );

    source.connect(filter);
    filter.connect(gain);

    this.output(gain, pan);

    source.start(time, Math.random() * 0.45);
    source.stop(time + duration + 0.03);
  }

  ui() {
    this.tone(340, 0.075, 0.065, 190, "triangle");
  }

  click() {
    this.noise(0.075, 0.17, 2300);
    this.tone(520, 0.04, 0.07, 210);
  }

  pickup() {
    this.tone(390, 0.13, 0.07, 610, "triangle");
  }

  door() {
    this.noise(0.8, 0.15, 460);

    this.tone(155, 1.15, 0.075, 79, "sawtooth");
    this.tone(225, 0.83, 0.033, 118, "triangle");
  }

  footstep(running = false, crouching = false) {
    const volume = crouching ? 0.025 : running ? 0.17 : 0.095;

    this.noise(0.14, volume, 520);

    this.tone(
      running ? 83 : 68,
      0.1,
      volume * 0.65,
      38
    );
  }

  monster(type, distance, pan) {
    const attenuation = Math.max(
      0.06,
      1 - distance / 17
    );

    if (type === "nurse") {
      this.noise(
        0.48,
        attenuation * 0.28,
        1400,
        pan
      );

      this.tone(
        280,
        0.6,
        attenuation * 0.07,
        110,
        "triangle",
        pan
      );
    }

    if (type === "stalker") {
      this.tone(
        61,
        1.3,
        attenuation * 0.17,
        43,
        "sine",
        pan
      );
    }

    if (type === "boss") {
      this.tone(
        88,
        0.86,
        attenuation * 0.35,
        29,
        "sawtooth",
        pan
      );

      this.noise(
        0.56,
        attenuation * 0.44,
        260,
        pan
      );
    }
  }

  attack() {
    this.noise(0.36, 0.42, 900);

    this.tone(104, 0.35, 0.29, 29, "triangle");
  }

  relay() {
    this.noise(0.23, 0.25, 2900);

    this.tone(170, 0.38, 0.15, 64, "square");
  }

  scare() {
    this.noise(0.6, 0.4, 2600);

    this.tone(160, 0.6, 0.2, 57, "sawtooth");
  }

  recording() {
    this.noise(1.8, 0.14, 1700);

    for (let i = 0; i < 8; i++) {
      this.tone(
        115 + Math.random() * 75,
        0.19,
        0.035,
        93,
        "triangle",
        0,
        i * 0.21
      );
    }
  }

  update(dt, nearest, chasing, boss, stamina) {
    if (!this.active || !this.ctx) return;

    this.heartTimer -= dt;
    this.musicTimer -= dt;
    this.breathTimer -= dt;
    this.eventTimer -= dt;

    if (nearest < 10 && this.heartTimer <= 0) {
      const strength = Math.max(0.15, 1 - nearest / 11);

      this.tone(67, 0.17, strength * 0.24, 34);

      this.tone(
        55,
        0.14,
        strength * 0.16,
        32,
        "sine",
        0,
        0.17
      );

      this.heartTimer = 0.42 + nearest * 0.055;
    }

    if (stamina < 35 && this.breathTimer <= 0) {
      this.noise(0.55, 0.08, 840);

      this.breathTimer = 1.1;
    }

    if (this.musicTimer <= 0) {
      if (boss) {
        this.tone(43, 0.48, 0.13, 32, "triangle");

        this.tone(
          66,
          0.4,
          0.075,
          46,
          "triangle",
          0,
          0.32
        );

        this.musicTimer = 0.72;
      } else if (chasing) {
        this.tone(52, 0.55, 0.1, 39, "triangle");

        this.musicTimer = 0.58;
      } else {
        this.tone(38, 3.5, 0.04, 35);

        this.musicTimer = 4.2;
      }
    }

    if (this.eventTimer <= 0) {
      const pan = Math.random() * 2 - 1;

      this.noise(0.22, 0.09, 420, pan);

      this.noise(0.22, 0.065, 390, pan, 0.48);

      this.eventTimer = 10 + Math.random() * 21;
    }
  }
}
