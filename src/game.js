import * as THREE from "three";

import {
  LEVELS,
  ENDINGS,
  DEFAULT_SETTINGS,
  newProgress
} from "./content.js";

import {
  HospitalWorld,
  position,
  gridPosition
} from "./world.js";

import { Controls } from "./controls.js";

import { HorrorAudio } from "./audio.js";

import { spawnMonsters } from "./monsters.js";

const $ = id => document.getElementById(id);

const V = THREE.Vector3;

const clamp = (n, a, b) => Math.max(a, Math.min(b, n));

const SAVE_KEY = "blackwood-nightmare-save-v1";

const SETTINGS_KEY = "blackwood-nightmare-settings-v1";

const ENDINGS_KEY = "blackwood-nightmare-endings-v1";

function readStorage(key, fallback) {
  try {
    const value = localStorage.getItem(key);

    return value ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
}

function writeStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));

    return true;
  } catch {
    return false;
  }
}

export class NightmareGame {
  constructor() {
    this.settings = {
      ...DEFAULT_SETTINGS,

      ...readStorage(SETTINGS_KEY, {})
    };

    this.progress = newProgress();

    this.endings = readStorage(ENDINGS_KEY, []);

    this.checkpoint = readStorage(SAVE_KEY, null);

    this.scene = new THREE.Scene();

    this.camera = new THREE.PerspectiveCamera(
      72,
      1,
      0.045,
      75
    );

    this.camera.rotation.order = "YXZ";

    this.scene.add(this.camera);

    this.renderer = new THREE.WebGLRenderer({
      antialias: false,

      powerPreference: "high-performance",

      alpha: false
    });

    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.renderer.toneMapping =
      THREE.ACESFilmicToneMapping;

    this.renderer.toneMappingExposure = 1.16;

    this.renderer.shadowMap.type =
      THREE.PCFSoftShadowMap;

    $("viewport").appendChild(this.renderer.domElement);

    this.world = null;

    this.monsters = [];

    this.audio = new HorrorAudio(this.settings);

    this.state = "loading";

    this.time = 0;
    this.menuTime = 0;

    this.shake = 0;
    this.damageOverlay = 0;

    this.noticeTimer = 0;
    this.warningTimer = 0;
    this.subtitleTimer = 0;

    this.eventTimer = 23;

    this.stepTimer = 0;
    this.walkTime = 0;

    this.interaction = null;

    this.uiActions = new Map();

    this.actionCounter = 0;

    this.hudTime = 0;
    this.renderTime = 0;

    this.lastFrame = performance.now();

    this.checkpointMessage = "";

    this.player = this.createPlayer();

    this.flashlight = new THREE.SpotLight(
      0xe2ead4,
      48,
      19,
      Math.PI / 5.5,
      0.64,
      1.55
    );

    this.flashlight.position.set(0.12, -0.1, 0.015);

    this.flashlight.target.position.set(
      0, -0.07, -1
    );

    this.camera.add(this.flashlight);

    this.camera.add(this.flashlight.target);

    this.flashlight.shadow.mapSize.set(512, 512);

    this.flashlight.shadow.normalBias = 0.025;

    this.flashlight.shadow.camera.near = 0.1;

    this.flashlight.shadow.camera.far = 20;

    this.controls = new Controls(
      this.settings,

      {
        pause: () => this.pause(),

        inventory: () => this.inventory(),

        interact: () => this.interact(),

        flashlight: () => this.toggleLight()
      }
    );

    this.resize();

    window.addEventListener(
      "resize",
      () => this.resize()
    );

    document.addEventListener("visibilitychange", () => {
      if (document.hidden && this.state === "playing") {
        this.pause();
      }

      this.lastFrame = performance.now();
    });

    $("page").addEventListener("click", event => {
      const button = event.target.closest(
        "button[data-action]"
      );

      if (!button || button.disabled) return;

      const action = this.uiActions.get(
        button.dataset.action
      );

      if (!action) return;

      this.audio.start();
      this.audio.ui();

      action();
    });
  }

  createPlayer() {
    return {
      pos: position(10, 17),

      yaw: 0,
      pitch: 0,

      height: 1.63,

      stamina: 100,

      light: true,

      crouching: false,

      noise: 0,

      invulnerability: 0,

      exhausted: false
    };
  }

  resize() {
    const width = innerWidth;
    const height = innerHeight;

    const quality = this.settings.quality;

    const cap = quality === "low"
      ? 0.95
      : quality === "medium" ? 1.3 : 1.75;

    this.renderer.setPixelRatio(
      Math.min(window.devicePixelRatio || 1, cap)
    );

    this.renderer.setSize(width, height);

    this.camera.aspect = width / height;

    this.camera.fov = height > width ? 78 : 72;

    this.camera.updateProjectionMatrix();

    this.renderer.shadowMap.enabled =
      quality === "high";

    this.flashlight.castShadow =
      quality === "high";
  }

  loading(value, message) {
    $("loading").classList.remove("hidden");

    $("loading-fill").style.width = `${value}%`;

    $("loading-text").textContent = message;
  }

  async initialize() {
    this.loading(25, "Preparing hospital geometry...");

    await new Promise(requestAnimationFrame);

    this.world = new HospitalWorld(
      this.scene,
      0,
      this.progress,
      this.settings
    );

    this.loading(66, "Preparing the lighting system...");

    this.camera.position.set(0, 1.56, 9);

    this.flashlight.visible = true;

    this.renderer.render(this.scene, this.camera);

    await new Promise(requestAnimationFrame);

    this.loading(94, "Checking saved progress...");

    await new Promise(requestAnimationFrame);

    this.loading(100, "Blackwood Medical Center");

    this.menu();

    $("loading").classList.add("hidden");

    requestAnimationFrame(time => this.frame(time));
  }

