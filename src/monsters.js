import * as THREE from "three";

import { position, gridPosition } from "./world.js";

const V = THREE.Vector3;

const STATES = {
  IDLE: "IDLE",
  PATROL: "PATROL",
  INVESTIGATE: "INVESTIGATE",
  CHASE: "CHASE",
  ATTACK: "ATTACK",
  SEARCH: "SEARCH",
  RETURN: "RETURN"
};

const MANIFEST = {
  stalker: {
    name: "THE STALKER",
    speed: 1.12,
    damage: 15,
    detection: 10,
    hearing: 6.5,
    windup: 1.05,
    cooldown: 2.8
  },

  nurse: {
    name: "THE NURSE",
    speed: 2.15,
    damage: 21,
    detection: 9,
    hearing: 15,
    windup: 0.82,
    cooldown: 2.15
  },

  boss: {
    name: "THE EXPERIMENT",
    speed: 1.93,
    damage: 30,
    detection: 17,
    hearing: 19,
    windup: 1.23,
    cooldown: 2.8
  }
};

export class Monster {
  constructor(type, world, game, spawn) {
    this.type = type;

    this.data = MANIFEST[type];

    this.world = world;
    this.game = game;

    this.home = spawn.clone();

    this.pos = spawn.clone();

    this.root = new THREE.Group();

    world.root.add(this.root);

    this.body = new THREE.Group();

    this.root.add(this.body);

    this.state = STATES.IDLE;

    this.stateTime = 0;
    this.time = Math.random() * 10;

    this.cooldown = 3.5;
    this.soundCooldown = 2;
    this.pathCooldown = 0;

    this.lostTime = 0;
    this.searchTime = 0;

    this.path = [];

    this.target = spawn.clone();
    this.lastKnown = spawn.clone();

    this.attackTime = 0;
    this.attackMode = "strike";

    this.attackDirection = new V();

    this.chargeTime = 0;

    this.patrolIndex = 0;

    this.visible = type !== "stalker";

    this.spawnDelay = type === "stalker" ? 6 : 2.5;

    this.teleportTimer = 10;

    this.recentRevision = world.revision;

    this.patrol = [
      position(10, 10),
      position(17, 17),
      position(10, 17),
      position(3, 10),
      position(10, 3),
      position(17, 3)
    ];

    this.buildModel();

    this.root.visible = this.visible;
    this.root.position.copy(this.pos);
  }

