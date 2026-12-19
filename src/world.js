import * as THREE from "three";

import { LEVELS } from "./content.js";

export const CELL = 2.15;
export const SIZE = 21;

const V = THREE.Vector3;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

const cube = new THREE.BoxGeometry(1, 1, 1);

const cylinder = new THREE.CylinderGeometry(
  1, 1, 1, 10
);

const sphere = new THREE.SphereGeometry(
  1, 12, 8
);

function key(x, z) {
  return `${x},${z}`;
}

export function position(x, z, y = 0) {
  return new V(
    (x - 10) * CELL,
    y,
    (z - 10) * CELL
  );
}

export function gridPosition(pos) {
  return {
    x: Math.round(pos.x / CELL) + 10,
    z: Math.round(pos.z / CELL) + 10
  };
}

export class HospitalWorld {
  constructor(scene, level, progress, settings) {
    this.scene = scene;

    this.level = level;
    this.data = LEVELS[level];

    this.progress = progress;
    this.settings = settings;

    this.root = new THREE.Group();

    this.scene.add(this.root);

    this.materials = new Map();

    this.items = [];
    this.doors = [];
    this.lamps = [];
    this.colliders = [];

    this.blockedFurniture = new Set();

    this.grid = Array.from(
      { length: SIZE },
      () => Array(SIZE).fill(1)
    );

    this.revision = 0;

    this.buildLayout();
    this.buildEnvironment();
    this.placeObjects();
    this.placeFurniture();
  }

  material(color, roughness = 0.88) {
    const id = `${color}:${roughness}`;

    if (!this.materials.has(id)) {
      this.materials.set(
        id,

        new THREE.MeshStandardMaterial({
          color,
          roughness,
          metalness: 0.055
        })
      );
    }

    return this.materials.get(id);
  }

  basic(color) {
    const id = "basic-" + color;

    if (!this.materials.has(id)) {
      this.materials.set(
        id,
        new THREE.MeshBasicMaterial({ color })
      );
    }

    return this.materials.get(id);
  }

  mesh(
    parent,
    geometry,
    material,
    x, y, z,
    w, h, d
  ) {
    const object = new THREE.Mesh(
      geometry,
      material
    );

    object.position.set(x, y, z);
    object.scale.set(w, h, d);

    object.castShadow = true;
    object.receiveShadow = true;

    parent.add(object);

    return object;
  }

  box(parent, color, x, y, z, w, h, d) {
    return this.mesh(
      parent,
      cube,
      this.material(color),
      x, y, z,
      w, h, d
    );
  }

  ball(parent, color, x, y, z, w, h, d) {
    return this.mesh(
      parent,
      sphere,
      this.material(color),
      x, y, z,
      w, h, d
    );
  }

  tube(parent, color, x, y, z, radius, height) {
    return this.mesh(
      parent,
      cylinder,
      this.material(color),
      x, y, z,
      radius, height, radius
    );
  }

  carve(x, z) {
    if (x < 1 || x >= SIZE - 1) return;
    if (z < 1 || z >= SIZE - 1) return;

    this.grid[z][x] = 0;
  }

  room(cx, cz, radius = 2) {
    for (let z = cz - radius; z <= cz + radius; z++) {
      for (let x = cx - radius; x <= cx + radius; x++) {
        this.carve(x, z);
      }
    }
  }

  hallway(x1, z1, x2, z2) {
    let x = x1;
    let z = z1;

    this.carve(x, z);

    while (x !== x2) {
      x += Math.sign(x2 - x);

      this.carve(x, z);
    }

    while (z !== z2) {
      z += Math.sign(z2 - z);

      this.carve(x, z);
    }
  }

