const $ = id => document.getElementById(id);

export class Controls {
  constructor(settings, actions) {
    this.settings = settings;
    this.actions = actions;

    this.enabled = false;

    this.x = 0;
    this.z = 0;

    this.lookX = 0;
    this.lookY = 0;

    this.running = false;
    this.crouching = false;

    this.stickId = null;
    this.lookId = null;

    this.lastX = 0;
    this.lastY = 0;

    this.buttonPointers = new Map();

    this.setupJoystick();
    this.setupCamera();
    this.setupButtons();

    this.applySettings();

    window.addEventListener("blur", () => this.reset());

    document.addEventListener("visibilitychange", () => {
      if (document.hidden) this.reset();
    });
  }

  applySettings() {
    const css = document.documentElement.style;

    css.setProperty(
      "--control-size",
      `${this.settings.buttonSize}px`
    );

    css.setProperty(
      "--control-opacity",
      this.settings.opacity
    );
  }

  setupJoystick() {
    const joystick = $("joystick");

    const move = event => {
      const rect = joystick.getBoundingClientRect();

      let x = event.clientX - rect.left - rect.width / 2;
      let z = event.clientY - rect.top - rect.height / 2;

      const max = rect.width * 0.29;
      const length = Math.hypot(x, z);

      if (length > max) {
        x *= max / length;
        z *= max / length;
      }

      this.x = x / max;
      this.z = z / max;

      if (Math.hypot(this.x, this.z) < 0.10) {
        this.x = 0;
        this.z = 0;
      }

      $("knob").style.transform =
        `translate(${x}px, ${z}px)`;
    };

    joystick.addEventListener("pointerdown", event => {
      if (!this.enabled || this.stickId !== null) return;

      event.preventDefault();

      this.stickId = event.pointerId;

      joystick.setPointerCapture(event.pointerId);

      move(event);
    });

    joystick.addEventListener("pointermove", event => {
      if (event.pointerId === this.stickId) {
        move(event);
      }
    });

    const release = event => {
      if (event.pointerId !== this.stickId) return;

      this.stickId = null;

      this.x = 0;
      this.z = 0;

      $("knob").style.transform = "translate(0,0)";
    };

    for (const event of [
      "pointerup",
      "pointercancel",
      "lostpointercapture"
    ]) {
      joystick.addEventListener(event, release);
    }
  }

  setupCamera() {
    const surface = $("look-area");

    surface.addEventListener("pointerdown", event => {
      if (!this.enabled || this.lookId !== null) return;

      event.preventDefault();

      this.lookId = event.pointerId;

      this.lastX = event.clientX;
      this.lastY = event.clientY;

      surface.setPointerCapture(event.pointerId);
    });

    surface.addEventListener("pointermove", event => {
      if (!this.enabled || event.pointerId !== this.lookId) {
        return;
      }

      const dx = event.clientX - this.lastX;
      const dy = event.clientY - this.lastY;

      this.lastX = event.clientX;
      this.lastY = event.clientY;

      const scale = 0.0042 * this.settings.sensitivity;

      this.lookX -= dx * scale;

      this.lookY -= dy * scale *
        (this.settings.invertY ? -1 : 1);
    });

    const release = event => {
      if (event.pointerId === this.lookId) {
        this.lookId = null;
      }
    };

    for (const event of [
      "pointerup",
      "pointercancel",
      "lostpointercapture"
    ]) {
      surface.addEventListener(event, release);
    }
  }

  bind(id, down, up = null) {
    const element = $(id);

    element.addEventListener("pointerdown", event => {
      if (!this.enabled) return;

      event.preventDefault();
      event.stopPropagation();

      if (this.buttonPointers.has(id)) return;

      this.buttonPointers.set(id, event.pointerId);

      element.setPointerCapture(event.pointerId);

      down();
    });

    const release = event => {
      if (this.buttonPointers.get(id) !== event.pointerId) {
        return;
      }

      this.buttonPointers.delete(id);

      if (up) up();
    };

    for (const event of [
      "pointerup",
      "pointercancel",
      "lostpointercapture"
    ]) {
      element.addEventListener(event, release);
    }
  }

  setupButtons() {
    this.bind("pause", () => this.actions.pause());

    this.bind("inventory", () => this.actions.inventory());

    this.bind("interact", () => this.actions.interact());

    this.bind("flashlight", () => this.actions.flashlight());

    this.bind("crouch", () => {
      this.crouching = !this.crouching;

      if (this.crouching) this.running = false;

      this.refresh();
    });

    this.bind(
      "sprint",

      () => {
        this.running = this.settings.toggleSprint
          ? !this.running
          : true;

        if (this.running) this.crouching = false;

        this.refresh();
      },

      () => {
        if (!this.settings.toggleSprint) {
          this.running = false;
        }

        this.refresh();
      }
    );
  }

  refresh() {
    $("sprint").classList.toggle("active", this.running);

    $("crouch").classList.toggle(
      "active",
      this.crouching
    );
  }

  readLook() {
    const value = {
      x: this.lookX,
      y: this.lookY
    };

    this.lookX = 0;
    this.lookY = 0;

    return value;
  }

  reset() {
    this.x = 0;
    this.z = 0;

    this.lookX = 0;
    this.lookY = 0;

    this.stickId = null;
    this.lookId = null;

    this.running = false;

    this.buttonPointers.clear();

    $("knob").style.transform = "translate(0,0)";

    this.refresh();
  }

  setEnabled(enabled) {
    this.enabled = enabled;

    $("controls").classList.toggle("hidden", !enabled);

    if (!enabled) this.reset();
  }
}