  buildModel() {
    const w = this.world;
    const parent = this.body;

    const boss = this.type === "boss";
    const nurse = this.type === "nurse";

    const skin = boss
      ? 0x75524b
      : nurse
        ? 0x978780
        : 0x454846;

    const clothing = boss
      ? 0x392b29
      : nurse
        ? 0x8c8c7c
        : 0x191f20;

    const width = boss ? 1.4 : nurse ? 0.91 : 0.83;

    this.legs = [];
    this.arms = [];

    for (const s of [-1, 1]) {
      const leg = w.ball(
        parent,
        clothing,
        s * 0.145 * width,
        0.49,
        0,
        0.115 * width,
        0.49,
        0.135
      );

      this.legs.push({ mesh: leg, side: s });

      w.ball(
        parent,
        0x202323,
        s * 0.145 * width,
        0.105,
        0.06,
        0.135 * width,
        0.11,
        0.21
      );
    }

    w.ball(
      parent,
      clothing,
      0, 1.08, 0,
      0.315 * width,
      0.54,
      0.22 * width
    );

    w.ball(
      parent,
      skin,
      0, 1.43, 0.035,
      0.33 * width,
      0.23,
      0.24
    );

    if (nurse) {
      w.box(
        parent,
        0xaaa696,
        0, 1.24, 0.2,
        0.46, 0.62, 0.07
      );

      w.box(
        parent,
        0x632e2c,
        -0.11, 1.18, 0.246,
        0.13, 0.26, 0.018
      );
    }

    this.head = new THREE.Group();

    this.head.position.set(0, 1.765, 0.11);

    parent.add(this.head);

    w.ball(
      this.head,
      skin,
      0, 0, 0,
      boss ? 0.245 : 0.18,
      boss ? 0.30 : 0.247,
      0.19
    );

    w.ball(
      this.head,
      0x2e2928,
      0, -0.094, 0.159,
      0.088, 0.047, 0.035
    );

    for (const s of [-1, 1]) {
      w.ball(
        this.head,
        0x171818,
        s * 0.074,
        0.024,
        0.161,
        0.045,
        0.034,
        0.023
      );

      const eye = w.ball(
        this.head,
        0x9b9e8a,
        s * 0.074,
        0.025,
        0.18,
        0.013,
        0.016,
        0.012
      );

      eye.material = w.basic(
        boss ? 0xff8761 : 0xbcc7a5
      );

      const arm = new THREE.Group();

      arm.position.set(
        s * 0.34 * width,
        1.42,
        0
      );

      parent.add(arm);

      w.ball(
        arm,
        skin,
        0, -0.255, 0.015,
        boss ? 0.17 : 0.1,
        0.33,
        0.115
      );

      w.ball(
        arm,
        skin,
        0, -0.68, 0.094,
        boss ? 0.15 : 0.085,
        0.31,
        0.09
      );

      w.ball(
        arm,
        skin,
        0, -0.953, 0.12,
        boss ? 0.16 : 0.08,
        0.14,
        0.08
      );

      this.arms.push({ group: arm, side: s });
    }

    if (nurse) {
      w.box(
        this.head,
        0xc0bbaa,
        0, 0.21, -0.016,
        0.39, 0.115, 0.28
      );

      w.box(
        this.head,
        0x964540,
        0, 0.22, 0.13,
        0.115, 0.032, 0.027
      );

      w.box(
        this.head,
        0x964540,
        0, 0.22, 0.132,
        0.032, 0.091, 0.026
      );
    }

    if (boss) {
      for (let i = 0; i < 5; i++) {
        w.ball(
          parent,
          0x60413a,
          (i - 2) * 0.15,
          1.5 + Math.sin(i) * 0.14,
          -0.18,
          0.17,
          0.22,
          0.17
        );
      }

      parent.scale.set(1.12, 1.24, 1.12);
    }

    if (this.type === "stalker") {
      parent.scale.set(0.88, 1.12, 0.88);
    }
  }

  changeState(next) {
    if (this.state === next) return;

    this.state = next;
    this.stateTime = 0;
    this.pathCooldown = 0;
  }

  setVisible(value) {
    this.visible = value;

    this.root.visible = value;
  }

  getPlayerDirection() {
    const yaw = this.game.player.yaw;

    return new V(
      -Math.sin(yaw),
      0,
      -Math.cos(yaw)
    );
  }

  isObserved() {
    const player = this.game.player;

    const towardMonster = this.pos.clone()
      .sub(player.pos)
      .normalize();

    return (
      towardMonster.dot(this.getPlayerDirection()) > 0.69 &&
      this.world.lineClear(player.pos, this.pos)
    );
  }