  buildLayout() {
    const centers = [3, 10, 17];

    for (const z of centers) {
      for (const x of centers) {
        const radius =
          this.level === 1 && x !== 10 ? 1 : 2;

        this.room(x, z, radius);
      }
    }

    // Main lower corridors.
    this.hallway(3, 17, 17, 17);
    this.hallway(3, 10, 17, 10);

    this.hallway(10, 17, 10, 10);

    // Side loops vary according to the floor.
    if (this.level !== 1) {
      this.hallway(3, 17, 3, 10);
    }

    if (this.level !== 0) {
      this.hallway(17, 17, 17, 10);
    }

    // All progression passes through the security gate.
    this.hallway(10, 10, 10, 3);

    // Northern chambers.
    this.hallway(3, 3, 17, 3);

    // Additional floor-specific side spaces.
    if (this.level === 2 || this.level === 4) {
      this.hallway(3, 12, 7, 12);
      this.hallway(7, 12, 7, 17);
    }

    if (this.level === 3 || this.level === 4) {
      this.hallway(13, 17, 13, 10);
    }

    // The gate and hidden room stay single-width.
    for (const x of [9, 11]) {
      this.grid[6][x] = 1;
    }

    for (const z of [2, 4]) {
      this.grid[z][6] = 1;
    }
  }

  buildEnvironment() {
    const data = this.data;

    this.scene.background = new THREE.Color(data.fog);

    this.scene.fog = new THREE.FogExp2(
      data.fog,
      this.level === 4 ? 0.079 : 0.068
    );

    const hemi = new THREE.HemisphereLight(
      data.light,
      0x1b1b22,
      this.settings.quality === "low" ? 0.78 : 0.60
    );

    this.root.add(hemi);

    const wallMaterial = this.material(data.wall);

    const floorMaterial = this.material(data.floor);

    const ceilingMaterial = this.material(0x303638);

    const walls = [];
    const floors = [];
    const ceilings = [];

    for (let z = 0; z < SIZE; z++) {
      for (let x = 0; x < SIZE; x++) {
        if (this.grid[z][x] === 0) {
          const p = position(x, z);

          floors.push([
            p.x, -0.065, p.z,
            CELL, 0.13, CELL
          ]);

          ceilings.push([
            p.x, 3.18, p.z,
            CELL, 0.16, CELL
          ]);
        } else {
          let adjacent = false;

          for (const [dx, dz] of [
            [1, 0], [-1, 0], [0, 1], [0, -1]
          ]) {
            if (this.grid[z + dz]?.[x + dx] === 0) {
              adjacent = true;
            }
          }

          if (adjacent) {
            const p = position(x, z);

            walls.push([
              p.x, 1.55, p.z,
              CELL, 3.1, CELL
            ]);
          }
        }
      }
    }

    this.instances(walls, wallMaterial);
    this.instances(floors, floorMaterial);
    this.instances(ceilings, ceilingMaterial);

    // Fluorescent fixtures at major room centers.
    for (const z of [3, 10, 17]) {
      for (const x of [3, 10, 17]) {
        this.lamp(x, z);
      }
    }

    // Ceiling pipes and worn floor markings.
    for (let i = 1; i <= 19; i++) {
      if (this.grid[i]?.[10] !== 0) continue;

      const p = position(10, i);

      this.box(
        this.root,
        0x514e46,
        p.x - 0.72, 2.9, p.z,
        0.1, 0.1, CELL
      );

      this.box(
        this.root,
        0x3b4546,
        p.x + 0.72, 2.91, p.z,
        0.075, 0.075, CELL
      );
    }

    this.blood(10, 12);
    this.blood(3, 10);
    this.blood(15, 17);
    this.blood(10, 4);

    if (this.level >= 2) {
      this.blood(17, 10);
      this.blood(8, 3);
    }
  }

  instances(entries, material) {
    if (!entries.length) return;

    const mesh = new THREE.InstancedMesh(
      cube,
      material,
      entries.length
    );

    const dummy = new THREE.Object3D();

    entries.forEach((v, i) => {
      dummy.position.set(v[0], v[1], v[2]);

      dummy.scale.set(v[3], v[4], v[5]);

      dummy.updateMatrix();

      mesh.setMatrixAt(i, dummy.matrix);
    });

    mesh.castShadow = true;
    mesh.receiveShadow = true;

    this.root.add(mesh);
  }

