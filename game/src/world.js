// EMBERWATCH — World Simulation, Procedural Biomes, Gathering, Building, Combat & Night Raids

import {
  BIOMES,
  DAY_DURATION_SEC,
  ENEMY_TYPES,
  RECIPES,
  TARGET_DAYS,
  TILE_SIZE,
  WORLD_COLS,
  WORLD_H,
  WORLD_ROWS,
  WORLD_W,
} from './config.js';
import { sound } from './audio.js';

export function makeRng(seed = 1) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export class SurvivalWorld {
  constructor(seed = 1) {
    this.seed = seed;
    this.rng = makeRng(seed);
    this.tiles = [];
    this.nodes = [];
    this.structures = [];
    this.enemies = [];
    this.projectiles = [];
    this.particles = [];
    this.floaters = [];
    this.snowflakes = [];
    this.footprints = [];
    this.windAngle = 2.65;
    this.sheltered = false;
    this.stepDist = 0;
    this.medals = {
      spark: false,
      palisade: false,
      forger: false,
      relic: false,
      beacon: false,
    };

    this.mode = 'title'; // title | play | victory | gameover
    this.day = 1;
    this.timeOfDay = 0.28; // 0=midnight, 0.25=dawn, 0.5=noon, 0.75=dusk
    this.totalTime = 0;
    this.blizzard = 0.15;
    this.shake = 0;
    this.craftOpen = false;
    this.selectedBuild = 'campfire';
    this.message = 'Gather Timber & Flint, build a Campfire before nightfall.';
    this.messageTimer = 8;

    this.stats = {
      gathered: 0,
      built: 0,
      slain: 0,
      score: 0,
    };

    this.player = {
      x: WORLD_W * 0.5,
      y: WORLD_H * 0.5,
      vx: 0,
      vy: 0,
      angle: 0,
      radius: 15,
      hp: 100,
      maxHp: 100,
      hunger: 100,
      warmth: 92,
      stamina: 100,
      swingTimer: 0,
      swingDir: 0,
      attackCd: 0,
      shootCd: 0,
      hurtFlash: 0,
      gear: {
        axe: false,
        pickaxe: false,
        spear: false,
        torch: false,
        cloak: false,
        lantern: false,
      },
      inv: {
        wood: 6,
        stone: 4,
        berry: 3,
        iron: 0,
        resin: 1,
        coil: 0,
        ration: 1,
        salve: 1,
      },
    };

    this.camera = { x: this.player.x, y: this.player.y };
    this.beaconLit = false;
    this.beaconBeam = 0;
    this.raidWaveTimer = 4;

    this.generateWorld();
    this.initSnow();
  }

  generateWorld() {
    const cx = WORLD_COLS * 0.5;
    const cy = WORLD_ROWS * 0.5;
    this.tiles = new Array(WORLD_COLS * WORLD_ROWS);

    for (let r = 0; r < WORLD_ROWS; r++) {
      for (let c = 0; c < WORLD_COLS; c++) {
        const dx = (c - cx) / (WORLD_COLS * 0.5);
        const dy = (r - cy) / (WORLD_ROWS * 0.5);
        const dist = Math.hypot(dx, dy);
        const n1 = Math.sin(c * 0.24 + this.seed) * Math.cos(r * 0.21 - this.seed * 0.7);
        const n2 = Math.sin((c + r) * 0.14 + this.seed * 1.9);

        let biome = BIOMES.PINEWOOD;
        if (dist < 0.22) {
          biome = BIOMES.PINEWOOD;
        } else if (n1 > 0.42 && dist > 0.3) {
          biome = BIOMES.FROZEN_LAKE;
        } else if (n2 > 0.48 && dist > 0.35) {
          biome = BIOMES.FROST_CRAG;
        } else if (n1 < -0.45 && dist > 0.42) {
          biome = BIOMES.RUINS;
        } else if (n2 < -0.55 && dist > 0.28) {
          biome = BIOMES.EMBER_VENT;
        } else if (dist > 0.58) {
          biome = BIOMES.SNOWFIELD;
        }
        this.tiles[r * WORLD_COLS + c] = biome;
      }
    }

    // Spawn resource nodes
    const spawnNode = (type, x, y, hp, yieldAmt) => {
      this.nodes.push({
        id: this.nodes.length + 1,
        type,
        x,
        y,
        hp,
        maxHp: hp,
        yieldAmt,
        radius: type === 'tree' ? 20 : type === 'iron' || type === 'rock' ? 18 : 14,
        hitFlash: 0,
        swayOffset: this.rng() * Math.PI * 2,
      });
    };

    for (let i = 0; i < 230; i++) {
      const x = 90 + this.rng() * (WORLD_W - 180);
      const y = 90 + this.rng() * (WORLD_H - 180);
      if (Math.hypot(x - this.player.x, y - this.player.y) < 120) continue;

      const biome = this.getBiomeAt(x, y);
      if (biome.id === 'lake') continue;

      const roll = this.rng();
      if (biome.id === 'pinewood') {
        if (roll < 0.62) spawnNode('tree', x, y, 36, 3);
        else if (roll < 0.84) spawnNode('berry', x, y, 20, 2);
        else spawnNode('rock', x, y, 42, 3);
      } else if (biome.id === 'crag') {
        if (roll < 0.48) spawnNode('rock', x, y, 45, 3);
        else if (roll < 0.85) spawnNode('iron', x, y, 56, 2);
        else spawnNode('tree', x, y, 34, 2);
      } else if (biome.id === 'vent') {
        if (roll < 0.68) spawnNode('resin', x, y, 40, 2);
        else spawnNode('rock', x, y, 44, 3);
      } else if (biome.id === 'ruins') {
        if (roll < 0.42) spawnNode('coil', x, y, 52, 1);
        else if (roll < 0.78) spawnNode('iron', x, y, 52, 2);
        else spawnNode('rock', x, y, 42, 3);
      } else {
        if (roll < 0.5) spawnNode('tree', x, y, 34, 2);
        else if (roll < 0.75) spawnNode('rock', x, y, 40, 2);
        else spawnNode('berry', x, y, 18, 2);
      }
    }
  }

  initSnow() {
    this.snowflakes = [];
    for (let i = 0; i < 140; i++) {
      this.snowflakes.push({
        x: this.rng() * 1400,
        y: this.rng() * 900,
        r: 1.1 + this.rng() * 2.3,
        vx: -28 - this.rng() * 55,
        vy: 38 + this.rng() * 65,
        alpha: 0.25 + this.rng() * 0.55,
      });
    }
  }

  getBiomeAt(x, y) {
    const c = Math.max(0, Math.min(WORLD_COLS - 1, Math.floor(x / TILE_SIZE)));
    const r = Math.max(0, Math.min(WORLD_ROWS - 1, Math.floor(y / TILE_SIZE)));
    return this.tiles[r * WORLD_COLS + c] || BIOMES.PINEWOOD;
  }

  getNightFactor() {
    // 0 = full bright noon (timeOfDay=0.5), 1 = deep midnight (timeOfDay=0 or 1)
    const wave = Math.cos(this.timeOfDay * Math.PI * 2); // 1 at midnight, -1 at noon
    return Math.max(0, Math.min(1, (wave + 0.22) / 1.15));
  }

  isNight() {
    return this.getNightFactor() > 0.52;
  }

  addFloater(x, y, text, color = '#fff3d1') {
    this.floaters.push({ x, y, text, color, life: 1.15, maxLife: 1.15 });
  }

  emitParticles(x, y, color, count = 8, speed = 90) {
    for (let i = 0; i < count; i++) {
      const a = this.rng() * Math.PI * 2;
      const spd = speed * (0.35 + this.rng() * 0.85);
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        r: 2 + this.rng() * 3.2,
        color,
        life: 0.32 + this.rng() * 0.35,
        maxLife: 0.65,
      });
    }
  }

  canAfford(cost) {
    for (const [k, v] of Object.entries(cost)) {
      if ((this.player.inv[k] || 0) < v) return false;
    }
    return true;
  }

  spend(cost) {
    for (const [k, v] of Object.entries(cost)) {
      this.player.inv[k] = (this.player.inv[k] || 0) - v;
    }
  }

  craftOrSelect(recipeId) {
    const rec = RECIPES.find((r) => r.id === recipeId);
    if (!rec) return false;
    if (rec.kind === 'structure') {
      this.selectedBuild = rec.id;
      this.showMessage(`Selected blueprint: ${rec.name} — Right-click or press B to place`);
      return true;
    }
    if (rec.kind === 'gear') {
      if (this.player.gear[rec.id]) {
        this.showMessage(`${rec.name} already crafted.`);
        return false;
      }
      if (!this.canAfford(rec.cost)) {
        this.showMessage(`Need more resources for ${rec.name}.`);
        return false;
      }
      this.spend(rec.cost);
      this.player.gear[rec.id] = true;
      if (rec.id === 'cloak') {
        this.player.maxHp = 125;
        this.player.hp = Math.min(125, this.player.hp + 25);
      }
      this.stats.built++;
      this.stats.score += 180;
      sound.playBuild();
      this.emitParticles(this.player.x, this.player.y, '#ffd452', 14, 110);
      this.addFloater(this.player.x, this.player.y - 26, `Crafted ${rec.name}!`, '#ffd452');
      return true;
    }
    if (rec.kind === 'consumable') {
      if (!this.canAfford(rec.cost)) {
        this.showMessage(`Need more resources for ${rec.name}.`);
        return false;
      }
      this.spend(rec.cost);
      this.player.inv[rec.id] = (this.player.inv[rec.id] || 0) + 1;
      sound.playBuild();
      this.addFloater(this.player.x, this.player.y - 24, `+1 ${rec.name}`, '#98f5b1');
      return true;
    }
    return false;
  }

  consume(item) {
    if ((this.player.inv[item] || 0) <= 0) return false;
    if (item === 'berry') {
      this.player.inv.berry--;
      this.player.hunger = Math.min(100, this.player.hunger + 16);
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + 6);
      this.addFloater(this.player.x, this.player.y - 22, '+16 Hunger', '#ff8da1');
      sound.playGather();
      return true;
    }
    if (item === 'ration') {
      this.player.inv.ration--;
      this.player.hunger = Math.min(100, this.player.hunger + 42);
      this.player.warmth = Math.min(100, this.player.warmth + 12);
      this.addFloater(this.player.x, this.player.y - 22, '+42 Hunger +12 Warmth', '#ffbe6b');
      sound.playBuild();
      return true;
    }
    if (item === 'salve') {
      this.player.inv.salve--;
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + 40);
      this.addFloater(this.player.x, this.player.y - 22, '+40 HP', '#6ef5a4');
      sound.playBuild();
      return true;
    }
    return false;
  }

  placeStructure(x, y, forceFree = false) {
    const rec = RECIPES.find((r) => r.id === this.selectedBuild && r.kind === 'structure');
    if (!rec) return false;
    if (!forceFree && !this.canAfford(rec.cost)) {
      this.showMessage(`Insufficient materials for ${rec.name}.`);
      return false;
    }
    // Check distance from player
    if (!forceFree && Math.hypot(x - this.player.x, y - this.player.y) > 170) {
      this.showMessage('Move closer to place structure.');
      return false;
    }
    if (!forceFree) this.spend(rec.cost);
    const st = {
      id: this.structures.length + 1,
      type: rec.id,
      name: rec.name,
      x,
      y,
      hp: rec.hp,
      maxHp: rec.hp,
      radius: rec.radius,
      light: rec.light || 0,
      warmth: rec.warmth || 0,
      range: rec.range || 0,
      fireCd: 0,
      fireRate: rec.fireRate || 1,
      damage: rec.damage || 0,
      pulse: this.rng() * Math.PI * 2,
    };
    this.structures.push(st);
    this.stats.built++;
    this.stats.score += rec.id === 'beacon' ? 1500 : 140;
    if (rec.id === 'campfire') this.medals.spark = true;
    if (rec.id === 'wall' || rec.id === 'watchtower') this.medals.palisade = true;
    if (rec.id === 'forge') this.medals.forger = true;
    if (rec.id === 'beacon') this.medals.beacon = true;
    sound.playBuild();
    this.emitParticles(x, y, '#ffbc5e', 16, 115);
    this.addFloater(x, y - 24, `Built ${rec.name}`, '#ffd97d');

    if (rec.id === 'beacon') {
      this.beaconLit = true;
      this.beaconBeam = 1;
      sound.playVictory();
      this.showMessage('SIGNAL BEACON IGNITED! Rescue vessel inbound — victory!');
      this.mode = 'victory';
    }
    return true;
  }

  performAction(targetX, targetY) {
    if (this.player.attackCd > 0) return;
    const angle = Math.atan2(targetY - this.player.y, targetX - this.player.x);
    this.player.angle = angle;
    this.player.swingTimer = 0.22;
    this.player.swingDir = angle;
    this.player.attackCd = 0.28;

    const reach = this.player.gear.spear ? 78 : 58;
    const meleeDmg = this.player.gear.spear ? 34 : 18;
    const hitX = this.player.x + Math.cos(angle) * (reach * 0.65);
    const hitY = this.player.y + Math.sin(angle) * (reach * 0.65);

    // 1. Check enemy hits
    let hitEnemy = false;
    for (const e of this.enemies) {
      if (Math.hypot(e.x - hitX, e.y - hitY) <= e.radius + reach * 0.55) {
        e.hp -= meleeDmg;
        e.hitFlash = 0.16;
        e.vx += Math.cos(angle) * 210;
        e.vy += Math.sin(angle) * 210;
        hitEnemy = true;
        this.shake = Math.max(this.shake, 5);
        sound.playHit();
        this.emitParticles(e.x, e.y, '#ff8052', 11, 145);
        this.addFloater(e.x, e.y - 18, `-${meleeDmg}`, '#ff785a');
      }
    }
    if (hitEnemy) return;

    // 2. Check resource node gathering
    for (let i = this.nodes.length - 1; i >= 0; i--) {
      const n = this.nodes[i];
      if (Math.hypot(n.x - hitX, n.y - hitY) <= n.radius + reach * 0.55) {
        let power = 14;
        if (n.type === 'tree' && this.player.gear.axe) power = 26;
        if ((n.type === 'rock' || n.type === 'iron') && this.player.gear.pickaxe) power = 28;
        n.hp -= power;
        n.hitFlash = 0.14;
        sound.playGather();
        const pColor =
          n.type === 'tree'
            ? '#c9884f'
            : n.type === 'berry'
              ? '#ff5a79'
              : n.type === 'resin'
                ? '#ff9d3b'
                : n.type === 'coil'
                  ? '#ffe066'
                  : '#b6c5d4';
        this.emitParticles(n.x, n.y, pColor, 9, 100);
        if (n.hp <= 0) {
          const resKey =
            n.type === 'tree'
              ? 'wood'
              : n.type === 'rock'
                ? 'stone'
                : n.type === 'berry'
                  ? 'berry'
                  : n.type === 'iron'
                    ? 'iron'
                    : n.type === 'resin'
                      ? 'resin'
                      : 'coil';
          const bonus =
            (n.type === 'tree' && this.player.gear.axe) ||
            ((n.type === 'rock' || n.type === 'iron') && this.player.gear.pickaxe)
              ? 1
              : 0;
          const gain = n.yieldAmt + bonus;
          this.player.inv[resKey] = (this.player.inv[resKey] || 0) + gain;
          this.stats.gathered += gain;
          this.stats.score += gain * 25;
          this.addFloater(n.x, n.y - 16, `+${gain} ${resKey.toUpperCase()}`, pColor);
          this.nodes.splice(i, 1);
        }
        break;
      }
    }
  }

  fireFlareBolt(targetX, targetY) {
    if (!this.player.gear.lantern || this.player.shootCd > 0) return;
    const angle = Math.atan2(targetY - this.player.y, targetX - this.player.x);
    this.player.shootCd = 0.42;
    this.projectiles.push({
      x: this.player.x + Math.cos(angle) * 18,
      y: this.player.y + Math.sin(angle) * 18,
      vx: Math.cos(angle) * 460,
      vy: Math.sin(angle) * 460,
      damage: 28,
      life: 1.0,
      color: '#ffae42',
    });
    sound.playShoot();
  }

  spawnEnemy(kind, x, y) {
    const spec = ENEMY_TYPES[kind] || ENEMY_TYPES.wolf;
    this.enemies.push({
      id: Math.random(),
      kind: spec.id,
      name: spec.name,
      x,
      y,
      vx: 0,
      vy: 0,
      hp: spec.hp,
      maxHp: spec.hp,
      speed: spec.speed,
      damage: spec.damage,
      radius: spec.radius,
      color: spec.color,
      eyeColor: spec.eyeColor,
      score: spec.score,
      drop: spec.drop,
      hitFlash: 0,
      attackCd: 0,
      anim: this.rng() * Math.PI * 2,
    });
  }

  showMessage(msg) {
    this.message = msg;
    this.messageTimer = 5.5;
  }

  update(dt, input) {
    this.totalTime += dt;
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 24);
    if (this.messageTimer > 0) this.messageTimer -= dt;

    // Update snow regardless of mode
    const windMult = 1 + this.blizzard * 2.2;
    for (const s of this.snowflakes) {
      s.x += s.vx * windMult * dt;
      s.y += s.vy * windMult * dt;
      if (s.x < -10) s.x = 1410;
      if (s.y > 910) {
        s.y = -10;
        s.x = this.rng() * 1400;
      }
    }

    if (this.mode !== 'play') return;

    // Day/night progression
    const prevTime = this.timeOfDay;
    this.timeOfDay = (this.timeOfDay + dt / DAY_DURATION_SEC) % 1;
    if (prevTime > 0.8 && this.timeOfDay < 0.2) {
      this.day++;
      this.stats.score += 300;
      this.showMessage(`Day ${this.day} dawns — gather Relic Coils & build the Signal Beacon!`);
    }

    const night = this.getNightFactor();
    this.blizzard = 0.14 + night * 0.52 + Math.max(0, Math.sin(this.totalTime * 0.11)) * 0.22;

    // Player movement
    let mx = 0;
    let my = 0;
    if (input.keys.has('KeyW') || input.keys.has('ArrowUp')) my -= 1;
    if (input.keys.has('KeyS') || input.keys.has('ArrowDown')) my += 1;
    if (input.keys.has('KeyA') || input.keys.has('ArrowLeft')) mx -= 1;
    if (input.keys.has('KeyD') || input.keys.has('ArrowRight')) mx += 1;
    const len = Math.hypot(mx, my);
    const sprinting = input.keys.has('ShiftLeft') && this.player.stamina > 8 && len > 0;
    const moveSpd = sprinting ? 235 : 168;
    if (len > 0) {
      mx /= len;
      my /= len;
      this.player.vx += (mx * moveSpd - this.player.vx) * Math.min(1, dt * 11);
      this.player.vy += (my * moveSpd - this.player.vy) * Math.min(1, dt * 11);
    } else {
      this.player.vx *= Math.pow(0.001, dt);
      this.player.vy *= Math.pow(0.001, dt);
    }

    if (sprinting) this.player.stamina = Math.max(0, this.player.stamina - 24 * dt);
    else this.player.stamina = Math.min(100, this.player.stamina + 18 * dt);

    const prevX = this.player.x;
    const prevY = this.player.y;
    this.player.x = Math.max(36, Math.min(WORLD_W - 36, this.player.x + this.player.vx * dt));
    this.player.y = Math.max(36, Math.min(WORLD_H - 36, this.player.y + this.player.vy * dt));

    // Snow footprints trail
    this.stepDist += Math.hypot(this.player.x - prevX, this.player.y - prevY);
    if (this.stepDist > 18) {
      this.stepDist = 0;
      this.footprints.push({ x: this.player.x, y: this.player.y + 8, angle: this.player.angle, life: 12, maxLife: 12 });
      if (this.footprints.length > 48) this.footprints.shift();
    }
    for (let i = this.footprints.length - 1; i >= 0; i--) {
      this.footprints[i].life -= dt;
      if (this.footprints[i].life <= 0) this.footprints.splice(i, 1);
    }

    // Windchill direction & timber wall shelter check
    this.windAngle = 2.55 + Math.sin(this.totalTime * 0.09) * 0.38;
    const wxDir = Math.cos(this.windAngle);
    const wyDir = Math.sin(this.windAngle);
    this.sheltered = this.structures.some((st) => {
      if (st.type !== 'wall' && st.type !== 'watchtower') return false;
      const d = Math.hypot(st.x - this.player.x, st.y - this.player.y);
      if (d > 115) return false;
      const dot = ((this.player.x - st.x) * wxDir + (this.player.y - st.y) * wyDir) / (d || 1);
      return dot > 0.2;
    });
    if (this.player.inv.coil > 0) this.medals.relic = true;

    if (this.player.attackCd > 0) this.player.attackCd -= dt;
    if (this.player.shootCd > 0) this.player.shootCd -= dt;
    if (this.player.swingTimer > 0) this.player.swingTimer -= dt;
    if (this.player.hurtFlash > 0) this.player.hurtFlash -= dt;

    // Vitals: Hunger & Warmth
    this.player.hunger = Math.max(0, this.player.hunger - 0.85 * dt);
    const biome = this.getBiomeAt(this.player.x, this.player.y);
    let warmRate = -(1.4 + night * 4.2 + this.blizzard * 2.1) * biome.cold;
    if (this.player.gear.cloak && warmRate < 0) warmRate *= 0.55;
    if (this.sheltered && warmRate < 0) warmRate *= 0.5;
    if (this.player.gear.torch) warmRate += 2.6;

    for (const st of this.structures) {
      if (st.warmth > 0 && Math.hypot(st.x - this.player.x, st.y - this.player.y) < 185) {
        warmRate += st.warmth;
      }
    }
    this.player.warmth = Math.max(0, Math.min(100, this.player.warmth + warmRate * dt));

    if (this.player.hunger <= 0 || this.player.warmth <= 0) {
      this.player.hp = Math.max(0, this.player.hp - 5.5 * dt);
    } else if (this.player.hunger > 70 && this.player.warmth > 65) {
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + 1.6 * dt);
    }

    if (this.player.hp <= 0) {
      this.mode = 'gameover';
      return;
    }

    // Structures: Watchtowers & Spike Traps
    for (const st of this.structures) {
      st.pulse += dt * 3;
      if (st.type === 'campfire' || st.type === 'forge' || st.type === 'beacon') {
        if (this.rng() < dt * 10) {
          this.particles.push({
            x: st.x + (this.rng() - 0.5) * 14,
            y: st.y - 6,
            vx: (this.rng() - 0.5) * 18,
            vy: -32 - this.rng() * 44,
            r: 2 + this.rng() * 2.5,
            color: this.rng() < 0.5 ? '#ff9f43' : '#ffe066',
            life: 0.45,
            maxLife: 0.45,
          });
        }
      }
      if (st.type === 'watchtower') {
        st.fireCd -= dt;
        if (st.fireCd <= 0 && this.enemies.length > 0) {
          let nearest = null;
          let bestD = st.range;
          for (const e of this.enemies) {
            const d = Math.hypot(e.x - st.x, e.y - st.y);
            if (d < bestD) {
              bestD = d;
              nearest = e;
            }
          }
          if (nearest) {
            st.fireCd = st.fireRate;
            const a = Math.atan2(nearest.y - st.y, nearest.x - st.x);
            this.projectiles.push({
              x: st.x,
              y: st.y - 12,
              vx: Math.cos(a) * 440,
              vy: Math.sin(a) * 440,
              damage: st.damage,
              life: 0.85,
              color: '#ffcf5c',
            });
            sound.playShoot();
          }
        }
      }
    }

    // Enemy spawning
    this.raidWaveTimer -= dt;
    const maxEnemies = this.isNight() ? 5 + this.day * 2 : 3;
    if (this.raidWaveTimer <= 0 && this.enemies.length < maxEnemies) {
      this.raidWaveTimer = this.isNight() ? 4.2 : 9.5;
      const a = this.rng() * Math.PI * 2;
      const dist = 420 + this.rng() * 140;
      const ex = Math.max(50, Math.min(WORLD_W - 50, this.player.x + Math.cos(a) * dist));
      const ey = Math.max(50, Math.min(WORLD_H - 50, this.player.y + Math.sin(a) * dist));
      const kind = this.isNight() ? (this.rng() < 0.28 ? 'brute' : 'stalker') : 'wolf';
      this.spawnEnemy(kind, ex, ey);
    }

    // Update enemies
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      e.anim += dt * 7;
      if (e.hitFlash > 0) e.hitFlash -= dt;
      if (e.attackCd > 0) e.attackCd -= dt;

      if (e.hp <= 0) {
        this.stats.slain++;
        this.stats.score += e.score;
        this.player.inv[e.drop] = (this.player.inv[e.drop] || 0) + 1;
        this.emitParticles(e.x, e.y, e.eyeColor, 16, 130);
        this.addFloater(e.x, e.y - 16, `+1 ${e.drop.toUpperCase()}`, '#ffd97d');
        this.enemies.splice(i, 1);
        continue;
      }

      // Target nearest wall/structure blocking path or player
      const dx = this.player.x - e.x;
      const dy = this.player.y - e.y;
      const dist = Math.hypot(dx, dy) || 1;
      let slow = 1;

      for (let j = this.structures.length - 1; j >= 0; j--) {
        const st = this.structures[j];
        const sd = Math.hypot(e.x - st.x, e.y - st.y);
        if (st.type === 'spikes' && sd < st.radius + e.radius) {
          slow = 0.45;
          if (e.attackCd <= 0) {
            e.hp -= st.damage;
            e.hitFlash = 0.12;
            e.attackCd = 0.7;
            this.emitParticles(e.x, e.y, '#ff6961', 6, 80);
            this.addFloater(e.x, e.y - 16, `-${st.damage}`, '#ff8070');
          }
        } else if (st.type === 'wall' && sd < st.radius + e.radius + 4) {
          const pushA = Math.atan2(e.y - st.y, e.x - st.x);
          e.x = st.x + Math.cos(pushA) * (st.radius + e.radius + 4);
          e.y = st.y + Math.sin(pushA) * (st.radius + e.radius + 4);
          if (e.attackCd <= 0) {
            st.hp -= e.damage;
            e.attackCd = 0.9;
            this.emitParticles(st.x, st.y, '#c9884f', 6, 80);
            if (st.hp <= 0) this.structures.splice(j, 1);
          }
        }
      }

      e.vx += ((dx / dist) * e.speed * slow - e.vx) * Math.min(1, dt * 6);
      e.vy += ((dy / dist) * e.speed * slow - e.vy) * Math.min(1, dt * 6);
      e.x += e.vx * dt;
      e.y += e.vy * dt;

      if (dist < e.radius + this.player.radius + 6 && e.attackCd <= 0) {
        this.player.hp = Math.max(0, this.player.hp - e.damage);
        this.player.hurtFlash = 0.25;
        e.attackCd = 1.05;
        this.shake = Math.max(this.shake, 7);
        sound.playHurt();
        this.addFloater(this.player.x, this.player.y - 24, `-${e.damage} HP`, '#ff4d6d');
      }
    }

    // Update projectiles
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      this.particles.push({
        x: p.x,
        y: p.y,
        vx: (this.rng() - 0.5) * 20,
        vy: (this.rng() - 0.5) * 20,
        r: 2.1,
        color: p.color,
        life: 0.16,
        maxLife: 0.16,
      });
      let hit = false;
      for (const e of this.enemies) {
        if (Math.hypot(e.x - p.x, e.y - p.y) < e.radius + 8) {
          e.hp -= p.damage;
          e.hitFlash = 0.15;
          this.emitParticles(e.x, e.y, '#ffae42', 10, 130);
          this.addFloater(e.x, e.y - 16, `-${p.damage}`, '#ffd166');
          hit = true;
          break;
        }
      }
      if (hit || p.life <= 0) this.projectiles.splice(i, 1);
    }

    // Update particles & floaters
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) this.particles.splice(i, 1);
    }
    for (let i = this.floaters.length - 1; i >= 0; i--) {
      const f = this.floaters[i];
      f.y -= 28 * dt;
      f.life -= dt;
      if (f.life <= 0) this.floaters.splice(i, 1);
    }

    // Smooth camera
    this.camera.x += (this.player.x - this.camera.x) * Math.min(1, dt * 8);
    this.camera.y += (this.player.y - this.camera.y) * Math.min(1, dt * 8);
  }
}