  button(label, action, className = "", disabled = false) {
    const id = String(++this.actionCounter);

    this.uiActions.set(id, action);

    return `
      <button
        data-action="${id}"
        class="${className}"
        ${disabled ? "disabled" : ""}
      >
        ${label}
      </button>
    `;
  }

  beginPage() {
    this.uiActions.clear();
  }

  showPage(html, state = "menu") {
    this.state = state;

    this.controls.setEnabled(false);

    this.audio.setActive(false);

    $("screen").classList.remove("hidden");

    $("hud").classList.add("hidden");

    $("page").innerHTML = html;

    $("screen").scrollTop = 0;
  }

  menu() {
    this.beginPage();

    const saved = this.checkpoint;

    this.showPage(`
      <div class="overline">BLACKWOOD MEDICAL CENTER</div>

      <h1>NIGHTMARE</h1>

      <div class="subtitle">THE FORGOTTEN FLOOR</div>

      <div class="card">
        <p>
          The hospital closed 27 years ago.<br>
          Someone is still making their rounds.
        </p>
      </div>

      <div class="stack">
        ${this.button(
          "NEW GAME",
          () => this.confirmNewGame(),
          "primary"
        )}

        ${this.button(
          "CONTINUE",
          () => this.continueGame(),
          "",
          !saved
        )}

        ${this.button(
          "SETTINGS",
          () => this.settingsMenu(false)
        )}

        ${this.button(
          "HOW TO SURVIVE",
          () => this.help()
        )}

        ${this.button(
          `ENDINGS • ${this.endings.length}/3`,
          () => this.endingGallery()
        )}

        ${this.button(
          "CREDITS",
          () => this.credits()
        )}
      </div>

      <p class="small">
        ${saved
          ? `Checkpoint: ${LEVELS[saved.progress.level].name}`
          : "No saved checkpoint."}
      </p>

      <p class="small">
        Headphones recommended.<br>
        Contains darkness, sudden sounds and frightening imagery.
      </p>

      <div class="overline">CREATED BY ZIHAD</div>
    `);
  }

  confirmNewGame() {
    this.beginPage();

    this.showPage(`
      <div class="overline">27 YEARS AFTER CLOSURE</div>

      <h2>Blackwood Medical Center</h2>

      <p>
        You wake beneath a cracked fluorescent light.
        Your last memory is of a road that should not exist.
      </p>

      <p>
        The reception desk is covered in dust.
        A telephone rings somewhere behind the walls.
      </p>

      <p>
        Find a way out. Recover the missing records.
        Do not let the hospital hear you.
      </p>

      ${this.checkpoint
        ? `<p class="small">
            Starting a new game replaces your current checkpoint.
           </p>`
        : ""}

      <div class="stack">
        ${this.button(
          "WAKE UP",
          () => this.newGame(),
          "primary"
        )}

        ${this.button(
          "RETURN",
          () => this.menu()
        )}
      </div>
    `);
  }

  async newGame() {
    this.progress = newProgress();

    this.player = this.createPlayer();

    await this.loadLevel(0);

    this.checkpointSave();

    this.notify(
      "Find the reception records. Open BAG for the floor map.",
      5
    );
  }

  async continueGame() {
    if (!this.checkpoint) {
      this.menu();

      return;
    }

    this.progress = JSON.parse(
      JSON.stringify(this.checkpoint.progress)
    );

    this.player = this.createPlayer();

    await this.loadLevel(
      this.progress.level,
      this.checkpoint
    );

    this.notify("Checkpoint restored.", 2.5);
  }

  async loadLevel(level, checkpoint = null) {
    this.state = "loading";

    this.controls.setEnabled(false);

    this.audio.setActive(false);

    $("screen").classList.add("hidden");
    $("hud").classList.add("hidden");

    this.loading(12, "Entering " + LEVELS[level].name);

    await new Promise(requestAnimationFrame);

    this.monsters.length = 0;

    if (this.world) {
      this.world.dispose();
    }

    this.progress.level = level;

    this.loading(35, "Generating the floor layout...");

    this.world = new HospitalWorld(
      this.scene,
      level,
      this.progress,
      this.settings
    );

    await new Promise(requestAnimationFrame);

    this.loading(62, "Restoring hospital equipment...");

    this.player.pos.copy(position(10, 17));

    this.player.yaw = 0;
    this.player.pitch = 0;

    this.player.stamina = 100;

    this.player.height = 1.63;

    this.player.noise = 0;

    this.player.invulnerability = 3;

    this.player.exhausted = false;

    this.player.light = this.progress.battery > 0;

    this.controls.crouching = false;

    if (checkpoint) {
      this.player.pos.fromArray(checkpoint.position);

      this.player.yaw = checkpoint.yaw || 0;

      this.player.pitch = checkpoint.pitch || 0;

      if (
        this.world.blocked(
          this.player.pos.x,
          this.player.pos.z
        )
      ) {
        this.player.pos.copy(position(10, 17));
      }
    }

    this.monsters = spawnMonsters(
      this.world,
      this
    );

    this.interaction = null;

    this.warningTimer = 0;
    this.subtitleTimer = 0;

    this.shake = 0;
    this.damageOverlay = 0;

    this.eventTimer = 13 + Math.random() * 18;

    this.updateCamera(0, false);

    this.loading(90, "Listening for movement...");

    this.renderer.render(this.scene, this.camera);

    await new Promise(requestAnimationFrame);

    this.loading(100, LEVELS[level].name);

    $("loading").classList.add("hidden");

    this.resume();

    if (level === 4) {
      this.notify(
        "Containment failure. Find the three red relays.",
        5
      );
    }
  }

  checkpointSave() {
    const snapshot = {
      progress: JSON.parse(
        JSON.stringify(this.progress)
      ),

      position: this.player.pos.toArray(),

      yaw: this.player.yaw,

      pitch: this.player.pitch
    };

    this.checkpoint = snapshot;

    const stored = writeStorage(SAVE_KEY, snapshot);

    this.checkpointMessage = stored
      ? "Checkpoint saved."
      : "Checkpoint retained in memory. Browser storage unavailable.";

    return stored;
  }

