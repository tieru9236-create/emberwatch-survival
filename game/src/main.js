// EMBERWATCH — Entrypoint, Input Controller, Game Loop & Deterministic Showcase Shots

import { RECIPES, WORLD_H, WORLD_W } from './config.js';
import { SurvivalWorld } from './world.js';
import { Renderer } from './render.js';

const canvas = document.getElementById('game');
const renderer = new Renderer(canvas);

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed')) || 7;
const shot = params.get('shot');

let world = new SurvivalWorld(seed);

const input = {
  keys: new Set(),
  mouseX: 640,
  mouseY: 360,
  down: false,
};

function screenToWorld(sx, sy) {
  const w = renderer.w;
  const h = renderer.h;
  const camX = Math.max(w * 0.5, Math.min(WORLD_W - w * 0.5, world.camera.x));
  const camY = Math.max(h * 0.5, Math.min(WORLD_H - h * 0.5, world.camera.y));
  return {
    x: sx - (w * 0.5 - camX),
    y: sy - (h * 0.5 - camY),
  };
}

function setupShowcaseShot(shotName) {
  world = new SurvivalWorld(7);
  world.mode = 'play';
  const cx = world.player.x;
  const cy = world.player.y;

  // Clear nearby nodes so base layout looks crisp
  world.nodes = world.nodes.filter((n) => Math.hypot(n.x - cx, n.y - cy) > 155);

  // Common fortified camp structures
  const place = (id, dx, dy) => {
    world.selectedBuild = id;
    world.placeStructure(cx + dx, cy + dy, true);
    world.floaters = [];
  };

  if (shotName === 'cover') {
    // Dusk action showcase: warm campfire, fortified camp, watchtower, wolf battle & slash spark
    world.day = 3;
    world.timeOfDay = 0.81; // dramatic dusk/early night
    world.blizzard = 0.45;
    world.player.gear.axe = true;
    world.player.gear.spear = true;
    world.player.gear.torch = true;
    world.player.gear.cloak = true;
    world.player.hp = 88;
    world.player.hunger = 76;
    world.player.warmth = 84;
    world.player.inv = { wood: 14, stone: 9, berry: 5, iron: 4, resin: 3, coil: 1, ration: 2, salve: 2 };
    world.stats = { gathered: 46, built: 11, slain: 7, score: 2480 };

    place('campfire', -65, -20);
    place('forge', -125, -75);
    place('watchtower', -115, 70);
    place('wall', 72, -62);
    place('wall', 82, -16);
    place('wall', 82, 32);
    place('spikes', 124, -14);
    place('spikes', 124, 34);

    world.selectedBuild = 'watchtower';
    world.player.x = cx + 22;
    world.player.y = cy + 6;
    world.player.angle = -0.15;
    world.player.swingTimer = 0.16;
    world.player.swingDir = -0.15;
    world.sheltered = true;
    world.medals = { spark: true, palisade: true, forger: true, relic: true, beacon: false };
    for (let i = 0; i < 7; i++) {
      world.footprints.push({ x: cx - 55 + i * 12, y: cy + 28 - i * 3, angle: -0.2, life: 6 + i, maxLife: 12 });
    }

    world.spawnEnemy('wolf', cx + 105, cy - 6);
    world.enemies[0].hp = 24;
    world.enemies[0].hitFlash = 0.1;
    world.spawnEnemy('stalker', cx + 185, cy + 48);
    world.spawnEnemy('wolf', cx + 170, cy - 95);

    world.emitParticles(cx + 98, cy - 6, '#ff9436', 18, 120);
    world.addFloater(cx + 102, cy - 30, '-34', '#ff785a');
    world.addFloater(cx - 65, cy - 50, 'WARMTH +18/s', '#ffd452');
    world.projectiles.push({
      x: cx + 45,
      y: cy + 56,
      vx: 420,
      vy: -60,
      damage: 24,
      life: 0.7,
      color: '#ffcf5c',
    });
    world.showMessage('Dusk falls — defend the palisade & collect 1 more Relic Coil!');
  } else if (shotName === 'gather') {
    // Bright daylight gathering + open 14-recipe crafting panel
    world.day = 2;
    world.timeOfDay = 0.5; // crisp daylight
    world.blizzard = 0.12;
    world.craftOpen = true;
    world.player.gear.axe = true;
    world.player.gear.pickaxe = true;
    world.player.hp = 96;
    world.player.hunger = 82;
    world.player.warmth = 78;
    world.player.inv = { wood: 11, stone: 8, berry: 6, iron: 3, resin: 2, coil: 1, ration: 2, salve: 1 };
    world.stats = { gathered: 32, built: 6, slain: 3, score: 1410 };

    place('campfire', 85, -30);
    place('forge', 155, -55);
    place('wall', 140, 50);
    place('spikes', 190, 50);

    // Put fresh resource nodes right beside player for clear gathering action
    world.nodes.push(
      { id: 901, type: 'tree', x: cx + 46, y: cy - 10, hp: 14, maxHp: 36, yieldAmt: 3, radius: 20, hitFlash: 0.1, swayOffset: 0.3 },
      { id: 902, type: 'iron', x: cx + 115, y: cy + 95, hp: 56, maxHp: 56, yieldAmt: 2, radius: 18, hitFlash: 0, swayOffset: 1.1 },
      { id: 903, type: 'berry', x: cx + 15, y: cy + 105, hp: 20, maxHp: 20, yieldAmt: 2, radius: 14, hitFlash: 0, swayOffset: 2.0 },
      { id: 904, type: 'resin', x: cx + 240, y: cy - 15, hp: 40, maxHp: 40, yieldAmt: 2, radius: 14, hitFlash: 0, swayOffset: 0.7 },
    );

    world.player.angle = -0.1;
    world.player.swingTimer = 0.15;
    world.player.swingDir = -0.1;
    world.emitParticles(cx + 46, cy - 10, '#c9884f', 14, 100);
    world.addFloater(cx + 46, cy - 38, '+4 TIMBER', '#e0a96d');
    world.spawnEnemy('wolf', cx + 250, cy + 115);
    world.showMessage('Crafted Stone Axe & Iron Pickaxe — 14 blueprints ready.');
  } else if (shotName === 'night') {
    // Deep midnight blizzard raid with dramatic warm multi-light glow & tower defense
    world.day = 4;
    world.timeOfDay = 0.02; // pitch midnight
    world.blizzard = 0.85;
    world.player.gear.axe = true;
    world.player.gear.spear = true;
    world.player.gear.torch = true;
    world.player.gear.cloak = true;
    world.player.gear.lantern = true;
    world.player.hp = 79;
    world.player.hunger = 64;
    world.player.warmth = 72;
    world.player.inv = { wood: 10, stone: 7, berry: 4, iron: 5, resin: 4, coil: 2, ration: 1, salve: 2 };
    world.stats = { gathered: 71, built: 15, slain: 16, score: 4290 };

    place('campfire', -15, -10);
    place('watchtower', -110, -80);
    place('watchtower', -105, 85);
    place('forge', -160, 0);
    place('wall', 75, -80);
    place('wall', 82, -32);
    place('wall', 82, 18);
    place('wall', 75, 68);
    place('spikes', 124, -40);
    place('spikes', 124, 14);
    place('spikes', 124, 62);

    world.player.x = cx + 28;
    world.player.y = cy + 12;
    world.player.angle = 0.05;
    world.sheltered = true;
    world.medals = { spark: true, palisade: true, forger: true, relic: true, beacon: false };
    for (let i = 0; i < 6; i++) {
      world.footprints.push({ x: cx - 35 + i * 11, y: cy + 32 - i * 4, angle: -0.25, life: 7 + i, maxLife: 12 });
    }

    world.spawnEnemy('brute', cx + 150, cy + 16);
    world.enemies[0].hp = 112;
    world.enemies[0].hitFlash = 0.1;
    world.spawnEnemy('stalker', cx + 140, cy - 55);
    world.spawnEnemy('stalker', cx + 145, cy + 82);
    world.spawnEnemy('wolf', cx + 225, cy - 18);

    world.projectiles.push(
      { x: cx + 70, y: cy - 42, vx: 440, vy: 25, damage: 24, life: 0.7, color: '#ffcf5c' },
      { x: cx + 95, y: cy + 36, vx: 440, vy: -30, damage: 28, life: 0.7, color: '#ff9436' },
    );
    world.emitParticles(cx + 140, cy + 14, '#ff7847', 22, 140);
    world.addFloater(cx + 148, cy - 18, '-28', '#ffd166');
    world.addFloater(cx + 132, cy - 68, '-18 SPIKE', '#ff6961');
    world.showMessage('NIGHT 4 STORM RAID — Watchtowers engaging Rime Brute!');
  } else if (shotName === 'victory') {
    // Dawn golden sky + ignited Signal Beacon beam + rescue victory summary card
    world.day = 5;
    world.timeOfDay = 0.26; // golden dawn
    world.blizzard = 0.18;
    world.player.gear.axe = true;
    world.player.gear.pickaxe = true;
    world.player.gear.spear = true;
    world.player.gear.torch = true;
    world.player.gear.cloak = true;
    world.player.hp = 112;
    world.player.maxHp = 125;
    world.player.hunger = 84;
    world.player.warmth = 95;
    world.player.inv = { wood: 9, stone: 5, berry: 3, iron: 2, resin: 1, coil: 0, ration: 2, salve: 1 };
    world.stats = { gathered: 94, built: 18, slain: 23, score: 6840 };

    place('campfire', -195, 65);
    place('watchtower', -290, -35);
    place('watchtower', -115, -85);
    place('wall', -255, 130);
    place('wall', -195, 130);
    place('beacon', -235, 10); // golden sky beam clearly visible on left while victory card sits on right

    world.medals = { spark: true, palisade: true, forger: true, relic: true, beacon: true };
    world.sheltered = true;
    world.player.x = cx - 155;
    world.player.y = cy + 80;
    world.camera.x = cx;
    world.camera.y = cy;
    return;
  }

  world.camera.x = world.player.x;
  world.camera.y = world.player.y;
}