  lamp(x, z) {
    const p = position(x, z);

    this.box(
      this.root,
      0x343b39,
      p.x, 3.04, p.z,
      1.15, 0.09, 0.38
    );

    const material = new THREE.MeshBasicMaterial({
      color: this.data.light
    });

    const strip = this.mesh(
      this.root,
      cube,
      material,
      p.x, 2.98, p.z,
      1, 0.025, 0.24
    );

    strip.userData.ownMaterial = true;

    let light = null;

    // Retain a small dynamic light budget.
    const budget = this.settings.quality === "high"
      ? 4
      : this.settings.quality === "medium"
        ? 2
        : 1;

    const activeLights = this.lamps.filter(
      lamp => lamp.light !== null
    ).length;

    if (
      activeLights < budget &&
      (x === 10 || z === 17)
    ) {
      light = new THREE.PointLight(
        this.data.light,
        5.5,
        8,
        1.7
      );

      light.position.set(p.x, 2.65, p.z);

      this.root.add(light);
    }

    this.lamps.push({
      strip,
      light,
      phase: Math.random() * 20
    });
  }

  blood(x, z) {
    if (this.grid[z]?.[x] !== 0) return;

    const p = position(x, z);

    for (let i = 0; i < 7; i++) {
      const size = 0.04 + Math.random() * 0.19;

      const stain = this.ball(
        this.root,
        0x482b29,
        p.x + Math.random() * 0.75 - 0.375,
        0.008,
        p.z + Math.random() * 0.9 - 0.45,
        size, 0.007, size * 1.4
      );

      stain.castShadow = false;
    }
  }

  addDoor(
    id,
    x,
    z,
    axis,
    name,
    locked,
    opened
  ) {
    const p = position(x, z);

    const group = new THREE.Group();

    group.position.copy(p);

    this.root.add(group);

    if (axis === "x") {
      group.rotation.y = Math.PI / 2;
    }

    this.box(
      group,
      0x303a3b,
      -0.96, 1.4, 0,
      0.13, 2.8, 0.21
    );

    this.box(
      group,
      0x303a3b,
      0.96, 1.4, 0,
      0.13, 2.8, 0.21
    );

    this.box(
      group,
      0x303a3b,
      0, 2.76, 0,
      2.08, 0.18, 0.24
    );

    const hinge = new THREE.Group();

    hinge.position.x = -0.91;

    group.add(hinge);

    const color = id === "secret"
      ? this.data.wall
      : locked ? 0x5a4540 : 0x45514c;

    this.box(
      hinge,
      color,
      0.91, 1.33, 0,
      1.82, 2.66, 0.11
    );

    this.box(
      hinge,
      0x9c9070,
      1.62, 1.12, 0.09,
      0.19, 0.055, 0.11
    );

    if (id !== "secret") {
      this.box(
        hinge,
        0x1d2a30,
        0.92, 1.82, 0.065,
        0.55, 0.45, 0.035
      );
    }

    const door = {
      id,
      x,
      z,
      axis,
      name,
      locked,

      position: p,

      hinge,

      target: opened ? 1 : 0,
      amount: opened ? 1 : 0,

      passable: !!opened
    };

    hinge.rotation.y = -door.amount * 1.52;

    this.doors.push(door);

    return door;
  }