  resume() {
    this.state = "playing";

    this.audio.start();

    this.audio.setActive(true);

    this.controls.setEnabled(true);

    $("screen").classList.add("hidden");

    $("hud").classList.remove("hidden");

    this.lastFrame = performance.now();

    this.updateHUD();

    this.refreshControls();
  }

  pause() {
    if (this.state !== "playing") return;

    this.pauseMenu();
  }

  pauseMenu() {
    this.beginPage();

    this.showPage(`
      <div class="overline">
        ${LEVELS[this.progress.level].name}
      </div>

      <h2>Paused</h2>

      <div class="card">
        <p>${this.objective()}</p>

        <p class="small">
          Collected evidence: ${this.progress.evidence.length}/5
          <br>
          Survival time: ${this.formattedTime()}
        </p>
      </div>

      <div class="stack">
        ${this.button(
          "RESUME",
          () => this.resume(),
          "primary"
        )}

        ${this.button(
          "INVENTORY",
          () => this.inventory()
        )}

        ${this.button(
          "FLOOR MAP",
          () => this.mapMenu()
        )}

        ${this.button(
          "SETTINGS",
          () => this.settingsMenu(true)
        )}

        ${this.button(
          "RESTART CHECKPOINT",
          () => this.continueGame()
        )}

        ${this.button(
          "RETURN TO MAIN MENU",
          () => this.menu(),
          "danger"
        )}
      </div>

      <p class="small">
        Checkpoints are created when entering a floor,
        unlocking a main gate and activating containment relays.
      </p>
    `, "paused");
  }

  settingsMenu(paused) {
    this.beginPage();

    const s = this.settings;

    this.showPage(`
      <div class="overline">SYSTEM CONFIGURATION</div>

      <h2>Settings</h2>

      <div class="card">

        <label>
          Graphics quality
          <select id="setting-quality">
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
          </select>
        </label>

        <label>
          Audio volume
          <input
            id="setting-volume"
            type="range"
            min="0"
            max="1"
            step="0.05"
            value="${s.volume}">
        </label>

        <label>
          Mute sound
          <input
            id="setting-muted"
            type="checkbox"
            ${s.muted ? "checked" : ""}>
        </label>

        <label>
          Camera sensitivity
          <input
            id="setting-sensitivity"
            type="range"
            min="0.3"
            max="2.5"
            step="0.1"
            value="${s.sensitivity}">
        </label>

        <label>
          Button size
          <input
            id="setting-size"
            type="range"
            min="50"
            max="72"
            step="2"
            value="${s.buttonSize}">
        </label>

        <label>
          Control opacity
          <input
            id="setting-opacity"
            type="range"
            min="0.35"
            max="1"
            step="0.05"
            value="${s.opacity}">
        </label>

        <label>
          Toggle sprint
          <input
            id="setting-sprint"
            type="checkbox"
            ${s.toggleSprint ? "checked" : ""}>
        </label>

        <label>
          Invert vertical camera
          <input
            id="setting-invert"
            type="checkbox"
            ${s.invertY ? "checked" : ""}>
        </label>

        <label>
          Vibration
          <input
            id="setting-vibration"
            type="checkbox"
            ${s.vibration ? "checked" : ""}>
        </label>

        <label>
          Reduce flashing and shake
          <input
            id="setting-effects"
            type="checkbox"
            ${s.reducedEffects ? "checked" : ""}>
        </label>

      </div>

      <div class="stack">

        ${this.button(
          "SAVE SETTINGS",

          () => {
            s.quality = $("setting-quality").value;

            s.volume = Number($("setting-volume").value);

            s.muted = $("setting-muted").checked;

            s.sensitivity = Number(
              $("setting-sensitivity").value
            );

            s.buttonSize = Number(
              $("setting-size").value
            );

            s.opacity = Number(
              $("setting-opacity").value
            );

            s.toggleSprint = $("setting-sprint").checked;

            s.invertY = $("setting-invert").checked;

            s.vibration = $("setting-vibration").checked;

            s.reducedEffects = $("setting-effects").checked;

            writeStorage(SETTINGS_KEY, s);

            this.controls.applySettings();

            this.audio.applySettings();

            this.resize();

            if (paused) this.pauseMenu();
            else this.menu();
          },

          "primary"
        )}

        ${this.button(
          "BACK",
          () => paused ? this.pauseMenu() : this.menu()
        )}

      </div>

      <p class="small">
        Shadow and resolution changes apply immediately.
        Environment light budgets refresh when loading a floor.
      </p>
    `, paused ? "paused" : "menu");

    $("setting-quality").value = s.quality;
  }

  help() {
    this.beginPage();

    this.showPage(`
      <div class="overline">SURVIVAL GUIDE</div>

      <h2>How to survive</h2>

      <div class="card">
        <h3>Movement</h3>
        <p>
          Drag the left joystick to move.
          Drag anywhere on the open screen to look around.
          Hold RUN to sprint. Tap LOW to crouch.
        </p>
      </div>

      <div class="card">
        <h3>Interaction</h3>
        <p>
          Approach doors, keys and documents.
          Face them and tap USE when the prompt appears.
        </p>
      </div>

      <div class="card">
        <h3>Inventory</h3>
        <p>
          Tap BAG to read records, examine the map,
          replace flashlight batteries and heal injuries.
        </p>
      </div>

      <div class="card">
        <h3>Monsters</h3>
        <p>
          The Stalker moves slowly while observed.
          The Nurse follows footsteps.
          The Experiment telegraphs heavy attacks.
        </p>

        <p>
          Walk quietly. Break line of sight.
          Do not waste stamina in empty corridors.
        </p>
      </div>

      <div class="card">
        <h3>Progression</h3>

        <p>
          Each floor has a key, instructions and a locked gate.
          Your map marks important locations.
          Hidden evidence can change the ending.
        </p>
      </div>

      <div class="stack">
        ${this.button(
          "RETURN",
          () => this.menu(),
          "primary"
        )}
      </div>
    `);
  }