function handleResize() {
  renderer.resize(window.innerWidth, window.innerHeight);
}
window.addEventListener('resize', handleResize);
handleResize();

window.addEventListener('keydown', (e) => {
  input.keys.add(e.code);
  if (world.mode === 'title' && (e.code === 'Enter' || e.code === 'Space')) {
    world.mode = 'play';
    return;
  }
  if ((world.mode === 'victory' || world.mode === 'gameover') && e.code === 'KeyR') {
    world = new SurvivalWorld(Math.floor(Math.random() * 9999) + 1);
    world.mode = 'play';
    return;
  }
  if (world.mode !== 'play') return;

  if (e.code === 'KeyC') world.craftOpen = !world.craftOpen;
  if (e.code === 'KeyQ') world.consume(world.player.inv.ration > 0 ? 'ration' : 'berry');
  if (e.code === 'KeyE') world.consume('salve');
  if (e.code === 'KeyB') {
    const mw = screenToWorld(input.mouseX, input.mouseY);
    world.placeStructure(mw.x, mw.y);
  }
  const numMap = { Digit1: 'campfire', Digit2: 'wall', Digit3: 'spikes', Digit4: 'watchtower', Digit5: 'forge', Digit6: 'beacon' };
  if (numMap[e.code]) world.craftOrSelect(numMap[e.code]);
});