  addItem(id, type, name, x, z) {
    if (this.progress.collected.includes(id)) return null;

    const root = new THREE.Group();

    root.position.copy(position(x, z));

    this.root.add(root);

    const item = {
      id,
      type,
      name,
      x, z,

      root,

      position: root.position,

      taken: false
    };

    let color = 0xaba998;

    if (type === "key") color = 0xc2a35e;
    if (type === "battery") color = 0x8e9b67;
    if (type === "medical") color = 0xb5bfae;
    if (type === "recording") color = 0x686d73;
    if (type === "evidence") color = 0x987c59;
    if (type === "relay") color = 0x8f413b;
    if (type === "exit") color = 0x4d7461;

    if (type === "exit" || type === "relay") {
      this.box(
        root,
        color,
        0, 1.03, 0,
        0.64, 2.04, 0.4
      );

      this.box(
        root,
        0x172428,
        0, 1.38, 0.22,
        0.42, 0.38, 0.05
      );

      this.box(
        root,
        0xb3b3a1,
        0, 0.94, 0.25,
        0.18, 0.15, 0.12
      );

      this.addCollider(
        root.position.x,
        root.position.z,
        0.65,
        0.42
      );

      this.blockedFurniture.add(key(x, z));
    } else {
      // Small evidence stand, reachable from every side.
      this.box(
        root,
        0x494a42,
        0, 0.37, 0,
        0.48, 0.74, 0.46
      );

      this.box(
        root,
        0x66685d,
        0, 0.76, 0,
        0.58, 0.055, 0.53
      );

      if (type === "key") {
        this.box(
          root,
          color,
          0, 0.82, 0,
          0.23, 0.046, 0.08
        );

        this.ball(
          root,
          color,
          -0.11, 0.82, 0,
          0.065, 0.045, 0.065
        );
      } else if (type === "battery") {
        for (const n of [-1, 1]) {
          this.tube(
            root,
            color,
            n * 0.045, 0.9, 0,
            0.037, 0.22
          );
        }
      } else if (type === "medical") {
        this.box(
          root,
          color,
          0, 0.9, 0,
          0.39, 0.22, 0.23
        );

        this.box(
          root,
          0xa82c2d,
          0, 1.018, 0,
          0.18, 0.018, 0.045
        );

        this.box(
          root,
          0xa82c2d,
          0, 1.019, 0,
          0.045, 0.019, 0.16
        );
      } else {
        this.box(
          root,
          color,
          0, 0.815, 0,
          0.37, 0.048, 0.29
        );

        this.box(
          root,
          0x484d42,
          0, 0.842, -0.04,
          0.26, 0.006, 0.017
        );
      }

      const collider = this.addCollider(
        root.position.x,
        root.position.z,
        0.48,
        0.46
      );

      item.collider = collider;
    }

    const signal = this.mesh(
      root,
      sphere,
      this.basic(
        type === "relay" ? 0xf06d5c : 0xb9d5ac
      ),
      0,
      type === "exit" || type === "relay" ? 2.13 : 1.09,
      0,

      0.034, 0.034, 0.034
    );

    signal.castShadow = false;

    item.signal = signal;

    this.items.push(item);

    return item;
  }

  placeObjects() {
    const level = this.level;

    const id = name => `${level}:${name}`;

    this.addDoor(
      "gate",
      10, 6,
      "z",
      this.data.puzzle,

      !this.progress.gates.includes(level),

      this.progress.gates.includes(level)
    );

    this.addDoor(
      "secret",
      6, 3,
      "x",
      "Concealed archive door",
      false,
      this.progress.secrets.includes(level)
    );

    this.addDoor(
      "office",
      6, 17,
      "x",
      "Office door",
      false,
      false
    );

    this.addItem(
      id("key"),
      "key",
      this.data.key,
      3, 17
    );

    this.addItem(
      id("document"),
      "document",
      "Hospital document",
      17, 17
    );

    this.addItem(
      id("clue"),
      "clue",
      "Security instructions",
      3, 10
    );

    this.addItem(
      id("recording"),
      "recording",
      "Damaged tape recorder",
      17, 10
    );

    this.addItem(
      id("evidence"),
      "evidence",
      "Hidden evidence",
      3, 3
    );

    this.addItem(
      id("battery1"),
      "battery",
      "Replacement batteries",
      11, 17
    );

    this.addItem(
      id("battery2"),
      "battery",
      "Replacement batteries",
      9, 3
    );

    this.addItem(
      id("medical"),
      "medical",
      "Medical supplies",
      11, 10
    );

    this.addItem(
      id("exit"),
      "exit",
      this.data.exit,
      17, 3
    );

    if (level === 4) {
      const relays = [
        [3, 16],
        [16, 10],
        [11, 3]
      ];

      relays.forEach(([x, z], index) => {
        if (this.progress.relays.includes(index)) return;

        const item = this.addItem(
          id("relay" + index),
          "relay",
          `Containment relay ${index + 1}`,
          x, z
        );

        if (item) item.relay = index;
      });
    }
  }