  credits() {
    this.beginPage();

    this.showPage(`
      <div class="overline">BLACKWOOD MEDICAL CENTER</div>

      <h2>Nightmare</h2>

      <div class="subtitle">THE FORGOTTEN FLOOR</div>

      <div class="card">
        <h3>CREATED BY ZIHAD</h3>

        <p>
          Original fictional hospital and campaign.<br>
          Procedural geometry and sound design.<br>
          Three.js WebGL rendering.<br>
          Web Audio API.
        </p>
      </div>

      <p class="small">
        All characters, organizations and events in
        this game are fictional.
      </p>

      <div class="stack">
        ${this.button("RETURN", () => this.menu())}
      </div>
    `);
  }

  endingGallery() {
    this.beginPage();

    this.showPage(`
      <h2>Discovered endings</h2>

      ${Object.entries(ENDINGS).map(([id, ending]) => `
        <div class="card">
          <h3>
            ${this.endings.includes(id)
              ? ending.title
              : "UNDISCOVERED ENDING"}
          </h3>

          <p>
            ${this.endings.includes(id)
              ? ending.body
              : "Your discoveries and final decision determine this outcome."}
          </p>
        </div>
      `).join("")}

      <div class="stack">
        ${this.button("RETURN", () => this.menu())}
      </div>
    `);
  }

  inventory() {
    this.beginPage();

    const p = this.progress;

    this.showPage(`
      <div class="overline">PERSONAL INVENTORY</div>

      <h2>Inventory</h2>

      <div class="card">
        <p>
          Health: ${Math.ceil(p.health)}/100<br>

          Flashlight: ${Math.ceil(p.battery)}%<br>

          Replacement batteries: ${p.batteries}<br>

          Medical supplies: ${p.medical}
        </p>

        <div class="stack">

          ${this.button(
            "REPLACE BATTERY",

            () => {
              if (p.batteries <= 0 || p.battery >= 99) return;

              p.batteries--;

              p.battery = 100;

              this.player.light = true;

              this.audio.click();

              this.inventory();
            },

            "",

            p.batteries <= 0 || p.battery >= 99
          )}

          ${this.button(
            "USE MEDICAL SUPPLIES",

            () => {
              if (p.medical <= 0 || p.health >= 100) return;

              p.medical--;

              p.health = Math.min(100, p.health + 42);

              this.audio.pickup();

              this.inventory();
            },

            "",

            p.medical <= 0 || p.health >= 100
          )}

        </div>
      </div>

      <div class="card">
        <h3>Keys</h3>

        ${p.keys.length
          ? p.keys.map(i => `<p>✓ ${LEVELS[i].key}</p>`).join("")
          : "<p>No keys collected.</p>"}
      </div>

      <div class="stack">

        ${this.button(
          "FLOOR MAP",
          () => this.mapMenu()
        )}

        ${this.button(
          `DOCUMENTS • ${p.documents.length}/5`,
          () => this.journal("document")
        )}

        ${this.button(
          `SECURITY INSTRUCTIONS • ${p.clues.length}/5`,
          () => this.journal("clue")
        )}

        ${this.button(
          `RECORDINGS • ${p.recordings.length}/5`,
          () => this.journal("recording")
        )}

        ${this.button(
          `EVIDENCE • ${p.evidence.length}/5`,
          () => this.journal("evidence")
        )}

        ${this.button(
          "RETURN TO GAME",
          () => this.resume(),
          "primary"
        )}

      </div>
    `, "inventory");
  }

  journal(type) {
    const collection = {
      document: this.progress.documents,
      recording: this.progress.recordings,
      clue: this.progress.clues,
      evidence: this.progress.evidence
    }[type];

    this.beginPage();

    this.showPage(`
      <div class="overline">ARCHIVE</div>

      <h2>${type.toUpperCase()}</h2>

      ${collection.length === 0
        ? "<p>No entries discovered.</p>"
        : ""}

      <div class="stack">
        ${collection.map(index => this.button(
          LEVELS[index].name,

          () => this.readRecord(
            type,
            index,
            () => this.journal(type)
          )
        )).join("")}

        ${this.button(
          "BACK TO INVENTORY",
          () => this.inventory()
        )}
      </div>
    `, "inventory");
  }

  readRecord(type, index, back = () => this.resume()) {
    this.beginPage();

    const level = LEVELS[index];

    const content = {
      clue: level.clue,
      document: level.document,
      recording: level.recording,
      evidence: level.hidden
    }[type];

    if (type === "recording") {
      this.audio.recording();
    }

    this.showPage(`
      <div class="overline">
        ${level.name} • ${type}
      </div>

      <h2>
        ${type === "recording"
          ? "Recovered recording"
          : "Recovered record"}
      </h2>

      <div class="${type === "recording" ? "card" : "paper"}">
        <p>${content}</p>
      </div>

      <div class="stack">
        ${type === "recording"
          ? this.button(
              "PLAY RECORDING",

              () => this.playTranscript(content)
            )
          : ""}

        ${this.button(
          "CLOSE",
          back,
          "primary"
        )}
      </div>
    `, "reading");
  }

  playTranscript(text) {
    this.audio.recording();

    if (
      !this.settings.muted &&
      "speechSynthesis" in window &&
      "SpeechSynthesisUtterance" in window
    ) {
      window.speechSynthesis.cancel();

      const speech = new SpeechSynthesisUtterance(text);

      speech.rate = 0.83;
      speech.pitch = 0.74;
      speech.volume = this.settings.volume;

      window.speechSynthesis.speak(speech);
    } else {
      this.notify(
        "Recording transcript displayed.",
        2
      );
    }
  }