  stalkerBehavior(dt, distance) {
    this.teleportTimer -= dt;

    if (!this.visible) {
      if (this.teleportTimer > 0) return;

      const player = this.game.player;

      const candidates = [];

      for (let i = 0; i < 35; i++) {
        const angle = Math.random() * Math.PI * 2;
        const radius = 6.5 + Math.random() * 6;

        const point = player.pos.clone();

        point.x += Math.sin(angle) * radius;
        point.z += Math.cos(angle) * radius;

        const cell = this.world.nearestFree(point);

        if (!cell) continue;

        const p = position(cell.x, cell.z);

        const distanceToPlayer = p.distanceTo(player.pos);

        if (distanceToPlayer < 5.5 || distanceToPlayer > 14) {
          continue;
        }

        const direction = p.clone()
          .sub(player.pos)
          .normalize();

        if (direction.dot(this.getPlayerDirection()) > 0.3) {
          continue;
        }

        const path = this.world.findPath(p, player.pos);

        if (path.length > 0 && path.length < 12) {
          candidates.push(p);
        }
      }

      if (!candidates.length) {
        this.teleportTimer = 3;
        return;
      }

      this.pos.copy(
        candidates[Math.floor(Math.random() * candidates.length)]
      );

      this.setVisible(true);

      this.changeState(STATES.INVESTIGATE);

      this.target.copy(player.pos);

      this.teleportTimer = 12 + Math.random() * 8;

      this.game.audio.monster(
        "stalker",
        7,
        this.pan()
      );

      return;
    }

    if (
      this.teleportTimer <= 0 &&
      !this.isObserved() &&
      distance > 3
    ) {
      this.setVisible(false);

      this.teleportTimer = 5 + Math.random() * 7;

      this.changeState(STATES.IDLE);
    }
  }

  pan() {
    const direction = this.pos.clone()
      .sub(this.game.player.pos)
      .normalize();

    const yaw = this.game.player.yaw;

    return (
      direction.x * Math.cos(yaw) -
      direction.z * Math.sin(yaw)
    );
  }

  navigate(target, speed, dt) {
    this.pathCooldown -= dt;

    if (
      this.pathCooldown <= 0 ||
      this.recentRevision !== this.world.revision
    ) {
      this.path = this.world.findPath(
        this.pos,
        target
      );

      this.pathCooldown = 0.44 + Math.random() * 0.25;

      this.recentRevision = this.world.revision;
    }

    while (
      this.path.length &&
      this.path[0].distanceTo(this.pos) < 0.28
    ) {
      this.path.shift();
    }

    let waypoint = this.path[0];

    if (
      !waypoint &&
      this.world.lineClear(this.pos, target)
    ) {
      waypoint = target;
    }

    if (!waypoint) return;

    const direction = waypoint.clone().sub(this.pos);

    direction.y = 0;

    if (direction.length() < 0.08) return;

    direction.normalize();

    this.world.move(
      this.pos,

      direction.x * speed * dt,
      direction.z * speed * dt,

      this.type === "boss" ? 0.42 : 0.29
    );

    this.root.rotation.y = Math.atan2(
      direction.x,
      direction.z
    );
  }

  startAttack(mode = "strike") {
    this.attackMode = mode;

    this.attackTime = mode === "charge"
      ? 1.55
      : mode === "slam"
        ? 1.35
        : this.data.windup;

    this.attackDirection.copy(
      this.game.player.pos
    ).sub(this.pos).normalize();

    this.changeState(STATES.ATTACK);

    this.game.audio.monster(
      this.type,
      this.pos.distanceTo(this.game.player.pos),
      this.pan()
    );

    const warning = mode === "charge"
      ? "THE EXPERIMENT IS CHARGING — MOVE!"
      : mode === "slam"
        ? "HEAVY IMPACT — GET AWAY!"
        : `${this.data.name} — MOVE!`;

    this.game.warn(warning, this.attackTime);
  }

  updateAttack(dt) {
    this.attackTime -= dt;

    if (this.attackMode === "charge-active") {
      this.chargeTime -= dt;

      const old = this.pos.clone();

      this.world.move(
        this.pos,

        this.attackDirection.x * dt * 6.8,
        this.attackDirection.z * dt * 6.8,

        0.42
      );

      if (
        this.pos.distanceTo(this.game.player.pos) < 1.12
      ) {
        this.game.damage(32);

        this.chargeTime = 0;
      }

      if (
        this.chargeTime <= 0 ||
        old.distanceTo(this.pos) < dt * 1.0
      ) {
        this.cooldown = 4.1;

        this.searchTime = 2.1;

        this.game.shake = 0.14;

        this.game.audio.attack();

        this.changeState(STATES.SEARCH);
      }

      return;
    }

    if (this.attackTime > 0) return;

    if (this.attackMode === "charge") {
      this.attackMode = "charge-active";

      this.chargeTime = 1.15;

      return;
    }

    const distance = this.pos.distanceTo(
      this.game.player.pos
    );

    const range = this.attackMode === "slam"
      ? 2.8
      : 1.46;

    if (
      distance <= range &&
      this.world.lineClear(this.pos, this.game.player.pos)
    ) {
      this.game.damage(
        this.attackMode === "slam"
          ? 27
          : this.data.damage
      );
    }

    this.game.audio.attack();

    this.cooldown = this.data.cooldown;

    this.changeState(STATES.CHASE);
  }