  addCollider(x, z, w, d) {
    const collider = {
      minX: x - w / 2,
      maxX: x + w / 2,

      minZ: z - d / 2,
      maxZ: z + d / 2,

      enabled: true
    };

    this.colliders.push(collider);

    return collider;
  }

  placeFurniture() {
    const spots = [
      [2, 16],
      [4, 18],
      [16, 18],
      [18, 16],

      [2, 9],
      [4, 11],
      [16, 9],
      [18, 11],

      [9, 9],
      [11, 11],

      [16, 2],
      [18, 4],

      [2, 2],
      [4, 4]
    ];

    spots.forEach(([x, z], index) => {
      if (this.grid[z]?.[x] !== 0) return;

      const p = position(x, z);

      const root = new THREE.Group();

      root.position.copy(p);

      this.root.add(root);

      const kind = (index + this.level) % 3;

      if (kind === 0 || this.level === 2) {
        // Abandoned hospital bed.
        this.box(
          root,
          0x67716d,
          0, 0.52, 0,
          0.94, 0.14, 1.72
        );

        this.box(
          root,
          0x99988b,
          0, 0.66, 0,
          0.87, 0.18, 1.62
        );

        this.box(
          root,
          0xaaa89a,
          0, 0.8, -0.58,
          0.65, 0.11, 0.36
        );

        for (const a of [-1, 1]) {
          for (const b of [-1, 1]) {
            this.tube(
              root,
              0x525955,
              a * 0.39, 0.29, b * 0.73,
              0.038, 0.52
            );
          }

          this.box(
            root,
            0x555f5c,
            a * 0.46, 0.87, 0,
            0.044, 0.07, 1.5
          );
        }

        this.addCollider(p.x, p.z, 1.0, 1.75);
      } else if (kind === 1) {
        // Broken medical cabinet.
        this.box(
          root,
          0x4e5653,
          0, 0.88, 0,
          1.08, 1.76, 0.78
        );

        for (let j = 0; j < 3; j++) {
          this.box(
            root,
            0x37433e,
            0, 0.44 + j * 0.43, 0.4,
            0.91, 0.35, 0.05
          );

          this.box(
            root,
            0x8e938b,
            0, 0.44 + j * 0.43, 0.46,
            0.23, 0.038, 0.055
          );
        }

        this.addCollider(p.x, p.z, 1.1, 0.81);
      } else {
        // Treatment trolley and monitor.
        this.box(
          root,
          0x5a615e,
          0, 0.66, 0,
          1.1, 0.1, 0.78
        );

        this.box(
          root,
          0x303838,
          0, 1.05, 0,
          0.7, 0.62, 0.44
        );

        this.box(
          root,
          0x172321,
          0, 1.08, 0.235,
          0.57, 0.45, 0.03
        );

        for (const s of [-1, 1]) {
          this.tube(
            root,
            0x666963,
            s * 0.43, 0.32, 0,
            0.046, 0.65
          );
        }

        this.addCollider(p.x, p.z, 1.13, 0.8);
      }

      this.blockedFurniture.add(key(x, z));
    });
  }

  removeItem(item) {
    item.taken = true;

    item.root.visible = false;

    if (item.collider) {
      item.collider.enabled = false;
    }
  }

  toggleDoor(door) {
    if (door.locked) return false;

    door.target = door.target ? 0 : 1;

    return true;
  }