  mapMenu() {
    this.beginPage();

    const c = gridPosition(this.player.pos);

    this.showPage(`
      <div class="overline">
        BLACKWOOD • FLOOR ${this.progress.level + 1}
      </div>

      <h2>Floor plan</h2>

      <p>${LEVELS[this.progress.level].name}</p>

      <div class="map">${this.world.map(this.player.pos)}</div>

      <div class="card">
        <p class="small">
          @ — You • + — Door<br>
          K — Key • C — Security instructions<br>
          D — Document • T — Tape recording<br>
          B — Battery • M — Medical supplies<br>
          R — Containment relay • E — Exit<br>
          ? — Unexplained location
        </p>

        <p class="small">
          Position: ${c.x}, ${c.z}
        </p>

        <p>${this.objective()}</p>
      </div>

      <div class="stack">
        ${this.button(
          "RETURN TO GAME",
          () => this.resume(),
          "primary"
        )}

        ${this.button(
          "INVENTORY",
          () => this.inventory()
        )}
      </div>
    `, "inventory");
  }

  objective() {
    const p = this.progress;

    const level = p.level;

    if (!p.keys.includes(level)) {
      return `Find ${LEVELS[level].key}. Check the southwest room.`;
    }

    if (!p.clues.includes(level)) {
      return "Find the security instructions in the western room.";
    }

    if (!p.gates.includes(level)) {
      return "Unlock the security gate in the central northern corridor.";
    }

    if (level === 4 && p.relays.length < 3) {
      return `Activate containment relays: ${p.relays.length}/3. Check your map.`;
    }

    return LEVELS[level].exit + " — northeast chamber.";
  }

  findInteraction() {
    let best = null;

    let bestScore = Infinity;

    const player = this.player;

    const forward = new V(
      -Math.sin(player.yaw),
      0,
      -Math.cos(player.yaw)
    );

    const candidates = [
      ...this.world.items.filter(item => !item.taken),

      ...this.world.doors
    ];

    for (const item of candidates) {
      if (item.id === "gate" && item.passable) continue;

      const diff = item.position.clone()
        .sub(player.pos);

      diff.y = 0;

      const distance = diff.length();

      if (distance > 2.45) continue;

      const facing = distance < 0.001
        ? 1
        : diff.normalize().dot(forward);

      if (facing < 0.32 && distance > 0.78) continue;

      if (
        !item.hinge &&
        !this.world.lineClear(player.pos, item.position)
      ) {
        continue;
      }

      const score = distance + (1 - facing) * 0.86;

      if (score < bestScore) {
        best = item;
        bestScore = score;
      }
    }

    return best;
  }

  interact() {
    if (this.state !== "playing") return;

    const item = this.findInteraction();

    if (!item) {
      this.notify("Nothing within reach.", 1.3);

      return;
    }

    const p = this.progress;
    const level = p.level;

    if (item.hinge) {
      if (item.id === "gate" && item.locked) {
        if (!p.keys.includes(level)) {
          this.notify("Locked. Find the floor key.");

          return;
        }

        if (!p.clues.includes(level)) {
          this.notify("Find the security instructions first.");

          return;
        }

        this.keypad();

        return;
      }

      if (item.id === "secret") {
        if (!p.secrets.includes(level)) {
          p.secrets.push(level);

          this.notify("A concealed archive has been discovered.");
        }
      }

      if (item.id === "gate") {
        item.target = 1;
      } else {
        this.world.toggleDoor(item);
      }

      this.audio.door();

      playerNoise(this.player, 0.86);

      return;
    }

    if (item.type === "exit") {
      if (!p.gates.includes(level)) {
        this.notify("The main security gate is still locked.");

        return;
      }

      if (level === 4) {
        if (p.relays.length < 3) {
          this.notify(
            `Containment incomplete: ${p.relays.length}/3 relays.`
          );

          return;
        }

        this.finalChoice();

        return;
      }

      this.nextFloor();

      return;
    }

    if (item.type === "relay") {
      if (!p.gates.includes(level)) {
        this.notify("Unlock the containment gate first.");

        return;
      }

      if (!p.relays.includes(item.relay)) {
        p.relays.push(item.relay);
      }

      this.world.removeItem(item);

      p.collected.push(item.id);

      this.audio.relay();

      this.shake = 0.1;

      this.notify(
        `Containment relay ${p.relays.length}/3 activated.`,
        3
      );

      this.checkpointSave();

      if (p.relays.length === 3) {
        this.notify(
          "Containment restored. Reach the emergency hatch.",
          5
        );
      }

      return;
    }

    if (item.type === "key") {
      if (!p.keys.includes(level)) p.keys.push(level);
    }

    if (item.type === "battery") {
      p.batteries++;
    }

    if (item.type === "medical") {
      p.medical++;
    }

    if (item.type === "document") {
      if (!p.documents.includes(level)) {
        p.documents.push(level);
      }
    }

    if (item.type === "clue") {
      if (!p.clues.includes(level)) {
        p.clues.push(level);
      }
    }

    if (item.type === "recording") {
      if (!p.recordings.includes(level)) {
        p.recordings.push(level);
      }
    }

    if (item.type === "evidence") {
      if (!p.evidence.includes(level)) {
        p.evidence.push(level);
      }
    }

    this.world.removeItem(item);

    if (!p.collected.includes(item.id)) {
      p.collected.push(item.id);
    }

    this.audio.pickup();

    this.notify(`Collected: ${item.name}`);

    if (
      ["document", "clue", "recording", "evidence"]
        .includes(item.type)
    ) {
      this.readRecord(item.type, level);
    }
  }

