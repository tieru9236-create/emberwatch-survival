// EMBERWATCH — High-Detail 2D Canvas Renderer, Dynamic Night Lighting & Arcade-Grade HUD

import {
  RECIPES,
  RESOURCES,
  TARGET_DAYS,
  TILE_SIZE,
  WORLD_COLS,
  WORLD_H,
  WORLD_ROWS,
  WORLD_W,
} from './config.js';

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.lightCanvas = document.createElement('canvas');
    this.lightCtx = this.lightCanvas.getContext('2d');
    this.w = 1280;
    this.h = 720;
  }

  resize(w, h) {
    this.w = Math.max(320, Math.floor(w));
    this.h = Math.max(240, Math.floor(h));
    if (this.canvas.width !== this.w || this.canvas.height !== this.h) {
      this.canvas.width = this.w;
      this.canvas.height = this.h;
      this.lightCanvas.width = this.w;
      this.lightCanvas.height = this.h;
    }
  }

  roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  render(world, mouseWorld) {
    const ctx = this.ctx;
    const w = this.w;
    const h = this.h;

    const shakeX = world.shake > 0 ? (Math.random() - 0.5) * world.shake : 0;
    const shakeY = world.shake > 0 ? (Math.random() - 0.5) * world.shake : 0;
    const camX = Math.max(w * 0.5, Math.min(WORLD_W - w * 0.5, world.camera.x)) + shakeX;
    const camY = Math.max(h * 0.5, Math.min(WORLD_H - h * 0.5, world.camera.y)) + shakeY;
    const ox = w * 0.5 - camX;
    const oy = h * 0.5 - camY;

    ctx.fillStyle = '#0e1721';
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.translate(ox, oy);

    this.drawTerrain(ctx, world, camX, camY, w, h);
    this.drawGroundEffects(ctx, world);
    this.drawStructures(ctx, world);
    this.drawNodes(ctx, world, camX, camY, w, h);
    this.drawEnemies(ctx, world);
    this.drawPlayer(ctx, world);
    this.drawProjectiles(ctx, world);
    this.drawParticles(ctx, world);
    this.drawFloaters(ctx, world);

    // Placement ghost when building
    if (world.mode === 'play' && mouseWorld && !world.craftOpen) {
      const rec = RECIPES.find((r) => r.id === world.selectedBuild && r.kind === 'structure');
      if (rec && Math.hypot(mouseWorld.x - world.player.x, mouseWorld.y - world.player.y) < 170) {
        const ok = world.canAfford(rec.cost);
        ctx.save();
        ctx.strokeStyle = ok ? 'rgba(120, 245, 170, 0.65)' : 'rgba(255, 100, 100, 0.55)';
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.arc(mouseWorld.x, mouseWorld.y, rec.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    ctx.restore();

    // Dynamic lighting & dawn/dusk/night atmosphere
    this.drawLighting(ctx, world, ox, oy, w, h);

    // Snowfall overlay
    this.drawSnow(ctx, world, w, h);

    // HUD
    this.drawHUD(ctx, world, w, h);

    if (world.mode === 'title') this.drawTitleOverlay(ctx, w, h);
    else if (world.mode === 'victory') this.drawVictoryOverlay(ctx, world, w, h);
    else if (world.mode === 'gameover') this.drawGameOverOverlay(ctx, world, w, h);
  }

  drawTerrain(ctx, world, camX, camY, w, h) {
    const c0 = Math.max(0, Math.floor((camX - w * 0.55) / TILE_SIZE));
    const c1 = Math.min(WORLD_COLS - 1, Math.ceil((camX + w * 0.55) / TILE_SIZE));
    const r0 = Math.max(0, Math.floor((camY - h * 0.55) / TILE_SIZE));
    const r1 = Math.min(WORLD_ROWS - 1, Math.ceil((camY + h * 0.55) / TILE_SIZE));

    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        const b = world.tiles[r * WORLD_COLS + c];
        const x = c * TILE_SIZE;
        const y = r * TILE_SIZE;
        ctx.fillStyle = (c + r) % 2 === 0 ? b.color : b.accent;
        ctx.fillRect(x, y, TILE_SIZE + 1, TILE_SIZE + 1);

        // Subtle organic biome detail
        const hash = ((c * 73856093) ^ (r * 19349663)) & 255;
        if (b.id === 'pinewood' && hash < 55) {
          ctx.fillStyle = 'rgba(220, 236, 245, 0.14)';
          ctx.beginPath();
          ctx.ellipse(x + 22, y + 22, 13, 8, (hash % 5) * 0.4, 0, Math.PI * 2);
          ctx.fill();
        } else if (b.id === 'lake' && hash < 70) {
          ctx.strokeStyle = 'rgba(235, 250, 255, 0.25)';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(x + 8, y + 12);
          ctx.lineTo(x + 28, y + 26);
          ctx.lineTo(x + 36, y + 20);
          ctx.stroke();
        } else if (b.id === 'ruins' && hash < 90) {
          ctx.strokeStyle = 'rgba(20, 18, 28, 0.35)';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(x + 4, y + 4, TILE_SIZE - 8, TILE_SIZE - 8);
        } else if (b.id === 'vent' && hash < 60) {
          ctx.strokeStyle = 'rgba(255, 118, 46, 0.45)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(x + 10, y + 20);
          ctx.lineTo(x + 24, y + 26);
          ctx.lineTo(x + 34, y + 16);
          ctx.stroke();
        }
      }
    }
  }

  drawGroundEffects(ctx, world) {
    // Warm melted-snow earth rings under heat sources
    for (const st of world.structures) {
      if (st.warmth > 0) {
        const rad = st.type === 'beacon' ? 108 : st.type === 'campfire' ? 84 : 66;
        const g = ctx.createRadialGradient(st.x, st.y, 12, st.x, st.y, rad);
        g.addColorStop(0, 'rgba(92, 62, 42, 0.62)');
        g.addColorStop(0.6, 'rgba(66, 54, 42, 0.34)');
        g.addColorStop(1, 'rgba(66, 54, 42, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(st.x, st.y, rad, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Snow footprints trail
    for (const fp of world.footprints) {
      ctx.save();
      ctx.translate(fp.x, fp.y);
      ctx.rotate(fp.angle);
      ctx.globalAlpha = Math.max(0, (fp.life / fp.maxLife) * 0.42);
      ctx.fillStyle = '#0e1824';
      ctx.beginPath();
      ctx.ellipse(-2, -3, 3.5, 2, 0, 0, Math.PI * 2);
      ctx.ellipse(2, 3, 3.5, 2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  drawNodes(ctx, world, camX, camY, w, h) {
    for (const n of world.nodes) {
      if (Math.abs(n.x - camX) > w * 0.6 || Math.abs(n.y - camY) > h * 0.6) continue;
      ctx.save();
      ctx.translate(n.x, n.y);

      // Ground shadow
      ctx.fillStyle = 'rgba(7, 12, 18, 0.36)';
      ctx.beginPath();
      ctx.ellipse(4, 12, n.radius * 0.95, n.radius * 0.45, 0, 0, Math.PI * 2);
      ctx.fill();

      if (n.type === 'tree') {
        const sway = Math.sin(world.totalTime * 1.7 + n.swayOffset) * 2.2;
        ctx.fillStyle = '#5c3c24';
        ctx.fillRect(-5, 0, 10, 15);
        // Layered snowy pine canopy
        const layers = [
          { y: -4, r: 22, c: '#193b30' },
          { y: -15, r: 17, c: '#235243' },
          { y: -25, r: 11, c: '#d8e8f2' },
        ];
        for (const l of layers) {
          ctx.fillStyle = n.hitFlash > 0 ? '#ffffff' : l.c;
          ctx.beginPath();
          ctx.moveTo(sway, l.y - l.r);
          ctx.lineTo(-l.r * 0.95, l.y + l.r * 0.65);
          ctx.lineTo(l.r * 0.95, l.y + l.r * 0.65);
          ctx.closePath();
          ctx.fill();
        }
      } else if (n.type === 'rock' || n.type === 'iron') {
        ctx.fillStyle = n.hitFlash > 0 ? '#ffffff' : n.type === 'iron' ? '#4d6778' : '#6c7a89';
        ctx.beginPath();
        ctx.moveTo(-16, 8);
        ctx.lineTo(-12, -11);
        ctx.lineTo(3, -16);
        ctx.lineTo(17, -6);
        ctx.lineTo(15, 10);
        ctx.closePath();
        ctx.fill();
        // Highlight facet
        ctx.fillStyle = n.type === 'iron' ? '#7de0ff' : '#9fb0c2';
        ctx.beginPath();
        ctx.moveTo(-6, -8);
        ctx.lineTo(3, -13);
        ctx.lineTo(10, -4);
        ctx.lineTo(-1, -1);
        ctx.closePath();
        ctx.fill();
      } else if (n.type === 'berry') {
        ctx.fillStyle = n.hitFlash > 0 ? '#fff' : '#265c42';
        ctx.beginPath();
        ctx.arc(0, 0, 14, 0, Math.PI * 2);
        ctx.fill();
        const dots = [
          [-5, -4],
          [5, -3],
          [0, 4],
          [-6, 4],
          [6, 3],
        ];
        ctx.fillStyle = '#ff4d6d';
        for (const [bx, by] of dots) {
          ctx.beginPath();
          ctx.arc(bx, by, 3, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (n.type === 'resin') {
        ctx.fillStyle = 'rgba(255, 145, 50, 0.25)';
        ctx.beginPath();
        ctx.arc(0, 0, 22, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = n.hitFlash > 0 ? '#fff' : '#ff8c2e';
        ctx.beginPath();
        ctx.moveTo(0, -16);
        ctx.lineTo(11, -2);
        ctx.lineTo(7, 12);
        ctx.lineTo(-8, 12);
        ctx.lineTo(-11, -3);
        ctx.closePath();
        ctx.fill();
      } else if (n.type === 'coil') {
        ctx.fillStyle = 'rgba(255, 215, 80, 0.25)';
        ctx.beginPath();
        ctx.arc(0, 0, 22, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffd452';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 0, 11, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#fff5bd';
        ctx.beginPath();
        ctx.arc(0, 0, 5, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }
  }

  drawStructures(ctx, world) {
    for (const st of world.structures) {
      ctx.save();
      ctx.translate(st.x, st.y);

      // Shadow
      ctx.fillStyle = 'rgba(0,0,0,0.38)';
      ctx.beginPath();
      ctx.ellipse(3, 12, st.radius, st.radius * 0.45, 0, 0, Math.PI * 2);
      ctx.fill();

      if (st.type === 'campfire') {
        // Stone ring
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          ctx.fillStyle = '#738290';
          ctx.beginPath();
          ctx.arc(Math.cos(a) * 15, Math.sin(a) * 11, 5.5, 0, Math.PI * 2);
          ctx.fill();
        }
        // Crossed logs
        ctx.strokeStyle = '#6b4226';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(-10, -5);
        ctx.lineTo(10, 6);
        ctx.moveTo(10, -5);
        ctx.lineTo(-10, 6);
        ctx.stroke();
        // Flickering flames
        const f = Math.sin(world.totalTime * 11 + st.pulse) * 3;
        ctx.fillStyle = '#ff6b2b';
        ctx.beginPath();
        ctx.moveTo(0, -24 + f);
        ctx.lineTo(-11, 4);
        ctx.lineTo(11, 4);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ffd452';
        ctx.beginPath();
        ctx.moveTo(0, -15 + f * 0.6);
        ctx.lineTo(-6, 3);
        ctx.lineTo(6, 3);
        ctx.closePath();
        ctx.fill();
      } else if (st.type === 'wall') {
        ctx.fillStyle = '#875532';
        this.roundRect(ctx, -19, -15, 38, 28, 5);
        ctx.fill();
        ctx.strokeStyle = '#4f2f19';
        ctx.lineWidth = 2;
        ctx.stroke();
        // Log grooves
        ctx.strokeStyle = '#694024';
        for (let lx = -10; lx <= 10; lx += 10) {
          ctx.beginPath();
          ctx.moveTo(lx, -14);
          ctx.lineTo(lx, 12);
          ctx.stroke();
        }
        ctx.fillStyle = '#d1b58e';
        ctx.fillRect(-19, -4, 38, 4);
      } else if (st.type === 'spikes') {
        ctx.fillStyle = '#5c4332';
        ctx.fillRect(-16, -10, 32, 20);
        ctx.fillStyle = '#d4e0eb';
        const pts = [
          [-10, -2],
          [0, -4],
          [10, -2],
          [-6, 6],
          [6, 6],
        ];
        for (const [px, py] of pts) {
          ctx.beginPath();
          ctx.moveTo(px, py - 12);
          ctx.lineTo(px - 4, py + 2);
          ctx.lineTo(px + 4, py + 2);
          ctx.closePath();
          ctx.fill();
        }
      } else if (st.type === 'watchtower') {
        // Tower timber legs, cross-bracing & snowy platform
        ctx.fillStyle = '#5e3b22';
        ctx.fillRect(-14, -28, 28, 36);
        ctx.strokeStyle = '#3d2414';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-13, -24);
        ctx.lineTo(13, 6);
        ctx.moveTo(13, -24);
        ctx.lineTo(-13, 6);
        ctx.stroke();
        // Platform + snowy rim
        ctx.fillStyle = '#99643d';
        ctx.fillRect(-22, -36, 44, 13);
        ctx.strokeRect(-22, -36, 44, 13);
        ctx.fillStyle = '#e6f2fa';
        ctx.fillRect(-22, -38, 44, 4);
        // Crossbow turret + brazier flame
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(0, -31);
        ctx.lineTo(16, -31);
        ctx.moveTo(10, -37);
        ctx.lineTo(10, -25);
        ctx.stroke();
        ctx.fillStyle = '#ff9f43';
        ctx.beginPath();
        ctx.arc(-8, -42, 6 + Math.sin(world.totalTime * 10) * 1.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff3b0';
        ctx.beginPath();
        ctx.arc(-8, -42, 3, 0, Math.PI * 2);
        ctx.fill();
      } else if (st.type === 'forge') {
        ctx.fillStyle = '#57626e';
        this.roundRect(ctx, -20, -18, 40, 30, 6);
        ctx.fill();
        ctx.fillStyle = '#ff6b2b';
        ctx.beginPath();
        ctx.arc(0, 2, 9, Math.PI, 0);
        ctx.fill();
        ctx.fillStyle = '#ffd452';
        ctx.beginPath();
        ctx.arc(0, 2, 5, Math.PI, 0);
        ctx.fill();
      } else if (st.type === 'beacon') {
        // Grand Signal Beacon
        ctx.fillStyle = '#667585';
        ctx.beginPath();
        ctx.moveTo(-28, 14);
        ctx.lineTo(-18, -32);
        ctx.lineTo(18, -32);
        ctx.lineTo(28, 14);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#ffd452';
        ctx.lineWidth = 3;
        ctx.stroke();

        // Skyward beam of golden rescue light
        const beamGrad = ctx.createLinearGradient(0, -32, 0, -520);
        beamGrad.addColorStop(0, 'rgba(255, 224, 110, 0.92)');
        beamGrad.addColorStop(0.5, 'rgba(255, 165, 60, 0.42)');
        beamGrad.addColorStop(1, 'rgba(255, 200, 90, 0)');
        ctx.fillStyle = beamGrad;
        ctx.fillRect(-18, -520, 36, 488);

        ctx.fillStyle = '#fff9d6';
        ctx.beginPath();
        ctx.arc(0, -32, 16 + Math.sin(world.totalTime * 9) * 3, 0, Math.PI * 2);
        ctx.fill();
      }

      // Damaged HP bar
      if (st.hp < st.maxHp) {
        ctx.fillStyle = 'rgba(0,0,0,0.6)';
        ctx.fillRect(-18, 16, 36, 5);
        ctx.fillStyle = '#5ce08b';
        ctx.fillRect(-18, 16, 36 * (st.hp / st.maxHp), 5);
      }
      ctx.restore();
    }
  }

  drawEnemies(ctx, world) {
    for (const e of world.enemies) {
      ctx.save();
      ctx.translate(e.x, e.y);

      // Shadow
      ctx.fillStyle = 'rgba(0,0,0,0.38)';
      ctx.beginPath();
      ctx.ellipse(2, e.radius * 0.75, e.radius, e.radius * 0.45, 0, 0, Math.PI * 2);
      ctx.fill();

      const bob = Math.sin(e.anim) * 2.5;
      if (e.kind === 'wolf') {
        // Tail & legs
        ctx.strokeStyle = '#7c93a8';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(-14, 2 + bob);
        ctx.lineTo(-22, -4 + bob);
        ctx.stroke();
        ctx.fillStyle = e.hitFlash > 0 ? '#ffffff' : e.color;
        ctx.beginPath();
        ctx.ellipse(0, bob, 17, 11.5, 0, 0, Math.PI * 2);
        ctx.fill();
        // Frost mane tuft
        ctx.fillStyle = '#dcebf7';
        ctx.beginPath();
        ctx.ellipse(5, bob - 1, 8, 6, 0, 0, Math.PI * 2);
        ctx.fill();
        // Ears
        ctx.fillStyle = e.hitFlash > 0 ? '#ffffff' : e.color;
        ctx.beginPath();
        ctx.moveTo(-9, -6 + bob);
        ctx.lineTo(-14, -18 + bob);
        ctx.lineTo(-3, -10 + bob);
        ctx.moveTo(9, -6 + bob);
        ctx.lineTo(14, -18 + bob);
        ctx.lineTo(3, -10 + bob);
        ctx.fill();
      } else if (e.kind === 'stalker') {
        ctx.fillStyle = 'rgba(255, 45, 95, 0.22)';
        ctx.beginPath();
        ctx.arc(0, bob, 25, 0, Math.PI * 2);
        ctx.fill();
        // Shadow wisps
        ctx.strokeStyle = '#47284f';
        ctx.lineWidth = 3;
        for (let k = -1; k <= 1; k++) {
          ctx.beginPath();
          ctx.moveTo(k * 7, 8 + bob);
          ctx.lineTo(k * 12, 18 + bob * 1.3);
          ctx.stroke();
        }
        ctx.fillStyle = e.hitFlash > 0 ? '#ffffff' : e.color;
        ctx.beginPath();
        ctx.moveTo(0, -20 + bob);
        ctx.lineTo(16, 10 + bob);
        ctx.lineTo(0, 5 + bob);
        ctx.lineTo(-16, 10 + bob);
        ctx.closePath();
        ctx.fill();
      } else {
        // Rime Brute Boss
        ctx.fillStyle = 'rgba(120, 210, 255, 0.2)';
        ctx.beginPath();
        ctx.arc(0, bob, 31, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = e.hitFlash > 0 ? '#ffffff' : e.color;
        ctx.beginPath();
        ctx.arc(0, bob, 23, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#9fdcff';
        ctx.lineWidth = 2;
        ctx.stroke();
        // Ice crystal spires on shoulders
        ctx.fillStyle = '#c4f0ff';
        ctx.beginPath();
        ctx.moveTo(-16, -8 + bob);
        ctx.lineTo(-26, -27 + bob);
        ctx.lineTo(-7, -17 + bob);
        ctx.moveTo(16, -8 + bob);
        ctx.lineTo(26, -27 + bob);
        ctx.lineTo(7, -17 + bob);
        ctx.moveTo(-5, -18 + bob);
        ctx.lineTo(0, -32 + bob);
        ctx.lineTo(5, -18 + bob);
        ctx.fill();
      }

      // Glowing eyes
      ctx.fillStyle = e.eyeColor;
      ctx.beginPath();
      ctx.arc(-5, -2 + bob, 2.6, 0, Math.PI * 2);
      ctx.arc(5, -2 + bob, 2.6, 0, Math.PI * 2);
      ctx.fill();

      // Enemy HP bar
      ctx.fillStyle = 'rgba(0,0,0,0.65)';
      ctx.fillRect(-18, -e.radius - 13, 36, 5);
      ctx.fillStyle = '#ff5c77';
      ctx.fillRect(-18, -e.radius - 13, 36 * Math.max(0, e.hp / e.maxHp), 5);

      ctx.restore();
    }
  }

  drawPlayer(ctx, world) {
    const p = world.player;
    ctx.save();
    ctx.translate(p.x, p.y);

    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath();
    ctx.ellipse(2, 13, 16, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    // Fur Cloak / Body
    ctx.fillStyle = p.hurtFlash > 0 ? '#ff6b6b' : p.gear.cloak ? '#8f472d' : '#3a6b7c';
    ctx.beginPath();
    ctx.arc(0, 0, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#f2dec0';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Hood / Head
    ctx.fillStyle = '#f2d3b1';
    ctx.beginPath();
    ctx.arc(Math.cos(p.angle) * 4, Math.sin(p.angle) * 4, 8.5, 0, Math.PI * 2);
    ctx.fill();

    // Weapon / Spear
    ctx.save();
    ctx.rotate(p.angle);
    if (p.gear.spear) {
      ctx.strokeStyle = '#9c6644';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(-4, 8);
      ctx.lineTo(32, 8);
      ctx.stroke();
      ctx.fillStyle = '#d9ecf7';
      ctx.beginPath();
      ctx.moveTo(42, 8);
      ctx.lineTo(30, 3);
      ctx.lineTo(30, 13);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.strokeStyle = '#9c6644';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(4, 8);
      ctx.lineTo(22, 8);
      ctx.stroke();
      ctx.fillStyle = '#c2ced9';
      ctx.fillRect(19, 3, 7, 10);
    }

    // Portable Ember Torch
    if (p.gear.torch) {
      ctx.fillStyle = '#ff9f43';
      ctx.beginPath();
      ctx.arc(12, -12, 5 + Math.sin(world.totalTime * 15) * 1.3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Swing slash arc
    if (p.swingTimer > 0) {
      ctx.save();
      ctx.rotate(p.swingDir);
      ctx.strokeStyle = 'rgba(255, 232, 160, 0.85)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(0, 0, p.gear.spear ? 56 : 42, -0.75, 0.75);
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  }

  drawProjectiles(ctx, world) {
    for (const pr of world.projectiles) {
      ctx.save();
      ctx.strokeStyle = pr.color;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(pr.x, pr.y);
      ctx.lineTo(pr.x - pr.vx * 0.035, pr.y - pr.vy * 0.035);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(pr.x, pr.y, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  drawParticles(ctx, world) {
    for (const p of world.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  drawFloaters(ctx, world) {
    ctx.font = 'bold 14px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    for (const f of world.floaters) {
      ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
      ctx.fillStyle = 'rgba(0,0,0,0.7)';
      ctx.fillText(f.text, f.x + 1, f.y + 1);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
  }

  drawLighting(ctx, world, ox, oy, w, h) {
    const night = world.getNightFactor();
    const dawnGlow = Math.max(0, 1 - Math.abs(world.timeOfDay - 0.25) * 9);
    const duskGlow = Math.max(0, 1 - Math.abs(world.timeOfDay - 0.75) * 9);

    if (dawnGlow > 0.02 || duskGlow > 0.02) {
      const tint = Math.max(dawnGlow, duskGlow) * 0.24;
      ctx.fillStyle = `rgba(255, 140, 66, ${tint})`;
      ctx.fillRect(0, 0, w, h);
    }

    if (night < 0.05) return;

    const lctx = this.lightCtx;
    lctx.globalCompositeOperation = 'source-over';
    lctx.clearRect(0, 0, w, h);
    lctx.fillStyle = `rgba(8, 14, 30, ${night * 0.78})`;
    lctx.fillRect(0, 0, w, h);

    // Cut out warm light circles
    lctx.globalCompositeOperation = 'destination-out';
    const punchLight = (wx, wy, rad) => {
      const sx = wx + ox;
      const sy = wy + oy;
      const g = lctx.createRadialGradient(sx, sy, rad * 0.12, sx, sy, rad);
      g.addColorStop(0, 'rgba(0,0,0,1)');
      g.addColorStop(0.6, 'rgba(0,0,0,0.55)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      lctx.fillStyle = g;
      lctx.beginPath();
      lctx.arc(sx, sy, rad, 0, Math.PI * 2);
      lctx.fill();
    };

    punchLight(world.player.x, world.player.y, world.player.gear.torch ? 205 : 115);
    for (const st of world.structures) {
      if (st.light > 0) {
        const flicker = Math.sin(world.totalTime * 11 + st.pulse) * 9;
        punchLight(st.x, st.y, st.light + flicker);
      }
    }

    ctx.drawImage(this.lightCanvas, 0, 0);

    // Warm additive glow halos
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const st of world.structures) {
      if (st.light > 0) {
        const sx = st.x + ox;
        const sy = st.y + oy;
        const g = ctx.createRadialGradient(sx, sy, 8, sx, sy, st.light * 0.75);
        g.addColorStop(0, `rgba(255, 168, 64, ${0.26 * night})`);
        g.addColorStop(1, 'rgba(255, 110, 30, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(sx, sy, st.light * 0.75, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  drawSnow(ctx, world, w, h) {
    ctx.fillStyle = '#eef7ff';
    for (const s of world.snowflakes) {
      ctx.globalAlpha = s.alpha * (0.45 + world.blizzard * 0.65);
      ctx.beginPath();
      ctx.arc(s.x % w, s.y % h, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  drawHUD(ctx, world, w, h) {
    const p = world.player;

    // 1. Top-Left Vitals + Windchill Compass & 5 Medals Panel
    ctx.save();
    ctx.fillStyle = 'rgba(13, 20, 30, 0.86)';
    ctx.strokeStyle = 'rgba(255, 204, 120, 0.35)';
    ctx.lineWidth = 1.5;
    this.roundRect(ctx, 16, 16, 256, 174, 12);
    ctx.fill();
    ctx.stroke();

    const drawBar = (y, label, val, max, color) => {
      ctx.fillStyle = '#d9e2ec';
      ctx.font = 'bold 12px "Segoe UI", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(label, 28, y + 11);
      ctx.textAlign = 'right';
      ctx.fillText(`${Math.ceil(val)}/${max}`, 258, y + 11);
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      this.roundRect(ctx, 28, y + 16, 230, 8, 4);
      ctx.fill();
      ctx.fillStyle = color;
      this.roundRect(ctx, 28, y + 16, Math.max(0, 230 * (val / max)), 8, 4);
      ctx.fill();
    };

    drawBar(24, 'HEALTH', p.hp, p.maxHp, '#ef5366');
    drawBar(52, 'HUNGER', p.hunger, 100, '#f5a642');
    drawBar(80, 'WARMTH', p.warmth, 100, '#5bc0eb');
    drawBar(108, 'STAMINA', p.stamina, 100, '#5ce08b');

    // Windchill Compass & Shelter badge
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    this.roundRect(ctx, 28, 136, 230, 22, 5);
    ctx.fill();
    ctx.save();
    ctx.translate(42, 147);
    ctx.rotate(world.windAngle);
    ctx.strokeStyle = '#8be4ff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-6, 0);
    ctx.lineTo(6, 0);
    ctx.lineTo(2, -3.5);
    ctx.moveTo(6, 0);
    ctx.lineTo(2, 3.5);
    ctx.stroke();
    ctx.restore();
    ctx.font = 'bold 10.5px "Segoe UI", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#b9d6e8';
    ctx.fillText(`WIND ${Math.round(12 + world.blizzard * 42)}kt`, 56, 151);
    ctx.textAlign = 'right';
    ctx.fillStyle = world.sheltered ? '#6ef5a4' : '#ffb86b';
    ctx.fillText(world.sheltered ? 'SHELTERED (-50% COLD)' : 'EXPOSED', 252, 151);

    // 5 Survival Medals row
    const medalDefs = [
      ['spark', 'FIRE'],
      ['palisade', 'WALL'],
      ['forger', 'FORGE'],
      ['relic', 'RELIC'],
      ['beacon', 'RESCUE'],
    ];
    medalDefs.forEach(([mk, label], idx) => {
      const mx = 28 + idx * 47;
      const unlocked = world.medals[mk];
      ctx.fillStyle = unlocked ? 'rgba(255, 212, 82, 0.25)' : 'rgba(255,255,255,0.05)';
      ctx.strokeStyle = unlocked ? '#ffd452' : 'rgba(255,255,255,0.14)';
      this.roundRect(ctx, mx, 163, 43, 19, 4);
      ctx.fill();
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.fillStyle = unlocked ? '#ffd452' : '#6c7c8e';
      ctx.font = 'bold 9.5px "Segoe UI", sans-serif';
      ctx.fillText(label, mx + 21.5, 176);
    });

    // 2. Top-Center Day/Night & Mission Banner
    ctx.fillStyle = 'rgba(13, 20, 30, 0.86)';
    ctx.strokeStyle = 'rgba(255, 204, 120, 0.38)';
    this.roundRect(ctx, w * 0.5 - 195, 16, 390, 62, 12);
    ctx.fill();
    ctx.stroke();

    const phase =
      world.timeOfDay < 0.2 || world.timeOfDay > 0.82
        ? 'DEEP NIGHT — RAID ACTIVE'
        : world.timeOfDay < 0.35
          ? 'DAWN'
          : world.timeOfDay < 0.68
            ? 'DAYLIGHT'
            : 'DUSK — LIGHT FIRES';

    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd452';
    ctx.font = 'bold 15px "Segoe UI", sans-serif';
    ctx.fillText(`DAY ${world.day} / ${TARGET_DAYS}  •  ${phase}`, w * 0.5, 39);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '12px "Segoe UI", sans-serif';
    ctx.fillText(
      `GOAL: Build Signal Beacon (Coils ${p.inv.coil}/2, Resin ${p.inv.resin}/3, Iron ${p.inv.iron}/4)  |  SCORE ${world.stats.score}`,
      w * 0.5,
      61,
    );

    // Boss Raid HP Bar when a Rime Brute is active
    const boss = world.enemies.find((e) => e.kind === 'brute');
    if (boss) {
      const bw = 320;
      const bx = w * 0.5 - bw * 0.5;
      const by = 86;
      ctx.fillStyle = 'rgba(20, 14, 24, 0.88)';
      ctx.strokeStyle = '#ff6b6b';
      this.roundRect(ctx, bx, by, bw, 28, 7);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      this.roundRect(ctx, bx + 10, by + 16, bw - 20, 7, 3);
      ctx.fill();
      ctx.fillStyle = '#ff5277';
      this.roundRect(ctx, bx + 10, by + 16, Math.max(0, (bw - 20) * (boss.hp / boss.maxHp)), 7, 3);
      ctx.fill();
      ctx.fillStyle = '#ffd1dc';
      ctx.font = 'bold 10.5px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`STORM RAID BOSS: RIME BRUTE  (${Math.ceil(boss.hp)}/${boss.maxHp} HP)`, w * 0.5, by + 12);
    }

    // 3. Top-Right Minimap
    const mmW = 164;
    const mmH = 118;
    const mmX = w - mmW - 16;
    const mmY = 16;
    ctx.fillStyle = 'rgba(13, 20, 30, 0.86)';
    ctx.strokeStyle = 'rgba(255, 204, 120, 0.36)';
    this.roundRect(ctx, mmX - 4, mmY - 4, mmW + 8, mmH + 26, 10);
    ctx.fill();
    ctx.stroke();

    const sx = mmW / WORLD_W;
    const sy = mmH / WORLD_H;
    for (let r = 0; r < WORLD_ROWS; r += 2) {
      for (let c = 0; c < WORLD_COLS; c += 2) {
        ctx.fillStyle = world.tiles[r * WORLD_COLS + c].color;
        ctx.fillRect(mmX + c * TILE_SIZE * sx, mmY + r * TILE_SIZE * sy, TILE_SIZE * 2 * sx + 1, TILE_SIZE * 2 * sy + 1);
      }
    }
    for (const st of world.structures) {
      ctx.fillStyle = st.type === 'beacon' ? '#ffe066' : '#ff9f43';
      ctx.fillRect(mmX + st.x * sx - 2, mmY + st.y * sy - 2, 4, 4);
    }
    for (const e of world.enemies) {
      ctx.fillStyle = '#ff4d6d';
      ctx.fillRect(mmX + e.x * sx - 1.5, mmY + e.y * sy - 1.5, 3, 3);
    }
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(mmX + p.x * sx, mmY + p.y * sy, 3.2, 0, Math.PI * 2);
    ctx.fill();

    const biome = world.getBiomeAt(p.x, p.y);
    ctx.fillStyle = '#d9e2ec';
    ctx.font = 'bold 11px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`BIOME: ${biome.name.toUpperCase()}`, mmX + mmW * 0.5, mmY + mmH + 14);

    // 4. Optional Left Craft Panel (C key)
    if (world.craftOpen) {
      const px = 16;
      const py = 200;
      const pw = 290;
      const ph = 415;
      ctx.fillStyle = 'rgba(13, 20, 30, 0.92)';
      ctx.strokeStyle = 'rgba(255, 204, 120, 0.45)';
      this.roundRect(ctx, px, py, pw, ph, 12);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ffd452';
      ctx.font = 'bold 14px "Segoe UI", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('CRAFTING & BLUEPRINTS (14 Recipes)', px + 14, py + 24);

      RECIPES.forEach((rec, idx) => {
        const ry = py + 36 + idx * 27;
        const afford = world.canAfford(rec.cost);
        const owned = rec.kind === 'gear' && p.gear[rec.id];
        ctx.fillStyle = owned
          ? 'rgba(92, 224, 139, 0.18)'
          : afford
            ? 'rgba(255, 212, 82, 0.14)'
            : 'rgba(255, 255, 255, 0.04)';
        this.roundRect(ctx, px + 10, ry, pw - 20, 23, 5);
        ctx.fill();

        ctx.fillStyle = owned ? '#6ef5a4' : afford ? '#fff3d1' : '#8596a8';
        ctx.font = 'bold 11.5px "Segoe UI", sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`${rec.key ? `[${rec.key}] ` : ''}${rec.name}`, px + 16, ry + 15);

        const costStr = owned
          ? 'OWNED'
          : Object.entries(rec.cost)
              .map(([k, v]) => `${v}${k[0].toUpperCase()}`)
              .join(' ');
        ctx.textAlign = 'right';
        ctx.fillStyle = owned ? '#6ef5a4' : afford ? '#ffd452' : '#7a8a9c';
        ctx.fillText(costStr, px + pw - 16, ry + 15);
      });
    }

    // 5. Bottom Inventory & Quick-Build Bar
    const barW = 780;
    const barH = 74;
    const barX = w * 0.5 - barW * 0.5;
    const barY = h - barH - 14;
    ctx.fillStyle = 'rgba(13, 20, 30, 0.88)';
    ctx.strokeStyle = 'rgba(255, 204, 120, 0.36)';
    this.roundRect(ctx, barX, barY, barW, barH, 12);
    ctx.fill();
    ctx.stroke();

    // Resources row
    const resList = Object.values(RESOURCES);
    resList.forEach((r, idx) => {
      const rx = barX + 14 + idx * 94;
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      this.roundRect(ctx, rx, barY + 8, 86, 26, 6);
      ctx.fill();
      ctx.fillStyle = r.color;
      ctx.beginPath();
      ctx.arc(rx + 12, barY + 21, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#edf2f7';
      ctx.font = 'bold 11.5px "Segoe UI", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`${r.name.split(' ')[0]}`, rx + 22, barY + 25);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#ffd452';
      ctx.fillText(`${p.inv[r.id] || 0}`, rx + 80, barY + 25);
    });

    // Quick-build & controls hint row
    const structs = RECIPES.filter((r) => r.kind === 'structure');
    structs.forEach((st, idx) => {
      const sx2 = barX + 14 + idx * 126;
      const sel = world.selectedBuild === st.id;
      ctx.fillStyle = sel ? 'rgba(255, 200, 80, 0.28)' : 'rgba(255,255,255,0.05)';
      ctx.strokeStyle = sel ? '#ffd452' : 'rgba(255,255,255,0.12)';
      this.roundRect(ctx, sx2, barY + 40, 120, 26, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = sel ? '#ffd452' : '#cbd5e1';
      ctx.font = 'bold 11px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`[${st.key}] ${st.name}`, sx2 + 60, barY + 57);
    });

    // Status message toast
    if (world.messageTimer > 0 && world.message) {
      ctx.fillStyle = 'rgba(13, 20, 30, 0.85)';
      this.roundRect(ctx, w * 0.5 - 240, barY - 34, 480, 26, 8);
      ctx.fill();
      ctx.fillStyle = '#ffe29a';
      ctx.font = 'bold 12.5px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(world.message, w * 0.5, barY - 17);
    }

    ctx.restore();
  }

  drawTitleOverlay(ctx, w, h) {
    ctx.fillStyle = 'rgba(8, 13, 20, 0.62)';
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = 'rgba(16, 24, 36, 0.94)';
    ctx.strokeStyle = '#ffd452';
    ctx.lineWidth = 2;
    this.roundRect(ctx, w * 0.5 - 270, h * 0.5 - 155, 540, 310, 16);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd452';
    ctx.font = 'bold 40px "Segoe UI", sans-serif';
    ctx.fillText('EMBERWATCH', w * 0.5, h * 0.5 - 88);

    ctx.fillStyle = '#d9e2ec';
    ctx.font = '15px "Segoe UI", sans-serif';
    ctx.fillText('Frostbound Island Survival — Ignite the Signal Beacon', w * 0.5, h * 0.5 - 52);

    ctx.fillStyle = '#a8bacd';
    ctx.font = '13px "Segoe UI", sans-serif';
    ctx.fillText('WASD: Move   |   Left Click: Gather & Attack   |   Right Click / B: Build', w * 0.5, h * 0.5 - 6);
    ctx.fillText('1-6: Select Blueprint   |   C: 14-Recipe Craft Menu   |   Q/E: Eat / Heal', w * 0.5, h * 0.5 + 22);

    ctx.fillStyle = '#ff9f43';
    this.roundRect(ctx, w * 0.5 - 115, h * 0.5 + 68, 230, 48, 10);
    ctx.fill();
    ctx.fillStyle = '#121820';
    ctx.font = 'bold 18px "Segoe UI", sans-serif';
    ctx.fillText('CLICK OR ENTER TO PLAY', w * 0.5, h * 0.5 + 98);
  }

  drawVictoryOverlay(ctx, world, w, h) {
    ctx.fillStyle = 'rgba(14, 22, 34, 0.45)';
    ctx.fillRect(0, 0, w, h);

    const cx = w * 0.62;
    const cy = h * 0.5;
    ctx.fillStyle = 'rgba(16, 24, 36, 0.92)';
    ctx.strokeStyle = '#ffd452';
    ctx.lineWidth = 2.5;
    this.roundRect(ctx, cx - 250, cy - 145, 500, 290, 16);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd452';
    ctx.font = 'bold 30px "Segoe UI", sans-serif';
    ctx.fillText('SIGNAL BEACON LIT — RESCUED!', cx, cy - 86);

    ctx.fillStyle = '#e2ebf5';
    ctx.font = '15px "Segoe UI", sans-serif';
    ctx.fillText(`Survived ${world.day} Days on Frostbound Island`, cx, cy - 50);

    const rows = [
      ['Resources Gathered', `${world.stats.gathered}`],
      ['Structures & Gear Crafted', `${world.stats.built}`],
      ['Night Threats Defeated', `${world.stats.slain}`],
      ['Final Survival Score', `${world.stats.score}`],
    ];
    rows.forEach(([k, v], i) => {
      const y = cy - 10 + i * 28;
      ctx.textAlign = 'left';
      ctx.fillStyle = '#a8bacd';
      ctx.font = '14px "Segoe UI", sans-serif';
      ctx.fillText(k, cx - 170, y);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#ffd452';
      ctx.font = 'bold 15px "Segoe UI", sans-serif';
      ctx.fillText(v, cx + 170, y);
    });

    ctx.fillStyle = '#5ce08b';
    this.roundRect(ctx, cx - 95, cy + 94, 190, 38, 9);
    ctx.fill();
    ctx.fillStyle = '#0e1721';
    ctx.font = 'bold 15px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PRESS R TO PLAY AGAIN', cx, cy + 118);
  }

  drawGameOverOverlay(ctx, world, w, h) {
    ctx.fillStyle = 'rgba(18, 8, 12, 0.65)';
    ctx.fillRect(0, 0, w, h);

    const cx = w * 0.62;
    const cy = h * 0.5;
    ctx.fillStyle = 'rgba(20, 16, 24, 0.94)';
    ctx.strokeStyle = '#ef5366';
    ctx.lineWidth = 2;
    this.roundRect(ctx, cx - 220, cy - 115, 440, 230, 16);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#ef5366';
    ctx.font = 'bold 32px "Segoe UI", sans-serif';
    ctx.fillText('CLAIMED BY THE FROST', cx, cy - 50);

    ctx.fillStyle = '#d9e2ec';
    ctx.font = '15px "Segoe UI", sans-serif';
    ctx.fillText(`Survived to Day ${world.day}  •  Final Score: ${world.stats.score}`, cx, cy - 10);

    ctx.fillStyle = '#ef5366';
    this.roundRect(ctx, cx - 95, cy + 40, 190, 42, 9);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 15px "Segoe UI", sans-serif';
    ctx.fillText('PRESS R TO RESTART', cx, cy + 66);
  }
}