window.addEventListener('keyup', (e) => {
  input.keys.delete(e.code);
});

canvas.addEventListener('mousemove', (e) => {
  const rect = canvas.getBoundingClientRect();
  input.mouseX = ((e.clientX - rect.left) / rect.width) * renderer.w;
  input.mouseY = ((e.clientY - rect.top) / rect.height) * renderer.h;
  if (world.mode === 'play') {
    const mw = screenToWorld(input.mouseX, input.mouseY);
    world.player.angle = Math.atan2(mw.y - world.player.y, mw.x - world.player.x);
  }
});

canvas.addEventListener('mousedown', (e) => {
  if (world.mode === 'title') {
    world.mode = 'play';
    return;
  }
  if (world.mode !== 'play') return;

  // Check if clicking a recipe in craft menu
  if (world.craftOpen && e.button === 0 && input.mouseX >= 16 && input.mouseX <= 306 && input.mouseY >= 190 && input.mouseY <= 576) {
    const idx = Math.floor((input.mouseY - 194) / 27);
    if (idx >= 0 && idx < RECIPES.length) {
      world.craftOrSelect(RECIPES[idx].id);
      return;
    }
  }

  const mw = screenToWorld(input.mouseX, input.mouseY);
  if (e.button === 0) {
    input.down = true;
    world.performAction(mw.x, mw.y);
  } else if (e.button === 2) {
    if (world.player.gear.lantern && input.keys.has('ShiftLeft')) {
      world.fireFlareBolt(mw.x, mw.y);
    } else {
      world.placeStructure(mw.x, mw.y);
    }
  }
});

canvas.addEventListener('mouseup', () => {
  input.down = false;
});
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

if (shot) {
  setupShowcaseShot(shot);
  function renderShot() {
    handleResize();
    renderer.render(world, null);
    requestAnimationFrame(renderShot);
  }
  renderShot();
} else {
  let last = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (input.down && world.mode === 'play') {
      const mw = screenToWorld(input.mouseX, input.mouseY);
      world.performAction(mw.x, mw.y);
    }
    world.update(dt, input);
    renderer.render(world, screenToWorld(input.mouseX, input.mouseY));
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
}