  keypad() {
    this.beginPage();

    let entered = "";

    const data = LEVELS[this.progress.level];

    const update = () => {
      $("code-value").textContent =
        entered.padEnd(4, "–");
    };

    const press = digit => {
      if (entered.length < 4) {
        entered += String(digit);

        update();
      }
    };

    const submit = () => {
      if (entered !== data.code) {
        entered = "";

        update();

        $("keypad-message").textContent =
          "ACCESS DENIED";

        this.audio.tone(
          125, 0.4, 0.15, 71, "square"
        );

        return;
      }

      const level = this.progress.level;

      if (!this.progress.gates.includes(level)) {
        this.progress.gates.push(level);
      }

      const door = this.world.doors.find(
        d => d.id === "gate"
      );

      door.locked = false;
      door.target = 1;

      this.audio.relay();
      this.audio.door();

      this.checkpointSave();

      this.resume();

      this.notify(
        `Access granted. ${this.checkpointMessage}`,
        3
      );

      if (level === 4) {
        this.warn(
          "SUBJECT 62 IS FREE",
          3
        );
      }
    };

    this.showPage(`
      <div class="overline">BLACKWOOD SECURITY SYSTEM</div>

      <h2>${data.puzzle}</h2>

      <div class="card">
        <p>${data.clue}</p>
      </div>

      <div id="code-value" class="code-display">––––</div>

      <div class="keypad">

        ${[1,2,3,4,5,6,7,8,9].map(n =>
          this.button(String(n), () => press(n))
        ).join("")}

        ${this.button("CLR", () => {
          entered = "";
          update();
        })}

        ${this.button("0", () => press(0))}

        ${this.button("OK", submit, "primary")}

      </div>

      <p id="keypad-message">
        Enter the four-digit access sequence.
      </p>

      <div class="stack">
        ${this.button(
          "STEP AWAY",
          () => this.resume()
        )}
      </div>
    `, "puzzle");
  }

  nextFloor() {
    const current = this.progress.level;

    const next = current + 1;

    this.beginPage();

    this.showPage(`
      <div class="overline">FLOOR CLEARED</div>

      <h2>${LEVELS[current].name}</h2>

      <div class="card">
        <p>
          Documents:
          ${this.progress.documents.includes(current)
            ? "Recovered"
            : "Missing"}
          <br>

          Audio log:
          ${this.progress.recordings.includes(current)
            ? "Recovered"
            : "Missing"}
          <br>

          Hidden evidence:
          ${this.progress.evidence.includes(current)
            ? "Recovered"
            : "Missing"}
        </p>
      </div>

      <p>
        The service elevator is operational.
        Once you descend, you cannot return to this floor.
      </p>

      <div class="stack">
        ${this.button(
          "DESCEND TO " + LEVELS[next].name.toUpperCase(),

          async () => {
            this.progress.health = Math.min(
              100,
              this.progress.health + 18
            );

            this.progress.battery = Math.max(
              24,
              this.progress.battery
            );

            await this.loadLevel(next);

            this.checkpointSave();

            this.notify(
              `${LEVELS[next].name}. Checkpoint saved.`,
              4
            );
          },

          "primary"
        )}

        ${this.button(
          "EXPLORE THIS FLOOR",
          () => this.resume()
        )}
      </div>
    `, "transition");
  }

  finalChoice() {
    this.beginPage();

    const completeEvidence =
      this.progress.evidence.length === 5;

    const completeRecordings =
      this.progress.recordings.length === 5;

    this.showPage(`
      <div class="overline">EMERGENCY EXIT</div>

      <h2>The final decision</h2>

      <div class="card">
        <p>
          The exit hatch is unlocked.
          Beside it, an emergency transmitter waits.
        </p>

        <p>
          The laboratory is shaking.
          You have one decision left.
        </p>

        <p class="small">
          Evidence: ${this.progress.evidence.length}/5
          <br>
          Recordings: ${this.progress.recordings.length}/5
        </p>
      </div>

      <div class="stack">

        ${this.button(
          "ESCAPE ALONE",
          () => this.finish("escape"),
          "primary"
        )}

        ${this.button(
          completeEvidence
            ? "TRANSMIT THE COMPLETE ARCHIVE AND ESCAPE"
            : "ARCHIVE INCOMPLETE — NEED 5 EVIDENCE FILES",

          () => this.finish("revelation"),

          "",

          !completeEvidence
        )}

        ${this.button(
          completeRecordings
            ? "SEAL THE HOSPITAL FROM INSIDE"
            : "PROCEDURE UNKNOWN — NEED 5 RECORDINGS",

          () => this.finish("containment"),

          "danger",

          !completeRecordings
        )}

        ${this.button(
          "RETURN TO BASEMENT",
          () => this.resume()
        )}

      </div>
    `, "decision");
  }

  finish(id) {
    const ending = ENDINGS[id];

    this.progress.ending = id;

    if (!this.endings.includes(id)) {
      this.endings.push(id);

      writeStorage(ENDINGS_KEY, this.endings);
    }

    this.beginPage();

    this.audio.tone(130, 3, 0.11, 65);

    this.showPage(`
      <div class="overline">CAMPAIGN COMPLETE</div>

      <h2>${ending.title}</h2>

      <div class="card">
        <p style="white-space:pre-wrap">${ending.body}</p>
      </div>

      <div class="card">
        <h3>Survival report</h3>

        <p>
          Time: ${this.formattedTime()}<br>
          Deaths: ${this.progress.deaths}<br>
          Documents: ${this.progress.documents.length}/5<br>
          Recordings: ${this.progress.recordings.length}/5<br>
          Evidence: ${this.progress.evidence.length}/5<br>
          Endings discovered: ${this.endings.length}/3
        </p>
      </div>

      <div class="stack">
        ${this.button(
          "RETURN TO MAIN MENU",
          () => this.menu(),
          "primary"
        )}

        ${this.button(
          "REVISIT FINAL CHECKPOINT",
          () => this.continueGame()
        )}
      </div>

      <div class="overline">CREATED BY ZIHAD</div>
    `, "victory");
  }

  formattedTime() {
    const seconds = Math.floor(this.progress.seconds);

    return (
      Math.floor(seconds / 60) +
      ":" +
      String(seconds % 60).padStart(2, "0")
    );
  }