  update(dt, time, playerPosition) {
    for (const door of this.doors) {
      if (
        door.target === 0 &&
        playerPosition.distanceTo(door.position) < 1.35
      ) {
        door.target = 1;
      }

      const previous = door.passable;

      const change = Math.sign(
        door.target - door.amount
      ) * dt * 1.65;

      if (Math.abs(door.target - door.amount) < Math.abs(change)) {
        door.amount = door.target;
      } else {
        door.amount = clamp(
          door.amount + change,
          0,
          1
        );
      }

      door.hinge.rotation.y = -door.amount * 1.52;

      door.passable = door.amount > 0.84;

      if (door.passable !== previous) this.revision++;
    }

    for (const lamp of this.lamps) {
      const t = time + lamp.phase;

      const flicker =
        !this.settings.reducedEffects &&
        Math.sin(t * 7.13) > 0.967 &&
        Math.sin(t * 2.84) > 0.15;

      lamp.strip.visible = !flicker;

      if (lamp.light) {
        lamp.light.intensity = flicker
          ? 0.2
          : 5.2 + Math.sin(t * 2.2) * 0.21;
      }
    }

    for (const item of this.items) {
      if (item.taken) continue;

      item.signal.scale.setScalar(
        0.034 + Math.sin(time * 3 + item.x) * 0.008
      );
    }
  }

  circleRect(x, z, radius, minX, maxX, minZ, maxZ) {
    const dx = x - clamp(x, minX, maxX);
    const dz = z - clamp(z, minZ, maxZ);

    return dx * dx + dz * dz < radius * radius;
  }

  blocked(x, z, radius = 0.31) {
    const cell = gridPosition({ x, z });

    for (let gz = cell.z - 1; gz <= cell.z + 1; gz++) {
      for (let gx = cell.x - 1; gx <= cell.x + 1; gx++) {
        if (this.grid[gz]?.[gx] === 0) continue;

        const p = position(gx, gz);

        if (
          this.circleRect(
            x, z, radius,

            p.x - CELL / 2,
            p.x + CELL / 2,

            p.z - CELL / 2,
            p.z + CELL / 2
          )
        ) {
          return true;
        }
      }
    }

    for (const door of this.doors) {
      if (door.passable) continue;

      const p = door.position;

      const halfX = door.axis === "z" ? 1.07 : 0.095;
      const halfZ = door.axis === "z" ? 0.095 : 1.07;

      if (
        this.circleRect(
          x, z, radius,
          p.x - halfX, p.x + halfX,
          p.z - halfZ, p.z + halfZ
        )
      ) {
        return true;
      }
    }

    for (const b of this.colliders) {
      if (!b.enabled) continue;

      if (
        this.circleRect(
          x, z, radius,
          b.minX, b.maxX,
          b.minZ, b.maxZ
        )
      ) {
        return true;
      }
    }

    return false;
  }

  move(pos, dx, dz, radius = 0.31) {
    // Substeps prevent tunneling through a door when FPS drops.
    const steps = Math.max(
      1,
      Math.ceil(Math.hypot(dx, dz) / 0.13)
    );

    const sx = dx / steps;
    const sz = dz / steps;

    for (let i = 0; i < steps; i++) {
      if (!this.blocked(pos.x + sx, pos.z, radius)) {
        pos.x += sx;
      }

      if (!this.blocked(pos.x, pos.z + sz, radius)) {
        pos.z += sz;
      }
    }
  }

  lineClear(a, b) {
    const distance = Math.hypot(
      b.x - a.x,
      b.z - a.z
    );

    const steps = Math.ceil(distance / 0.19);

    for (let i = 1; i < steps; i++) {
      const t = i / steps;

      const x = a.x + (b.x - a.x) * t;
      const z = a.z + (b.z - a.z) * t;

      const c = gridPosition({ x, z });

      if (this.grid[c.z]?.[c.x] !== 0) {
        return false;
      }

      for (const door of this.doors) {
        if (door.passable) continue;

        const dx = Math.abs(x - door.position.x);
        const dz = Math.abs(z - door.position.z);

        if (
          door.axis === "z"
            ? dx < 1.06 && dz < 0.115
            : dx < 0.115 && dz < 1.06
        ) {
          return false;
        }
      }
    }

    return true;
  }