  animate(dt, distance) {
    this.root.position.copy(this.pos);

    const moving = [
      STATES.PATROL,
      STATES.CHASE,
      STATES.INVESTIGATE,
      STATES.RETURN
    ].includes(this.state);

    const frequency = this.type === "nurse"
      ? 8.1
      : this.type === "boss"
        ? 4.6
        : 3.1;

    const walk = moving
      ? Math.sin(this.time * frequency)
      : 0;

    this.body.position.y =
      Math.abs(walk) * 0.035 +
      Math.sin(this.time * 2.45) * 0.014;

    this.body.rotation.z = this.type === "nurse"
      ? Math.sin(this.time * 2.6) * 0.07
      : 0;

    this.head.rotation.z = this.type === "stalker"
      ? 0.21 + Math.sin(this.time) * 0.06
      : Math.sin(this.time * 1.62) * 0.055;

    for (const leg of this.legs) {
      leg.mesh.rotation.x =
        walk * leg.side * 0.34;
    }

    for (const arm of this.arms) {
      arm.group.rotation.x =
        -walk * arm.side * 0.26;

      arm.group.rotation.z =
        arm.side * 0.08;

      if (this.state === STATES.ATTACK) {
        arm.group.rotation.x =
          -1.18 + Math.sin(this.time * 8) * 0.19;
      }
    }

    if (this.state === STATES.ATTACK) {
      this.root.rotation.y = Math.atan2(
        this.attackDirection.x,
        this.attackDirection.z
      );
    }

    this.soundCooldown -= dt;

    if (distance < 13 && this.soundCooldown <= 0) {
      this.game.audio.monster(
        this.type,
        distance,
        this.pan()
      );

      this.soundCooldown = this.type === "boss"
        ? 3.3
        : 4.5 + Math.random() * 5;
    }
  }