  toggleLight() {
    if (this.state !== "playing") return;

    if (this.progress.battery <= 0) {
      this.notify(
        "Battery empty. Replace it from the inventory."
      );

      return;
    }

    this.player.light = !this.player.light;

    this.audio.click();

    this.refreshControls();
  }

  refreshControls() {
    $("flashlight").classList.toggle(
      "active",
      this.player.light
    );

    this.controls.refresh();
  }

  vibrate(duration) {
    if (
      this.settings.vibration &&
      navigator.vibrate
    ) {
      try {
        navigator.vibrate(duration);
      } catch {}
    }
  }

  notify(text, duration = 2.6) {
    $("notice").textContent = text;

    this.noticeTimer = duration;
  }

  warn(text, duration = 1.5) {
    $("warning").textContent = text;

    this.warningTimer = duration;
  }

  subtitle(text, duration = 3.6) {
    $("subtitle").textContent = text;

    this.subtitleTimer = duration;
  }

  damage(amount) {
    if (
      this.state !== "playing" ||
      this.player.invulnerability > 0
    ) {
      return;
    }

    this.progress.health = Math.max(
      0,
      this.progress.health - amount
    );

    this.player.invulnerability = 1.55;

    this.damageOverlay = 0.9;

    this.shake = 0.13;

    this.vibrate(65);

    this.warn(
      `INJURED — ${Math.ceil(this.progress.health)} HP`,
      1.3
    );

    if (this.progress.health <= 0) {
      this.gameOver();
    }
  }

  gameOver() {
    this.progress.deaths++;

    if (this.checkpoint) {
      this.checkpoint.progress.deaths =
        this.progress.deaths;

      writeStorage(SAVE_KEY, this.checkpoint);
    }

    this.audio.tone(
      114,
      1.7,
      0.23,
      26,
      "triangle"
    );

    this.beginPage();

    this.showPage(`
      <div class="overline">BLACKWOOD MEDICAL CENTER</div>

      <h2 style="color:#c98276">You were not alone.</h2>

      <p>
        The lights disappear.
        Somewhere nearby, a hospital monitor begins to sound.
      </p>

      <div class="card">
        <p>
          Last location: ${LEVELS[this.progress.level].name}
          <br>
          Time survived: ${this.formattedTime()}
          <br>
          Deaths: ${this.progress.deaths}
        </p>
      </div>

      <div class="stack">
        ${this.button(
          "RETRY CHECKPOINT",
          () => this.continueGame(),
          "primary",
          !this.checkpoint
        )}

        ${this.button(
          "MAIN MENU",
          () => this.menu()
        )}
      </div>
    `, "dead");
  }

  updatePlayer(dt) {
    const p = this.player;

    const controls = this.controls;

    const look = controls.readLook();

    p.yaw += look.x;

    p.pitch = clamp(
      p.pitch + look.y,
      -1.32,
      1.32
    );

    p.crouching = controls.crouching;

    const magnitude = Math.hypot(
      controls.x,
      controls.z
    );

    const moving = magnitude > 0.08;

    if (p.stamina <= 1) p.exhausted = true;

    if (p.stamina >= 26) p.exhausted = false;

    const sprint =
      controls.running &&
      !p.crouching &&
      !p.exhausted &&
      moving;

    const speed = sprint
      ? 4.8
      : p.crouching ? 1.28 : 2.62;

    if (sprint) {
      p.stamina = Math.max(
        0,
        p.stamina - dt * 18
      );
    } else {
      p.stamina = Math.min(
        100,
        p.stamina + dt * (moving ? 9 : 14)
      );
    }

    const sin = Math.sin(p.yaw);
    const cos = Math.cos(p.yaw);

    const dx =
      (controls.x * cos + controls.z * sin) *
      speed * dt;

    const dz =
      (-controls.x * sin + controls.z * cos) *
      speed * dt;

    const before = p.pos.clone();

    this.world.move(
      p.pos,
      dx,
      dz
    );

    const actualMoving =
      before.distanceToSquared(p.pos) > 0.000001;

    p.noise = Math.max(
      0,
      p.noise - dt * 1.6
    );

    if (actualMoving) {
      p.noise = Math.max(
        p.noise,
        sprint ? 1 : p.crouching ? 0.13 : 0.47
      );

      this.walkTime += dt * speed * 3.6;

      this.stepTimer -= dt;

      if (this.stepTimer <= 0) {
        this.audio.footstep(
          sprint,
          p.crouching
        );

        this.stepTimer = sprint
          ? 0.29
          : p.crouching ? 0.69 : 0.48;
      }
    }

    if (p.light) {
      this.progress.battery = Math.max(
        0,
        this.progress.battery - dt * 0.34
      );

      if (this.progress.battery <= 0) {
        p.light = false;

        this.audio.click();

        this.notify(
          "Flashlight battery depleted. Open BAG.",
          3
        );

        this.refreshControls();
      }
    }

    p.invulnerability = Math.max(
      0,
      p.invulnerability - dt
    );

    this.updateCamera(dt, actualMoving);
  }

  updateCamera(dt, moving) {
    const p = this.player;

    const height = p.crouching ? 1.05 : 1.63;

    p.height +=
      (height - p.height) *
      (1 - Math.exp(-12 * dt));

    const bob =
      moving && !this.settings.reducedEffects
        ? Math.sin(this.walkTime) * 0.028
        : 0;

    const shake = this.settings.reducedEffects
      ? 0
      : this.shake;

    this.camera.position.copy(p.pos);

    this.camera.position.y = p.height + bob;

    this.camera.position.x +=
      (Math.random() - 0.5) * shake;

    this.camera.position.y +=
      (Math.random() - 0.5) * shake;

    this.camera.rotation.set(
      p.pitch,
      p.yaw,
      (Math.random() - 0.5) * shake * 0.16,
      "YXZ"
    );

    this.flashlight.visible =
      p.light && this.progress.battery > 0;

    const batteryFlicker =
      this.progress.battery < 12 &&
      !this.settings.reducedEffects &&
      Math.sin(this.time * 21) > 0.95;

    this.flashlight.intensity = batteryFlicker
      ? 7
      : 48;

    this.camera.updateMatrixWorld(true);

    this.shake = Math.max(
      0,
      this.shake - dt * 0.45
    );
  }