  walkable(x, z) {
    if (this.grid[z]?.[x] !== 0) return false;

    if (this.blockedFurniture.has(key(x, z))) return false;

    return !this.doors.some(
      door =>
        door.x === x &&
        door.z === z &&
        !door.passable
    );
  }

  nearestFree(pos) {
    const center = gridPosition(pos);

    for (let radius = 0; radius <= 6; radius++) {
      for (let dz = -radius; dz <= radius; dz++) {
        for (let dx = -radius; dx <= radius; dx++) {
          const x = center.x + dx;
          const z = center.z + dz;

          if (!this.walkable(x, z)) continue;

          const p = position(x, z);

          if (!this.blocked(p.x, p.z, 0.33)) {
            return { x, z };
          }
        }
      }
    }

    return null;
  }

  findPath(from, to) {
    const start = this.nearestFree(from);
    const goal = this.nearestFree(to);

    if (!start || !goal) return [];

    const total = SIZE * SIZE;

    const previous = new Int32Array(total);
    previous.fill(-1);

    const queue = new Int32Array(total);

    const startIndex = start.z * SIZE + start.x;
    const goalIndex = goal.z * SIZE + goal.x;

    let head = 0;
    let tail = 0;

    queue[tail++] = startIndex;
    previous[startIndex] = startIndex;

    while (head < tail) {
      const current = queue[head++];

      if (current === goalIndex) break;

      const x = current % SIZE;
      const z = Math.floor(current / SIZE);

      for (const [dx, dz] of [
        [1, 0], [-1, 0], [0, 1], [0, -1]
      ]) {
        const nx = x + dx;
        const nz = z + dz;

        if (!this.walkable(nx, nz)) continue;

        const next = nz * SIZE + nx;

        if (previous[next] !== -1) continue;

        const p = position(nx, nz);

        if (this.blocked(p.x, p.z, 0.32)) continue;

        previous[next] = current;
        queue[tail++] = next;
      }
    }

    if (previous[goalIndex] === -1) return [];

    const path = [];

    let current = goalIndex;

    while (current !== startIndex) {
      path.push(
        position(
          current % SIZE,
          Math.floor(current / SIZE)
        )
      );

      current = previous[current];
    }

    return path.reverse();
  }

  map(player) {
    const c = gridPosition(player);

    let output = "";

    for (let z = 0; z < SIZE; z++) {
      for (let x = 0; x < SIZE; x++) {
        let symbol = this.grid[z][x] ? "█" : "·";

        const door = this.doors.find(
          d => d.x === x && d.z === z
        );

        if (door && !door.passable) {
          symbol = door.id === "secret" ? "?" : "+";
        }

        const item = this.items.find(
          i => !i.taken && i.x === x && i.z === z
        );

        if (item) {
          symbol = {
            key: "K",
            document: "D",
            recording: "T",
            clue: "C",
            exit: "E",
            evidence: "?",
            medical: "M",
            battery: "B",
            relay: "R"
          }[item.type] || "·";
        }

        if (c.x === x && c.z === z) {
          symbol = "@";
        }

        output += symbol;
      }

      output += "\n";
    }

    return output;
  }

  dispose() {
    this.scene.remove(this.root);

    this.root.traverse(object => {
      if (object.isInstancedMesh) {
        object.dispose();
      }

      if (object.userData.ownMaterial) {
        object.material.dispose();
      }

      if (object.isLight && object.shadow?.map) {
        object.shadow.map.dispose();
      }
    });

    for (const material of this.materials.values()) {
      material.dispose();
    }

    this.materials.clear();

    this.root.clear();

    this.items.length = 0;
    this.doors.length = 0;
    this.lamps.length = 0;
    this.colliders.length = 0;
  }
}