  update(dt) {
    this.time += dt;
    this.stateTime += dt;

    this.spawnDelay -= dt;

    if (this.spawnDelay > 0) return;

    this.cooldown = Math.max(0, this.cooldown - dt);

    const player = this.game.player;

    let distance = this.pos.distanceTo(player.pos);

    if (this.type === "stalker") {
      this.stalkerBehavior(dt, distance);

      if (!this.visible) return;

      distance = this.pos.distanceTo(player.pos);
    }

    if (
      this.type === "boss" &&
      this.game.progress.relays.length >= 3
    ) {
      this.changeState(STATES.RETURN);

      this.navigate(this.home, 0.85, dt);

      this.animate(dt, distance);

      return;
    }

    const progress = this.game.progress.level;

    const aggression = 1 + progress * 0.072;

    const detection =
      this.data.detection *
      (player.crouching ? 0.62 : 1) *
      (player.light ? 1.14 : 0.88);

    const canSee =
      distance < detection &&
      this.world.lineClear(this.pos, player.pos);

    const hears =
      player.noise > 0 &&
      distance < this.data.hearing * player.noise;

    if (this.state === STATES.ATTACK) {
      this.updateAttack(dt);
      this.animate(dt, distance);

      return;
    }

    // A missed charge creates a short recovery window.
    if (
      this.type === "boss" &&
      this.state === STATES.SEARCH &&
      this.searchTime > 0
    ) {
      this.searchTime -= dt;

      this.animate(dt, distance);

      return;
    }

    if (canSee) {
      this.lastKnown.copy(player.pos);

      this.lostTime = 0;

      this.changeState(STATES.CHASE);
    } else if (
      hears &&
      this.state !== STATES.CHASE
    ) {
      this.target.copy(player.pos);

      this.lastKnown.copy(player.pos);

      this.changeState(STATES.INVESTIGATE);
    }

    switch (this.state) {
      case STATES.IDLE:
        if (this.stateTime > 1.5) {
          this.changeState(STATES.PATROL);
        }
        break;

      case STATES.PATROL: {
        const point =
          this.patrol[this.patrolIndex % this.patrol.length];

        this.navigate(point, this.data.speed * 0.47, dt);

        if (
          this.pos.distanceTo(point) < 1.2 ||
          this.stateTime > 15
        ) {
          this.patrolIndex++;

          this.changeState(STATES.IDLE);
        }

        break;
      }

      case STATES.INVESTIGATE:
        this.navigate(
          this.target,
          this.data.speed * 0.78,
          dt
        );

        if (
          this.pos.distanceTo(this.target) < 1 ||
          this.stateTime > 8
        ) {
          this.searchTime = 4.2;

          this.changeState(STATES.SEARCH);
        }
        break;

      case STATES.CHASE: {
        if (canSee || hears) {
          this.lastKnown.copy(player.pos);

          this.lostTime = 0;
        } else {
          this.lostTime += dt;
        }

        if (this.lostTime > 4.5) {
          this.searchTime = 5.5;

          this.changeState(STATES.SEARCH);

          break;
        }

        if (
          this.type === "boss" &&
          this.cooldown <= 0 &&
          canSee &&
          distance > 3.6 &&
          distance < 8.8
        ) {
          this.startAttack("charge");
          break;
        }

        if (
          this.type === "boss" &&
          this.cooldown <= 0 &&
          canSee &&
          distance < 2.45 &&
          Math.random() < 0.5
        ) {
          this.startAttack("slam");
          break;
        }

        if (
          distance <= 1.29 &&
          this.cooldown <= 0 &&
          canSee
        ) {
          this.startAttack();

          break;
        }

        let speed = this.data.speed * aggression;

        if (this.type === "stalker" && this.isObserved()) {
          speed *= 0.21;
        }

        if (distance > 1.02) {
          this.navigate(
            this.lastKnown,
            speed,
            dt
          );
        }

        break;
      }

      case STATES.SEARCH:
        this.searchTime -= dt;

        this.root.rotation.y += dt * 0.78;

        if (this.searchTime <= 0) {
          this.changeState(STATES.RETURN);
        }

        break;

      case STATES.RETURN:
        this.navigate(
          this.home,
          this.data.speed * 0.65,
          dt
        );

        if (
          this.pos.distanceTo(this.home) < 1 ||
          this.stateTime > 13
        ) {
          this.changeState(STATES.IDLE);
        }

        break;
    }

    this.animate(dt, distance);
  }
}

export function spawnMonsters(world, game) {
  const monsters = [];

  const type = world.data.enemy;

  if (type === "stalker" || type === "both") {
    monsters.push(
      new Monster(
        "stalker",
        world,
        game,
        position(10, 10)
      )
    );
  }

  if (type === "nurse" || type === "both") {
    monsters.push(
      new Monster(
        "nurse",
        world,
        game,
        position(17, 12)
      )
    );

    const nurse = monsters[monsters.length - 1];

    const free = world.nearestFree(nurse.pos);

    if (free) {
      nurse.pos.copy(position(free.x, free.z));
      nurse.home.copy(nurse.pos);
    }
  }

  if (type === "boss") {
    monsters.push(
      new Monster(
        "boss",
        world,
        game,
        position(10, 3)
      )
    );
  }

  return monsters;
}