  environmentEvents(dt, nearest) {
    this.eventTimer -= dt;

    if (this.eventTimer > 0) return;

    this.eventTimer = 22 + Math.random() * 35;

    if (nearest < 5) return;

    const event = Math.floor(Math.random() * 4);

    if (event === 0) {
      this.audio.door();

      this.subtitle("[A door creaks somewhere nearby.]");
    }

    if (event === 1) {
      this.audio.noise(
        0.7,
        0.19,
        2700,
        Math.random() * 2 - 1
      );

      this.subtitle("[Something moves inside the ceiling.]");
    }

    if (event === 2) {
      this.audio.tone(
        660,
        1.35,
        0.065,
        640,
        "sine",
        -0.6
      );

      this.subtitle("[A distant telephone rings.]");
    }

    if (event === 3) {
      const door = this.world.doors.find(
        d =>
          d.id === "office" &&
          !d.passable &&
          d.position.distanceTo(this.player.pos) > 4
      );

      if (door) {
        door.target = 1;

        this.audio.door();

        if (!this.settings.reducedEffects) {
          this.shake = 0.05;
        }
      }
    }
  }

  updateHUD(dt = 0) {
    const p = this.progress;

    $("location").textContent =
      LEVELS[p.level].short;

    $("health-text").textContent =
      Math.ceil(p.health);

    $("health-fill").style.width =
      p.health + "%";

    $("stamina-fill").style.width =
      this.player.stamina + "%";

    $("battery-fill").style.width =
      p.battery + "%";

    $("battery-text").textContent =
      Math.ceil(p.battery) + "%";

    $("objective").textContent =
      this.objective();

    $("damage").style.opacity =
      this.damageOverlay;

    this.damageOverlay = Math.max(
      0,
      this.damageOverlay - dt * 1.75
    );

    this.noticeTimer -= dt;
    this.warningTimer -= dt;
    this.subtitleTimer -= dt;

    $("notice").style.opacity =
      this.noticeTimer > 0 ? 1 : 0;

    $("warning").style.opacity =
      this.warningTimer > 0 ? 1 : 0;

    $("subtitle").style.opacity =
      this.subtitleTimer > 0 ? 1 : 0;

    this.interaction = this.findInteraction();

    $("interact").classList.toggle(
      "available",
      !!this.interaction
    );

    $("interaction").textContent =
      this.interaction
        ? `[ USE ] ${this.interaction.name}`
        : "";

    const bossActive =
      p.level === 4 &&
      p.relays.length < 3;

    $("boss-status").classList.toggle(
      "hidden",
      !bossActive
    );

    $("boss-progress").textContent =
      `${p.relays.length} / 3 RELAYS`;

    if (!this.settings.reducedEffects) {
      $("static").style.opacity =
        Math.min(
          0.55,
          0.075 + this.damageOverlay * 0.35
        );

      $("viewport").style.transform =
        this.damageOverlay > 0.3
          ? `translateX(${Math.sin(this.time * 70) * 2}px)`
          : "";
    } else {
      $("static").style.opacity = 0;

      $("viewport").style.transform = "";
    }
  }

  update(dt) {
    this.time += dt;

    this.progress.seconds += dt;

    this.updatePlayer(dt);

    this.world.update(
      dt,
      this.time,
      this.player.pos
    );

    let nearest = Infinity;
    let chasing = false;

    for (const monster of this.monsters) {
      monster.update(dt);

      if (this.state !== "playing") return;

      if (!monster.visible) continue;

      const distance = monster.pos.distanceTo(
        this.player.pos
      );

      nearest = Math.min(nearest, distance);

      if (
        monster.state === "CHASE" ||
        monster.state === "ATTACK"
      ) {
        chasing = true;
      }
    }

    this.audio.update(
      dt,
      nearest,
      chasing,

      this.progress.level === 4 &&
      this.progress.gates.includes(4) &&
      this.progress.relays.length < 3,

      this.player.stamina
    );

    this.environmentEvents(dt, nearest);

    this.hudTime += dt;

    if (this.hudTime >= 0.055) {
      this.updateHUD(this.hudTime);

      this.hudTime = 0;
    }
  }

  frame(timestamp) {
    requestAnimationFrame(
      time => this.frame(time)
    );

    const elapsed =
      Math.max(0, (timestamp - this.lastFrame) / 1000);

    this.lastFrame = timestamp;

    const dt = Math.min(elapsed, 0.1);

    if (this.state === "playing") {
      // Small simulation steps for stable collision and AI.
      const steps = Math.max(
        1,
        Math.ceil(dt / 0.025)
      );

      for (let i = 0; i < steps; i++) {
        if (this.state !== "playing") break;

        this.update(dt / steps);
      }
    } else if (this.state === "menu" && this.world) {
      this.menuTime += dt;

      this.camera.position.set(
        Math.sin(this.menuTime * 0.14) * 0.36,
        1.62,
        9
      );

      this.camera.rotation.set(
        -0.045,
        Math.sin(this.menuTime * 0.12) * 0.17,
        0,
        "YXZ"
      );

      this.flashlight.visible = true;

      this.flashlight.intensity = 28;
    }

    if (this.state === "loading") return;

    const frameInterval =
      this.settings.quality === "low"
        ? 1000 / 30
        : 1000 / 60;

    if (timestamp - this.renderTime >= frameInterval - 2) {
      this.renderTime = timestamp;

      this.renderer.render(
        this.scene,
        this.camera
      );
    }
  }
}

function playerNoise(player, amount) {
  player.noise = Math.max(player.noise, amount);
}
