(function () {
  window.CarnageGame = window.CarnageGame || {};

  const INK = '#12121a';

  function roundRect(ctx, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }

  function drawStarShape(ctx, cx, cy, spikes, outerR, innerR) {
    let rot = (Math.PI / 2) * 3;
    const step = Math.PI / spikes;
    ctx.beginPath();
    ctx.moveTo(cx, cy - outerR);
    for (let i = 0; i < spikes; i++) {
      ctx.lineTo(cx + Math.cos(rot) * outerR, cy + Math.sin(rot) * outerR);
      rot += step;
      ctx.lineTo(cx + Math.cos(rot) * innerR, cy + Math.sin(rot) * innerR);
      rot += step;
    }
    ctx.closePath();
  }

  class Renderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.width = canvas.width;
      this.height = canvas.height;
      this.skylineSeed = this._buildSkyline();
      this.sprites = this._loadCarnageSprites();
    }

    _loadCarnageSprites() {
      const manifest = {
        idle: 'assets/carnage-idle.png',
        run1: 'assets/carnage-run1.png',
        run2: 'assets/carnage-run2.png',
        air: 'assets/carnage-air.png',
        attack: 'assets/carnage-attack.png',
        mechaTrex: 'assets/mecha-trex.png',
        carnageMecha: 'assets/carnage-mecha.png'
      };
      const out = {};
      for (const [key, src] of Object.entries(manifest)) {
        const img = new Image();
        img.src = src;
        out[key] = img;
      }
      return out;
    }

    _buildSkyline() {
      const far = [];
      let fx = -120;
      let i = 0;
      while (fx < 3600) {
        const w = 130 + ((i * 53) % 115);
        const h = 165 + ((i * 73) % 210);
        far.push({ x: fx, w, h, spire: i % 4 === 0, tank: i % 5 === 2 });
        fx += w + 12;
        i++;
      }
      const mid = [];
      let mx = -120;
      i = 0;
      while (mx < 4000) {
        const w = 165 + ((i * 67) % 135);
        const h = 125 + ((i * 61) % 165);
        mid.push({ x: mx, w, h, windows: (i % 3) + 2, neon: i % 3 === 0 });
        mx += w + 22;
        i++;
      }
      const stars = [];
      for (let s = 0; s < 55; s++) {
        stars.push({
          x: (s * 197) % 1280,
          y: 22 + ((s * 83) % 310),
          r: 1.4 + (s % 3) * 0.9,
          phase: s * 0.7
        });
      }
      return { far, mid, stars };
    }

    render(state) {
      const ctx = this.ctx;
      const W = this.width;
      const H = this.height;
      const theme = state.level ? state.level.theme : 'sunset';
      const camX = state.camera.x;
      const camY = state.camera.y;
      const t = state.time;

      ctx.save();

      // Gentle camera shake
      if (state.shakeTime > 0) {
        const mag = state.shakeIntensity * (state.shakeTime / 0.25);
        ctx.translate((Math.random() - 0.5) * mag * 2, (Math.random() - 0.5) * mag * 2);
      }

      // 1. Background Sky & Parallax City
      this._drawBackground(ctx, W, H, theme, camX, t);

      // 2. World Layer (with dynamic camera zoom!)
      const zoom = state.camera.zoom || 1;
      const viewW = W / zoom;
      ctx.save();
      ctx.scale(zoom, zoom);
      ctx.translate(-camX, -camY);

      if (state.level) {
        // City Streetfront Buildings, Shops, Streetlamps & Hydrants behind the avenue!
        if (state.level.groundY) {
          this._drawCityStreetBackdrop(ctx, state.level, camX, viewW, theme, t, state.destroyedBuildings);
        }

        // Billboards behind gameplay
        for (const b of state.level.billboards || []) {
          this._drawBillboard(ctx, b, t);
        }

        // Static platforms, street & balconies
        for (const p of state.level.platforms) {
          if (p.x + p.w < camX - 140 || p.x > camX + viewW + 140) continue;
          this._drawPlatform(ctx, p, theme, camX, viewW);
        }

        // Moving crane platforms
        for (const mp of state.movingPlatforms) {
          this._drawMovingPlatform(ctx, mp);
        }

        // Bouncy awnings
        for (const aw of state.awnings) {
          this._drawAwning(ctx, aw);
        }

        // Arena energy barriers during boss fight
        if (state.bossActive && state.level.bossArena) {
          this._drawArenaWalls(ctx, state.level.bossArena, t);
        }

        // Checkpoints
        for (const cp of state.checkpoints) {
          this._drawCheckpoint(ctx, cp, t);
        }

        // Finish Portal
        if (state.level.goal) {
          this._drawGoalPortal(ctx, state.level.goal, t);
        }

        // Grapple Hooks
        for (const g of state.grapples) {
          const isBest = state.nearestGrapple === g;
          const isActive = state.player && state.player.grappleTarget === g;
          this._drawGrapple(ctx, g, isBest, isActive, t);
        }

        // Crates
        for (const cr of state.crates) {
          if (!cr.broken) this._drawCrate(ctx, cr);
        }

        // Destructible Street Vehicles (Cars, Police Cruisers & Cargo Trucks!)
        for (const v of state.vehicles || []) {
          if (!v.destroyed) this._drawVehicle(ctx, v, t);
        }

        // Orbs
        for (const orb of state.orbs) {
          if (!orb.collected) this._drawOrb(ctx, orb, t);
        }

        // Hearts
        for (const ht of state.hearts) {
          if (!ht.collected) this._drawHeartPickup(ctx, ht, t);
        }

        // Giant Power-Up Strawberries!
        for (const sb of state.strawberries || []) {
          if (!sb.collected) this._drawStrawberryPickup(ctx, sb, t);
        }

        // Secret Stars
        for (const st of state.stars) {
          if (!st.collected) this._drawStarPickup(ctx, st, t);
        }

        // Enemies
        for (const en of state.enemies) {
          if (!en.dead) this._drawEnemy(ctx, en, t);
        }

        // Falling Broken Kaiju Body Parts (5-part Lava Monster chunks!)
        for (const fp of state.fallingParts || []) {
          this._drawFallingPart(ctx, fp, t);
        }

        // Projectiles
        for (const pr of state.projectiles) {
          this._drawProjectile(ctx, pr, t);
        }

        // Boss (Spider-Man!)
        if (state.boss && !state.boss.gone) {
          this._drawSpiderBoss(ctx, state.boss, t);
        }

        // Active Symbiote Grapple Tendril
        if (state.player && state.player.grappleTarget) {
          this._drawSymbioteRope(ctx, state.player, state.player.grappleTarget, t);
        }

        // Rescue Tendril animation
        if (state.player && state.player.rescueTimer > 0) {
          this._drawRescueBeam(ctx, state.player, t);
        }

        // Player: Carnage!
        if (state.player) {
          if (state.player.tendrilTimer > 0) {
            this._drawTendrilStorm(ctx, state.player, t);
          }
          this._drawCarnage(ctx, state.player, t);
          if ((state.player.frozenTimer || 0) > 0) {
            this._drawPlayerIceBlock(ctx, state.player, t);
          }
        }

        // Epic Multi-Wave Mecha Explosions!
        for (const exp of state.explosions || []) {
          this._drawMegaExplosion(ctx, exp, t);
        }

        // Giant Orbital Sky Laser Pillar falling from Heaven during BIG EXPLOSION!
        if (state.bigExplosion && state.bigExplosion.time >= 1.45 && state.bigExplosion.time < 3.55) {
          this._drawBigExplosionSkyLaser(ctx, state.bigExplosion, state, t);
        }

        // Particles
        for (const pt of state.particles) {
          this._drawParticle(ctx, pt);
        }

        // Comic Popups ("POW!", "BOING!", "THWIP!")
        for (const pop of state.popups) {
          this._drawComicPopup(ctx, pop);
        }
      }

      ctx.restore();

      // Super Mode / Quad Blue Kamehameha Screen Edge Aura
      if (state.player && state.player.superTimer > 0) {
        const pulse = 0.24 + Math.sin(t * 18) * 0.08;
        const isLaser = (state.player.mechaLaserTimer || 0) > 0;
        const grad = ctx.createRadialGradient(W / 2, H / 2, W * 0.28, W / 2, H / 2, W * 0.65);
        grad.addColorStop(0, isLaser ? 'rgba(0, 180, 255, 0)' : 'rgba(255, 50, 70, 0)');
        grad.addColorStop(1, isLaser ? `rgba(0, 195, 255, ${pulse})` : `rgba(255, 210, 41, ${pulse})`);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, W, H);
      }

      // Icy Frost Vignette around screen edges while Player is Frozen by Ice Queen!
      if (state.player && (state.player.frozenTimer || 0) > 0) {
        const fg = ctx.createRadialGradient(W / 2, H / 2, W * 0.25, W / 2, H / 2, W * 0.68);
        fg.addColorStop(0, 'rgba(126, 232, 255, 0)');
        fg.addColorStop(1, 'rgba(95, 215, 255, 0.42)');
        ctx.fillStyle = fg;
        ctx.fillRect(0, 0, W, H);
      }

      // CINEMATIC BIG EXPLOSION ANIME CUT-IN (Face Close-Up + Blinding Detonation Flash!)
      if (state.bigExplosion) {
        this._drawBigExplosionOverlay(ctx, state.bigExplosion, W, H, t);
      }

      ctx.restore();
    }

    renderMenuScene(time) {
      const ctx = this.ctx;
      const W = this.width;
      const H = this.height;
      this._drawBackground(ctx, W, H, 'sunset', time * 26, time);

      // Street-level Avenue & Steel Girder Pedestal on the Left
      ctx.save();
      this._drawPlatform(ctx, { x: 0, y: 605, w: W, h: 160, kind: 'street' }, 'sunset', 0, W);

      // Dramatic Dark Crimson Symbiote Aura behind Showcase Carnage
      const glow = ctx.createRadialGradient(255, 405, 30, 255, 405, 255);
      glow.addColorStop(0, 'rgba(220, 18, 38, 0.48)');
      glow.addColorStop(0.6, 'rgba(120, 8, 20, 0.2)');
      glow.addColorStop(1, 'rgba(120, 8, 20, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 90, 560, 530);

      // Ground contact shadow
      ctx.fillStyle = 'rgba(8, 8, 16, 0.55)';
      ctx.beginPath();
      ctx.ellipse(250, 610, 145, 16, 0, 0, Math.PI * 2);
      ctx.fill();

      // HUGE Visceral Illustrated Carnage Showcase on Left!
      const heroSprite = this.sprites && this.sprites.idle;
      if (heroSprite && heroSprite.complete && heroSprite.naturalWidth > 0) {
        const breatheY = 1 + Math.sin(time * 3.2) * 0.018;
        const breatheX = 1 - Math.sin(time * 3.2) * 0.012;
        const drawH = 445;
        const drawW = drawH * (heroSprite.naturalWidth / heroSprite.naturalHeight);
        ctx.save();
        ctx.translate(258, 614);
        ctx.scale(breatheX, breatheY);
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(heroSprite, -drawW * 0.5, -drawH, drawW, drawH);
        ctx.restore();
      }
      ctx.restore();
    }

    _drawBackground(ctx, W, H, theme, camX, t) {
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      if (theme === 'sunset') {
        sky.addColorStop(0, '#2a225c');
        sky.addColorStop(0.45, '#c44569');
        sky.addColorStop(0.82, '#ff8e53');
        sky.addColorStop(1, '#ffd26f');
      } else if (theme === 'neon') {
        sky.addColorStop(0, '#0f0c29');
        sky.addColorStop(0.5, '#302b63');
        sky.addColorStop(0.85, '#6a1b9a');
        sky.addColorStop(1, '#ff4ecd');
      } else {
        sky.addColorStop(0, '#080b1f');
        sky.addColorStop(0.55, '#15204a');
        sky.addColorStop(1, '#2d3b75');
      }
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);

      // Twinkling stars in neon & night
      if (theme !== 'sunset') {
        for (const s of this.skylineSeed.stars) {
          const alpha = 0.45 + 0.55 * Math.sin(t * 2.5 + s.phase);
          ctx.fillStyle = `rgba(255, 250, 210, ${alpha})`;
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Celestial Body (Sun or Moon)
      const cx = theme === 'sunset' ? 980 : 1020;
      const cy = theme === 'sunset' ? 185 : 135;
      const rad = theme === 'sunset' ? 86 : 64;
      ctx.save();
      ctx.fillStyle = theme === 'sunset' ? 'rgba(255, 232, 130, 0.22)' : 'rgba(180, 225, 255, 0.16)';
      ctx.beginPath();
      ctx.arc(cx, cy, rad * 1.48, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = theme === 'sunset' ? '#ffe066' : '#f7f9ff';
      ctx.beginPath();
      ctx.arc(cx, cy, rad, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = theme === 'sunset' ? '#ff9f1c' : '#c9d9ff';
      ctx.stroke();
      ctx.restore();

      // Sweeping Searchlights (neon / night)
      if (theme !== 'sunset') {
        ctx.save();
        for (let i = 0; i < 3; i++) {
          const baseX = 240 + i * 420;
          const angle = -Math.PI / 2 + Math.sin(t * (0.7 + i * 0.2) + i * 2) * 0.42;
          ctx.fillStyle = theme === 'neon'
            ? (i % 2 === 0 ? 'rgba(33, 212, 253, 0.08)' : 'rgba(255, 78, 205, 0.08)')
            : 'rgba(255, 240, 170, 0.08)';
          ctx.beginPath();
          ctx.moveTo(baseX, H);
          ctx.lineTo(baseX + Math.cos(angle - 0.09) * 900, H + Math.sin(angle - 0.09) * 900);
          ctx.lineTo(baseX + Math.cos(angle + 0.09) * 900, H + Math.sin(angle + 0.09) * 900);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }

      // Stylized Comic Clouds
      ctx.save();
      const cloudColor = theme === 'sunset' ? 'rgba(255, 245, 225, 0.65)' : 'rgba(160, 175, 235, 0.18)';
      ctx.fillStyle = cloudColor;
      for (let i = 0; i < 6; i++) {
        const cloudX = ((i * 290 - camX * 0.08 + t * 8) % (W + 260) + (W + 260)) % (W + 260) - 130;
        const cloudY = 82 + (i % 3) * 58;
        ctx.beginPath();
        ctx.arc(cloudX, cloudY, 26, 0, Math.PI * 2);
        ctx.arc(cloudX + 26, cloudY - 10, 32, 0, Math.PI * 2);
        ctx.arc(cloudX + 58, cloudY, 24, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Far Parallax Skyline
      const farOffset = -(camX * 0.14) % 1600;
      ctx.fillStyle = theme === 'sunset' ? '#3a2b5e' : theme === 'neon' ? '#1c1545' : '#0f1633';
      for (const b of this.skylineSeed.far) {
        const x = b.x + farOffset;
        if (x + b.w < -100 || x > W + 100) continue;
        const y = H - b.h - 45;
        ctx.fillRect(x, y, b.w, b.h + 80);
        if (b.spire) {
          ctx.fillRect(x + b.w * 0.45, y - 34, 6, 34);
        }
      }

      // Mid Parallax Skyline with glowing lit windows
      const midOffset = -(camX * 0.3) % 1800;
      const midCol = theme === 'sunset' ? '#2c244f' : theme === 'neon' ? '#191b47' : '#131d42';
      const winCol = theme === 'sunset' ? 'rgba(255, 224, 115, 0.65)' : theme === 'neon' ? 'rgba(33, 212, 253, 0.55)' : 'rgba(255, 235, 140, 0.58)';
      for (const b of this.skylineSeed.mid) {
        const x = b.x + midOffset;
        if (x + b.w < -120 || x > W + 120) continue;
        const y = H - b.h;
        ctx.fillStyle = midCol;
        ctx.fillRect(x, y, b.w, b.h + 40);
        ctx.strokeStyle = 'rgba(10, 10, 22, 0.5)';
        ctx.lineWidth = 2;
        ctx.strokeRect(x, y, b.w, b.h + 40);

        // Windows
        ctx.fillStyle = winCol;
        const cols = Math.max(2, Math.floor((b.w - 18) / 22));
        for (let r = 0; r < 5; r++) {
          for (let c = 0; c < cols; c++) {
            if ((r + c + Math.floor(b.x)) % 3 === 0) continue;
            ctx.fillRect(x + 12 + c * 22, y + 16 + r * 26, 11, 14);
          }
        }
      }
    }

    _drawBillboard(ctx, b, t) {
      ctx.save();
      // Support poles
      ctx.fillStyle = '#2d3247';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.fillRect(b.x + 28, b.y + b.h, 12, 160);
      ctx.strokeRect(b.x + 28, b.y + b.h, 12, 160);
      ctx.fillRect(b.x + b.w - 40, b.y + b.h, 12, 160);
      ctx.strokeRect(b.x + b.w - 40, b.y + b.h, 12, 160);

      // Comic Board
      roundRect(ctx, b.x, b.y, b.w, b.h, 12);
      ctx.fillStyle = '#fffdf2';
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = INK;
      ctx.stroke();

      // Top red header bar
      roundRect(ctx, b.x + 6, b.y + 6, b.w - 12, 24, 6);
      ctx.fillStyle = '#e6192e';
      ctx.fill();

      ctx.fillStyle = '#ffd229';
      ctx.font = '900 13px "Trebuchet MS", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(b.title, b.x + b.w / 2, b.y + 23);

      ctx.fillStyle = INK;
      ctx.font = '900 13px "Trebuchet MS", sans-serif';
      ctx.fillText(b.text, b.x + b.w / 2, b.y + 56);

      // Twinkling corner bulb
      const glow = 0.55 + Math.sin(t * 6) * 0.45;
      ctx.fillStyle = `rgba(255, 210, 41, ${glow})`;
      ctx.beginPath();
      ctx.arc(b.x + 16, b.y + 18, 4.5, 0, Math.PI * 2);
      ctx.arc(b.x + b.w - 16, b.y + 18, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    _drawCityStreetBackdrop(ctx, level, camX, viewW, theme, t, destroyedBuildings = null) {
      const groundY = level.groundY || 580;
      const seedOff = level.citySeed || 0;
      const blockPitch = 520;
      const startBlock = Math.max(0, Math.floor((camX - blockPitch) / blockPitch));
      const endBlock = level.infinite
        ? Math.ceil((camX + viewW + blockPitch) / blockPitch)
        : Math.min(Math.ceil(level.width / blockPitch) + 1, Math.ceil((camX + viewW + blockPitch) / blockPitch));

      const palettes = {
        sunset: ['#493d66', '#5c415d', '#3b4a6b', '#634752', '#44546a', '#523b61'],
        neon: ['#23214a', '#2d1e54', '#1d2f52', '#3a1f5c', '#20314d', '#2b1b47'],
        night: ['#1a213d', '#222747', '#182842', '#262342', '#1c2a40', '#162038']
      };
      const shopSigns = ['PIZZA', 'HQs', 'ARCADE', 'BURGER', 'CAFÉ', 'NEON', 'HERÓIS', 'CINE', 'TOYS', 'DONUTS', 'TECH', 'GYM'];
      const shopColors = ['#ff7b1c', '#e6192e', '#21d4fd', '#ffd229', '#9b5de5', '#00d4aa'];
      const colors = palettes[theme] || palettes.sunset;

      ctx.save();
      for (let i = startBlock; i <= endBlock; i++) {
        const h = Math.abs((i * 2654435761 + seedOff * 1597334677) >>> 0);
        const bx = i * blockPitch;
        const bw = 486;
        const bh = 440 + (h % 230);
        const by = groundY - bh;

        // If blown up by BIG EXPLOSION -> Render Dramatic Shattered Smoking Skyscraper Ruins!
        if (destroyedBuildings && destroyedBuildings.has(i)) {
          this._drawDestroyedBuildingRuin(ctx, bx, bw, groundY, h, t);
          continue;
        }

        // Wide Monumental City Building Facade!
        ctx.fillStyle = colors[h % colors.length];
        ctx.fillRect(bx, by, bw, bh);

        // Subtle side lighting & depth shadow
        ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
        ctx.fillRect(bx + 4, by + 16, 26, bh - 16);
        ctx.fillStyle = 'rgba(8, 10, 22, 0.24)';
        ctx.fillRect(bx + bw - 34, by, 34, bh);

        // Solid Walkable Rooftop Parapet Ledge!
        ctx.strokeStyle = 'rgba(12, 12, 22, 0.8)';
        ctx.lineWidth = 3.5;
        ctx.strokeRect(bx, by + 16, bw, bh - 16);
        roundRect(ctx, bx - 6, by, bw + 12, 18, 5);
        ctx.fillStyle = theme === 'sunset' ? '#7b6d96' : (theme === 'neon' ? '#49427d' : '#3a4673');
        ctx.fill();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
        ctx.fillRect(bx - 3, by + 2, bw + 6, 5);
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3.2;
        ctx.stroke();

        // Wide Lit Apartment Windows Grid (7 columns across wide NYC building!)
        const cols = 7;
        const rows = Math.floor((bh - 150) / 60);
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            const seed = (h + r * 7 + c * 11) % 7;
            const wx = bx + 32 + c * 62;
            const wy = by + 36 + r * 60;
            ctx.fillStyle = seed < 4
              ? (theme === 'neon' && seed === 1 ? 'rgba(33, 212, 253, 0.52)' : 'rgba(255, 232, 138, 0.56)')
              : 'rgba(12, 16, 34, 0.42)';
            roundRect(ctx, wx, wy, 34, 38, 5);
            ctx.fill();
            ctx.lineWidth = 2.2;
            ctx.strokeStyle = 'rgba(14, 14, 24, 0.65)';
            ctx.stroke();
          }
        }

        // Grand Wide Ground-Floor Double Storefront!
        const shopY = groundY - 108;
        const accent = shopColors[(h >>> 3) % shopColors.length];
        ctx.fillStyle = 'rgba(18, 22, 38, 0.58)';
        ctx.fillRect(bx + 18, shopY, bw - 36, 108);
        ctx.strokeStyle = 'rgba(12, 12, 22, 0.78)';
        ctx.lineWidth = 3;
        ctx.strokeRect(bx + 18, shopY, bw - 36, 108);

        // Left Wide Display Window
        ctx.fillStyle = theme === 'sunset' ? 'rgba(255, 234, 170, 0.45)' : 'rgba(120, 230, 255, 0.34)';
        roundRect(ctx, bx + 34, shopY + 38, 152, 56, 6);
        ctx.fill();
        ctx.stroke();

        // Center Double Entrance Doors
        ctx.fillStyle = 'rgba(30, 35, 58, 0.85)';
        roundRect(ctx, bx + 206, shopY + 32, 74, 76, 5);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(bx + 243, shopY + 32);
        ctx.lineTo(bx + 243, shopY + 108);
        ctx.stroke();

        // Right Wide Display Window
        ctx.fillStyle = theme === 'sunset' ? 'rgba(255, 234, 170, 0.45)' : 'rgba(120, 230, 255, 0.34)';
        roundRect(ctx, bx + 300, shopY + 38, 152, 56, 6);
        ctx.fill();
        ctx.stroke();

        // Bold Storefront Signboard spanning center
        roundRect(ctx, bx + 148, shopY + 8, 190, 24, 6);
        ctx.fillStyle = accent;
        ctx.fill();
        ctx.lineWidth = 2.4;
        ctx.strokeStyle = INK;
        ctx.stroke();
        ctx.fillStyle = accent === '#ffd229' || accent === '#21d4fd' || accent === '#00d4aa' ? INK : '#ffffff';
        ctx.font = '900 13px "Trebuchet MS", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(shopSigns[(h >>> 5) % shopSigns.length], bx + 243, shopY + 25);

        // Occasional Cute Parked Yellow NYC Taxi along the wide sidewalk!
        if (i > 0 && (h % 3 === 0)) {
          const tx = bx + 60;
          const ty = groundY - 40;
          // Car body
          roundRect(ctx, tx, ty + 12, 114, 24, 7);
          ctx.fillStyle = '#ffd229';
          ctx.fill();
          ctx.lineWidth = 2.8;
          ctx.strokeStyle = INK;
          ctx.stroke();
          // Cabin
          roundRect(ctx, tx + 22, ty - 3, 66, 19, 7);
          ctx.fillStyle = '#ffd229';
          ctx.fill();
          ctx.stroke();
          // Windows
          ctx.fillStyle = '#7ad7f0';
          ctx.fillRect(tx + 29, ty + 1, 24, 12);
          ctx.fillRect(tx + 57, ty + 1, 24, 12);
          // Checker stripe
          ctx.fillStyle = INK;
          for (let k = 0; k < 6; k++) {
            ctx.fillRect(tx + 14 + k * 15, ty + 22, 8, 4);
          }
          // Wheels
          ctx.fillStyle = '#1d202e';
          ctx.beginPath();
          ctx.arc(tx + 26, ty + 36, 11, 0, Math.PI * 2);
          ctx.arc(tx + 88, ty + 36, 11, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }

      // Street Props along the Sidewalk Curb: Vintage Streetlamps & Red Fire Hydrants!
      const lampStart = Math.max(0, Math.floor((camX - 180) / 360));
      const lampEnd = Math.ceil((camX + viewW + 180) / 360);
      for (let i = lampStart; i <= lampEnd; i++) {
        const lx = i * 360 + 90;
        if (lx < 40 || (!level.infinite && lx > level.width - 60)) continue;

        // Lamp Pole
        ctx.fillStyle = '#24293b';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.5;
        ctx.fillRect(lx - 4, groundY - 122, 8, 122);
        ctx.strokeRect(lx - 4, groundY - 122, 8, 122);
        // Lamp arm & glowing globe
        ctx.beginPath();
        ctx.moveTo(lx, groundY - 120);
        ctx.quadraticCurveTo(lx + 14, groundY - 134, lx + 26, groundY - 118);
        ctx.stroke();

        // Soft glow halo
        const halo = ctx.createRadialGradient(lx + 26, groundY - 114, 3, lx + 26, groundY - 114, 38);
        halo.addColorStop(0, theme === 'neon' ? 'rgba(33, 212, 253, 0.45)' : 'rgba(255, 232, 130, 0.48)');
        halo.addColorStop(1, 'rgba(255, 232, 130, 0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(lx + 26, groundY - 114, 38, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#fff5b8';
        ctx.beginPath();
        ctx.arc(lx + 26, groundY - 114, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = INK;
        ctx.stroke();

        // Classic Red Fire Hydrant every other lamp!
        if (i % 2 === 0) {
          const hx = lx + 145;
          roundRect(ctx, hx - 8, groundY - 28, 16, 28, 5);
          ctx.fillStyle = '#e6192e';
          ctx.fill();
          ctx.lineWidth = 2.4;
          ctx.strokeStyle = INK;
          ctx.stroke();
          // Hydrant dome & side nozzles
          ctx.beginPath();
          ctx.arc(hx, groundY - 28, 8, Math.PI, 0);
          ctx.fill();
          ctx.stroke();
          ctx.fillRect(hx - 12, groundY - 20, 24, 5);
          ctx.strokeRect(hx - 12, groundY - 20, 24, 5);
        }
      }
      ctx.restore();
    }

    _drawDestroyedBuildingRuin(ctx, bx, bw, groundY, h, t) {
      ctx.save();
      const baseH = 125 + (h % 55);

      // Rising animated grey smoke clouds drifting out of the exploded skyscraper!
      for (let s = 0; s < 5; s++) {
        const phase = (t * 0.45 + s * 0.21 + (h % 7) * 0.1) % 1;
        const sx = bx + 75 + s * 86 + Math.sin(t * 2 + s) * 18;
        const sy = groundY - baseH + 10 - phase * 220;
        const sr = 26 + phase * 42;
        ctx.fillStyle = `rgba(38, 40, 56, ${(1 - phase) * 0.52})`;
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        ctx.fill();
      }

      // Exposed bent dark steel rebar rods jutting up out of the broken concrete!
      ctx.strokeStyle = '#1b1d2b';
      ctx.lineWidth = 4;
      for (let r = 0; r < 8; r++) {
        const rx = bx + 35 + r * 60;
        const ry = groundY - baseH + ((r * 29 + h) % 45);
        ctx.beginPath();
        ctx.moveTo(rx, ry + 20);
        ctx.lineTo(rx + (r % 2 === 0 ? -14 : 16), ry - 36 - (r % 3) * 12);
        ctx.stroke();
      }

      // Jagged Shattered Concrete Building Shell!
      ctx.fillStyle = '#2c2b3c';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(bx, groundY);
      ctx.lineTo(bx, groundY - baseH - 18);
      ctx.lineTo(bx + 68, groundY - baseH + 22);
      ctx.lineTo(bx + 132, groundY - baseH - 36);
      ctx.lineTo(bx + 205, groundY - baseH + 34);
      ctx.lineTo(bx + 278, groundY - baseH - 14);
      ctx.lineTo(bx + 355, groundY - baseH + 28);
      ctx.lineTo(bx + 422, groundY - baseH - 24);
      ctx.lineTo(bx + bw, groundY - baseH + 14);
      ctx.lineTo(bx + bw, groundY);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Darkened scorch gradient & shattered windows
      ctx.fillStyle = 'rgba(10, 10, 18, 0.55)';
      for (let c = 0; c < 6; c++) {
        const wx = bx + 36 + c * 74;
        const wy = groundY - 82;
        roundRect(ctx, wx, wy, 36, 38, 4);
        ctx.fill();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.4;
        ctx.stroke();
      }

      // Deep blast crack lines across the ruined concrete
      ctx.strokeStyle = '#11111a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(bx + 110, groundY - baseH + 10);
      ctx.lineTo(bx + 135, groundY - 68);
      ctx.lineTo(bx + 122, groundY - 22);
      ctx.moveTo(bx + 340, groundY - baseH + 12);
      ctx.lineTo(bx + 318, groundY - 64);
      ctx.lineTo(bx + 345, groundY - 18);
      ctx.stroke();

      // Flickering Orange-Yellow Fire Embers burning inside the ruined skyscraper!
      for (let f = 0; f < 4; f++) {
        const fx = bx + 66 + f * 116;
        const fy = groundY - baseH + 30 + (f % 2) * 18;
        const flick = 1 + Math.sin(t * 28 + f * 2.3) * 0.25;
        ctx.fillStyle = '#ff4d00';
        ctx.beginPath();
        ctx.arc(fx, fy, 20 * flick, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffd229';
        ctx.beginPath();
        ctx.arc(fx, fy + 2, 11 * flick, 0, Math.PI * 2);
        ctx.fill();
      }

      // Crumbled concrete rubble mounds along the sidewalk base!
      ctx.fillStyle = '#484b61';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      for (let m = 0; m < 6; m++) {
        const mx = bx + 28 + m * 82;
        const mr = 22 + ((h + m * 17) % 16);
        ctx.beginPath();
        ctx.arc(mx, groundY - 4, mr, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      ctx.restore();
    }

    _drawBigExplosionSkyLaser(ctx, bx, state, t) {
      // =====================================================
      // ☄️ GIANT ORBITAL SKY LASER FALLING FROM THE HEAVENS!
      // =====================================================
      const elapsed = bx.time - 1.45;
      const dropProg = Math.min(1, elapsed / 0.65);
      const fade = bx.time > 2.95 ? Math.max(0, (3.55 - bx.time) / 0.6) : 1;
      const groundY = (state.level && state.level.groundY) || 580;
      const topY = -820;
      const tipY = topY + (groundY - topY) * dropProg;
      const pulse = 1 + Math.sin(t * 52) * 0.12;
      const x = bx.beamX;

      ctx.save();
      ctx.globalAlpha = fade;

      // 1. Huge Blazing Sapphire-Crimson Outer Orbital Beam Column!
      const outerW = 420 * pulse;
      const gradOuter = ctx.createLinearGradient(x - outerW / 2, 0, x + outerW / 2, 0);
      gradOuter.addColorStop(0, 'rgba(0, 120, 255, 0)');
      gradOuter.addColorStop(0.22, 'rgba(0, 170, 255, 0.55)');
      gradOuter.addColorStop(0.5, 'rgba(255, 255, 255, 0.95)');
      gradOuter.addColorStop(0.78, 'rgba(255, 50, 130, 0.55)');
      gradOuter.addColorStop(1, 'rgba(255, 40, 80, 0)');
      ctx.fillStyle = gradOuter;
      ctx.fillRect(x - outerW / 2, topY, outerW, tipY - topY);

      // 2. Electric Cyan-Gold Mid Beam Pillar
      const midW = 215 * pulse;
      ctx.fillStyle = 'rgba(0, 220, 255, 0.85)';
      ctx.fillRect(x - midW / 2, topY, midW, tipY - topY);

      // 3. Pure Blinding White-Hot Orbital Core
      const coreW = 105 * pulse;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x - coreW / 2, topY, coreW, tipY - topY);

      // 4. Descending Anime Energy Shockwave Rings racing down from Heaven!
      const ringGap = 150;
      const scroll = (t * 1400) % ringGap;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 7;
      for (let ry = topY + scroll; ry < tipY; ry += ringGap) {
        ctx.beginPath();
        ctx.ellipse(x, ry, 175 * pulse, 28, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      // 5. Blazing Impact Dome on the City Avenue!
      if (dropProg >= 0.85) {
        const domeR = 260 + Math.sin(t * 36) * 35;
        const dg = ctx.createRadialGradient(x, groundY, 20, x, groundY, domeR);
        dg.addColorStop(0, '#ffffff');
        dg.addColorStop(0.35, '#7ee8ff');
        dg.addColorStop(0.68, 'rgba(255, 110, 30, 0.8)');
        dg.addColorStop(1, 'rgba(255, 30, 60, 0)');
        ctx.fillStyle = dg;
        ctx.beginPath();
        ctx.arc(x, groundY, domeR, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
      }

      ctx.restore();
    }

    _drawBigExplosionOverlay(ctx, bx, W, H, t) {
      // =====================================================
      // 🎬 ANIME FREEZE-FRAME FACE CLOSE-UP: "BIG EXPLOSION!!"
      // =====================================================
      if (bx.time < 1.48) {
        const prog = bx.time / 1.48;
        const slideIn = Math.min(1, bx.time / 0.18);
        const slideOut = bx.time > 1.24 ? Math.max(0, (1.48 - bx.time) / 0.24) : 1;
        const easeIn = 1 - Math.pow(1 - slideIn, 3);
        const bandScaleY = easeIn * slideOut;

        ctx.save();
        // Dramatic Time-Freeze Dark Vignette over the frozen city!
        ctx.fillStyle = `rgba(8, 6, 22, ${0.72 * slideOut})`;
        ctx.fillRect(0, 0, W, H);

        // Diagonal Comic Cut-In Panel slashing right across the screen!
        ctx.save();
        ctx.translate(W / 2, H / 2);
        ctx.rotate(-0.07);
        ctx.scale(1, Math.max(0.01, bandScaleY));

        const bandH = 350;
        const bandW = W + 240;

        // Bold crimson-gold glowing outer border
        ctx.fillStyle = '#ffd229';
        ctx.fillRect(-bandW / 2, -bandH / 2 - 14, bandW, bandH + 28);
        ctx.fillStyle = INK;
        ctx.fillRect(-bandW / 2, -bandH / 2 - 7, bandW, bandH + 14);

        // Clip inside the diagonal hyper-combo band
        ctx.beginPath();
        ctx.rect(-bandW / 2, -bandH / 2, bandW, bandH);
        ctx.clip();

        // Deep fiery crimson-to-electric-blue dramatic anime backdrop
        const bg = ctx.createLinearGradient(-bandW / 2, 0, bandW / 2, 0);
        bg.addColorStop(0, '#420312');
        bg.addColorStop(0.45, '#b80c24');
        bg.addColorStop(0.75, '#190b3b');
        bg.addColorStop(1, '#0055aa');
        ctx.fillStyle = bg;
        ctx.fillRect(-bandW / 2, -bandH / 2, bandW, bandH);

        // High-speed flashing anime speed lines racing horizontally!
        for (let k = 0; k < 28; k++) {
          const ly = -bandH / 2 + ((k * 37 + Math.floor(t * 240)) % bandH);
          const lx = -bandW / 2 + ((k * 211 + t * 2400) % bandW);
          ctx.fillStyle = k % 3 === 0 ? 'rgba(126, 232, 255, 0.55)' : (k % 3 === 1 ? 'rgba(255, 210, 41, 0.55)' : 'rgba(255, 255, 255, 0.45)');
          ctx.fillRect(lx, ly, 160 + (k % 4) * 65, 3 + (k % 3) * 2.5);
        }

        // HUGE ZOOMED-IN DRAMATIC CLOSE-UP ON LEGO CARNAGE MECHA'S FACE!
        const img = this.sprites && this.sprites.carnageMecha;
        const shakeX = Math.sin(t * 68) * 5;
        const shakeY = Math.cos(t * 58) * 4;
        if (img && img.complete && img.naturalWidth > 0) {
          const iw = img.naturalWidth;
          const ih = img.naturalHeight;
          // Crop tight around his LEGO Carnage minifigure head, horns, shoulder blades & chest core!
          const sx = iw * 0.16;
          const sy = ih * 0.18;
          const sw = iw * 0.68;
          const sh = ih * 0.44;
          const destW = 540;
          const destH = 350;
          const dx = -W * 0.44 + (1 - easeIn) * -180 + shakeX;
          const dy = -destH * 0.5 + 10 + shakeY;

          // Glowing electric-cyan aura behind his close-up face
          const faceGlow = ctx.createRadialGradient(dx + destW * 0.48, dy + destH * 0.42, 20, dx + destW * 0.48, dy + destH * 0.42, 220);
          faceGlow.addColorStop(0, 'rgba(33, 212, 253, 0.72)');
          faceGlow.addColorStop(0.6, 'rgba(255, 42, 75, 0.45)');
          faceGlow.addColorStop(1, 'rgba(255, 42, 75, 0)');
          ctx.fillStyle = faceGlow;
          ctx.beginPath();
          ctx.arc(dx + destW * 0.48, dy + destH * 0.42, 220, 0, Math.PI * 2);
          ctx.fill();

          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(img, sx, sy, sw, sh, dx, dy, destW, destH);

          // Blazing Anime White-Cyan Eye Gleam Flare shooting across his Carnage eyes!
          const eyeX = dx + destW * 0.46;
          const eyeY = dy + destH * 0.36;
          const flareW = 140 + Math.sin(t * 40) * 35;
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.ellipse(eyeX, eyeY, flareW, 5, -0.08, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#7ee8ff';
          ctx.beginPath();
          ctx.ellipse(eyeX, eyeY, 10, 42, -0.08, 0, Math.PI * 2);
          ctx.fill();
        }

        // COLOSSAL EXPLOSIVE ANIME CALLOUT: "BIG EXPLOSION!!"
        const textX = W * 0.14 + (1 - easeIn) * 260 + shakeX * 0.6;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        // Top tag pill
        ctx.fillStyle = '#00c6ff';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 4;
        roundRect(ctx, textX - 185, -135, 370, 38, 19);
        ctx.fill();
        ctx.stroke();
        ctx.font = '900 20px "Trebuchet MS", sans-serif';
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 4;
        ctx.strokeText('⚡ SUPER MÁXIMO 2× ⚡', textX, -116);
        ctx.fillText('⚡ SUPER MÁXIMO 2× ⚡', textX, -116);

        // Colossal 2-Line Slanted Title: "BIG" / "EXPLOSION!!"
        const titleScale = 1 + Math.sin(prog * Math.PI) * 0.08;
        ctx.save();
        ctx.translate(textX, 18);
        ctx.scale(titleScale, titleScale);

        const textGrad = ctx.createLinearGradient(0, -90, 0, 95);
        textGrad.addColorStop(0, '#ffffff');
        textGrad.addColorStop(0.35, '#ffd229');
        textGrad.addColorStop(0.75, '#ff5500');
        textGrad.addColorStop(1, '#ff1e38');

        ctx.font = '900 94px "Trebuchet MS", Impact, sans-serif';
        ctx.lineWidth = 14;
        ctx.strokeStyle = '#00d0ff';
        ctx.strokeText('BIG', 0, -44);
        ctx.strokeText('EXPLOSION!!', 0, 48);

        ctx.lineWidth = 10;
        ctx.strokeStyle = INK;
        ctx.strokeText('BIG', 0, -44);
        ctx.strokeText('EXPLOSION!!', 0, 48);

        ctx.fillStyle = textGrad;
        ctx.fillText('BIG', 0, -44);
        ctx.fillText('EXPLOSION!!', 0, 48);
        ctx.restore();

        ctx.restore();
        ctx.restore();
      }

      // Blinding Detonation White-Gold Screen Flash right as the Sky Laser Explodes Everything!
      if (bx.time >= 2.16 && bx.time < 3.05) {
        const fp = (bx.time - 2.16) / 0.89;
        const alpha = Math.max(0, (1 - fp) * (fp < 0.15 ? 0.95 : 0.82));
        ctx.save();
        ctx.fillStyle = fp < 0.25 ? `rgba(255, 255, 255, ${alpha})` : `rgba(255, 210, 120, ${alpha * 0.7})`;
        ctx.fillRect(0, 0, W, H);
        ctx.restore();
      }
    }

    _drawPlatform(ctx, p, theme, camX = 0, viewW = 1280) {
      ctx.save();
      if (p.kind === 'street') {
        const sx = p.infinite ? Math.floor(camX - 160) : Math.max(p.x, Math.floor(camX - 160));
        const ex = p.infinite ? Math.ceil(camX + viewW + 160) : Math.min(p.x + p.w, Math.ceil(camX + viewW + 160));
        const sw = Math.max(0, ex - sx);

        // 1. Concrete Sidewalk & Curb
        ctx.fillStyle = '#a7b0c2';
        ctx.fillRect(sx, p.y, sw, 22);
        ctx.fillStyle = '#c5cddb';
        ctx.fillRect(sx, p.y, sw, 7);

        // Sidewalk joints
        ctx.strokeStyle = 'rgba(18, 18, 26, 0.35)';
        ctx.lineWidth = 2;
        const jStart = Math.floor(sx / 80) * 80;
        for (let x = jStart; x <= ex; x += 80) {
          ctx.beginPath();
          ctx.moveTo(x, p.y);
          ctx.lineTo(x - 6, p.y + 22);
          ctx.stroke();
        }

        // Bold Comic Curb Line
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(sx, p.y);
        ctx.lineTo(ex, p.y);
        ctx.moveTo(sx, p.y + 22);
        ctx.lineTo(ex, p.y + 22);
        ctx.stroke();

        // 2. Dark City Asphalt Avenue
        ctx.fillStyle = theme === 'night' ? '#222636' : '#2d3142';
        ctx.fillRect(sx, p.y + 22, sw, p.h - 22);

        // Subtle asphalt gutter shadow
        ctx.fillStyle = 'rgba(10, 10, 18, 0.35)';
        ctx.fillRect(sx, p.y + 22, sw, 9);

        // Bold Comic Yellow Dashed Road Stripes!
        const dashStart = Math.floor(sx / 120) * 120;
        ctx.fillStyle = '#ffd229';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        for (let x = dashStart; x <= ex; x += 120) {
          roundRect(ctx, x, p.y + 58, 66, 12, 4);
          ctx.fill();
          ctx.stroke();
        }

        // White Crosswalk Zebra Stripes every 900px
        const cwStart = Math.floor(sx / 900) * 900;
        ctx.fillStyle = 'rgba(255, 253, 245, 0.78)';
        for (let x = cwStart; x <= ex; x += 900) {
          if (x < 300) continue;
          for (let stripe = 0; stripe < 4; stripe++) {
            ctx.fillRect(x, p.y + 30 + stripe * 19, 44, 11);
          }
        }

        ctx.restore();
        return;
      }

      if (p.kind === 'ledge') {
        // Steel comic scaffolding ledge
        roundRect(ctx, p.x, p.y, p.w, p.h, 7);
        ctx.fillStyle = '#ffd229';
        ctx.fill();
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = INK;
        ctx.stroke();

        // Hazard diagonal stripes
        ctx.save();
        ctx.beginPath();
        roundRect(ctx, p.x + 2, p.y + 2, p.w - 4, p.h - 4, 5);
        ctx.clip();
        ctx.fillStyle = 'rgba(18, 18, 26, 0.16)';
        for (let sx = p.x - 20; sx < p.x + p.w + 20; sx += 24) {
          ctx.beginPath();
          ctx.moveTo(sx, p.y);
          ctx.lineTo(sx + 10, p.y);
          ctx.lineTo(sx - 2, p.y + p.h);
          ctx.lineTo(sx - 12, p.y + p.h);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
        ctx.restore();
        return;
      }

      // Building Body
      ctx.fillStyle = p.color || '#3c496b';
      ctx.fillRect(p.x, p.y, p.w, p.h);

      // Subtle side highlight
      ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.fillRect(p.x + 4, p.y + 18, 18, p.h - 18);

      // Comic Lit Windows Grid
      const winW = 24;
      const winH = 30;
      const gapX = 44;
      const gapY = 48;
      const cols = Math.floor((p.w - 32) / gapX);
      const rows = Math.min(6, Math.floor((p.h - 40) / gapY));
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const seed = Math.abs(Math.floor(p.x / 17) + r * 7 + c * 13);
          const lit = seed % 5 !== 0;
          const wx = p.x + 22 + c * gapX;
          const wy = p.y + 34 + r * gapY;
          ctx.fillStyle = lit
            ? (theme === 'neon' && seed % 3 === 0 ? '#21d4fd' : '#ffe680')
            : 'rgba(15, 18, 35, 0.45)';
          roundRect(ctx, wx, wy, winW, winH, 4);
          ctx.fill();
          ctx.lineWidth = 2;
          ctx.strokeStyle = INK;
          ctx.stroke();
        }
      }

      // Colorful Rooftop Parapet
      roundRect(ctx, p.x - 5, p.y - 2, p.w + 10, 20, 6);
      ctx.fillStyle = p.roof || '#ff7b1c';
      ctx.fill();
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = INK;
      ctx.stroke();

      // Building Outline
      ctx.lineWidth = 4;
      ctx.strokeStyle = INK;
      ctx.strokeRect(p.x, p.y + 16, p.w, p.h - 16);
      ctx.restore();
    }

    _drawMovingPlatform(ctx, mp) {
      ctx.save();
      // Hanging crane cables
      ctx.strokeStyle = '#d4dae8';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(mp.x + 20, mp.y);
      ctx.lineTo(mp.x + 20, mp.y - 340);
      ctx.moveTo(mp.x + mp.w - 20, mp.y);
      ctx.lineTo(mp.x + mp.w - 20, mp.y - 340);
      ctx.stroke();

      // Neon Crane Beam
      roundRect(ctx, mp.x, mp.y, mp.w, mp.h, 8);
      ctx.fillStyle = '#21d4fd';
      ctx.fill();
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = INK;
      ctx.stroke();

      // Center yellow stripe
      ctx.fillStyle = '#ffd229';
      ctx.fillRect(mp.x + 12, mp.y + 7, mp.w - 24, 10);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.strokeRect(mp.x + 12, mp.y + 7, mp.w - 24, 10);
      ctx.restore();
    }

    _drawAwning(ctx, aw) {
      ctx.save();
      const bounce = aw.bounceAnim || 0;
      const squishY = Math.sin(bounce * Math.PI) * 10;
      const y = aw.y + squishY * 0.45;
      const h = 20 - squishY * 0.35;

      // Support legs
      ctx.fillStyle = '#2e334a';
      ctx.fillRect(aw.x + 10, aw.y + 12, 8, 12);
      ctx.fillRect(aw.x + aw.w - 18, aw.y + 12, 8, 12);

      // Striped Bouncy Pad
      roundRect(ctx, aw.x, y, aw.w, Math.max(12, h), 9);
      ctx.fillStyle = '#e6192e';
      ctx.fill();

      // White & yellow stripes
      ctx.save();
      roundRect(ctx, aw.x, y, aw.w, Math.max(12, h), 9);
      ctx.clip();
      const stripeW = 18;
      for (let i = 0; i < Math.ceil(aw.w / stripeW); i++) {
        if (i % 2 === 1) {
          ctx.fillStyle = '#fffdf5';
          ctx.fillRect(aw.x + i * stripeW, y, stripeW, h);
        }
      }
      ctx.restore();

      roundRect(ctx, aw.x, y, aw.w, Math.max(12, h), 9);
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = INK;
      ctx.stroke();

      // Cute Up-Arrow Indicator
      ctx.fillStyle = '#ffd229';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      const cx = aw.x + aw.w / 2;
      ctx.beginPath();
      ctx.moveTo(cx, y - 10);
      ctx.lineTo(cx + 8, y - 1);
      ctx.lineTo(cx - 8, y - 1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    _drawGrapple(ctx, g, isBest, isActive, t) {
      ctx.save();
      const pulse = 1 + Math.sin(t * 7) * 0.14;

      // Outer target aura if in range
      if (isBest || isActive) {
        ctx.strokeStyle = isActive ? '#e6192e' : '#ffd229';
        ctx.lineWidth = 4;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.arc(g.x, g.y, 28 * pulse, t * 2, t * 2 + Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        // Floating prompt pill
        if (!isActive) {
          roundRect(ctx, g.x - 34, g.y - 54, 68, 22, 8);
          ctx.fillStyle = '#ffd229';
          ctx.fill();
          ctx.lineWidth = 2.5;
          ctx.strokeStyle = INK;
          ctx.stroke();
          ctx.fillStyle = INK;
          ctx.font = '900 12px "Trebuchet MS", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('[X] TEIA', g.x, g.y - 39);
        }
      }

      // Anchor Ring
      ctx.fillStyle = isActive ? '#e6192e' : (isBest ? '#ffd229' : '#21d4fd');
      ctx.beginPath();
      ctx.arc(g.x, g.y, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = INK;
      ctx.stroke();

      // Inner shiny core
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(g.x, g.y, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    _drawCheckpoint(ctx, cp, t) {
      ctx.save();
      // Pole
      ctx.fillStyle = '#d9e0f0';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.fillRect(cp.x - 4, cp.y - 78, 8, 78);
      ctx.strokeRect(cp.x - 4, cp.y - 78, 8, 78);

      // Waving Flag
      const wave = Math.sin(t * 7) * 5;
      ctx.beginPath();
      ctx.moveTo(cp.x + 4, cp.y - 74);
      ctx.quadraticCurveTo(cp.x + 28, cp.y - 78 + wave, cp.x + 52, cp.y - 62 - wave * 0.5);
      ctx.lineTo(cp.x + 4, cp.y - 44);
      ctx.closePath();
      ctx.fillStyle = cp.active ? '#e6192e' : '#6c7a9c';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = INK;
      ctx.stroke();

      // Emblem on flag
      ctx.fillStyle = cp.active ? '#ffd229' : '#cfd6e6';
      ctx.beginPath();
      ctx.arc(cp.x + 22, cp.y - 59, 6, 0, Math.PI * 2);
      ctx.fill();

      // Pole finial orb
      ctx.fillStyle = cp.active ? '#ffd229' : '#9aa6c4';
      ctx.beginPath();
      ctx.arc(cp.x, cp.y - 82, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    _drawGoalPortal(ctx, goal, t) {
      ctx.save();
      const cx = goal.x;
      const cy = goal.y - 58;

      // Outer golden swirling halo
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(t * 2.2);
      drawStarShape(ctx, 0, 0, 10, 56, 38);
      ctx.fillStyle = '#ffd229';
      ctx.fill();
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.restore();

      // Inner portal spiral
      const grad = ctx.createRadialGradient(cx, cy, 5, cx, cy, 38);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.5, '#ff4d6d');
      grad.addColorStop(1, '#8e2de2');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, 36, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = INK;
      ctx.stroke();

      // Floating "CHEGADA!" sign
      const bob = Math.sin(t * 4.5) * 5;
      roundRect(ctx, cx - 56, cy - 86 + bob, 112, 26, 10);
      ctx.fillStyle = '#ffd229';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.fillStyle = INK;
      ctx.font = '900 14px "Trebuchet MS", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('★ CHEGADA! ★', cx, cy - 68 + bob);
      ctx.restore();
    }

    _drawArenaWalls(ctx, arena, t) {
      ctx.save();
      const alpha = 0.35 + Math.sin(t * 8) * 0.12;
      ctx.fillStyle = `rgba(33, 212, 253, ${alpha})`;
      ctx.fillRect(arena.leftWall - 12, 60, 12, 520);
      ctx.fillRect(arena.rightWall, 60, 12, 520);
      ctx.strokeStyle = '#21d4fd';
      ctx.lineWidth = 3;
      ctx.strokeRect(arena.leftWall - 12, 60, 12, 520);
      ctx.strokeRect(arena.rightWall, 60, 12, 520);
      ctx.restore();
    }

    _drawMechaKamehamehaLasers(ctx, p, drawW, drawH, t) {
      // =====================================================
      // ⚡ QUAD BLUE KAMEHAMEHA LASERS FROM ALL 4 LEGO TENDRILS!
      // =====================================================
      const elapsed = 3.4 - (p.mechaLaserTimer || 0);
      const fadeOut = p.mechaLaserTimer < 0.35 ? Math.max(0, p.mechaLaserTimer / 0.35) : 1;
      const chargeFrac = Math.min(1, elapsed / 0.24);
      const firing = elapsed >= 0.22;
      const beamExtend = firing ? Math.min(1, (elapsed - 0.22) / 0.16) : 0;

      // Exact tips of the 4 iconic red blade tendrils on assets/carnage-mecha.png!
      const tendrils = [
        { x: -drawW * 0.11, y: -drawH * 0.93, ang: 0.11 }, // Top-back tall red shoulder tendril
        { x:  drawW * 0.11, y: -drawH * 0.91, ang: 0.17 }, // Top-front tall red shoulder tendril
        { x: -drawW * 0.05, y: -drawH * 0.35, ang: 0.03 }, // Waist-back red blade tendril
        { x:  drawW * 0.24, y: -drawH * 0.38, ang: 0.07 }  // Waist-front red blade tendril
      ];

      ctx.save();
      ctx.globalAlpha = fadeOut;
      ctx.lineCap = 'round';

      for (let i = 0; i < tendrils.length; i++) {
        const td = tendrils[i];
        ctx.save();
        ctx.translate(td.x, td.y);
        ctx.rotate(td.ang);

        const pulse = 1 + Math.sin(t * 44 + i * 1.7) * 0.14;

        // 1. Massive Blue Kamehameha Beam shooting forward across the entire screen!
        if (firing && beamExtend > 0) {
          const len = 1180 * beamExtend;
          const outerW = 54 * pulse;
          const midW = 30 * pulse;
          const coreW = 13 * pulse;

          // Deep electric blue outer plasma aura
          ctx.strokeStyle = 'rgba(0, 130, 255, 0.42)';
          ctx.lineWidth = outerW;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(len, 0);
          ctx.stroke();

          // Bright Kamehameha electric cyan-blue beam body
          ctx.strokeStyle = '#00d0ff';
          ctx.lineWidth = midW;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(len, 0);
          ctx.stroke();

          // Blinding pure white-hot Kamehameha center core
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = coreW;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(len, 0);
          ctx.stroke();

          // Racing Kamehameha energy shockwave rings flying down the beam!
          const ringStep = 145;
          const scroll = (t * 950 + i * 48) % ringStep;
          ctx.strokeStyle = 'rgba(180, 245, 255, 0.9)';
          ctx.lineWidth = 4;
          for (let rx = scroll + 30; rx < len - 20; rx += ringStep) {
            ctx.beginPath();
            ctx.ellipse(rx, 0, 9, 25 * pulse, 0, 0, Math.PI * 2);
            ctx.stroke();
          }

          // Crackling anime lightning zigzag coiling along the blue beam!
          ctx.strokeStyle = '#b8f4ff';
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.moveTo(10, 0);
          for (let lx = 40; lx < len; lx += 55) {
            const zig = Math.sin(lx * 0.08 - t * 38 + i * 2.1) * 18;
            ctx.lineTo(lx, zig);
          }
          ctx.stroke();
        }

        // 2. Blazing Kamehameha Energy Sphere right on the Tendril Tip!
        const orbR = (18 + chargeFrac * 24) * pulse;
        const og = ctx.createRadialGradient(0, 0, 3, 0, 0, orbR * 1.55);
        og.addColorStop(0, '#ffffff');
        og.addColorStop(0.38, '#7ee8ff');
        og.addColorStop(0.72, 'rgba(0, 155, 255, 0.82)');
        og.addColorStop(1, 'rgba(0, 120, 255, 0)');
        ctx.fillStyle = og;
        ctx.beginPath();
        ctx.arc(0, 0, orbR * 1.55, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(0, 0, orbR * 0.48, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
      }

      ctx.restore();
    }

    _drawVehicle(ctx, v, t) {
      // =====================================================
      // 🚗🚛 DESTRUCTIBLE STREET VEHICLES (Cars, Police, Trucks!)
      // Progressive visual damage: Mint -> Cracked/Dented -> Burning Wreck!
      // =====================================================
      const frac = v.hp / v.maxHp;
      const dmgLvl = frac >= 1 ? 0 : (frac > 0.5 ? 1 : 2);
      const flash = (v.hitFlash || 0) > 0;
      const wob = (v.wobble || 0) > 0 ? Math.sin(t * 58) * (v.wobble / 0.28) * 0.09 : 0;
      const cx = v.x + v.w / 2;
      const bottomY = v.y + v.h;

      ctx.save();
      ctx.translate(cx, bottomY);

      // Ground contact shadow
      ctx.fillStyle = 'rgba(8, 8, 16, 0.45)';
      ctx.beginPath();
      ctx.ellipse(0, 2, v.w * 0.52, 8, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.rotate(wob);
      ctx.scale(v.dir < 0 ? -1 : 1, 1);

      const drawWheel = (wx, wy, wr, tilted = false) => {
        ctx.save();
        ctx.translate(wx, wy);
        if (tilted) ctx.rotate(0.26);
        ctx.fillStyle = '#181a24';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.arc(0, 0, wr, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#adb8cc';
        ctx.beginPath();
        ctx.arc(0, 0, wr * 0.48, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      };

      if (v.type === 'truck') {
        // BIG CARGO TRUCK (222 x 112)!
        const hw = v.w / 2;
        const bodyCol = flash ? '#ffffff' : (dmgLvl === 2 ? '#b83c18' : v.color);
        const boxCol = flash ? '#ffffff' : (dmgLvl === 2 ? '#b9bec9' : v.accent);

        // Rear Cargo Box (tilts/buckles slightly when wrecked!)
        ctx.save();
        if (dmgLvl >= 1) ctx.rotate(dmgLvl === 2 ? -0.045 : -0.018);
        ctx.fillStyle = boxCol;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 4;
        roundRect(ctx, -hw + 4, -v.h + 4, 142, 82, 8);
        ctx.fill();
        ctx.stroke();
        // Colorful stripe & cargo stencil
        ctx.fillStyle = bodyCol;
        ctx.fillRect(-hw + 8, -v.h + 48, 134, 14);
        ctx.save();
        ctx.translate(-hw + 75, -v.h + 38);
        if (v.dir < 0) ctx.scale(-1, 1);
        ctx.fillStyle = '#252a3d';
        ctx.font = '900 17px "Trebuchet MS", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('CARGA', 0, 0);
        ctx.restore();
        ctx.restore();

        // Front Cab (Facing RIGHT in local space)
        ctx.fillStyle = bodyCol;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 4;
        roundRect(ctx, 32, -88, 76, 66, 10);
        ctx.fill();
        ctx.stroke();
        // Front Hood (pops up when heavily damaged!)
        ctx.save();
        if (dmgLvl >= 1) {
          ctx.translate(76, -46);
          ctx.rotate(dmgLvl === 2 ? -0.26 : -0.1);
          ctx.translate(-76, 46);
        }
        ctx.fillStyle = bodyCol;
        roundRect(ctx, 74, -50, 34, 28, 6);
        ctx.fill();
        ctx.stroke();
        ctx.restore();

        // Cab Windshield
        ctx.fillStyle = dmgLvl === 2 ? '#596b80' : '#9ee5ff';
        roundRect(ctx, 56, -80, 42, 26, 5);
        ctx.fill();
        ctx.stroke();

        // Glowing Headlight & Chrome Bumper
        ctx.fillStyle = '#ffe566';
        roundRect(ctx, 98, -38, 11, 12, 3);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#c8d2e3';
        roundRect(ctx, -hw + 2, -26, v.w - 4, 10, 4);
        ctx.fill();
        ctx.stroke();

        // Damage cracks & scorch scratches on truck!
        if (dmgLvl >= 1) {
          ctx.strokeStyle = INK;
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.moveTo(64, -76); ctx.lineTo(78, -64); ctx.lineTo(72, -56);
          ctx.moveTo(78, -64); ctx.lineTo(92, -68);
          ctx.moveTo(-60, -72); ctx.lineTo(-34, -52); ctx.lineTo(-42, -38);
          ctx.stroke();
        }

        // 3 Big Truck Wheels
        drawWheel(-hw + 36, -16, 18, dmgLvl === 2);
        drawWheel(-hw + 82, -16, 18, false);
        drawWheel(hw - 36, -16, 18, false);

        // Blazing Engine Fire when Wrecked (Stage 2)!
        if (dmgLvl === 2) {
          const fl = 20 + Math.sin(t * 34 + v.id) * 8;
          ctx.fillStyle = '#ff4d00';
          ctx.beginPath();
          ctx.arc(88, -56 - fl * 0.25, 16, 0, Math.PI * 2);
          ctx.arc(98, -62 - fl * 0.4, 12, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#ffd229';
          ctx.beginPath();
          ctx.arc(90, -54 - fl * 0.2, 9, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        // STREET CAR (Yellow NYC Taxi, Police Cruiser, or Colorful Sedan — ~132 x 60)!
        const hw = v.w / 2;
        const bodyCol = flash ? '#ffffff' : (dmgLvl === 2 && v.type !== 'police' ? '#9e7d19' : v.color);

        // Lower Car Body
        ctx.fillStyle = bodyCol;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3.8;
        roundRect(ctx, -hw + 2, -38, v.w - 4, 26, 9);
        ctx.fill();
        ctx.stroke();

        // Car Roof / Cabin (buckles down slightly when wrecked!)
        ctx.save();
        if (dmgLvl === 2) ctx.translate(0, 4);
        ctx.fillStyle = v.type === 'police' ? '#181d30' : bodyCol;
        ctx.beginPath();
        ctx.moveTo(-hw + 22, -36);
        ctx.lineTo(-hw + 38, -58);
        ctx.lineTo(hw - 42, -58);
        ctx.lineTo(hw - 20, -36);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Side & Front Windows
        ctx.fillStyle = dmgLvl === 2 ? '#596b80' : '#a8e8ff';
        ctx.beginPath();
        ctx.moveTo(-hw + 28, -38);
        ctx.lineTo(-hw + 40, -53);
        ctx.lineTo(hw - 44, -53);
        ctx.lineTo(hw - 26, -38);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Center door pillar
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-4, -54); ctx.lineTo(-4, -36);
        ctx.stroke();
        ctx.restore();

        // Special Details: NYC Taxi checkers + sign OR Police flashing siren!
        if (v.type === 'taxi') {
          for (let k = 0; k < 6; k++) {
            ctx.fillStyle = k % 2 === 0 ? '#181924' : '#ffffff';
            ctx.fillRect(-38 + k * 13, -29, 13, 6);
          }
          ctx.fillStyle = '#ffd229';
          ctx.strokeStyle = INK;
          ctx.lineWidth = 2.4;
          roundRect(ctx, -16, -67 + (dmgLvl === 2 ? 4 : 0), 32, 10, 3);
          ctx.fill();
          ctx.stroke();
        } else if (v.type === 'police') {
          ctx.fillStyle = '#181d30';
          ctx.fillRect(-hw + 6, -36, 30, 22);
          ctx.fillRect(hw - 36, -36, 30, 22);
          // Alternating Flashing Red/Blue Siren!
          const blink = Math.floor(t * 10 + v.id) % 2 === 0;
          ctx.fillStyle = blink ? '#ff1e38' : '#1d75ff';
          ctx.strokeStyle = INK;
          ctx.lineWidth = 2.2;
          roundRect(ctx, -16, -66 + (dmgLvl === 2 ? 4 : 0), 16, 9, 3);
          ctx.fill(); ctx.stroke();
          ctx.fillStyle = blink ? '#1d75ff' : '#ff1e38';
          roundRect(ctx, 0, -66 + (dmgLvl === 2 ? 4 : 0), 16, 9, 3);
          ctx.fill(); ctx.stroke();
        }

        // Popped Hood & Headlight / Taillight
        ctx.fillStyle = '#ffe566';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.2;
        roundRect(ctx, hw - 11, -33, 9, 10, 3);
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#ff2a44';
        roundRect(ctx, -hw + 2, -33, 8, 10, 3);
        ctx.fill(); ctx.stroke();

        // Cracked Glass & Dents on Stage 1+
        if (dmgLvl >= 1) {
          ctx.strokeStyle = INK;
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(6, -50); ctx.lineTo(18, -42); ctx.lineTo(12, -37);
          ctx.moveTo(-28, -32); ctx.lineTo(-10, -22);
          ctx.stroke();
        }

        // Wheels
        drawWheel(-hw + 30, -13, 14, dmgLvl === 2);
        drawWheel(hw - 30, -13, 14, false);

        // Blazing Engine Fire out of Hood when Wrecked (Stage 2)!
        if (dmgLvl === 2) {
          const fl = 16 + Math.sin(t * 36 + v.id) * 7;
          ctx.fillStyle = '#ff4d00';
          ctx.beginPath();
          ctx.arc(hw - 24, -44 - fl * 0.25, 13, 0, Math.PI * 2);
          ctx.arc(hw - 14, -50 - fl * 0.4, 10, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#ffd229';
          ctx.beginPath();
          ctx.arc(hw - 22, -42 - fl * 0.2, 7.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.restore();

      // Mini Vehicle Health Bar (only appears once you start smashing it!)
      if (v.hp < v.maxHp) {
        const bw = v.type === 'truck' ? 88 : 62;
        const bx = -bw / 2;
        const by = -v.h - 18;
        ctx.fillStyle = '#12121a';
        roundRect(ctx, bx - 2, by - 2, bw + 4, 10, 5);
        ctx.fill();
        ctx.fillStyle = frac <= 0.4 ? '#ff2a44' : '#ff9900';
        roundRect(ctx, bx, by, Math.max(4, bw * frac), 6, 3);
        ctx.fill();
      }

      ctx.restore();
    }

    _drawCrate(ctx, cr) {
      ctx.save();
      roundRect(ctx, cr.x, cr.y, cr.w, cr.h, 6);
      ctx.fillStyle = '#f4a261';
      ctx.fill();
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = INK;
      ctx.stroke();

      // Cross brace
      ctx.strokeStyle = '#9c5221';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(cr.x + 7, cr.y + 7);
      ctx.lineTo(cr.x + cr.w - 7, cr.y + cr.h - 7);
      ctx.moveTo(cr.x + cr.w - 7, cr.y + 7);
      ctx.lineTo(cr.x + 7, cr.y + cr.h - 7);
      ctx.stroke();

      // Question star mark
      ctx.fillStyle = '#ffd229';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.font = '900 20px "Trebuchet MS", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('?', cr.x + cr.w / 2, cr.y + cr.h / 2 + 7);
      ctx.restore();
    }

    _drawOrb(ctx, orb, t) {
      const bob = Math.sin(t * 5 + orb.x * 0.04) * 5;
      const y = orb.y + bob;
      ctx.save();
      ctx.fillStyle = 'rgba(230, 25, 46, 0.25)';
      ctx.beginPath();
      ctx.arc(orb.x, y, 16, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ff2a44';
      ctx.beginPath();
      ctx.arc(orb.x, y, 10.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = INK;
      ctx.stroke();

      // Gloss shine
      ctx.fillStyle = '#fff5f5';
      ctx.beginPath();
      ctx.arc(orb.x - 3.5, y - 3.5, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    _drawHeartPickup(ctx, ht, t) {
      const bob = Math.sin(t * 4.5 + ht.x) * 6;
      const x = ht.x;
      const y = ht.y + bob;
      ctx.save();
      ctx.translate(x, y);
      const s = 1 + Math.sin(t * 6) * 0.08;
      ctx.scale(s, s);
      ctx.fillStyle = '#ff3864';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, 12);
      ctx.bezierCurveTo(-18, 0, -16, -15, -6, -15);
      ctx.bezierCurveTo(-1, -15, 0, -9, 0, -9);
      ctx.bezierCurveTo(0, -9, 1, -15, 6, -15);
      ctx.bezierCurveTo(16, -15, 18, 0, 0, 12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-5, -7, 2.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    _drawStrawberryPickup(ctx, sb, t) {
      const bob = Math.sin(t * 4.8 + sb.x * 0.03) * 6;
      const pulse = 1 + Math.sin(t * 6.5) * 0.08;
      ctx.save();
      ctx.translate(sb.x, sb.y + bob);
      ctx.scale(pulse, pulse);

      // Juicy glowing aura behind the giant power-up strawberry!
      const aura = ctx.createRadialGradient(0, 0, 4, 0, 0, 32);
      aura.addColorStop(0, 'rgba(255, 60, 95, 0.48)');
      aura.addColorStop(1, 'rgba(255, 60, 95, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, 0, 32, 0, Math.PI * 2);
      ctx.fill();

      // Plump Comic Strawberry Body
      ctx.fillStyle = '#ff1f42';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(0, 20);
      ctx.bezierCurveTo(-18, 12, -20, -10, -9, -15);
      ctx.quadraticCurveTo(0, -18, 9, -15);
      ctx.bezierCurveTo(20, -10, 18, 12, 0, 20);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Glossy highlight
      ctx.fillStyle = 'rgba(255, 190, 205, 0.58)';
      ctx.beginPath();
      ctx.ellipse(-7, -3, 3.5, 7, -0.35, 0, Math.PI * 2);
      ctx.fill();

      // Cute golden-yellow strawberry seeds
      ctx.fillStyle = '#ffe066';
      const seeds = [
        [-7, -6], [0, -5], [7, -6],
        [-9, 3], [-2, 4], [5, 3], [10, 2],
        [-4, 11], [3, 11], [0, 16]
      ];
      for (const [sx, sy] of seeds) {
        ctx.beginPath();
        ctx.ellipse(sx, sy, 1.7, 2.5, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Fresh Green Leafy Crown + Stem
      ctx.fillStyle = '#2ec44d';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(0, -14);
      ctx.lineTo(-14, -18);
      ctx.lineTo(-7, -10);
      ctx.lineTo(0, -12);
      ctx.lineTo(7, -10);
      ctx.lineTo(14, -18);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Little Stem
      ctx.strokeStyle = '#1b7a32';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, -15);
      ctx.quadraticCurveTo(2, -23, 5, -24);
      ctx.stroke();

      ctx.restore();
    }

    _drawStarPickup(ctx, st, t) {
      const bob = Math.sin(t * 4 + st.x * 0.02) * 7;
      ctx.save();
      ctx.translate(st.x, st.y + bob);
      ctx.rotate(Math.sin(t * 3) * 0.22);

      // Glow
      ctx.fillStyle = 'rgba(255, 210, 41, 0.3)';
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 2);
      ctx.fill();

      drawStarShape(ctx, 0, 0, 5, 20, 9.5);
      ctx.fillStyle = '#ffd229';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = INK;
      ctx.stroke();

      // Sparkle center
      ctx.fillStyle = '#fff9d6';
      ctx.beginPath();
      ctx.arc(-4, -4, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    _drawSymbioteRope(ctx, p, target, t) {
      // Connect seamlessly right from Carnage's raised clawed hand (scales cleanly in Giant Mode!)
      const gs = p.giantScale || 1;
      const sx = p.x + p.w / 2 + p.facing * 44 * gs;
      const sy = p.y + p.h - 102 * gs;
      ctx.save();
      // Main thick glossy obsidian-black + crimson braided symbiote tendril
      ctx.strokeStyle = '#09090f';
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(target.x, target.y);
      ctx.stroke();

      ctx.strokeStyle = '#d41224';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(target.x, target.y);
      ctx.stroke();

      // Twisting black organic veins wrapping the tendril
      ctx.strokeStyle = '#0e0e16';
      ctx.lineWidth = 2.6;
      const dx = target.x - sx;
      const dy = target.y - sy;
      const dist = Math.hypot(dx, dy) || 1;
      const nx = -dy / dist;
      const ny = dx / dist;
      ctx.beginPath();
      const steps = 14;
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const amp = Math.sin(u * Math.PI) * 5.5 * Math.sin(u * 18 + t * 14);
        const px = sx + dx * u + nx * amp;
        const py = sy + dy * u + ny * amp;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();

      // Iconic Symbiote Web-Splat Anchored onto the City Building!
      ctx.translate(target.x, target.y);
      ctx.fillStyle = '#0c0c14';
      ctx.strokeStyle = '#050508';
      ctx.lineWidth = 2;
      drawStarShape(ctx, 0, 0, 7, 17, 7.5);
      ctx.fill();
      ctx.stroke();

      drawStarShape(ctx, 0, 0, 6, 10, 4.5);
      ctx.fillStyle = '#e6192e';
      ctx.fill();

      ctx.fillStyle = '#ff6b7a';
      ctx.beginPath();
      ctx.arc(-2, -2, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    _drawRescueBeam(ctx, p, t) {
      ctx.save();
      const cx = p.x + p.w / 2;
      const cy = p.y + 12;
      ctx.strokeStyle = '#0c0c12';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.quadraticCurveTo(cx + Math.sin(t * 25) * 18, cy - 90, cx, cy - 220);
      ctx.stroke();
      ctx.strokeStyle = '#d91426';
      ctx.lineWidth = 4.5;
      ctx.stroke();
      ctx.restore();
    }

    // Sculpted muscular anatomical segment with organic black symbiote webbing
    _drawSymbioteLimb(ctx, x1, y1, x2, y2, r1, r2, isBack = false) {
      const dx = x2 - x1;
      const dy = y2 - y1;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;
      const mx = (x1 + x2) * 0.5;
      const my = (y1 + y2) * 0.5;
      const midR = (r1 + r2) * 0.58; // athletic muscle bulge

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(x1 + nx * r1, y1 + ny * r1);
      ctx.quadraticCurveTo(mx + nx * midR * 1.15, my + ny * midR * 1.15, x2 + nx * r2, y2 + ny * r2);
      ctx.arc(x2, y2, r2, Math.atan2(ny, nx), Math.atan2(-ny, -nx), false);
      ctx.quadraticCurveTo(mx - nx * midR * 0.92, my - ny * midR * 0.92, x1 - nx * r1, y1 - ny * r1);
      ctx.arc(x1, y1, r1, Math.atan2(-ny, -nx), Math.atan2(ny, nx), false);
      ctx.closePath();

      // Deep crimson muscular shading
      const grad = ctx.createLinearGradient(mx - nx * midR, my - ny * midR, mx + nx * midR, my + ny * midR);
      if (isBack) {
        grad.addColorStop(0, '#4f040c');
        grad.addColorStop(0.55, '#8f0d1a');
        grad.addColorStop(1, '#b81324');
      } else {
        grad.addColorStop(0, '#6e0712');
        grad.addColorStop(0.45, '#cc1426');
        grad.addColorStop(0.85, '#eb2639');
        grad.addColorStop(1, '#ff4d5e');
      }
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = '#09090f';
      ctx.stroke();

      // Organic black symbiote sinew veins winding across muscle
      ctx.strokeStyle = '#0d0d14';
      ctx.lineCap = 'round';
      ctx.lineWidth = Math.max(1.3, r1 * 0.28);
      ctx.beginPath();
      ctx.moveTo(x1 + dx * 0.12 - nx * r1 * 0.45, y1 + dy * 0.12 - ny * r1 * 0.45);
      ctx.quadraticCurveTo(mx + nx * midR * 0.45, my + ny * midR * 0.45, x2 - dx * 0.12 - nx * r2 * 0.2, y2 - dy * 0.12 - ny * r2 * 0.2);
      ctx.stroke();

      ctx.lineWidth = Math.max(1.0, r1 * 0.2);
      ctx.beginPath();
      ctx.moveTo(x1 + dx * 0.28 + nx * r1 * 0.35, y1 + dy * 0.28 + ny * r1 * 0.35);
      ctx.quadraticCurveTo(mx - nx * midR * 0.3, my - ny * midR * 0.3, x2 - dx * 0.18 + nx * r2 * 0.35, y2 - dy * 0.18 + ny * r2 * 0.35);
      ctx.stroke();
      ctx.restore();
    }

    // Carnage's oversized splayed obsidian-black clawed hand (just like the statue!)
    _drawSymbioteClawHand(ctx, x, y, angle, scale = 1, isBack = false) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.scale(scale, scale);

      // Crimson-black palm
      ctx.fillStyle = isBack ? '#3d040a' : '#850a17';
      ctx.strokeStyle = '#09090f';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(2, 0, 5.2, 4.4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // 4 Long Razor-Sharp Splayed Black Symbiote Claws
      const claws = [
        { ang: -0.78, len: 12.5, bend: -2.2 },
        { ang: -0.28, len: 15.5, bend: -1.4 },
        { ang: 0.22, len: 14.5, bend: 1.0 },
        { ang: 0.72, len: 11.0, bend: 2.2 }
      ];
      for (const c of claws) {
        ctx.save();
        ctx.rotate(c.ang);
        ctx.fillStyle = '#0d0d14';
        ctx.beginPath();
        ctx.moveTo(1, -2.0);
        ctx.quadraticCurveTo(c.len * 0.55, -2.4 + c.bend * 0.3, c.len, c.bend);
        ctx.quadraticCurveTo(c.len * 0.52, 1.5 + c.bend * 0.3, 1, 1.8);
        ctx.closePath();
        ctx.fill();
        // Crimson inner sheen along claw base
        ctx.strokeStyle = isBack ? '#730914' : '#d91629';
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.moveTo(2, 0);
        ctx.lineTo(c.len * 0.5, c.bend * 0.35);
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    }

    // Muscular gripping symbiote foot with claws
    _drawSymbioteFoot(ctx, x, y, angle, isBack = false) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.fillStyle = isBack ? '#6b0712' : '#b81122';
      ctx.strokeStyle = '#09090f';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-4, -3);
      ctx.lineTo(10, -2);
      ctx.lineTo(13, 2.5);
      ctx.lineTo(-4, 3);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Black symbiote webbing over instep & sharp toe tips
      ctx.fillStyle = '#0d0d14';
      ctx.beginPath();
      ctx.moveTo(7, -2);
      ctx.lineTo(15, 1.5);
      ctx.lineTo(9, 3);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Iconic arching black symbiote tendril ending in sculpted scythe/axe blade (from statue!)
    _drawStatueTendril(ctx, sx, sy, c1x, c1y, c2x, c2y, ex, ey, baseW, bladeStyle = 'scythe') {
      ctx.save();
      ctx.lineCap = 'round';

      // Thick tapering silhouette by drawing layered stroked segments along cubic bezier
      const pts = [];
      const steps = 14;
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const m = 1 - u;
        const px = m * m * m * sx + 3 * m * m * u * c1x + 3 * m * u * u * c2x + u * u * u * ex;
        const py = m * m * m * sy + 3 * m * m * u * c1y + 3 * m * u * u * c2y + u * u * u * ey;
        pts.push({ x: px, y: py, u });
      }

      // Outer dark glossy obsidian body
      for (let i = 0; i < steps; i++) {
        const p0 = pts[i];
        const p1 = pts[i + 1];
        const w = baseW * (1 - p0.u * 0.62);
        ctx.strokeStyle = '#0b0b12';
        ctx.lineWidth = w + 1.8;
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();

        // Dark crimson organic muscle core streak
        ctx.strokeStyle = p0.u < 0.72 ? '#8c0b18' : '#2a2a38';
        ctx.lineWidth = Math.max(1.1, w * 0.34);
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();
      }

      // Sculpted Jagged Blade / Scythe Head at the Tendril Tip!
      const prev = pts[steps - 2];
      const ang = Math.atan2(ey - prev.y, ex - prev.x);
      ctx.translate(ex, ey);
      ctx.rotate(ang);

      if (bladeStyle === 'scythe') {
        // Big jagged curved axe-scythe tip just like the top tendrils in the statue
        ctx.fillStyle = '#0f0f17';
        ctx.strokeStyle = '#050508';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-4, -3);
        ctx.quadraticCurveTo(6, -12, 22, -4);
        ctx.quadraticCurveTo(13, 3, 18, 9);
        ctx.lineTo(10, 6);
        ctx.lineTo(7, 11);
        ctx.lineTo(1, 5);
        ctx.lineTo(-4, 4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Glossy metallic-charcoal ridge & crimson vein accent
        ctx.strokeStyle = '#48485e';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-1, -2);
        ctx.quadraticCurveTo(8, -8, 19, -4);
        ctx.stroke();
        ctx.strokeStyle = '#c81022';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(-2, 1);
        ctx.lineTo(9, 2);
        ctx.stroke();
      } else {
        // Curved hooked spike blade (waist & hip tendrils)
        ctx.fillStyle = '#0f0f17';
        ctx.strokeStyle = '#050508';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(-3, -2.5);
        ctx.quadraticCurveTo(6, -7, 16, -1);
        ctx.quadraticCurveTo(7, 4, 3, 5.5);
        ctx.lineTo(-3, 2.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.strokeStyle = '#4a4a62';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(0, -1.5);
        ctx.quadraticCurveTo(7, -4.5, 13, -1);
        ctx.stroke();
      }
      ctx.restore();
    }

    _drawTendrilStorm(ctx, p, t) {
      // =====================================================
      // SCREEN-WIDE SYMBIOTE TENDRIL STORM (KEY B)!
      // 14 MASSIVE WRITHING BARBED CRIMSON-BLACK TENDRILS COVERING THE SCREEN!
      // =====================================================
      const prog = 1 - p.tendrilTimer / 0.62;
      // Fast explosive lash out (0..0.28), hold writhing (0.28..0.72), rapid retract (0.72..1)
      let extend;
      if (prog < 0.28) extend = prog / 0.28;
      else if (prog < 0.72) extend = 1;
      else extend = Math.max(0, 1 - (prog - 0.72) / 0.28);

      const gs = p.giantScale || 1;
      const ox = p.x + p.w / 2;
      const oy = p.y + p.h - 58 * gs;
      const maxReach = 465 * Math.min(1.5, gs);
      const seed = p.tendrilSeed || 0;

      ctx.save();
      // Explosive crimson symbiote shockwave burst behind Carnage
      const waveR = (45 + prog * maxReach * 0.95);
      ctx.strokeStyle = `rgba(230, 25, 46, ${(1 - prog) * 0.65})`;
      ctx.lineWidth = 10 * (1 - prog * 0.5);
      ctx.beginPath();
      ctx.arc(ox, oy, waveR, 0, Math.PI * 2);
      ctx.stroke();

      // 14 Giant Writhing Barbed Symbiote Tendrils radiating across the entire screen!
      const count = 14;
      for (let i = 0; i < count; i++) {
        const baseAng = (Math.PI * 2 * i) / count + Math.sin(seed + i * 1.7) * 0.16;
        const reach = maxReach * (0.72 + ((i * 37) % 30) / 100) * extend;
        if (reach < 15) continue;

        const dirX = Math.cos(baseAng);
        const dirY = Math.sin(baseAng);
        const perpX = -dirY;
        const perpY = dirX;

        const w1 = Math.sin(t * 22 + i * 2.1 + seed) * 58 * extend;
        const w2 = Math.cos(t * 19 + i * 1.4 + seed) * 64 * extend;

        const c1x = ox + dirX * reach * 0.34 + perpX * w1;
        const c1y = oy + dirY * reach * 0.34 + perpY * w1;
        const c2x = ox + dirX * reach * 0.7 + perpX * w2;
        const c2y = oy + dirY * reach * 0.7 + perpY * w2;
        const ex = ox + dirX * reach + perpX * (w1 * 0.25);
        const ey = oy + dirY * reach + perpY * (w1 * 0.25);

        // Thick glossy obsidian-black outer symbiote whip
        ctx.lineCap = 'round';
        ctx.strokeStyle = '#09090f';
        ctx.lineWidth = (15 - (i % 3) * 2) * Math.min(1.4, gs);
        ctx.beginPath();
        ctx.moveTo(ox, oy);
        ctx.bezierCurveTo(c1x, c1y, c2x, c2y, ex, ey);
        ctx.stroke();

        // Vivid visceral crimson inner sinew core
        ctx.strokeStyle = i % 2 === 0 ? '#e6192e' : '#b80e20';
        ctx.lineWidth = (8.5 - (i % 3)) * Math.min(1.4, gs);
        ctx.stroke();

        // Bright glossy scarlet highlight vein
        ctx.strokeStyle = '#ff6b7a';
        ctx.lineWidth = 2.2;
        ctx.stroke();

        // Razor Barbed Symbiote Spear/Scythe Tip at the end of EVERY tendril!
        const tipAng = Math.atan2(ey - c2y, ex - c2x);
        ctx.save();
        ctx.translate(ex, ey);
        ctx.rotate(tipAng);
        ctx.fillStyle = '#0c0c14';
        ctx.strokeStyle = '#e6192e';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(28, 0);
        ctx.lineTo(-10, -14);
        ctx.lineTo(-2, -4);
        ctx.lineTo(-16, 0);
        ctx.lineTo(-2, 4);
        ctx.lineTo(-10, 14);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    }

    // =====================================================
    // VISCERAL BACK-VIEW CLIMBING CARNAGE (DE COSTAS ESCALANDO O PRÉDIO!)
    // Matches the inked crimson sinew + obsidian black webbing comic style of Carnage!
    // =====================================================
    _drawCarnageBackClimb(ctx, p, t, gs, isSuper) {
      const cx = p.x + p.w / 2;
      const bottomY = p.y + p.h;
      const phase = p.climbAnimPhase || 0;
      const s = Math.sin(phase);
      const c = Math.cos(phase);
      const moveTilt = Math.max(-0.18, Math.min(0.18, p.vx * 0.0007));

      ctx.save();
      ctx.translate(cx, bottomY);

      // Soft shadow cast directly onto the building glass/brick behind Carnage!
      ctx.fillStyle = 'rgba(6, 6, 14, 0.36)';
      ctx.beginPath();
      ctx.ellipse(4, -52 * gs, 32 * gs, 46 * gs, 0, 0, Math.PI * 2);
      ctx.fill();

      // Super Furacão aura even while clinging to a skyscraper!
      if (isSuper) {
        for (let ring = 0; ring < 4; ring++) {
          const ry = (-18 - ring * 24) * gs;
          const rw = (38 + ring * 8) * gs;
          ctx.strokeStyle = ring % 2 === 0 ? '#ffd229' : '#e6192e';
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.ellipse(0, ry, rw, 10 * gs, Math.sin(t * 20 + ring) * 0.14, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      ctx.translate(0, -52 * gs);
      ctx.rotate(moveTilt);
      ctx.scale(gs, gs);
      ctx.translate(0, 52);

      // Helper for visceral inked crimson limb with glossy black symbiote webbing
      const drawBackLimb = (x1, y1, x2, y2, r1, r2) => {
        const dx = x2 - x1;
        const dy = y2 - y1;
        const len = Math.hypot(dx, dy) || 1;
        const nx = -dy / len;
        const ny = dx / len;
        const mx = (x1 + x2) * 0.5;
        const my = (y1 + y2) * 0.5;
        const mr = (r1 + r2) * 0.6;

        ctx.beginPath();
        ctx.moveTo(x1 + nx * r1, y1 + ny * r1);
        ctx.quadraticCurveTo(mx + nx * mr * 1.15, my + ny * mr * 1.15, x2 + nx * r2, y2 + ny * r2);
        ctx.arc(x2, y2, r2, Math.atan2(ny, nx), Math.atan2(-ny, -nx), false);
        ctx.quadraticCurveTo(mx - nx * mr, my - ny * mr, x1 - nx * r1, y1 - ny * r1);
        ctx.arc(x1, y1, r1, Math.atan2(-ny, -nx), Math.atan2(ny, nx), false);
        ctx.closePath();

        const grad = ctx.createLinearGradient(mx - nx * mr, my - ny * mr, mx + nx * mr, my + ny * mr);
        grad.addColorStop(0, '#5a050f');
        grad.addColorStop(0.45, '#c41224');
        grad.addColorStop(0.85, '#e8263a');
        grad.addColorStop(1, '#7a0714');
        ctx.fillStyle = grad;
        ctx.fill();
        ctx.lineWidth = 2.6;
        ctx.strokeStyle = '#09090f';
        ctx.stroke();

        // Inked black symbiote webbing veins along the muscle
        ctx.strokeStyle = '#0c0c13';
        ctx.lineWidth = 1.9;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x1 + dx * 0.14 - nx * r1 * 0.35, y1 + dy * 0.14 - ny * r1 * 0.35);
        ctx.quadraticCurveTo(mx + nx * mr * 0.4, my + ny * mr * 0.4, x2 - dx * 0.15, y2 - dy * 0.15);
        ctx.stroke();
      };

      // Helper for splayed razor-clawed gripping hand/foot pressed flat into the wall
      const drawWallClaw = (x, y, ang, scale = 1) => {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(ang);
        ctx.scale(scale, scale);
        ctx.fillStyle = '#9e0e1e';
        ctx.strokeStyle = '#09090f';
        ctx.lineWidth = 2.1;
        ctx.beginPath();
        ctx.ellipse(0, 0, 6.2, 5.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        const fingers = [-0.95, -0.35, 0.25, 0.85];
        for (const fa of fingers) {
          ctx.save();
          ctx.rotate(fa);
          ctx.fillStyle = '#0d0d14';
          ctx.beginPath();
          ctx.moveTo(-1.8, -3);
          ctx.lineTo(0, -14.5);
          ctx.lineTo(2.0, -3);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = '#c81224';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(0, -3);
          ctx.lineTo(0, -9);
          ctx.stroke();
          ctx.restore();
        }
        ctx.restore();
      };

      // Helper for sleek barbed crimson-black tendrils sprouting off his back!
      const drawBackTendril = (sx, sy, c1x, c1y, c2x, c2y, ex, ey, w0) => {
        ctx.save();
        ctx.lineCap = 'round';
        ctx.strokeStyle = '#09090f';
        ctx.lineWidth = w0 + 3.5;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.bezierCurveTo(c1x, c1y, c2x, c2y, ex, ey);
        ctx.stroke();

        ctx.strokeStyle = '#c81224';
        ctx.lineWidth = w0;
        ctx.stroke();

        ctx.strokeStyle = '#ff5266';
        ctx.lineWidth = 1.4;
        ctx.stroke();

        // Barbed curved spear tip matching carnage-idle.png!
        const ang = Math.atan2(ey - c2y, ex - c2x);
        ctx.translate(ex, ey);
        ctx.rotate(ang);
        ctx.fillStyle = '#c81224';
        ctx.strokeStyle = '#09090f';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(15, 0);
        ctx.lineTo(-5, -7);
        ctx.lineTo(-1, -1.5);
        ctx.lineTo(-8, 0);
        ctx.lineTo(-1, 1.5);
        ctx.lineTo(-5, 7);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      };

      // Alternating Spider-Man Wall-Crawl Limb Coordinates (symmetrical back view!)
      const swayX = s * 3.5;
      const hipY = -36;
      const shY = -74;

      // Arms reaching high alternately!
      const lArmReach = s * 13;
      const rArmReach = -s * 13;
      const lElbowX = -29 + swayX * 0.5;
      const lElbowY = shY - 6 - lArmReach * 0.6;
      const lHandX = -24 + swayX * 0.3;
      const lHandY = shY - 26 - lArmReach;

      const rElbowX = 29 + swayX * 0.5;
      const rElbowY = shY - 6 - rArmReach * 0.6;
      const rHandX = 24 + swayX * 0.3;
      const rHandY = shY - 26 - rArmReach;

      // Legs bent wide like Spider-Man crawling on glass (opposite phase to arms!)
      const lLegLift = -s * 12;
      const rLegLift = s * 12;
      const lKneeX = -27 + swayX * 0.4;
      const lKneeY = hipY + 11 - lLegLift * 0.7;
      const lFootX = -17 + swayX * 0.2;
      const lFootY = -6 - Math.max(-4, lLegLift);

      const rKneeX = 27 + swayX * 0.4;
      const rKneeY = hipY + 11 - rLegLift * 0.7;
      const rFootX = 17 + swayX * 0.2;
      const rFootY = -6 - Math.max(-4, rLegLift);

      // 1. Splayed Arms & Clawed Hands gripping wall
      drawBackLimb(-16 + swayX, shY + 4, lElbowX, lElbowY, 7.2, 5.8);
      drawBackLimb(lElbowX, lElbowY, lHandX, lHandY, 5.8, 4.4);
      drawWallClaw(lHandX, lHandY, -0.18, 1.05);

      drawBackLimb(16 + swayX, shY + 4, rElbowX, rElbowY, 7.2, 5.8);
      drawBackLimb(rElbowX, rElbowY, rHandX, rHandY, 5.8, 4.4);
      drawWallClaw(rHandX, rHandY, 0.18, 1.05);

      // 2. Muscular Splayed Climbing Legs & Clawed Feet gripping wall
      drawBackLimb(-10 + swayX, hipY + 2, lKneeX, lKneeY, 8.8, 6.6);
      drawBackLimb(lKneeX, lKneeY, lFootX, lFootY, 6.6, 4.5);
      drawWallClaw(lFootX, lFootY, -0.45, 0.92);

      drawBackLimb(10 + swayX, hipY + 2, rKneeX, rKneeY, 8.8, 6.6);
      drawBackLimb(rKneeX, rKneeY, rFootX, rFootY, 6.6, 4.5);
      drawWallClaw(rFootX, rFootY, 0.45, 0.92);

      // 3. SCULPTED MUSCULAR CRIMSON BACK (V-tapered Lats, Traps, Spinal Furrow!)
      ctx.save();
      ctx.translate(swayX, 0);
      ctx.beginPath();
      ctx.moveTo(-13, hipY + 6);
      ctx.quadraticCurveTo(-18, hipY - 14, -22, shY + 2);  // Left lat -> broad shoulder
      ctx.quadraticCurveTo(-12, shY - 10, 0, shY - 11);    // Upper traps/neck
      ctx.quadraticCurveTo(12, shY - 10, 22, shY + 2);     // Right shoulder
      ctx.quadraticCurveTo(18, hipY - 14, 13, hipY + 6);   // Right lat -> waist
      ctx.quadraticCurveTo(0, hipY + 13, -13, hipY + 6);   // Lower back/hips
      ctx.closePath();

      const backGrad = ctx.createLinearGradient(-22, shY, 22, shY);
      backGrad.addColorStop(0, '#5e050f');
      backGrad.addColorStop(0.28, '#cf1426');
      backGrad.addColorStop(0.5, '#7c0714'); // deep central spine shadow!
      backGrad.addColorStop(0.72, '#db182b');
      backGrad.addColorStop(1, '#5e050f');
      ctx.fillStyle = backGrad;
      ctx.fill();
      ctx.lineWidth = 2.8;
      ctx.strokeStyle = '#09090f';
      ctx.stroke();

      // Deep central spinal furrow + shoulder-blade contours
      ctx.strokeStyle = '#180408';
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, shY - 8);
      ctx.lineTo(0, hipY + 8);
      ctx.stroke();

      // Shoulder blade highlights
      ctx.strokeStyle = 'rgba(255, 95, 110, 0.42)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-14, shY + 3); ctx.quadraticCurveTo(-10, shY + 12, -5, shY + 14);
      ctx.moveTo(14, shY + 3); ctx.quadraticCurveTo(10, shY + 12, 5, shY + 14);
      ctx.stroke();

      // Dense Visceral Organic Black Symbiote Webbing crawling symmetrically-organically over his back!
      ctx.strokeStyle = '#0b0b12';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-19, shY + 2); ctx.quadraticCurveTo(-6, shY + 12, 18, shY + 5);
      ctx.moveTo(-16, shY + 16); ctx.quadraticCurveTo(2, shY + 8, 15, shY + 20);
      ctx.moveTo(-13, hipY - 8); ctx.quadraticCurveTo(0, hipY - 18, 13, hipY - 6);
      ctx.moveTo(-11, hipY + 2); ctx.quadraticCurveTo(0, hipY - 4, 10, hipY + 4);
      ctx.stroke();

      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.moveTo(-10, shY - 6); ctx.quadraticCurveTo(-13, shY + 14, -7, hipY + 6);
      ctx.moveTo(10, shY - 6); ctx.quadraticCurveTo(13, shY + 14, 7, hipY + 6);
      ctx.stroke();

      // 4. BACK OF CARNAGE'S HEAD (Seen from behind — crimson veined cranium!)
      const hy = shY - 19;
      ctx.beginPath();
      ctx.ellipse(0, hy, 12.5, 14.5, 0, 0, Math.PI * 2);
      const headGrad = ctx.createRadialGradient(-3, hy - 4, 2, 0, hy, 15);
      headGrad.addColorStop(0, '#eb263a');
      headGrad.addColorStop(0.65, '#b80f20');
      headGrad.addColorStop(1, '#5a050f');
      ctx.fillStyle = headGrad;
      ctx.fill();
      ctx.lineWidth = 2.8;
      ctx.strokeStyle = '#09090f';
      ctx.stroke();

      // Black symbiote webbing wrapping cleanly over the back of his head & nape!
      ctx.strokeStyle = '#0b0b12';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-9, hy - 6); ctx.quadraticCurveTo(0, hy - 1, 9, hy - 7);
      ctx.moveTo(-10, hy + 2); ctx.quadraticCurveTo(0, hy + 7, 10, hy + 1);
      ctx.moveTo(-4, hy - 13); ctx.quadraticCurveTo(-6, hy, -3, hy + 13);
      ctx.moveTo(4, hy - 13); ctx.quadraticCurveTo(6, hy, 3, hy + 13);
      ctx.stroke();

      // 5. 4 SLEEK BARBED SYMBIOTE TENDRILS FANNING OFF HIS BACK TOWARD VIEWER!
      const w1 = Math.sin(t * 5.2) * 8;
      const w2 = Math.cos(t * 4.6 + 1.3) * 9;
      drawBackTendril(-8, shY + 4, -36, shY - 26 + w1, -54, shY - 8 + w2, -52, shY - 34 + w1, 4.8);
      drawBackTendril(8, shY + 4, 36, shY - 26 - w1, 54, shY - 8 - w2, 52, shY - 34 - w1, 4.8);
      drawBackTendril(-10, shY + 18, -38, shY + 16 + w2, -52, shY + 34 - w1, -46, shY + 48 + w2, 4.0);
      drawBackTendril(10, shY + 18, 38, shY + 16 - w2, 52, shY + 34 + w1, 46, shY + 48 - w2, 4.0);

      ctx.restore();
      ctx.restore();
    }

    _drawCarnage(ctx, p, t) {
      const cx = p.x + p.w / 2;
      const bottomY = p.y + p.h;
      const isSuper = p.superTimer > 0;

      // =====================================================
      // PLAYER PILOTING THE COLOSSAL MECHA T-REX!
      // =====================================================
      if (p.inMechaTrex) {
        const running = p.onGround && Math.abs(p.vx) > 20;
        const bob = running ? Math.abs(Math.sin(t * 7.5)) * 12 : Math.sin(t * 2.8) * 3;
        const img = this.sprites && this.sprites.mechaTrex;
        const spriteReady = img && img.complete && img.naturalWidth > 0;

        ctx.save();
        ctx.translate(cx, bottomY);

        // Massive shadow on street when grounded
        if (p.onGround) {
          ctx.fillStyle = 'rgba(8, 8, 16, 0.52)';
          ctx.beginPath();
          ctx.ellipse(0, 3, 210, 22, 0, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // Blazing cyan jet-thruster flames under robotic feet when jumping!
          const fl = 38 + Math.sin(t * 48) * 14;
          for (const fx of [-85, 75]) {
            ctx.fillStyle = '#21d4fd';
            ctx.beginPath();
            ctx.moveTo(fx - 20, -4);
            ctx.lineTo(fx, fl);
            ctx.lineTo(fx + 20, -4);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.moveTo(fx - 9, -4);
            ctx.lineTo(fx, fl * 0.65);
            ctx.lineTo(fx + 9, -4);
            ctx.closePath();
            ctx.fill();
          }
        }

        // Crimson-Carnage Symbiote Pilot Energy Aura glowing around the piloted Mecha!
        const pilotAura = ctx.createRadialGradient(0, -230 - bob, 20, 0, -230 - bob, 260);
        pilotAura.addColorStop(0, 'rgba(230, 25, 46, 0.34)');
        pilotAura.addColorStop(0.65, 'rgba(33, 212, 253, 0.16)');
        pilotAura.addColorStop(1, 'rgba(230, 25, 46, 0)');
        ctx.fillStyle = pilotAura;
        ctx.beginPath();
        ctx.arc(0, -230 - bob, 260, 0, Math.PI * 2);
        ctx.fill();

        // Super Furacão rings around piloted Mecha T-Rex!
        if (isSuper) {
          for (let ring = 0; ring < 5; ring++) {
            const ry = -60 - ring * 76;
            const rw = 175 + ring * 26 + Math.sin(t * 24 + ring) * 12;
            ctx.strokeStyle = ring % 2 === 0 ? '#ffd229' : '#e6192e';
            ctx.lineWidth = 9;
            ctx.beginPath();
            ctx.ellipse(0, ry, rw, 28, Math.sin(t * 18 + ring) * 0.1, 0, Math.PI * 2);
            ctx.stroke();
          }
        }

        ctx.save();
        // Native mecha-trex.png faces LEFT -> flip when facing RIGHT (p.facing === 1)
        const flipX = p.facing === 1 ? -1 : 1;
        ctx.translate(0, -bob);
        ctx.scale(flipX * (p.scaleX || 1), p.scaleY || 1);

        const drawH = 450;
        const drawW = spriteReady ? drawH * (img.naturalWidth / img.naturalHeight) : 565;
        if (spriteReady) {
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(img, -drawW * 0.5, -drawH + 6, drawW, drawH);
        }

        // Little Carnage symbiote tendrils curling playfully off the piloted cockpit!
        ctx.strokeStyle = '#e6192e';
        ctx.lineWidth = 6;
        ctx.lineCap = 'round';
        for (let k = 0; k < 3; k++) {
          const wv = Math.sin(t * 9 + k * 2.2) * 18;
          ctx.beginPath();
          ctx.moveTo(-40 + k * 25, -340 + k * 14);
          ctx.quadraticCurveTo(20 + k * 35, -405 + wv, 80 + k * 30, -370 - wv * 0.6);
          ctx.stroke();
        }

        // Blazing Fire Blast Flash right inside his robotic jaws when breathing fire!
        if (p.mechaFireFlash > 0) {
          const mx = -drawW * 0.37;
          const my = -drawH * 0.81;
          const r = 34 + (p.mechaFireFlash / 0.34) * 58;
          const fg = ctx.createRadialGradient(mx, my, 5, mx, my, r);
          fg.addColorStop(0, '#ffffff');
          fg.addColorStop(0.35, '#ffd229');
          fg.addColorStop(0.7, '#ff4d00');
          fg.addColorStop(1, 'rgba(255, 50, 0, 0)');
          ctx.fillStyle = fg;
          ctx.beginPath();
          ctx.arc(mx, my, r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
        ctx.restore();
        return;
      }

      // =====================================================
      // 🤖 PLAYABLE LEGO CARNAGE MECHA MODE! (Machine Gun + Flamethrower + Explosive Missiles!)
      // =====================================================
      if (p.inCarnageMecha) {
        const img = this.sprites && this.sprites.carnageMecha;
        const spriteReady = img && img.complete && img.naturalWidth > 0;
        const moving = p.onGround && Math.abs(p.vx) > 18;
        const airborne = !p.onGround;
        const bob = moving ? Math.abs(Math.sin(t * 10.5)) * 7 : Math.sin(t * 3.2) * 2;
        const tilt = moving ? 0.055 : (airborne ? Math.max(-0.16, Math.min(0.18, p.vy * 0.0002)) : 0);

        ctx.save();
        ctx.translate(cx, bottomY);

        // Ground shadow under colossal chunky LEGO Mecha boots
        if (p.onGround) {
          ctx.fillStyle = 'rgba(8, 8, 16, 0.54)';
          ctx.beginPath();
          ctx.ellipse(0, 3, 152, 20, 0, 0, Math.PI * 2);
          ctx.fill();
        }

        // Crimson-Gold Cyber Reactor Aura behind Colossal Carnage Mecha
        const mechAura = ctx.createRadialGradient(0, -220 - bob, 24, 0, -220 - bob, 255);
        mechAura.addColorStop(0, 'rgba(230, 25, 46, 0.36)');
        mechAura.addColorStop(0.65, 'rgba(255, 130, 30, 0.16)');
        mechAura.addColorStop(1, 'rgba(230, 25, 46, 0)');
        ctx.fillStyle = mechAura;
        ctx.beginPath();
        ctx.arc(0, -220 - bob, 255, 0, Math.PI * 2);
        ctx.fill();

        // Super Furacão rings around Colossal Carnage Mecha!
        if (isSuper) {
          for (let ring = 0; ring < 5; ring++) {
            const ry = -55 - ring * 74;
            const rw = 168 + ring * 24 + Math.sin(t * 25 + ring) * 12;
            ctx.strokeStyle = ring % 2 === 0 ? '#ffd229' : '#e6192e';
            ctx.lineWidth = 9;
            ctx.beginPath();
            ctx.ellipse(0, ry, rw, 26, Math.sin(t * 18 + ring) * 0.1, 0, Math.PI * 2);
            ctx.stroke();
          }
        }

        ctx.save();
        const recoilX = (p.mechaGunFlash || 0) > 0 ? -7 : 0;
        ctx.translate(recoilX * p.facing, -bob);
        ctx.scale(p.facing * (p.scaleX || 1), p.scaleY || 1);
        if (tilt !== 0) {
          ctx.translate(0, -210);
          ctx.rotate(tilt);
          ctx.translate(0, 210);
        }

        // Twin Giant Rocket Thruster Jets under LEGO Feet when jumping / airborne!
        if (airborne) {
          const jetH = 48 + Math.sin(t * 48) * 16;
          for (const fx of [-58, 58]) {
            ctx.fillStyle = '#ff5a00';
            ctx.beginPath();
            ctx.moveTo(fx - 22, -2);
            ctx.lineTo(fx, jetH);
            ctx.lineTo(fx + 22, -2);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#ffd229';
            ctx.beginPath();
            ctx.moveTo(fx - 11, -2);
            ctx.lineTo(fx, jetH * 0.65);
            ctx.lineTo(fx + 11, -2);
            ctx.closePath();
            ctx.fill();
          }
        }

        const drawH = 435;
        const drawW = spriteReady ? drawH * (img.naturalWidth / img.naturalHeight) : 395;
        if (spriteReady) {
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(img, -drawW * 0.5, -drawH + 8, drawW, drawH);
        } else {
          // Crisp LEGO Carnage Mecha fallback silhouette (with quartered chest emblem!)
          ctx.fillStyle = '#e6192e';
          ctx.strokeStyle = INK;
          ctx.lineWidth = 5;
          roundRect(ctx, -82, -320, 164, 180, 18);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#14141d';
          ctx.beginPath();
          ctx.arc(0, -230, 44, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#e6192e';
          ctx.beginPath();
          ctx.moveTo(0, -230); ctx.arc(0, -230, 44, -Math.PI / 2, 0); ctx.closePath(); ctx.fill();
          ctx.beginPath();
          ctx.moveTo(0, -230); ctx.arc(0, -230, 44, Math.PI / 2, Math.PI); ctx.closePath(); ctx.fill();
        }

        // 1) Gatling Machine Gun Muzzle Star Flash on Giant Cannon Arm!
        if ((p.mechaGunFlash || 0) > 0) {
          const gx = drawW * 0.34;
          const gy = -drawH * 0.45;
          ctx.save();
          ctx.translate(gx, gy);
          ctx.rotate(t * 42);
          drawStarShape(ctx, 0, 0, 7, 42, 16);
          ctx.fillStyle = '#ffd229';
          ctx.fill();
          ctx.strokeStyle = '#ff3a00';
          ctx.lineWidth = 3.2;
          ctx.stroke();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(0, 0, 13, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        // 2) Roaring Giant Flamethrower Nozzle Cone Jet!
        if ((p.mechaFlameFlash || 0) > 0) {
          const fx = drawW * 0.33;
          const fy = -drawH * 0.48;
          const fl = 74 + Math.sin(t * 50) * 18;
          const fg = ctx.createRadialGradient(fx + 14, fy, 6, fx + 24, fy, fl);
          fg.addColorStop(0, '#ffffff');
          fg.addColorStop(0.35, '#ffd229');
          fg.addColorStop(0.7, '#ff5500');
          fg.addColorStop(1, 'rgba(255, 40, 0, 0)');
          ctx.fillStyle = fg;
          ctx.beginPath();
          ctx.arc(fx + 20, fy, fl, 0, Math.PI * 2);
          ctx.fill();
        }

        // 3) Upper Shoulder Rocket Pod Ignition Flash when Launching Missile!
        if ((p.mechaMissileFlash || 0) > 0) {
          const mx = drawW * 0.14;
          const my = -drawH * 0.72;
          const mr = 38 + (p.mechaMissileFlash / 0.24) * 48;
          const mg = ctx.createRadialGradient(mx, my, 6, mx, my, mr);
          mg.addColorStop(0, '#ffffff');
          mg.addColorStop(0.45, '#ffd229');
          mg.addColorStop(0.8, 'rgba(255, 70, 20, 0.65)');
          mg.addColorStop(1, 'rgba(255, 70, 20, 0)');
          ctx.fillStyle = mg;
          ctx.beginPath();
          ctx.arc(mx, my, mr, 0, Math.PI * 2);
          ctx.fill();
        }

        // 4) SUPER SPECIAL: 4 BLUE KAMEHAMEHA LASERS FIRING FROM ALL 4 RED TENDRILS!
        if ((p.mechaLaserTimer || 0) > 0) {
          this._drawMechaKamehamehaLasers(ctx, p, drawW, drawH, t);
        }

        ctx.restore();
        ctx.restore();
        return;
      }

      const gs = p.giantScale || 1;
      const isGiant = gs > 1.05;
      const running = p.onGround && Math.abs(p.vx) > 25;
      const climbing = Boolean(p.climbing);
      const airborne = !p.onGround || Boolean(p.grappleTarget);
      const attacking = p.attackTimer > 0;

      // =====================================================
      // BACK-FACING SPIDER-MAN WALL-CLIMBING VIEW (DE COSTAS PARA A TELA!)
      // =====================================================
      if (climbing && !attacking) {
        this._drawCarnageBackClimb(ctx, p, t, gs, isSuper);
        return;
      }

      // Pick the matching high-detail visceral Carnage sprite
      let spriteKey = 'idle';
      if (attacking) {
        spriteKey = 'attack';
      } else if (climbing) {
        // Spider-Man wall-crawling pose cycling smoothly as he climbs the building!
        const movingOnWall = Math.abs(p.vx) > 5 || Math.abs(p.vy) > 5;
        spriteKey = movingOnWall && Math.floor(t * 7.5) % 2 === 1 ? 'run2' : 'air';
      } else if (airborne) {
        spriteKey = 'air';
      } else if (running) {
        spriteKey = Math.floor(t * 7.2) % 2 === 0 ? 'run1' : 'run2';
      }
      const img = this.sprites && this.sprites[spriteKey];
      const spriteReady = img && img.complete && img.naturalWidth > 0;

      ctx.save();
      ctx.translate(cx, bottomY);

      // Subtle grounded contact shadow on street / platforms (scales with Giant Mode!)
      if (p.onGround) {
        ctx.fillStyle = 'rgba(8, 8, 16, 0.44)';
        ctx.beginPath();
        ctx.ellipse(0, 1, 34 * gs, 6 * Math.min(1.4, gs), 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Giant Strawberry Power Aura behind MEGA Carnage!
      if (isGiant) {
        const pulse = 0.24 + Math.sin(t * 9) * 0.08;
        const gAura = ctx.createRadialGradient(0, -64 * gs, 12, 0, -64 * gs, 92 * gs);
        gAura.addColorStop(0, `rgba(255, 42, 75, ${pulse})`);
        gAura.addColorStop(1, 'rgba(255, 42, 75, 0)');
        ctx.fillStyle = gAura;
        ctx.beginPath();
        ctx.arc(0, -64 * gs, 92 * gs, 0, Math.PI * 2);
        ctx.fill();
      }

      // Super Furacão Simbionte Cyclone Aura!
      if (isSuper) {
        ctx.save();
        for (let ring = 0; ring < 5; ring++) {
          const ry = (-16 - ring * 20) * gs;
          const rw = (38 + ring * 11 + Math.sin(t * 26 + ring) * 5) * gs;
          ctx.strokeStyle = ring % 2 === 0 ? '#e6192e' : '#0b0b12';
          ctx.lineWidth = 6.5 * Math.min(1.35, gs);
          ctx.beginPath();
          ctx.ellipse(0, ry, rw, 12 * gs, Math.sin(t * 20 + ring) * 0.16, 0, Math.PI * 2);
          ctx.stroke();
          if (ring % 2 === 0) {
            ctx.strokeStyle = '#ffd229';
            ctx.lineWidth = 2.2;
            ctx.stroke();
          }
        }
        ctx.restore();
      }

      if (spriteReady) {
        // Compute lively dynamic squash/stretch, breathing, stride bounce & swing tilt
        let dynScaleX = (p.scaleX || 1) * gs;
        let dynScaleY = (p.scaleY || 1) * gs;
        let offsetY = 0;
        let offsetX = 0;
        let tilt = 0;

        if (climbing) {
          // Clinging firmly to the skyscraper glass/brick like Spider-Man!
          const movingOnWall = Math.abs(p.vx) > 5 || Math.abs(p.vy) > 5;
          tilt = p.vy < -10 ? -0.35 : (p.vy > 10 ? 0.35 : -0.18);
          if (movingOnWall) {
            offsetY = Math.sin(t * 14) * 3;
          }
        } else if (!running && !airborne && !attacking) {
          // Living visceral predatory breathing
          const br = Math.sin(t * 3.8);
          dynScaleY *= 1 + br * 0.022;
          dynScaleX *= 1 - br * 0.015;
        } else if (running && !attacking) {
          offsetY = -Math.abs(Math.sin(t * 15)) * 5;
          tilt = 0.05;
        } else if (p.grappleTarget) {
          tilt = Math.max(-0.32, Math.min(0.32, -p.vx * 0.00055));
        } else if (airborne && !attacking) {
          tilt = Math.max(-0.18, Math.min(0.22, p.vy * 0.00024));
        }

        if (attacking) {
          const prog = 1 - p.attackTimer / 0.24;
          const lunge = Math.sin(prog * Math.PI);
          offsetX = lunge * 14;
          tilt = lunge * 0.08;
        }

        ctx.scale(p.facing * dynScaleX, dynScaleY);

        // Double-jump rapid somersault spin
        if (p.doubleJumpSpin > 0) {
          const spin = (1 - p.doubleJumpSpin / 0.34) * Math.PI * 2;
          ctx.translate(0, -56);
          ctx.rotate(spin);
          ctx.translate(0, 56);
        } else if (tilt !== 0) {
          ctx.translate(offsetX, -56 + offsetY);
          ctx.rotate(tilt);
          ctx.translate(0, 56);
        } else {
          ctx.translate(offsetX, offsetY);
        }

        // Draw crisp high-res illustrated Carnage sprite flush to ground baseline
        const drawH = attacking ? 128 : 124;
        const drawW = drawH * (img.naturalWidth / img.naturalHeight);
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        // Slight vertical tuck (+3px) so clawed toes plant solidly on the curb
        ctx.drawImage(img, -drawW * 0.5, -drawH + 3, drawW, drawH);

        // Visceral crimson-and-black slash crescent sweeping off the morphed symbiote blade!
        if (attacking) {
          const prog = 1 - p.attackTimer / 0.24;
          const alpha = Math.sin(prog * Math.PI);
          const slashR = 62 + prog * 34;
          ctx.save();
          ctx.globalAlpha = Math.max(0, alpha * 0.92);

          // Dark obsidian outer edge slash
          ctx.strokeStyle = '#09090f';
          ctx.lineWidth = 18;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.arc(30, -48, slashR, -0.82, 0.78);
          ctx.stroke();

          // Glowing visceral crimson slash body
          ctx.strokeStyle = '#e6192e';
          ctx.lineWidth = 11;
          ctx.beginPath();
          ctx.arc(32, -48, slashR, -0.78, 0.72);
          ctx.stroke();

          // White-hot comic edge highlight
          ctx.strokeStyle = '#ffe5ea';
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.arc(36, -48, slashR + 2, -0.62, 0.55);
          ctx.stroke();
          ctx.restore();
        }

        // Dramatic Symbiote Hands Shooting Sticky Webs Forward (KeyV / Num 1)!
        if (p.webShotTimer > 0) {
          this._drawCarnageHandWebCast(ctx, p, t);
        }

        ctx.restore();
        return;
      }

      // Fallback silhouette only during the brief millisecond before images load
      ctx.fillStyle = '#c81022';
      roundRect(ctx, -18, -72, 36, 72, 10);
      ctx.fill();
      ctx.restore();
    }

    _drawCarnageHandWebCast(ctx, p, t) {
      const prog = 1 - p.webShotTimer / 0.25;
      const thrust = Math.sin(Math.min(1, prog * 1.3) * Math.PI);
      const ext = 10 + thrust * 16;

      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      // Two outstretched clawed symbiote forearms + wrist-flick hands shooting webs!
      const arms = [
        { sy: -66, ey: -62, dx: ext - 3, alpha: 0.92 },
        { sy: -54, ey: -52, dx: ext + 5, alpha: 1.0 }
      ];
      for (const a of arms) {
        ctx.save();
        ctx.globalAlpha = a.alpha;
        // Muscular forearm (dark ink outline + crimson muscle + black symbiote veins)
        ctx.strokeStyle = '#09090f';
        ctx.lineWidth = 12;
        ctx.beginPath();
        ctx.moveTo(8, a.sy);
        ctx.lineTo(28 + a.dx, a.ey);
        ctx.stroke();

        ctx.strokeStyle = '#d41428';
        ctx.lineWidth = 7.5;
        ctx.stroke();

        ctx.strokeStyle = '#0c0c14';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(12, a.sy - 2);
        ctx.quadraticCurveTo(20 + a.dx * 0.5, a.ey + 3, 28 + a.dx, a.ey - 1);
        ctx.stroke();

        // Splayed Spider-Web-Shooting Clawed Hand at Wrist!
        const hx = 30 + a.dx;
        const hy = a.ey;
        ctx.fillStyle = '#e6192e';
        ctx.strokeStyle = '#09090f';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(hx, hy, 6.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Iconic splayed upper/lower fingers (thwip gesture!)
        const fingers = [
          { fx: 9, fy: -8 },
          { fx: 10, fy: -3 },
          { fx: 10, fy: 4 },
          { fx: 8, fy: 9 }
        ];
        ctx.strokeStyle = '#09090f';
        ctx.lineWidth = 3.2;
        for (const f of fingers) {
          ctx.beginPath();
          ctx.moveTo(hx + 2, hy);
          ctx.lineTo(hx + f.fx, hy + f.fy);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Bright Sticky Web Muzzle Blast & Streaming Silk Strands right from His Palms!
      const mx = 42 + ext;
      const my = -56;
      const blastAlpha = Math.max(0, 1 - prog * 1.15);
      ctx.globalAlpha = blastAlpha;

      // Radial white-crimson web flash
      const fg = ctx.createRadialGradient(mx, my, 2, mx, my, 26);
      fg.addColorStop(0, '#ffffff');
      fg.addColorStop(0.55, 'rgba(255, 255, 255, 0.85)');
      fg.addColorStop(0.85, 'rgba(230, 25, 46, 0.5)');
      fg.addColorStop(1, 'rgba(230, 25, 46, 0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.arc(mx, my, 26, 0, Math.PI * 2);
      ctx.fill();

      // Three snappy silk shooting lines flying forward from his palms
      const shootLen = 34 + prog * 54;
      for (let k = -1; k <= 1; k++) {
        ctx.strokeStyle = '#09090f';
        ctx.lineWidth = 5.5;
        ctx.beginPath();
        ctx.moveTo(mx - 2, my + k * 4);
        ctx.lineTo(mx + shootLen, my + k * 14);
        ctx.stroke();

        ctx.strokeStyle = k === 0 ? '#ffffff' : '#ffdae0';
        ctx.lineWidth = 2.8;
        ctx.stroke();
      }

      ctx.restore();
    }

    _drawEnemy(ctx, en, t) {
      ctx.save();
      const cx = en.x + en.w / 2;
      const bottomY = en.y + en.h;
      const flash = en.hitFlash > 0;

      if (en.type === 'patrol') {
        // =====================================================
        // CAPANGA DE RUA (Street Gang Bandit with Ski-Mask & Crowbar!)
        // =====================================================
        const isWebbed = (en.webTimer || 0) > 0;
        const stride = isWebbed ? 0 : Math.sin(t * 10 + en.id) * 9;
        const bob = isWebbed ? 0 : Math.abs(Math.sin(t * 10 + en.id)) * 2.5;
        const wiggle = isWebbed ? Math.sin(t * 28 + en.id) * 2.2 : 0;

        ctx.translate(cx + wiggle, bottomY);
        // Ground contact shadow
        ctx.fillStyle = 'rgba(8, 8, 16, 0.38)';
        ctx.beginPath();
        ctx.ellipse(0, 1, 28, 6, 0, 0, Math.PI * 2);
        ctx.fill();

        const sz = 1.48;
        ctx.scale((en.dir || 1) * sz * (flash ? 1.1 : 1), sz * (flash ? 0.9 : 1));

        // Striding Heavy Boots & Dark Jeans
        ctx.lineCap = 'round';
        // Back leg
        ctx.strokeStyle = INK;
        ctx.lineWidth = 12;
        ctx.beginPath();
        ctx.moveTo(-4, -22 - bob);
        ctx.lineTo(-5 - stride, -4);
        ctx.stroke();
        ctx.strokeStyle = '#252c40';
        ctx.lineWidth = 7;
        ctx.stroke();
        // Front leg
        ctx.strokeStyle = INK;
        ctx.lineWidth = 12;
        ctx.beginPath();
        ctx.moveTo(5, -22 - bob);
        ctx.lineTo(5 + stride, -4);
        ctx.stroke();
        ctx.strokeStyle = '#313a54';
        ctx.lineWidth = 7;
        ctx.stroke();

        // Heavy Combat Boots
        ctx.fillStyle = '#14151f';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        roundRect(ctx, -10 - stride, -8, 13, 8, 3);
        ctx.fill();
        ctx.stroke();
        roundRect(ctx, 1 + stride, -8, 14, 8, 3);
        ctx.fill();
        ctx.stroke();

        // Back Arm
        ctx.strokeStyle = INK;
        ctx.lineWidth = 10.5;
        ctx.beginPath();
        ctx.moveTo(-10, -40 - bob);
        ctx.lineTo(-16 - stride * 0.4, -26 - bob);
        ctx.stroke();
        ctx.strokeStyle = '#c98e6b';
        ctx.lineWidth = 5.5;
        ctx.stroke();

        // Stocky Street Bandit Torso (Dark Leather Vest over Gritty Street Shirt)
        roundRect(ctx, -15, -46 - bob, 30, 26, 7);
        ctx.fillStyle = flash ? '#ffffff' : '#404558';
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = INK;
        ctx.stroke();

        // Leather Vest Lapels & Gold Buckle Belt
        ctx.fillStyle = '#1b1d28';
        ctx.fillRect(-14, -46 - bob, 10, 22);
        ctx.fillRect(4, -46 - bob, 10, 22);
        ctx.strokeRect(-14, -46 - bob, 10, 22);
        ctx.strokeRect(4, -46 - bob, 10, 22);
        // Belt
        ctx.fillStyle = '#14141d';
        ctx.fillRect(-15, -25 - bob, 30, 5);
        ctx.fillStyle = '#ffd229';
        ctx.fillRect(-3, -25 - bob, 7, 5);

        // Head with Black Bandit Ski-Mask & Slouched Street Beanie!
        const hy = -55 - bob;
        ctx.beginPath();
        ctx.arc(1, hy, 12.5, 0, Math.PI * 2);
        ctx.fillStyle = '#181924';
        ctx.fill();
        ctx.lineWidth = 2.8;
        ctx.strokeStyle = INK;
        ctx.stroke();

        // Cutout Skin Strip around Angry Eyes + Mouth
        roundRect(ctx, -4, hy - 5, 16, 6.5, 3);
        ctx.fillStyle = '#d99e79';
        ctx.fill();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.6;
        ctx.stroke();

        // Angry Scowling Bandit Eyes
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, hy - 3.5, 4.5, 3.5);
        ctx.fillRect(6.5, hy - 3.5, 4.5, 3.5);
        ctx.fillStyle = INK;
        ctx.fillRect(2, hy - 2.5, 2, 2);
        ctx.fillRect(8.5, hy - 2.5, 2, 2);
        // Furrowed mean eyebrows
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(-1, hy - 5); ctx.lineTo(5, hy - 3);
        ctx.moveTo(12, hy - 5); ctx.lineTo(6.5, hy - 3);
        ctx.stroke();

        // Mouth gritted scowl
        roundRect(ctx, 1, hy + 4, 9, 4, 2);
        ctx.fillStyle = '#d99e79';
        ctx.fill();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(2, hy + 6);
        ctx.lineTo(9, hy + 5.5);
        ctx.stroke();

        // Dark Crimson / Burgundy Bandit Beanie Cap!
        ctx.fillStyle = '#73192c';
        ctx.beginPath();
        ctx.arc(0, hy - 4, 13, Math.PI * 1.05, -0.08);
        ctx.closePath();
        ctx.fill();
        ctx.lineWidth = 2.6;
        ctx.strokeStyle = INK;
        ctx.stroke();
        // Beanie ribbed cuff
        roundRect(ctx, -13, hy - 8, 26, 5, 2);
        ctx.fillStyle = '#52101f';
        ctx.fill();
        ctx.stroke();

        // Front Arm swinging a Curved Steel Crowbar!
        const swingArm = Math.sin(t * 10 + en.id) * 4;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 10.5;
        ctx.beginPath();
        ctx.moveTo(9, -40 - bob);
        ctx.lineTo(17, -29 - bob + swingArm);
        ctx.stroke();
        ctx.strokeStyle = '#d99e79';
        ctx.lineWidth = 5.5;
        ctx.stroke();

        // Steel Crowbar weapon in hand!
        ctx.save();
        ctx.translate(18, -30 - bob + swingArm);
        ctx.rotate(-0.55 + Math.sin(t * 8) * 0.14);
        ctx.strokeStyle = INK;
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.moveTo(0, 6);
        ctx.lineTo(0, -24);
        ctx.quadraticCurveTo(0, -31, 8, -28);
        ctx.stroke();
        ctx.strokeStyle = '#9aa8bd';
        ctx.lineWidth = 3.5;
        ctx.stroke();
        // Red painted pry-tip
        ctx.strokeStyle = '#e6192e';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(0, -22);
        ctx.quadraticCurveTo(0, -31, 8, -28);
        ctx.stroke();
        ctx.restore();
      } else if (en.type === 'drone') {
        // =====================================================
        // BANDIDO A JATO (Armored Jetpack Sky-Crook!)
        // =====================================================
        const hover = Math.sin(t * 6.5 + en.id) * 6;
        const sz = 1.45;
        ctx.translate(cx, bottomY + hover);
        ctx.scale((en.dir || 1) * sz * (flash ? 1.1 : 1), sz * (flash ? 0.9 : 1));
        ctx.rotate(0.14);

        // Twin Jetpack Blazing Exhaust Flames!
        const flameH = 16 + Math.sin(t * 42) * 7;
        ctx.fillStyle = '#ff6b1c';
        ctx.beginPath();
        ctx.moveTo(-21, -24);
        ctx.lineTo(-14, -24 + flameH);
        ctx.lineTo(-9, -24);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ffe066';
        ctx.beginPath();
        ctx.moveTo(-18, -24);
        ctx.lineTo(-14.5, -24 + flameH * 0.65);
        ctx.lineTo(-11, -24);
        ctx.closePath();
        ctx.fill();

        // Armored Metallic Jetpack on Back
        roundRect(ctx, -23, -48, 13, 25, 4);
        ctx.fillStyle = '#5c667d';
        ctx.fill();
        ctx.lineWidth = 2.6;
        ctx.strokeStyle = INK;
        ctx.stroke();
        ctx.fillStyle = '#ffd229';
        ctx.fillRect(-21, -43, 9, 4);

        // Mid-air Dangling Boots & Tactical Pants
        ctx.lineCap = 'round';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 10.5;
        ctx.beginPath();
        ctx.moveTo(-3, -21); ctx.lineTo(-10, -4);
        ctx.moveTo(5, -21); ctx.lineTo(10, -7);
        ctx.stroke();
        ctx.strokeStyle = '#2c224a';
        ctx.lineWidth = 6;
        ctx.stroke();

        // Tactical Villain Jumpsuit Torso (Dark Purple & Charcoal Armor)
        roundRect(ctx, -12, -44, 24, 25, 7);
        ctx.fillStyle = flash ? '#ffffff' : '#4a2574';
        ctx.fill();
        ctx.lineWidth = 2.8;
        ctx.strokeStyle = INK;
        ctx.stroke();
        // Chest Harness Straps
        ctx.strokeStyle = '#181822';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-10, -42); ctx.lineTo(10, -24);
        ctx.moveTo(10, -42); ctx.lineTo(-10, -24);
        ctx.stroke();

        // Menacing Villain Helmet + Glowing Amber Visor Goggles!
        ctx.beginPath();
        ctx.arc(2, -52, 11.5, 0, Math.PI * 2);
        ctx.fillStyle = '#252638';
        ctx.fill();
        ctx.lineWidth = 2.8;
        ctx.strokeStyle = INK;
        ctx.stroke();
        // Glowing yellow tactical goggles
        roundRect(ctx, 1, -56, 13, 7, 3);
        ctx.fillStyle = '#ffd229';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.stroke();
        // Dark metallic respirator
        roundRect(ctx, 3, -48, 9, 5, 2);
        ctx.fillStyle = '#484d66';
        ctx.fill();
        ctx.stroke();

        // Front Arm Aiming Wrist Zapper!
        ctx.strokeStyle = INK;
        ctx.lineWidth = 9.5;
        ctx.beginPath();
        ctx.moveTo(7, -37);
        ctx.lineTo(20, -33);
        ctx.stroke();
        ctx.strokeStyle = '#4a2574';
        ctx.lineWidth = 5;
        ctx.stroke();
        roundRect(ctx, 17, -37, 10, 8, 3);
        ctx.fillStyle = '#ff7b1c';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.stroke();
      } else if (en.type === 'turret') {
        // =====================================================
        // BANDIDO ATIRADOR (Heavy Enforcer with Energy Blaster!)
        // =====================================================
        ctx.translate(cx, bottomY);
        ctx.fillStyle = 'rgba(8, 8, 16, 0.4)';
        ctx.beginPath();
        ctx.ellipse(0, 1, 30, 6, 0, 0, Math.PI * 2);
        ctx.fill();

        const recoil = en.charge > 0.78 ? -3 : 0;
        const sz = 1.48;
        ctx.scale((en.dir || -1) * sz * (flash ? 1.1 : 1), sz * (flash ? 0.9 : 1));

        // Wide Braced Stance Legs & Combat Boots
        ctx.lineCap = 'round';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 13;
        ctx.beginPath();
        ctx.moveTo(-7, -23); ctx.lineTo(-14, -4);
        ctx.moveTo(7, -23); ctx.lineTo(13, -4);
        ctx.stroke();
        ctx.strokeStyle = '#232738';
        ctx.lineWidth = 7.5;
        ctx.stroke();

        // Burly Armored Trenchcoat / Flak Vest Torso
        roundRect(ctx, -18, -48, 36, 28, 8);
        ctx.fillStyle = flash ? '#ffffff' : '#2a334a';
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = INK;
        ctx.stroke();
        // Tactical red shoulder pads
        roundRect(ctx, -20, -48, 11, 10, 4);
        ctx.fillStyle = '#8f1d2c';
        ctx.fill();
        ctx.stroke();
        roundRect(ctx, 9, -48, 11, 10, 4);
        ctx.fill();
        ctx.stroke();

        // Heavy Masked Bandit Head + Glowing Red Targeting Visor!
        ctx.beginPath();
        ctx.arc(0, -57, 12.5, 0, Math.PI * 2);
        ctx.fillStyle = '#181a24';
        ctx.fill();
        ctx.lineWidth = 2.8;
        ctx.strokeStyle = INK;
        ctx.stroke();
        // Red cyber-bandit targeting visor
        roundRect(ctx, 1, -61, 13, 6.5, 2.5);
        ctx.fillStyle = en.charge > 0.65 ? '#ff2a44' : '#ff7b1c';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.stroke();

        // Chunky Comic Heavy Energy Blaster Cannon!
        ctx.save();
        ctx.translate(recoil, 0);
        roundRect(ctx, -6, -40, 34, 15, 5);
        ctx.fillStyle = '#48526b';
        ctx.fill();
        ctx.lineWidth = 2.8;
        ctx.strokeStyle = INK;
        ctx.stroke();
        // Yellow/Black hazard barrel tip
        roundRect(ctx, 20, -42, 12, 19, 4);
        ctx.fillStyle = '#ffd229';
        ctx.fill();
        ctx.stroke();
        // Glowing plasma core charging right before shot!
        ctx.fillStyle = en.charge > 0.65 ? '#ff3864' : '#21d4fd';
        roundRect(ctx, 2, -36, 15, 7, 3);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      } else if (en.type === 'trex') {
        // =====================================================
        // 🤖 MECHA T-REX COLOSSAL (TAMANHO DE PRÉDIO • 100 HITS!)
        // =====================================================
        const isWebLocked = (en.webLockTimer || 0) > 0;
        const stomp = (en.charge > 0 || isWebLocked) ? 0 : Math.sin(t * 3.4 + en.id);
        const bob = Math.abs(stomp) * 7;
        const breathe = isWebLocked ? 0 : Math.sin(t * 2.6 + en.id) * 0.015;
        const img = this.sprites && this.sprites.mechaTrex;
        const spriteReady = img && img.complete && img.naturalWidth > 0;

        ctx.translate(cx, bottomY);

        // Colossal dark shadow on the avenue under his giant robotic claws
        ctx.fillStyle = 'rgba(8, 8, 16, 0.52)';
        ctx.beginPath();
        ctx.ellipse(0, 3, 210, 22, 0, 0, Math.PI * 2);
        ctx.fill();

        // Ambient glowing cyan cyber-reactor aura under belly
        const coreAura = ctx.createRadialGradient(0, -230 - bob, 20, 0, -230 - bob, 240);
        coreAura.addColorStop(0, en.charge > 0 ? 'rgba(255, 110, 30, 0.34)' : 'rgba(33, 212, 253, 0.22)');
        coreAura.addColorStop(1, 'rgba(33, 212, 253, 0)');
        ctx.fillStyle = coreAura;
        ctx.beginPath();
        ctx.arc(0, -230 - bob, 240, 0, Math.PI * 2);
        ctx.fill();

        ctx.save();
        // Native mecha-trex.png faces LEFT (dir === -1 -> +1 scale, dir === +1 -> -1 mirrored)
        const flipX = (en.dir || -1) === -1 ? 1 : -1;
        const webPop = (en.webHitAnim || 0) > 0 ? 1 + (en.webHitAnim / 0.32) * 0.03 : 1;
        const sx = flipX * (1 - breathe) * (flash ? 1.03 : 1) * webPop;
        const sy = (1 + breathe) * (flash ? 0.97 : 1) / webPop;
        const tParts = typeof en.partsLeft === 'number' ? en.partsLeft : 5;
        const breakShake = (en.partBreakAnim || 0) > 0 ? (Math.random() - 0.5) * 16 : 0;
        const shakeX = breakShake || (flash
          ? (Math.random() - 0.5) * 10
          : (isWebLocked ? Math.sin(t * 36) * 2.4 : 0));
        ctx.translate(shakeX, -bob);
        ctx.scale(sx, sy);

        const drawH = 450;
        const drawW = spriteReady ? drawH * (img.naturalWidth / img.naturalHeight) : 565;

        if (spriteReady) {
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(img, -drawW * 0.5, -drawH + 6, drawW, drawH);

          // Metallic impact flash glow overlay on hit
          if (flash) {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = 0.45;
            ctx.drawImage(img, -drawW * 0.5, -drawH + 6, drawW, drawH);
            ctx.restore();
          }
        } else {
          ctx.fillStyle = '#c81224';
          roundRect(ctx, -180, -420, 360, 420, 20);
          ctx.fill();
        }

        // Progressive 5-Part Cyber Battle-Damage Breaches & Sparking Wounds on Mecha T-Rex!
        if (tParts < 5) this._drawBrokenPartSocket(ctx, 165, -172, 28, 'cyber', t);  // Part 1: Tail armor off
        if (tParts < 4) this._drawBrokenPartSocket(ctx, -82, -242, 28, 'cyber', t);  // Part 2: Arm cannon off
        if (tParts < 3) this._drawBrokenPartSocket(ctx, 12, -326, 30, 'cyber', t);   // Part 3: Dorsal plasma spines off
        if (tParts < 2) this._drawBrokenPartSocket(ctx, -34, -214, 42, 'cyber', t);  // Part 4: Chest reactor breached!

        // Blazing Fire + Cyan Plasma Charge inside his Colossal Mechanical Jaws! (Disabled when 5/5 webbed!)
        if (en.charge > 0.05 && !isWebLocked) {
          const mx = -drawW * 0.37;
          const my = -drawH * 0.81;
          const r = 24 + en.charge * 52;
          const fg = ctx.createRadialGradient(mx, my, 4, mx, my, r);
          fg.addColorStop(0, '#ffffff');
          fg.addColorStop(0.35, '#ffd229');
          fg.addColorStop(0.68, '#ff5214');
          fg.addColorStop(0.88, 'rgba(33, 212, 253, 0.55)');
          fg.addColorStop(1, 'rgba(255, 50, 0, 0)');
          ctx.fillStyle = fg;
          ctx.beginPath();
          ctx.arc(mx, my, r, 0, Math.PI * 2);
          ctx.fill();
        }

        // Progressive 5-Layer Symbiote Webbing climbing from FEET -> LEGS -> BELLY -> NECK -> HEAD!
        if ((en.webStacks || 0) > 0) {
          this._drawTrexProgressiveWebs(ctx, en, drawW, drawH, t);
        }

        ctx.restore();
      } else if (en.type === 'spider_bot') {
        // =====================================================
        // 🕷️ ARANHA-ROBÔ SALTADORA (Cyber-Spider Monster!)
        // =====================================================
        const isWebbed = (en.webTimer || 0) > 0;
        const scuttle = isWebbed ? 0 : Math.sin(t * 22 + en.id);
        ctx.translate(cx, bottomY);
        ctx.fillStyle = 'rgba(8, 8, 16, 0.42)';
        ctx.beginPath();
        ctx.ellipse(0, 1, 34, 6, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.scale((en.dir || 1) * (flash ? 1.12 : 1), flash ? 0.88 : 1);

        // 6 Articulated Spiky Mechanical Spider Legs!
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        for (let leg = -1; leg <= 1; leg++) {
          const swing = (leg % 2 === 0 ? scuttle : -scuttle) * 7;
          const bx = leg * 14;
          const kx = leg * 28 + swing * 0.5;
          const ky = -34 - Math.abs(swing) * 0.5;
          const fx = leg * 34 + swing;
          ctx.strokeStyle = INK;
          ctx.lineWidth = 9;
          ctx.beginPath();
          ctx.moveTo(bx, -24); ctx.lineTo(kx, ky); ctx.lineTo(fx, -2);
          ctx.stroke();
          ctx.strokeStyle = '#3a4259';
          ctx.lineWidth = 4.5;
          ctx.stroke();
          // Glowing neon-green knee joint!
          ctx.fillStyle = '#39ff14';
          ctx.beginPath();
          ctx.arc(kx, ky, 3.2, 0, Math.PI * 2);
          ctx.fill();
        }

        // Bulky Armored Spider Abdomen (Back)
        ctx.fillStyle = flash ? '#ffffff' : '#1b1f2e';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.ellipse(-14, -34, 22, 16, -0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Glowing Radioactive Green Bio-Reactor Stripe on Abdomen!
        ctx.fillStyle = '#39ff14';
        ctx.beginPath();
        ctx.ellipse(-15, -36, 11, 6, -0.2, 0, Math.PI * 2);
        ctx.fill();

        // Metallic Spider Head + 4 Glowing Crimson Eyes + Snapping Pincers!
        ctx.fillStyle = flash ? '#ffffff' : '#2a3045';
        ctx.beginPath();
        ctx.arc(12, -28, 16, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // 4 Menacing Red Sensor Eyes
        for (const [ex, ey, er] of [[16, -34, 4.2], [23, -31, 3.4], [12, -26, 2.8], [21, -24, 3]]) {
          ctx.fillStyle = '#ff1e38';
          ctx.beginPath();
          ctx.arc(ex, ey, er, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(ex + 1, ey - 1, er * 0.35, 0, Math.PI * 2);
          ctx.fill();
        }
        // Snapping Metal Pincers
        const pinch = isWebbed ? 0 : Math.sin(t * 14) * 3;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(22, -20); ctx.lineTo(34, -15 - pinch);
        ctx.moveTo(20, -17); ctx.lineTo(31, -10 + pinch);
        ctx.stroke();
        ctx.strokeStyle = '#c8d4e8';
        ctx.lineWidth = 2.4;
        ctx.stroke();
      } else if (en.type === 'slime_beast') {
        // =====================================================
        // 🧪 MONSTRO GOSMA TÓXICO (Bouncy Radioactive Slime Monster!)
        // =====================================================
        const isWebbed = (en.webTimer || 0) > 0;
        const squish = isWebbed ? 0 : Math.sin(t * 7.5 + en.id) * 0.1;
        ctx.translate(cx, bottomY);
        ctx.fillStyle = 'rgba(20, 210, 60, 0.38)';
        ctx.beginPath();
        ctx.ellipse(0, 2, 38, 8, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.scale((en.dir || 1) * (1 + squish) * (flash ? 1.12 : 1), (1 - squish) * (flash ? 0.88 : 1));

        // Purple Toxic Spikes sticking out of its slimy shoulders!
        ctx.fillStyle = '#9b5de5';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.8;
        for (const [sx, sy, rot] of [[-24, -56, -0.6], [-10, -72, -0.2], [8, -74, 0.25], [22, -58, 0.65]]) {
          ctx.save();
          ctx.translate(sx, sy);
          ctx.rotate(rot);
          ctx.beginPath();
          ctx.moveTo(-6, 4); ctx.lineTo(0, -16); ctx.lineTo(6, 4); ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }

        // Bubbling Neon-Green Gelatinous Monster Body!
        ctx.fillStyle = flash ? '#ffffff' : '#2ee84a';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(-34, 0);
        ctx.bezierCurveTo(-40, -34, -30, -76, 0, -76);
        ctx.bezierCurveTo(32, -76, 40, -34, 34, 0);
        ctx.quadraticCurveTo(22, -7, 12, 0);
        ctx.quadraticCurveTo(0, -8, -12, 0);
        ctx.quadraticCurveTo(-24, -6, -34, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Inner brighter acid sheen & floating slime bubbles!
        ctx.fillStyle = 'rgba(185, 255, 110, 0.55)';
        ctx.beginPath();
        ctx.ellipse(-10, -52, 14, 9, -0.4, 0, Math.PI * 2);
        ctx.fill();
        for (const [bx, by, br] of [[-18, -24, 5], [14, -18, 6], [6, -62, 4]]) {
          ctx.fillStyle = '#b4ff4d';
          ctx.beginPath();
          ctx.arc(bx, by + Math.sin(t * 5 + bx) * 2.5, br, 0, Math.PI * 2);
          ctx.fill();
        }

        // Glowing Yellow Fierce Eyes + Wide Jagged Ooze Mouth!
        for (const ex of [-4, 15]) {
          ctx.fillStyle = '#ffd229';
          ctx.strokeStyle = INK;
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.arc(ex, -48, 8.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#12121a';
          ctx.beginPath();
          ctx.arc(ex + 2.5, -48, 3.6, 0, Math.PI * 2);
          ctx.fill();
        }
        // Wide Acid-Charging Mouth
        ctx.fillStyle = en.charge > 0.5 ? '#c6ff00' : '#1b3d1e';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(8, -26, 16, 10 + (en.charge || 0) * 5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Jagged white fangs
        ctx.fillStyle = '#ffffff';
        for (let k = -10; k <= 10; k += 6) {
          ctx.beginPath();
          ctx.moveTo(8 + k - 2.5, -34); ctx.lineTo(8 + k, -28); ctx.lineTo(8 + k + 2.5, -34);
          ctx.fill();
        }
      } else if (en.type === 'gargoyle') {
        // =====================================================
        // 🦇 GÁRGULA ALADA MUTANTE (Winged Sky-Monster!)
        // =====================================================
        const isWebbed = (en.webTimer || 0) > 0;
        const flap = isWebbed ? 0.25 : Math.sin(t * 14 + en.id);
        ctx.translate(cx, bottomY - 10);
        ctx.scale((en.dir || 1) * (flash ? 1.12 : 1), flash ? 0.88 : 1);

        // Huge Flapping Jagged Bat Wings!
        const wingY = -44 + flap * 26;
        ctx.fillStyle = '#5a189a';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3.2;
        // Back wing
        ctx.beginPath();
        ctx.moveTo(-6, -42);
        ctx.lineTo(-42, wingY - 22);
        ctx.lineTo(-50, wingY + 8);
        ctx.quadraticCurveTo(-34, wingY - 2, -26, wingY + 14);
        ctx.quadraticCurveTo(-16, wingY + 2, -8, -24);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Front wing
        ctx.fillStyle = '#7b2cbf';
        ctx.beginPath();
        ctx.moveTo(4, -44);
        ctx.lineTo(-28, wingY - 28);
        ctx.lineTo(-40, wingY + 4);
        ctx.quadraticCurveTo(-24, wingY - 4, -14, wingY + 12);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Muscular Violet Gargoyle Body & Claws
        ctx.fillStyle = flash ? '#ffffff' : '#3c1663';
        ctx.beginPath();
        ctx.ellipse(4, -34, 18, 22, 0.15, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Horned Monster Head + Glowing Amber Eyes!
        ctx.fillStyle = flash ? '#ffffff' : '#4d1d82';
        ctx.beginPath();
        ctx.arc(14, -54, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Swept-back devil horns
        ctx.fillStyle = '#181822';
        ctx.beginPath();
        ctx.moveTo(8, -64); ctx.lineTo(-4, -80); ctx.lineTo(15, -67); ctx.closePath();
        ctx.fill(); ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(16, -65); ctx.lineTo(9, -82); ctx.lineTo(23, -65); ctx.closePath();
        ctx.fill(); ctx.stroke();

        // Fierce Glowing Yellow-Orange Eye
        ctx.fillStyle = en.charge > 0.5 ? '#ff2a44' : '#ffd229';
        ctx.beginPath();
        ctx.moveTo(15, -59); ctx.lineTo(25, -55); ctx.lineTo(17, -51); ctx.closePath();
        ctx.fill();
        // Sonic energy charge in jaws
        if ((en.charge || 0) > 0.1) {
          ctx.fillStyle = 'rgba(200, 90, 255, 0.8)';
          ctx.beginPath();
          ctx.arc(27, -48, 4 + en.charge * 10, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (en.type === 'mega_gorilla') {
        // =====================================================
        // 🦍 GORILA KAIJU CIBORGUE (High-Detail Painted Comic Cyber-Kong!)
        // =====================================================
        const isWebLocked = (en.webLockTimer || 0) > 0;
        const stomp = (en.charge > 0 || isWebLocked) ? 0 : Math.sin(t * 4.2 + en.id);
        const bob = Math.abs(stomp) * 9;
        const fistPound = isWebLocked ? 0 : Math.sin(t * (en.charge > 0 ? 18 : 6)) * 18;
        const flipX = (en.dir || -1) === -1 ? 1 : -1;

        ctx.translate(cx, bottomY);
        ctx.fillStyle = 'rgba(8, 8, 16, 0.56)';
        ctx.beginPath();
        ctx.ellipse(0, 4, 192, 23, 0, 0, Math.PI * 2);
        ctx.fill();

        // Swirling Violet Cyber-Reactor Aura behind Giant Gorilla
        const gAura = ctx.createRadialGradient(0, -215 - bob, 22, 0, -215 - bob, 255);
        gAura.addColorStop(0, en.charge > 0 ? 'rgba(205, 85, 255, 0.48)' : 'rgba(123, 47, 247, 0.28)');
        gAura.addColorStop(0.65, 'rgba(72, 18, 140, 0.14)');
        gAura.addColorStop(1, 'rgba(123, 47, 247, 0)');
        ctx.fillStyle = gAura;
        ctx.beginPath();
        ctx.arc(0, -215 - bob, 255, 0, Math.PI * 2);
        ctx.fill();

        ctx.save();
        const gParts = typeof en.partsLeft === 'number' ? en.partsLeft : 5;
        const gBreakShake = (en.partBreakAnim || 0) > 0 ? (Math.random() - 0.5) * 16 : 0;
        const shakeX = gBreakShake || (flash ? (Math.random() - 0.5) * 10 : (isWebLocked ? Math.sin(t * 36) * 2.4 : 0));
        ctx.translate(shakeX, -bob);
        ctx.scale(flipX * (flash ? 1.03 : 1), flash ? 0.97 : 1);

        // 1. Massive Sculpted Muscular Gorilla Legs with Fur Tufts, Hydraulic Pistons & Brushed Titanium Knee Guards!
        ctx.lineCap = 'round';
        for (const [lx, off, isFront] of [[-78, stomp * 12, false], [68, -stomp * 12, true]]) {
          const ly = off * 0.3;
          const legGrad = ctx.createLinearGradient(lx - 46, -145 + ly, lx + 46, -10);
          legGrad.addColorStop(0, flash ? '#ffffff' : (isFront ? '#3d4157' : '#292b3b'));
          legGrad.addColorStop(0.55, flash ? '#f0e6ff' : '#1d1e2b');
          legGrad.addColorStop(1, '#0e0f17');
          ctx.fillStyle = legGrad;
          ctx.strokeStyle = INK;
          ctx.lineWidth = 5.5;
          // Sculpted thigh & calf silhouette with shaggy fur notch
          ctx.beginPath();
          ctx.moveTo(lx - 42, -138 + ly);
          ctx.quadraticCurveTo(lx - 52, -88 + ly, lx - 40, -22);
          ctx.lineTo(lx - 54, -4);
          ctx.lineTo(lx + 44, -4);
          ctx.lineTo(lx + 40, -32);
          ctx.quadraticCurveTo(lx + 52, -86 + ly, lx + 42, -138 + ly);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Glowing purple hydraulic shin piston
          ctx.strokeStyle = '#c77dff';
          ctx.lineWidth = 6;
          ctx.beginPath();
          ctx.moveTo(lx - 18, -62 + ly); ctx.lineTo(lx - 18, -18);
          ctx.stroke();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2;
          ctx.stroke();

          // Armored Titanium Foot Toe-Plates
          this._drawMetalPlate(ctx, lx - 52, -26, 94, 24, 8, '#363d52', '#707b94', '#c5d0e6', false);
          // Beveled Titanium Knee Guard with Rivets!
          this._drawMetalPlate(ctx, lx - 34, -102 + ly, 68, 42, 12, '#434c63', '#8c97b0', '#dce4f5', true);
        }

        // Helper for detailed articulated Cyber-Kong Giant Arm & Glowing Neon-Purple Power Gauntlet!
        const drawCyberKongArm = (ax, ay, isFrontArm) => {
          ctx.save();
          ctx.translate(ax, ay);
          // Muscular furred bicep with 3D cylindrical rim lighting
          const armGrad = ctx.createLinearGradient(-46, -20, 46, 80);
          armGrad.addColorStop(0, flash ? '#ffffff' : (isFrontArm ? '#444861' : '#2f3245'));
          armGrad.addColorStop(0.55, '#1e202e');
          armGrad.addColorStop(1, '#0d0e16');
          ctx.fillStyle = armGrad;
          ctx.strokeStyle = INK;
          ctx.lineWidth = 5.5;
          ctx.beginPath();
          ctx.moveTo(-40, -10);
          ctx.quadraticCurveTo(-52, 42, -42, 92);
          ctx.lineTo(42, 92);
          ctx.quadraticCurveTo(50, 42, 38, -10);
          ctx.closePath();
          ctx.fill(); ctx.stroke();

          // Metallic elbow hydraulic cuff
          this._drawMetalPlate(ctx, -46, 72, 92, 28, 10, '#3e465c', '#828da8', '#d2dcf0', true);

          // Colossal Glowing Neon-Purple Armored Power Gauntlet!
          const gGrad = ctx.createLinearGradient(-52, 96, 52, 194);
          gGrad.addColorStop(0, '#d896ff');
          gGrad.addColorStop(0.35, '#8e3bf5');
          gGrad.addColorStop(0.8, '#4c149e');
          gGrad.addColorStop(1, '#260852');
          ctx.fillStyle = gGrad;
          ctx.strokeStyle = INK;
          ctx.lineWidth = 5.5;
          roundRect(ctx, -50, 96, 100, 92, 24);
          ctx.fill(); ctx.stroke();

          // Glossy diagonal specular highlight across gauntlet
          ctx.fillStyle = 'rgba(255, 255, 255, 0.24)';
          ctx.beginPath();
          ctx.moveTo(-36, 100); ctx.lineTo(-10, 100); ctx.lineTo(-42, 162); ctx.lineTo(-46, 134);
          ctx.closePath(); ctx.fill();

          // Articulated Armored Fingers & Glowing Gold Knuckle Energy Bars!
          ctx.fillStyle = '#25283a';
          ctx.strokeStyle = INK;
          ctx.lineWidth = 3.5;
          for (let f = 0; f < 4; f++) {
            roundRect(ctx, -44 + f * 22, 158, 20, 34, 7);
            ctx.fill(); ctx.stroke();
          }
          // Neon gold energy strip across knuckles
          ctx.fillStyle = '#ffd229';
          ctx.strokeStyle = INK;
          ctx.lineWidth = 3;
          roundRect(ctx, -40, 126, 80, 18, 6);
          ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(-32, 130, 64, 5);

          // Glowing cyber circuit lines on wrist
          ctx.strokeStyle = '#7ee8ff';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(-24, 106); ctx.lineTo(-24, 120); ctx.lineTo(24, 120); ctx.lineTo(24, 106);
          ctx.stroke();
          ctx.restore();
        };

        // PART 1 (parts >= 5): Back Huge Cyber-Arm & Glowing Purple Power Fist!
        if (gParts >= 5) {
          drawCyberKongArm(-148, -276 - fistPound, false);
        } else {
          this._drawBrokenPartSocket(ctx, -118, -242, 34, 'cyber', t);
        }

        // 2. Colossal Hunched Muscular Gorilla Torso with Layered Fur Shading & Rim-Light!
        const torsoGrad = ctx.createRadialGradient(-28, -265, 22, 0, -225, 148);
        torsoGrad.addColorStop(0, flash ? '#ffffff' : '#464a63');
        torsoGrad.addColorStop(0.55, flash ? '#efe0ff' : '#252738');
        torsoGrad.addColorStop(1, '#10111a');
        ctx.fillStyle = torsoGrad;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(-104, -124);
        ctx.bezierCurveTo(-148, -165, -148, -295, -96, -340);
        ctx.quadraticCurveTo(0, -372, 98, -334);
        ctx.bezierCurveTo(148, -285, 142, -168, 98, -124);
        ctx.quadraticCurveTo(0, -102, -104, -124);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Shaggy gorilla muscle/fur contour lines on lower belly
        ctx.strokeStyle = 'rgba(175, 188, 220, 0.25)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(-76, -158); ctx.quadraticCurveTo(0, -142, 74, -158);
        ctx.moveTo(-58, -182); ctx.quadraticCurveTo(0, -170, 56, -182);
        ctx.stroke();

        // PART 4 (parts >= 2): Sculpted Beveled Titanium Pectoral Armor Plates + Hexagonal Arc-Reactor Core!
        if (gParts >= 2) {
          this._drawMetalPlate(ctx, -104, -298, 208, 102, 22, '#3a4259', '#7d89a6', '#d8e2f5', true);
          // Armored segmented rib vents on sides
          ctx.fillStyle = '#1b1f2e';
          for (const vy of [-278, -256, -234]) {
            ctx.fillRect(-90, vy, 30, 10);
            ctx.fillRect(56, vy, 32, 10);
          }
          // Glowing Hexagonal Cyber-Kong Arc Reactor Core!
          const rx = -14;
          const ry = -246;
          const rGlow = ctx.createRadialGradient(rx, ry, 4, rx, ry, 48 + (en.charge || 0) * 16);
          rGlow.addColorStop(0, '#ffffff');
          rGlow.addColorStop(0.35, en.charge > 0 ? '#ffd229' : '#e0aaff');
          rGlow.addColorStop(0.75, '#7b2ff7');
          rGlow.addColorStop(1, 'rgba(123, 47, 247, 0)');
          ctx.fillStyle = rGlow;
          ctx.beginPath(); ctx.arc(rx, ry, 48 + (en.charge || 0) * 16, 0, Math.PI * 2); ctx.fill();

          ctx.fillStyle = '#1b112e';
          ctx.strokeStyle = '#d8e2f5';
          ctx.lineWidth = 4;
          ctx.beginPath();
          for (let k = 0; k < 6; k++) {
            const a = (Math.PI * 2 * k) / 6;
            const px = rx + Math.cos(a) * 32;
            const py = ry + Math.sin(a) * 32;
            if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
          }
          ctx.closePath(); ctx.fill(); ctx.stroke();

          ctx.fillStyle = en.charge > 0 ? '#ffd229' : '#c77dff';
          ctx.beginPath(); ctx.arc(rx, ry, 20, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath(); ctx.arc(rx, ry, 10, 0, Math.PI * 2); ctx.fill();
        } else {
          // Overcharged Exposed Purple-Gold Reactor Core!
          const coreR = 52 + Math.sin(t * 16) * 9;
          const cg = ctx.createRadialGradient(-12, -238, 6, -12, -238, coreR * 1.45);
          cg.addColorStop(0, '#ffffff');
          cg.addColorStop(0.4, '#ffd229');
          cg.addColorStop(0.75, '#a663ff');
          cg.addColorStop(1, 'rgba(123, 47, 247, 0)');
          ctx.fillStyle = cg;
          ctx.beginPath(); ctx.arc(-12, -238, coreR * 1.45, 0, Math.PI * 2); ctx.fill();
          this._drawBrokenPartSocket(ctx, -12, -238, 44, 'cyber', t);
        }

        // PART 3 (parts >= 3): Giant Brushed-Titanium Spiked Cyber Shoulder Pauldrons!
        if (gParts >= 3) {
          for (const [sx, sDir] of [[-116, -1], [108, 1]]) {
            this._drawMetalPlate(ctx, sx - 46, -342, 92, 62, 18, '#465069', '#909cb8', '#e6eeff', true);
            // Metallic Shoulder Spikes!
            ctx.fillStyle = '#c5d0e6';
            ctx.strokeStyle = INK;
            ctx.lineWidth = 4;
            for (const spx of [-22, 0, 22]) {
              ctx.beginPath();
              ctx.moveTo(sx + spx - 9, -340);
              ctx.lineTo(sx + spx + sDir * 8, -372);
              ctx.lineTo(sx + spx + 9, -340);
              ctx.closePath(); ctx.fill(); ctx.stroke();
            }
          }
        } else {
          this._drawBrokenPartSocket(ctx, -92, -312, 22, 'cyber', t);
          this._drawBrokenPartSocket(ctx, 88, -312, 22, 'cyber', t);
        }

        // PART 2 (parts >= 4): Front Giant Cyber-Arm & Pounding Purple Gauntlet!
        if (gParts >= 4) {
          drawCyberKongArm(126, -274 + fistPound, true);
        } else {
          this._drawBrokenPartSocket(ctx, 106, -236, 36, 'cyber', t);
        }

        // 3. Fierce Sculpted Roaring Cyber-Gorilla Head with Metallic Jaw-Guard & Glowing Visor Lens Flare!
        const headGrad = ctx.createRadialGradient(-44, -365, 10, -26, -350, 78);
        headGrad.addColorStop(0, flash ? '#ffffff' : '#4a4f69');
        headGrad.addColorStop(0.55, '#252738');
        headGrad.addColorStop(1, '#10111a');
        ctx.fillStyle = headGrad;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 5.5;
        ctx.beginPath();
        ctx.ellipse(-28, -350, 74, 62, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Brushed-Titanium Cyber-Helmet Crest (part of Part 3!)
        if (gParts >= 3) {
          const helmGrad = ctx.createLinearGradient(-76, -422, 34, -365);
          helmGrad.addColorStop(0, '#e6eeff');
          helmGrad.addColorStop(0.45, '#8c97b0');
          helmGrad.addColorStop(1, '#3b4359');
          ctx.fillStyle = helmGrad;
          ctx.beginPath();
          ctx.arc(-22, -370, 56, Math.PI * 1.02, Math.PI * 1.98);
          ctx.closePath();
          ctx.fill(); ctx.stroke();
          // Central Mohican Titanium Fin
          ctx.fillStyle = '#c77dff';
          ctx.beginPath();
          ctx.moveTo(-42, -422); ctx.lineTo(-14, -448); ctx.lineTo(14, -418); ctx.closePath();
          ctx.fill(); ctx.stroke();
        }

        // Heavy Armored Brow Ridge + Glowing Amber/Crimson Cyber-Visor with Specular Lens Flare!
        ctx.fillStyle = '#1b1e2e';
        roundRect(ctx, -92, -380, 68, 30, 10);
        ctx.fill(); ctx.stroke();
        const visGrad = ctx.createLinearGradient(-86, -374, -30, -356);
        visGrad.addColorStop(0, '#ffffff');
        visGrad.addColorStop(0.28, en.charge > 0 ? '#ff3864' : '#ffd229');
        visGrad.addColorStop(1, en.charge > 0 ? '#a80020' : '#ff6b00');
        ctx.fillStyle = visGrad;
        roundRect(ctx, -86, -374, 56, 18, 7);
        ctx.fill(); ctx.stroke();
        // Horizontal visor scanline glint
        ctx.fillStyle = 'rgba(255,255,255,0.75)';
        ctx.fillRect(-80, -370, 42, 4);

        // Roaring Fanged Cyber-Gorilla Jaws with Metallic Steel Lower Jaw-Guard!
        const jawH = 34 + (en.charge || 0) * 16;
        ctx.fillStyle = '#180614';
        roundRect(ctx, -98, -342, 74, jawH, 12);
        ctx.fill(); ctx.stroke();
        // Upper & Lower Sharp Ivory Fangs
        ctx.fillStyle = '#fff9e6';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.4;
        for (let k = 0; k < 4; k++) {
          const tx = -90 + k * 16;
          ctx.beginPath();
          ctx.moveTo(tx, -342); ctx.lineTo(tx + 6, -324); ctx.lineTo(tx + 12, -342); ctx.closePath();
          ctx.fill(); ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(tx + 2, -342 + jawH); ctx.lineTo(tx + 7, -354 + jawH); ctx.lineTo(tx + 12, -342 + jawH); ctx.closePath();
          ctx.fill(); ctx.stroke();
        }
        // Bolted Steel Chin Guard
        this._drawMetalPlate(ctx, -98, -314 + (en.charge || 0) * 14, 72, 18, 6, '#3e465c', '#8b96ad', '#dce4f5', false);

        // Progressive 5-Layer Symbiote Webbing on Giant Gorilla!
        if ((en.webStacks || 0) > 0) {
          this._drawTrexProgressiveWebs(ctx, en, 420, 405, t);
        }

        ctx.restore();
      } else if (en.type === 'kraken_mech') {
        // =====================================================
        // 🐙 POLVO KAIJU GIGANTE (High-Detail Bioluminescent Cyber-Kraken Leviathan!)
        // =====================================================
        const isWebLocked = (en.webLockTimer || 0) > 0;
        const hover = isWebLocked ? 0 : Math.sin(t * 2.8 + en.id) * 12;
        const flipX = (en.dir || -1) === -1 ? 1 : -1;

        ctx.translate(cx, bottomY);
        ctx.fillStyle = 'rgba(8, 8, 16, 0.52)';
        ctx.beginPath();
        ctx.ellipse(0, 4, 200, 23, 0, 0, Math.PI * 2);
        ctx.fill();

        // Electric-Cyan & Deep-Violet Bio-Plasma Aura
        const kAura = ctx.createRadialGradient(0, -235 + hover, 22, 0, -235 + hover, 260);
        kAura.addColorStop(0, en.charge > 0 ? 'rgba(33, 212, 253, 0.52)' : 'rgba(142, 45, 226, 0.32)');
        kAura.addColorStop(0.65, 'rgba(33, 212, 253, 0.14)');
        kAura.addColorStop(1, 'rgba(33, 212, 253, 0)');
        ctx.fillStyle = kAura;
        ctx.beginPath();
        ctx.arc(0, -235 + hover, 260, 0, Math.PI * 2);
        ctx.fill();

        ctx.save();
        const kParts = typeof en.partsLeft === 'number' ? en.partsLeft : 5;
        const kBreakShake = (en.partBreakAnim || 0) > 0 ? (Math.random() - 0.5) * 16 : 0;
        const shakeX = kBreakShake || (flash ? (Math.random() - 0.5) * 10 : (isWebLocked ? Math.sin(t * 36) * 2.4 : 0));
        ctx.translate(shakeX, hover);
        ctx.scale(flipX * (flash ? 1.03 : 1), flash ? 0.97 : 1);

        // 1. 6 Organically Tapered Muscular Biomechanical Tentacles with 3D Shading & Glowing Cyan Suction Cups!
        // PART 1 (parts < 5) snaps off outer pair (idx 0, 5); PART 2 (parts < 4) snaps off side pair (idx 1, 4)!
        const tentSpecs = [
          { sx: -112, ex: -202, c1x: -190, c1y: -118, ph: 0.0, col: '#4c168f', hi: '#9b5de5', dk: '#24084a', minParts: 5 },
          { sx: -66,  ex: -118, c1x: -130, c1y: -86,  ph: 1.1, col: '#651da8', hi: '#b56eff', dk: '#2f0a5c', minParts: 4 },
          { sx: -22,  ex: -38,  c1x: -60,  c1y: -82,  ph: 2.2, col: '#7b2cbf', hi: '#c77dff', dk: '#3a0e6e', minParts: 1 },
          { sx: 30,   ex: 58,   c1x: 82,   c1y: -88,  ph: 3.3, col: '#651da8', hi: '#b56eff', dk: '#2f0a5c', minParts: 1 },
          { sx: 82,   ex: 146,  c1x: 162,  c1y: -104, ph: 4.4, col: '#7b2cbf', hi: '#c77dff', dk: '#3a0e6e', minParts: 4 },
          { sx: 118,  ex: 210,  c1x: 218,  c1y: -128, ph: 5.5, col: '#4c168f', hi: '#9b5de5', dk: '#24084a', minParts: 5 }
        ];
        for (const ts of tentSpecs) {
          if (kParts < ts.minParts) {
            this._drawBrokenPartSocket(ctx, ts.sx, -206, 22, 'cyber', t);
            continue;
          }
          const wv = isWebLocked ? 0 : Math.sin(t * 4.5 + ts.ph) * 28;
          this._drawTaperedTentacle(
            ctx,
            ts.sx, -214,
            ts.c1x + wv, ts.c1y,
            ts.ex - wv * 0.65, -10,
            22, 6,
            flash ? '#ffffff' : ts.col,
            flash ? '#ffffff' : ts.hi,
            ts.dk,
            '#21d4fd'
          );
        }

        // 2. Sculpted Glossy Bioluminescent Kraken Mantle Dome with 3D Spherical Shading & Armor Ribs!
        const domeGrad = ctx.createRadialGradient(-44, -342, 18, 0, -295, 148);
        domeGrad.addColorStop(0, flash ? '#ffffff' : '#b76cff');
        domeGrad.addColorStop(0.38, flash ? '#f0e6ff' : '#6c1fb5');
        domeGrad.addColorStop(0.78, '#340b63');
        domeGrad.addColorStop(1, '#16052e');
        ctx.fillStyle = domeGrad;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(-124, -225);
        ctx.bezierCurveTo(-152, -315, -118, -415, 0, -418);
        ctx.bezierCurveTo(118, -415, 152, -315, 124, -225);
        ctx.quadraticCurveTo(0, -192, -124, -225);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Glossy wet dome specular reflection crescent
        ctx.fillStyle = 'rgba(235, 220, 255, 0.25)';
        ctx.beginPath();
        ctx.ellipse(-48, -365, 48, 22, -0.45, 0, Math.PI * 2);
        ctx.fill();

        // Riveted Obsidian Cyber-Armor Collar & Glowing Electric-Cyan Energy Conduits across Mantle!
        ctx.strokeStyle = '#1b2036';
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.moveTo(-124, -238); ctx.quadraticCurveTo(0, -214, 124, -238);
        ctx.moveTo(-114, -338); ctx.quadraticCurveTo(0, -372, 114, -338);
        ctx.stroke();
        ctx.strokeStyle = '#21d4fd';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(-118, -238); ctx.quadraticCurveTo(0, -214, 118, -238);
        ctx.moveTo(-108, -338); ctx.quadraticCurveTo(0, -372, 108, -338);
        ctx.stroke();

        // PART 3 (parts >= 3): Multi-Faceted Obsidian & Cyan Cyber-Crown Blades!
        if (kParts >= 3) {
          for (const [fx, fy, rot, sc] of [[-96, -372, -0.52, 0.9], [0, -414, 0, 1.15], [96, -372, 0.52, 0.9]]) {
            ctx.save();
            ctx.translate(fx, fy);
            ctx.rotate(rot);
            ctx.scale(sc, sc);
            this._drawFacetedCrystal(ctx, [[-24, 24], [0, -38], [24, 24]], '#262b45', '#5a6591', '#121524', '#21d4fd');
            ctx.restore();
          }
        } else {
          this._drawBrokenPartSocket(ctx, 0, -396, 26, 'cyber', t);
        }

        // Glowing Electric-Cyan Forehead Bio-Core Crystal with Specular Halo!
        const cGlow = ctx.createRadialGradient(-20, -356, 3, -20, -356, 46);
        cGlow.addColorStop(0, '#ffffff');
        cGlow.addColorStop(0.45, 'rgba(33, 212, 253, 0.7)');
        cGlow.addColorStop(1, 'rgba(33, 212, 253, 0)');
        ctx.fillStyle = cGlow;
        ctx.beginPath(); ctx.arc(-20, -356, 46, 0, Math.PI * 2); ctx.fill();
        this._drawFacetedCrystal(ctx, [[-50, -356], [-20, -374], [10, -356], [-20, -338]], '#21d4fd', '#ffffff', '#0077b6', '#ffffff');

        // 3. Three Menacing Glowing Golden-Red Kaiju Eyes with Armored Brow Eyelids & Slit Pupils!
        for (const [ex, ey, er] of [[-78, -288, 24], [-18, -294, 31], [44, -284, 22]]) {
          // Outer dark eye socket
          ctx.fillStyle = '#120724';
          ctx.beginPath(); ctx.arc(ex, ey, er + 5, 0, Math.PI * 2); ctx.fill();
          // Volumetric fiery-gold iris gradient
          const eyeG = ctx.createRadialGradient(ex - er * 0.25, ey - er * 0.25, 3, ex, ey, er);
          eyeG.addColorStop(0, '#ffffff');
          eyeG.addColorStop(0.35, en.charge > 0 ? '#ff4d6d' : '#ffe66d');
          eyeG.addColorStop(0.85, en.charge > 0 ? '#c81022' : '#ff7b00');
          eyeG.addColorStop(1, '#5e1400');
          ctx.fillStyle = eyeG;
          ctx.strokeStyle = INK;
          ctx.lineWidth = 4;
          ctx.beginPath(); ctx.arc(ex, ey, er, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          // Razor reptilian slit pupil
          ctx.fillStyle = '#0e0a16';
          ctx.beginPath();
          ctx.ellipse(ex - 3, ey, er * 0.24, er * 0.68, 0, 0, Math.PI * 2);
          ctx.fill();
          // Glossy white highlight dot
          ctx.fillStyle = '#ffffff';
          ctx.beginPath(); ctx.arc(ex - er * 0.35, ey - er * 0.32, er * 0.22, 0, Math.PI * 2); ctx.fill();
          // Fierce slanted dark armored upper eyelid!
          ctx.fillStyle = '#240b47';
          ctx.strokeStyle = INK;
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.arc(ex, ey, er + 2, Math.PI * 1.05, Math.PI * 1.95);
          ctx.lineTo(ex + er * 0.85, ey - er * 0.32);
          ctx.lineTo(ex - er * 0.85, ey - er * 0.15);
          ctx.closePath();
          ctx.fill(); ctx.stroke();
        }

        // PART 4 (parts >= 2): Armored Mechanical Plasma Cannon Beak & Flanking Mandibles!
        if (kParts >= 2) {
          const bkGrad = ctx.createLinearGradient(-64, -246, 20, -196);
          bkGrad.addColorStop(0, '#5a6585');
          bkGrad.addColorStop(0.5, '#252a40');
          bkGrad.addColorStop(1, '#10121f');
          ctx.fillStyle = bkGrad;
          ctx.strokeStyle = INK;
          ctx.lineWidth = 4.5;
          ctx.beginPath();
          ctx.moveTo(-68, -244); ctx.lineTo(-22, -192); ctx.lineTo(24, -244); ctx.lineTo(-22, -234); ctx.closePath();
          ctx.fill(); ctx.stroke();
          // Cyan energy core vent inside beak
          ctx.fillStyle = '#21d4fd';
          ctx.beginPath(); ctx.arc(-22, -226, 9, 0, Math.PI * 2); ctx.fill();
        } else {
          this._drawBrokenPartSocket(ctx, -22, -225, 34, 'cyber', t);
        }

        if ((en.charge || 0) > 0.1) {
          const r = 18 + en.charge * 46;
          const pg = ctx.createRadialGradient(-22, -225, 4, -22, -225, r);
          pg.addColorStop(0, '#ffffff');
          pg.addColorStop(0.5, '#21d4fd');
          pg.addColorStop(1, 'rgba(33, 212, 253, 0)');
          ctx.fillStyle = pg;
          ctx.beginPath();
          ctx.arc(-22, -225, r, 0, Math.PI * 2);
          ctx.fill();
        }

        // Progressive 5-Layer Symbiote Webbing on Giant Kraken!
        if ((en.webStacks || 0) > 0) {
          this._drawTrexProgressiveWebs(ctx, en, 440, 415, t);
        }

        ctx.restore();
      } else if (en.type === 'ice_wolf') {
        // =====================================================
        // 🐺 LOBO DO GELO KAIJU (High-Detail Painted Comic Frost Dire-Wolf!)
        // =====================================================
        const isWebLocked = (en.webLockTimer || 0) > 0;
        const stride = (en.charge > 0 || isWebLocked) ? 0 : Math.sin(t * 5.2 + en.id);
        const bob = Math.abs(stride) * 10;
        const flipX = (en.dir || -1) === -1 ? 1 : -1;

        ctx.translate(cx, bottomY);
        ctx.fillStyle = 'rgba(10, 26, 48, 0.54)';
        ctx.beginPath();
        ctx.ellipse(0, 4, 206, 23, 0, 0, Math.PI * 2);
        ctx.fill();

        // Swirling Glacial Blizzard Aura
        const wAura = ctx.createRadialGradient(0, -180 - bob, 20, 0, -180 - bob, 255);
        wAura.addColorStop(0, en.charge > 0 ? 'rgba(165, 248, 255, 0.55)' : 'rgba(56, 189, 248, 0.28)');
        wAura.addColorStop(0.65, 'rgba(14, 116, 194, 0.14)');
        wAura.addColorStop(1, 'rgba(56, 189, 248, 0)');
        ctx.fillStyle = wAura;
        ctx.beginPath();
        ctx.arc(0, -180 - bob, 255, 0, Math.PI * 2);
        ctx.fill();

        ctx.save();
        const wParts = typeof en.partsLeft === 'number' ? en.partsLeft : 5;
        const wBreakShake = (en.partBreakAnim || 0) > 0 ? (Math.random() - 0.5) * 16 : 0;
        const shakeX = wBreakShake || (flash ? (Math.random() - 0.5) * 10 : (isWebLocked ? Math.sin(t * 36) * 2.4 : 0));
        ctx.translate(shakeX, -bob);
        ctx.scale(flipX * (flash ? 1.03 : 1), flash ? 0.97 : 1);

        // PART 1 (parts >= 5): Lush Multi-Tufted Crystal-Tipped Frost Wolf Tail!
        if (wParts >= 5) {
          const tailWag = isWebLocked ? 0 : Math.sin(t * 5.5 + en.id) * 16;
          const tGrad = ctx.createLinearGradient(115, -195, 255, -145 + tailWag);
          tGrad.addColorStop(0, '#3898d4');
          tGrad.addColorStop(0.55, '#a8eeff');
          tGrad.addColorStop(1, '#ffffff');
          ctx.fillStyle = tGrad;
          ctx.strokeStyle = INK;
          ctx.lineWidth = 5.5;
          ctx.beginPath();
          ctx.moveTo(114, -176);
          ctx.quadraticCurveTo(175, -242 + tailWag * 0.6, 224, -228 + tailWag);
          ctx.lineTo(206, -206 + tailWag);
          ctx.lineTo(256, -186 + tailWag);
          ctx.lineTo(222, -162 + tailWag);
          ctx.lineTo(244, -138 + tailWag);
          ctx.quadraticCurveTo(188, -120 + tailWag * 0.7, 124, -138);
          ctx.closePath();
          ctx.fill(); ctx.stroke();
          // Crystal ice tail fin spike
          this._drawFacetedCrystal(ctx, [[165, -204 + tailWag * 0.7], [224, -246 + tailWag], [202, -184 + tailWag * 0.8]], '#7ee8ff', '#ffffff', '#0284c7', '#ffffff');
        } else {
          this._drawBrokenPartSocket(ctx, 134, -162, 28, 'ice', t);
        }

        // 1. Anatomically Sculpted Muscular Dire-Wolf Legs with Layered Fur Tufts & Faceted Ice Claws!
        const legs = [
          { x: -102, off: stride * 18, top: '#4fa9de', mid: '#1e669c', dk: '#0f365c', back: true },
          { x: 96,   off: -stride * 18, top: '#4fa9de', mid: '#1e669c', dk: '#0f365c', back: true },
          { x: -64,  off: -stride * 18, top: '#e0fbff', mid: '#78d2fa', dk: '#247bb8', back: false },
          { x: 132,  off: stride * 18, top: '#e0fbff', mid: '#78d2fa', dk: '#247bb8', back: false }
        ];
        for (const lg of legs) {
          const lx = lg.x + lg.off * 0.42;
          const legG = ctx.createLinearGradient(lx - 32, -150, lx + 32, -2);
          legG.addColorStop(0, flash ? '#ffffff' : lg.top);
          legG.addColorStop(0.55, flash ? '#e8fbff' : lg.mid);
          legG.addColorStop(1, lg.dk);
          ctx.fillStyle = legG;
          ctx.strokeStyle = INK;
          ctx.lineWidth = 5.5;
          // Sculpted athletic leg with heel fur tuft!
          ctx.beginPath();
          ctx.moveTo(lx - 30, -150);
          ctx.quadraticCurveTo(lx - 36, -92, lx - 24, -18);
          ctx.lineTo(lx - 42, -2);
          ctx.lineTo(lx + 24, -2);
          ctx.lineTo(lx + 28, -56);
          ctx.lineTo(lx + 40, -68); // sharp ankle fur tuft
          ctx.lineTo(lx + 24, -84);
          ctx.quadraticCurveTo(lx + 36, -118, lx + 28, -150);
          ctx.closePath();
          ctx.fill(); ctx.stroke();

          // PART 4 (parts >= 2): Faceted Razor Diamond-Ice Claws & Ankle Ice Guards!
          if (wParts >= 2) {
            this._drawFacetedCrystal(ctx, [[lx - 24, -20], [lx - 52, -2], [lx - 14, -2]], '#9eeeff', '#ffffff', '#0284c7', '#ffffff');
            this._drawFacetedCrystal(ctx, [[lx - 10, -14], [lx - 32, -2], [lx + 2, -2]], '#7ee8ff', '#ffffff', '#0369a1', '#ffffff');
          }
        }

        // 2. Sculpted Athletic Frost-Wolf Torso with 3D Fur Gradient & Ice-Blue Rib Shading!
        const bodyGrad = ctx.createLinearGradient(14, -276, 14, -92);
        bodyGrad.addColorStop(0, flash ? '#ffffff' : '#d6f7ff');
        bodyGrad.addColorStop(0.38, flash ? '#f0fdff' : '#66c8f5');
        bodyGrad.addColorStop(0.78, '#2378b5');
        bodyGrad.addColorStop(1, '#103c66');
        ctx.fillStyle = bodyGrad;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(-116, -225);
        ctx.bezierCurveTo(-55, -285, 85, -276, 152, -214);
        ctx.bezierCurveTo(174, -172, 152, -114, 102, -104);
        ctx.quadraticCurveTo(15, -94, -86, -112);
        ctx.bezierCurveTo(-144, -135, -150, -186, -116, -225);
        ctx.closePath();
        ctx.fill(); ctx.stroke();

        // Crisp white icy fur ridge streaks along flanks
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(-20, -238); ctx.quadraticCurveTo(42, -242, 92, -222);
        ctx.moveTo(-10, -156); ctx.quadraticCurveTo(45, -142, 98, -158);
        ctx.stroke();

        // Exposed glowing glacier heart fissure when Part 4 breaks!
        if (wParts < 2) {
          this._drawBrokenPartSocket(ctx, -6, -180, 38, 'ice', t);
        }

        // PART 3 (parts >= 3): Layered Spiky Snow-White Arctic Mane Ruff!
        if (wParts >= 3) {
          const ruffG = ctx.createLinearGradient(-130, -250, -20, -115);
          ruffG.addColorStop(0, '#ffffff');
          ruffG.addColorStop(0.65, '#c7f4ff');
          ruffG.addColorStop(1, '#58b8e8');
          ctx.fillStyle = ruffG;
          ctx.strokeStyle = INK;
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.moveTo(-136, -228);
          ctx.lineTo(-152, -190);
          ctx.lineTo(-126, -178);
          ctx.lineTo(-144, -138);
          ctx.lineTo(-102, -134);
          ctx.lineTo(-98, -104);
          ctx.lineTo(-62, -124);
          ctx.lineTo(-32, -112);
          ctx.lineTo(-38, -148);
          ctx.lineTo(-8, -172);
          ctx.lineTo(-32, -214);
          ctx.lineTo(-68, -254);
          ctx.closePath();
          ctx.fill(); ctx.stroke();
        } else {
          this._drawBrokenPartSocket(ctx, -78, -190, 26, 'ice', t);
        }

        // PART 2 (parts >= 4): Multi-Faceted Translucent Diamond-Ice Spine Crystal Cluster!
        if (wParts >= 4) {
          for (const [sx, sy, sw, sh, rot] of [
            [-78, -254, 24, 82, -0.42],
            [-28, -270, 28, 98, -0.18],
            [28, -262, 26, 86, 0.12],
            [84, -244, 22, 68, 0.36]
          ]) {
            ctx.save();
            ctx.translate(sx, sy);
            ctx.rotate(rot);
            this._drawFacetedCrystal(ctx, [[-sw, 22], [0, -sh], [sw, 22]], '#7ee8ff', '#ffffff', '#0284c7', '#e0fbff');
            ctx.restore();
          }
        } else {
          this._drawBrokenPartSocket(ctx, 8, -262, 28, 'ice', t);
        }

        // 3. Sculpted Fierce Dire-Wolf Head with Furred Cheeks, Sharp Snout & Glowing Electric-Cyan Eye!
        const hGrad = ctx.createRadialGradient(-152, -262, 12, -132, -242, 84);
        hGrad.addColorStop(0, flash ? '#ffffff' : '#e6fbff');
        hGrad.addColorStop(0.5, flash ? '#e6fbff' : '#7ad6fc');
        hGrad.addColorStop(1, '#1d69a3');
        ctx.fillStyle = hGrad;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 5.5;
        ctx.beginPath();
        ctx.moveTo(-208, -252);
        ctx.lineTo(-162, -296);
        ctx.lineTo(-92, -294);
        ctx.lineTo(-62, -254);
        ctx.lineTo(-78, -214);
        ctx.lineTo(-56, -200); // fierce cheek fur spike
        ctx.lineTo(-110, -186);
        ctx.lineTo(-195, -205);
        ctx.closePath();
        ctx.fill(); ctx.stroke();

        // Pointed Frost Ears with Inner Ice Rim (part of Part 3!)
        if (wParts >= 3) {
          for (const [ex, ey] of [[-114, -286], [-80, -280]]) {
            this._drawFacetedCrystal(ctx, [[ex - 20, ey + 14], [ex + 10, ey - 60], [ex + 24, ey + 16]], '#4ba6d9', '#b8f2ff', '#164e7a', '#ffffff');
          }
        }

        // Sculpted Upper Snout & Frost Nose Bridge
        const snGrad = ctx.createLinearGradient(-242, -262, -142, -216);
        snGrad.addColorStop(0, '#ffffff');
        snGrad.addColorStop(0.65, '#b8f2ff');
        snGrad.addColorStop(1, '#4ba6d9');
        ctx.fillStyle = snGrad;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(-244, -238);
        ctx.lineTo(-226, -262);
        ctx.lineTo(-142, -260);
        ctx.lineTo(-142, -222);
        ctx.lineTo(-238, -218);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
        // Dark glistening wolf nose
        ctx.fillStyle = '#0e1d33';
        ctx.beginPath(); ctx.ellipse(-238, -242, 11, 8, -0.2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#7ee8ff';
        ctx.beginPath(); ctx.arc(-241, -244, 3.5, 0, Math.PI * 2); ctx.fill();

        // Hinged Snarling Lower Jaw + Razor Ice Fangs!
        const wJaw = 28 + (en.charge || 0) * 20;
        ctx.fillStyle = '#0d1b30';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 4.5;
        roundRect(ctx, -234, -220, 90, wJaw, 10);
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.lineWidth = 2.2;
        for (let k = 0; k < 4; k++) {
          const fx = -226 + k * 19;
          ctx.beginPath(); ctx.moveTo(fx, -220); ctx.lineTo(fx + 6, -198); ctx.lineTo(fx + 12, -220); ctx.closePath(); ctx.fill(); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(fx + 3, -220 + wJaw); ctx.lineTo(fx + 8, -234 + wJaw); ctx.lineTo(fx + 13, -220 + wJaw); ctx.closePath(); ctx.fill(); ctx.stroke();
        }

        // Fierce Glowing Electric-Cyan Wolf Eye with Frost Trail Flare!
        const eGlow = ctx.createRadialGradient(-154, -254, 2, -154, -254, 28);
        eGlow.addColorStop(0, '#ffffff');
        eGlow.addColorStop(0.45, 'rgba(0, 229, 255, 0.8)');
        eGlow.addColorStop(1, 'rgba(0, 180, 255, 0)');
        ctx.fillStyle = eGlow;
        ctx.beginPath(); ctx.arc(-154, -254, 28, 0, Math.PI * 2); ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#0369a1';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-174, -264); ctx.lineTo(-132, -252); ctx.lineTo(-162, -242); ctx.closePath();
        ctx.fill(); ctx.stroke();
        // Glowing icy energy trail streaming back from eye!
        ctx.strokeStyle = '#7ee8ff';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(-134, -254); ctx.quadraticCurveTo(-108, -266, -86, -258);
        ctx.stroke();

        if ((en.charge || 0) > 0.08) {
          const cr = 18 + en.charge * 46;
          const cg = ctx.createRadialGradient(-226, -212, 4, -226, -212, cr);
          cg.addColorStop(0, '#ffffff');
          cg.addColorStop(0.5, '#7ee8ff');
          cg.addColorStop(1, 'rgba(0, 180, 255, 0)');
          ctx.fillStyle = cg;
          ctx.beginPath();
          ctx.arc(-226, -212, cr, 0, Math.PI * 2);
          ctx.fill();
        }

        if ((en.webStacks || 0) > 0) {
          this._drawTrexProgressiveWebs(ctx, en, 440, 355, t);
        }

        ctx.restore();
      } else if (en.type === 'red_dragon') {
        // =====================================================
        // 🐉 DRAGÃO VERMELHO VOADOR KAIJU (High-Detail Painted Comic Flying Wyvern!)
        // =====================================================
        const isWebLocked = (en.webLockTimer || 0) > 0;
        const flap = isWebLocked ? 0.2 : Math.sin(t * 7.2 + en.id);
        const flipX = (en.dir || -1) === -1 ? 1 : -1;

        ctx.translate(cx, bottomY);
        ctx.save();
        const dParts = typeof en.partsLeft === 'number' ? en.partsLeft : 5;
        const dBreakShake = (en.partBreakAnim || 0) > 0 ? (Math.random() - 0.5) * 16 : 0;
        const shakeX = dBreakShake || (flash ? (Math.random() - 0.5) * 10 : (isWebLocked ? Math.sin(t * 36) * 2.4 : 0));
        ctx.translate(shakeX, 0);
        ctx.scale(flipX * (flash ? 1.03 : 1), flash ? 0.97 : 1);

        // Fiery Red-Gold Aerial Aura behind Dragon
        const dAura = ctx.createRadialGradient(0, -175, 22, 0, -175, 265);
        dAura.addColorStop(0, en.charge > 0 ? 'rgba(255, 160, 30, 0.52)' : 'rgba(255, 65, 20, 0.36)');
        dAura.addColorStop(0.65, 'rgba(180, 15, 20, 0.14)');
        dAura.addColorStop(1, 'rgba(255, 40, 0, 0)');
        ctx.fillStyle = dAura;
        ctx.beginPath();
        ctx.arc(0, -175, 265, 0, Math.PI * 2);
        ctx.fill();

        // Helper for Detailed Articulated Bat-Dragon Wing (Arm Bones + Wing-Thumb Claw + Backlit Glowing Membrane!)
        const drawDragonWing = (ox, oy, wy, isFront) => {
          const tip1X = ox + (isFront ? 90 : 124);
          const tip1Y = wy - (isFront ? 116 : 98);
          const tip2X = ox + (isFront ? 236 : 254);
          const tip2Y = wy - (isFront ? 42 : 26);
          const tip3X = ox + (isFront ? 174 : 194);
          const tip3Y = wy + (isFront ? 38 : 48);
          const tip4X = ox + (isFront ? 118 : 138);
          const tip4Y = wy + (isFront ? 84 : 84);

          // Translucent Backlit Fiery Membrane Gradient!
          const mGrad = ctx.createLinearGradient(ox, oy, tip2X, tip4Y);
          if (isFront) {
            mGrad.addColorStop(0, '#780814');
            mGrad.addColorStop(0.45, '#d61426');
            mGrad.addColorStop(0.82, '#ff6a00');
            mGrad.addColorStop(1, '#ffd229');
          } else {
            mGrad.addColorStop(0, '#42050c');
            mGrad.addColorStop(0.55, '#8f0b1a');
            mGrad.addColorStop(1, '#d63b14');
          }
          ctx.fillStyle = mGrad;
          ctx.strokeStyle = INK;
          ctx.lineWidth = 5.5;
          ctx.beginPath();
          ctx.moveTo(ox, oy);
          ctx.lineTo(tip1X, tip1Y);
          ctx.lineTo(tip2X, tip2Y);
          ctx.quadraticCurveTo((tip2X + tip3X) * 0.5 - 12, (tip2Y + tip3Y) * 0.5 - 10, tip3X, tip3Y);
          ctx.quadraticCurveTo((tip3X + tip4X) * 0.5 - 14, (tip3Y + tip4Y) * 0.5 - 12, tip4X, tip4Y);
          ctx.quadraticCurveTo(ox + 68, wy + 24, ox + 18, oy + 48);
          ctx.closePath();
          ctx.fill(); ctx.stroke();

          // Leathery Wing-Finger Bones radiating from wing elbow!
          ctx.strokeStyle = isFront ? '#5a0710' : '#300409';
          ctx.lineWidth = isFront ? 9 : 7;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(ox, oy); ctx.lineTo(tip1X, tip1Y); ctx.lineTo(tip2X, tip2Y);
          ctx.moveTo(tip1X, tip1Y); ctx.lineTo(tip3X, tip3Y);
          ctx.moveTo(tip1X, tip1Y); ctx.lineTo(tip4X, tip4Y);
          ctx.stroke();

          ctx.strokeStyle = isFront ? '#ff9e2c' : '#c82028';
          ctx.lineWidth = isFront ? 3.2 : 2.2;
          ctx.stroke();

          // Sharp Ivory Wing-Thumb Claw perched at the apex joint!
          ctx.fillStyle = '#fff3cf';
          ctx.strokeStyle = INK;
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.moveTo(tip1X - 10, tip1Y + 4);
          ctx.lineTo(tip1X - 24, tip1Y - 28);
          ctx.lineTo(tip1X + 12, tip1Y - 4);
          ctx.closePath();
          ctx.fill(); ctx.stroke();
        };

        // PART 4 (parts >= 2): HUGE Back Articulated Bat-Dragon Wing!
        if (dParts >= 2) {
          drawDragonWing(12, -196, -225 + flap * 95, false);
        } else {
          this._drawBrokenPartSocket(ctx, 30, -194, 30, 'fire', t);
        }

        // PART 1 (parts >= 5): Tapered Scaled Dragon Tail + Dorsal Spikes + Beveled Golden Spearhead!
        if (dParts >= 5) {
          const tailSway = isWebLocked ? 0 : Math.sin(t * 5 + en.id) * 22;
          this._drawTaperedTentacle(
            ctx,
            92, -142,
            188, -110 + tailSway,
            268, -166 - tailSway,
            24, 8,
            flash ? '#ffffff' : '#c81022',
            '#ff5252',
            '#5e0610',
            '#ffd229'
          );
          // Gleaming Beveled Golden Tail Spearhead!
          const tx = 262;
          const ty = -164 - tailSway;
          this._drawFacetedCrystal(ctx, [[tx - 14, ty - 22], [tx + 46, ty - 12], [tx - 6, ty + 18]], '#ffd229', '#ffffff', '#b86e00', '#ffffff');
        } else {
          this._drawBrokenPartSocket(ctx, 118, -144, 26, 'fire', t);
        }

        // PART 3 (parts >= 3): Sculpted Muscular Dangling Dragon Talons with Ivory Claws!
        if (dParts >= 3) {
          for (const [cxp, cyp] of [[-58, -68], [48, -64]]) {
            const clG = ctx.createLinearGradient(cxp - 22, cyp - 46, cxp + 22, cyp + 20);
            clG.addColorStop(0, '#e6192e');
            clG.addColorStop(0.65, '#8e0b1a');
            clG.addColorStop(1, '#3d040b');
            ctx.fillStyle = clG;
            ctx.strokeStyle = INK;
            ctx.lineWidth = 4.8;
            ctx.beginPath();
            ctx.moveTo(cxp - 22, cyp - 46);
            ctx.quadraticCurveTo(cxp - 28, cyp - 8, cxp - 16, cyp + 16);
            ctx.lineTo(cxp + 20, cyp + 16);
            ctx.quadraticCurveTo(cxp + 26, cyp - 14, cxp + 18, cyp - 46);
            ctx.closePath();
            ctx.fill(); ctx.stroke();
            // 3 Curved Ivory Talons
            ctx.fillStyle = '#fff3cf';
            ctx.lineWidth = 3;
            for (const tx of [-14, 0, 14]) {
              ctx.beginPath();
              ctx.moveTo(cxp + tx - 5, cyp + 12);
              ctx.lineTo(cxp + tx - 12, cyp + 34);
              ctx.lineTo(cxp + tx + 5, cyp + 12);
              ctx.closePath();
              ctx.fill(); ctx.stroke();
            }
          }
        }

        // 1. Massive Layered-Scale Crimson Dragon Torso + Golden Dorsal Spines + Ribbed Gold Belly Armor!
        const torsoG = ctx.createRadialGradient(-22, -182, 16, 8, -155, 140);
        torsoG.addColorStop(0, flash ? '#ffffff' : '#ff4757');
        torsoG.addColorStop(0.42, flash ? '#ffe0e0' : '#d61426');
        torsoG.addColorStop(0.82, '#780814');
        torsoG.addColorStop(1, '#38040a');
        ctx.fillStyle = torsoG;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.ellipse(8, -155, 134, 78, -0.14, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();

        // Overlapping Crimson Dragon Scale Crescent Pattern on Flank!
        ctx.strokeStyle = 'rgba(255, 195, 110, 0.32)';
        ctx.lineWidth = 2.8;
        for (let row = 0; row < 3; row++) {
          for (let col = 0; col < 5; col++) {
            const sx = -58 + col * 32 + (row % 2) * 14;
            const sy = -194 + row * 22;
            ctx.beginPath();
            ctx.arc(sx, sy, 12, 0.2, Math.PI - 0.2);
            ctx.stroke();
          }
        }

        // Segmented Metallic Golden Belly Armor Plates (Part 3 rips belly scales!)
        if (dParts >= 3) {
          const belG = ctx.createLinearGradient(-86, -138, 76, -98);
          belG.addColorStop(0, '#fff29c');
          belG.addColorStop(0.45, '#ffd229');
          belG.addColorStop(1, '#b86e00');
          ctx.fillStyle = belG;
          ctx.strokeStyle = INK;
          ctx.lineWidth = 4.5;
          ctx.beginPath();
          ctx.ellipse(-6, -120, 94, 34, -0.12, 0, Math.PI * 2);
          ctx.fill(); ctx.stroke();
          // Ribbed armor plate dividers
          ctx.strokeStyle = '#7a4500';
          ctx.lineWidth = 3.2;
          for (let bx = -72; bx <= 56; bx += 26) {
            ctx.beginPath();
            ctx.moveTo(bx, -148 - bx * 0.1);
            ctx.quadraticCurveTo(bx - 6, -120 - bx * 0.1, bx + 4, -92 - bx * 0.1);
            ctx.stroke();
          }
        } else {
          this._drawBrokenPartSocket(ctx, -6, -124, 34, 'fire', t);
        }

        // HUGE Front Crimson-and-Gold Articulated Flapping Dragon Wing!
        drawDragonWing(-18, -192, -235 + flap * 115, true);

        // 2. Sculpted Muscular Scaled Dragon Neck with Golden Spine Crest!
        const neckG = ctx.createLinearGradient(-170, -255, -72, -165);
        neckG.addColorStop(0, flash ? '#ffffff' : '#ff384b');
        neckG.addColorStop(0.55, '#c81022');
        neckG.addColorStop(1, '#660610');
        ctx.strokeStyle = INK;
        ctx.lineWidth = 66;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-78, -172);
        ctx.quadraticCurveTo(-132, -232, -168, -242);
        ctx.stroke();
        ctx.strokeStyle = neckG;
        ctx.lineWidth = 52;
        ctx.stroke();

        // Golden neck throat plates
        ctx.strokeStyle = '#ffd229';
        ctx.lineWidth = 5;
        for (const [nx, ny] of [[-96, -172], [-118, -192], [-142, -212]]) {
          ctx.beginPath(); ctx.moveTo(nx - 14, ny + 6); ctx.lineTo(nx + 12, ny + 18); ctx.stroke();
        }

        // PART 2 (parts >= 4): Curved Ribbed Obsidian-and-Gold Dragon Horns!
        if (dParts >= 4) {
          for (const [hx, hy, rot, sc] of [[-140, -276, 0.38, 1.05], [-112, -270, 0.58, 0.92]]) {
            ctx.save();
            ctx.translate(hx, hy);
            ctx.rotate(rot);
            ctx.scale(sc, sc);
            this._drawFacetedCrystal(ctx, [[-15, 16], [14, -70], [22, 16]], '#242230', '#5a5670', '#0c0b12', '#ffd229');
            ctx.restore();
          }
        } else {
          this._drawBrokenPartSocket(ctx, -132, -276, 20, 'fire', t);
        }

        // 3. Fierce Sculpted Horned Dragon Skull, Cheek Frills, Fiery Nostrils & Slitted Golden Eye!
        const skullG = ctx.createLinearGradient(-268, -286, -134, -220);
        skullG.addColorStop(0, flash ? '#ffffff' : '#ff4757');
        skullG.addColorStop(0.5, '#d61426');
        skullG.addColorStop(1, '#6e0712');
        ctx.fillStyle = skullG;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 5.5;
        ctx.beginPath();
        ctx.moveTo(-270, -242);
        ctx.lineTo(-252, -276);
        ctx.lineTo(-196, -286);
        ctx.lineTo(-136, -276);
        ctx.lineTo(-124, -238);
        ctx.lineTo(-148, -222);
        ctx.lineTo(-264, -222);
        ctx.closePath();
        ctx.fill(); ctx.stroke();

        // Swept crimson-gold cheek spike frills
        ctx.fillStyle = '#ffd229';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3.5;
        for (const [cx0, cy0] of [[-144, -252], [-136, -234]]) {
          ctx.beginPath(); ctx.moveTo(cx0, cy0 - 8); ctx.lineTo(cx0 + 34, cy0 - 16); ctx.lineTo(cx0 + 6, cy0 + 8); ctx.closePath();
          ctx.fill(); ctx.stroke();
        }
        // Glowing fiery dragon nostril
        ctx.fillStyle = '#ffd229';
        ctx.beginPath(); ctx.ellipse(-248, -252, 7, 4.5, -0.3, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

        // Hinged Lower Jaw + Incandescent Throat + Double Row Curved Ivory Fangs!
        const dJaw = 30 + (en.charge || 0) * 20;
        const thG = ctx.createRadialGradient(-230, -218, 4, -230, -218, 62);
        thG.addColorStop(0, '#ffd229');
        thG.addColorStop(0.45, '#ff4d00');
        thG.addColorStop(1, '#26050a');
        ctx.fillStyle = thG;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 4.8;
        roundRect(ctx, -260, -226, 108, dJaw, 10);
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#fff9e6';
        ctx.lineWidth = 2.4;
        for (let k = 0; k < 4; k++) {
          const fx = -250 + k * 22;
          ctx.beginPath(); ctx.moveTo(fx, -226); ctx.lineTo(fx + 7, -202); ctx.lineTo(fx + 14, -226); ctx.closePath(); ctx.fill(); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(fx + 3, -226 + dJaw); ctx.lineTo(fx + 9, -242 + dJaw); ctx.lineTo(fx + 15, -226 + dJaw); ctx.closePath(); ctx.fill(); ctx.stroke();
        }

        // Blazing Slitted Golden Dragon Eye with Fiery Brow Ridge Glow!
        const deGlow = ctx.createRadialGradient(-182, -258, 2, -182, -258, 26);
        deGlow.addColorStop(0, '#ffffff');
        deGlow.addColorStop(0.45, 'rgba(255, 210, 41, 0.85)');
        deGlow.addColorStop(1, 'rgba(255, 90, 0, 0)');
        ctx.fillStyle = deGlow;
        ctx.beginPath(); ctx.arc(-182, -258, 26, 0, Math.PI * 2); ctx.fill();

        ctx.fillStyle = '#ffd229';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(-204, -268); ctx.lineTo(-154, -256); ctx.lineTo(-190, -242); ctx.closePath();
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#12080a';
        ctx.beginPath(); ctx.ellipse(-182, -256, 4.2, 9.5, 0, 0, Math.PI * 2); ctx.fill();

        // Blazing Fire Charge inside Dragon Jaws!
        if ((en.charge || 0) > 0.08 && !isWebLocked) {
          const fr = 22 + en.charge * 52;
          const fg = ctx.createRadialGradient(-252, -216, 5, -252, -216, fr);
          fg.addColorStop(0, '#ffffff');
          fg.addColorStop(0.4, '#ffd229');
          fg.addColorStop(0.75, '#ff4d00');
          fg.addColorStop(1, 'rgba(255, 50, 0, 0)');
          ctx.fillStyle = fg;
          ctx.beginPath();
          ctx.arc(-252, -216, fr, 0, Math.PI * 2);
          ctx.fill();
        }

        if ((en.webStacks || 0) > 0) {
          this._drawTrexProgressiveWebs(ctx, en, 450, 340, t);
        }

        ctx.restore();
      } else if (en.type === 'ice_queen') {
        // =====================================================
        // 👑❄️ ICE QUEEN KAIJU (High-Detail Regal Comic-Book Frost Empress!)
        // =====================================================
        const isWebLocked = (en.webLockTimer || 0) > 0;
        const hover = isWebLocked ? 0 : Math.sin(t * 2.6 + en.id) * 14;
        const flipX = (en.dir || -1) === -1 ? 1 : -1;

        ctx.translate(cx, bottomY);

        // Swirling Blizzard Frost Vortex & Floating Ice Crystal Shards under Her Gown!
        const vGrad = ctx.createRadialGradient(0, -14, 15, 0, -14, 210);
        vGrad.addColorStop(0, 'rgba(235, 253, 255, 0.8)');
        vGrad.addColorStop(0.55, 'rgba(33, 212, 253, 0.38)');
        vGrad.addColorStop(1, 'rgba(33, 212, 253, 0)');
        ctx.fillStyle = vGrad;
        ctx.beginPath();
        ctx.ellipse(0, -8, 210, 40, 0, 0, Math.PI * 2);
        ctx.fill();

        // Ambient ethereal aurora glow behind Empress
        const qAura = ctx.createRadialGradient(0, -250 + hover, 24, 0, -250 + hover, 250);
        qAura.addColorStop(0, en.charge > 0 ? 'rgba(180, 252, 255, 0.52)' : 'rgba(56, 189, 248, 0.24)');
        qAura.addColorStop(1, 'rgba(56, 189, 248, 0)');
        ctx.fillStyle = qAura;
        ctx.beginPath(); ctx.arc(0, -250 + hover, 250, 0, Math.PI * 2); ctx.fill();

        ctx.save();
        const qParts = typeof en.partsLeft === 'number' ? en.partsLeft : 5;
        const qBreakShake = (en.partBreakAnim || 0) > 0 ? (Math.random() - 0.5) * 16 : 0;
        const shakeX = qBreakShake || (flash ? (Math.random() - 0.5) * 10 : (isWebLocked ? Math.sin(t * 36) * 2.4 : 0));
        ctx.translate(shakeX, hover);
        ctx.scale(flipX * (flash ? 1.03 : 1), flash ? 0.97 : 1);

        // PART 1 (parts >= 5): Flowing Multi-Layered Sapphire Aurora Glacier Cloak with Frosted Rim!
        if (qParts >= 5) {
          const clkSway = isWebLocked ? 0 : Math.sin(t * 3.4 + en.id) * 14;
          const cGrad = ctx.createLinearGradient(-45, -295, 145, -15);
          cGrad.addColorStop(0, '#073b66');
          cGrad.addColorStop(0.5, '#0e69a8');
          cGrad.addColorStop(0.88, '#38bdf8');
          cGrad.addColorStop(1, '#c7f9ff');
          ctx.fillStyle = cGrad;
          ctx.strokeStyle = INK;
          ctx.lineWidth = 5.5;
          ctx.beginPath();
          ctx.moveTo(-48, -296);
          ctx.quadraticCurveTo(55, -260, 146 + clkSway, -32);
          ctx.lineTo(94 + clkSway * 0.8, -12);
          ctx.lineTo(62 + clkSway * 0.6, -40);
          ctx.lineTo(18 + clkSway * 0.4, -14);
          ctx.lineTo(-126, -20);
          ctx.closePath();
          ctx.fill(); ctx.stroke();
          // Shimmering aurora folds inside cloak
          ctx.strokeStyle = 'rgba(200, 250, 255, 0.35)';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(22, -262); ctx.quadraticCurveTo(72, -155, 112 + clkSway * 0.7, -34);
          ctx.moveTo(4, -252); ctx.quadraticCurveTo(42, -142, 62 + clkSway * 0.5, -36);
          ctx.stroke();
        } else {
          this._drawBrokenPartSocket(ctx, 56, -245, 22, 'ice', t);
        }

        // 1. Sculpted Hourglass Crystalline Ice-Armor Corset & Layered Faceted Icicle-Prism Gown!
        const gownGrad = ctx.createLinearGradient(-85, -305, 95, -16);
        gownGrad.addColorStop(0, flash ? '#ffffff' : '#e0fbff');
        gownGrad.addColorStop(0.32, flash ? '#ffffff' : '#7ee8ff');
        gownGrad.addColorStop(0.7, '#0ea5e9');
        gownGrad.addColorStop(1, '#07467a');
        ctx.fillStyle = gownGrad;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 5.5;
        ctx.beginPath();
        ctx.moveTo(-48, -290);
        ctx.lineTo(48, -290);
        ctx.quadraticCurveTo(32, -225, 38, -202); // sculpted royal waist!
        ctx.lineTo(112, -22);
        ctx.lineTo(74, -48);
        ctx.lineTo(44, -12);
        ctx.lineTo(6, -42);
        ctx.lineTo(-28, -10);
        ctx.lineTo(-68, -46);
        ctx.lineTo(-112, -24);
        ctx.lineTo(-38, -202);
        ctx.quadraticCurveTo(-32, -225, -48, -290);
        ctx.closePath();
        ctx.fill(); ctx.stroke();

        // Faceted Translucent Glacier Panels & Specular Frost Streaks on Gown!
        ctx.fillStyle = 'rgba(255, 255, 255, 0.36)';
        ctx.beginPath();
        ctx.moveTo(-34, -202); ctx.lineTo(-4, -202); ctx.lineTo(-54, -36); ctx.lineTo(-96, -28); ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(8, -202); ctx.lineTo(34, -202); ctx.lineTo(70, -48); ctx.lineTo(36, -20); ctx.closePath();
        ctx.fill();
        // Faceted corset armor chevrons & Glowing Diamond Frost-Heart Chest Brooch!
        ctx.strokeStyle = '#07467a';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(-40, -264); ctx.lineTo(0, -238); ctx.lineTo(40, -264);
        ctx.moveTo(-34, -232); ctx.lineTo(0, -206); ctx.lineTo(34, -232);
        ctx.stroke();
        this._drawFacetedCrystal(ctx, [[0, -282], [18, -260], [0, -238], [-18, -260]], '#7ee8ff', '#ffffff', '#0284c7', '#ffffff');

        // Sculpted High Ice-Collar Framing Her Neck!
        this._drawFacetedCrystal(ctx, [[-44, -290], [-56, -342], [-18, -292]], '#b5f3ff', '#ffffff', '#0284c7', '#ffffff');
        this._drawFacetedCrystal(ctx, [[18, -292], [56, -342], [44, -290]], '#b5f3ff', '#ffffff', '#0284c7', '#ffffff');

        // PART 2 (parts >= 4): Multi-Faceted Razor Glacier Shoulder Pauldrons!
        if (qParts >= 4) {
          this._drawFacetedCrystal(ctx, [[-42, -278], [-116, -328], [-80, -248]], '#b5f3ff', '#ffffff', '#0284c7', '#ffffff');
          this._drawFacetedCrystal(ctx, [[42, -278], [116, -328], [80, -248]], '#b5f3ff', '#ffffff', '#0284c7', '#ffffff');
        } else {
          this._drawBrokenPartSocket(ctx, -56, -284, 18, 'ice', t);
          this._drawBrokenPartSocket(ctx, 56, -284, 18, 'ice', t);
        }

        // 2. Sculpted Regal Comic-Book Frost Empress Head, Chiseled Chin, Cat-Eyes & Flowing Aurora Hair!
        // Back cascading ribbon hair layer
        const hSway = isWebLocked ? 0 : Math.sin(t * 3.8 + en.id) * 8;
        const hairBackG = ctx.createLinearGradient(-20, -395, 102, -265);
        hairBackG.addColorStop(0, '#e0fbff');
        hairBackG.addColorStop(0.5, '#7ee8ff');
        hairBackG.addColorStop(1, '#0284c7');
        ctx.fillStyle = hairBackG;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 4.8;
        ctx.beginPath();
        ctx.moveTo(-26, -388);
        ctx.bezierCurveTo(54, -408, 108, -352, 98 + hSway, -258);
        ctx.lineTo(66 + hSway * 0.7, -284);
        ctx.lineTo(54 + hSway * 0.5, -246);
        ctx.quadraticCurveTo(22, -286, 18, -335);
        ctx.closePath();
        ctx.fill(); ctx.stroke();

        // Sculpted Regal Aristocratic Face (Chiseled Jawline & Cheekbones — NO plain circle!)
        const faceG = ctx.createRadialGradient(-18, -352, 6, -6, -342, 56);
        faceG.addColorStop(0, flash ? '#ffffff' : '#f2fdff');
        faceG.addColorStop(0.65, '#c7f2ff');
        faceG.addColorStop(1, '#6ecbf5');
        ctx.fillStyle = faceG;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 4.8;
        ctx.beginPath();
        ctx.moveTo(-46, -358);
        ctx.quadraticCurveTo(-44, -394, -4, -394);
        ctx.quadraticCurveTo(36, -392, 38, -352);
        ctx.quadraticCurveTo(34, -314, -8, -296); // graceful sculpted chin!
        ctx.quadraticCurveTo(-44, -314, -46, -358);
        ctx.closePath();
        ctx.fill(); ctx.stroke();

        // Flowing side-swept icy bangs across forehead!
        ctx.fillStyle = '#a8f0ff';
        ctx.beginPath();
        ctx.moveTo(-44, -366);
        ctx.quadraticCurveTo(-10, -398, 36, -374);
        ctx.quadraticCurveTo(4, -364, -12, -352);
        ctx.quadraticCurveTo(-24, -366, -44, -366);
        ctx.closePath();
        ctx.fill(); ctx.stroke();

        // PART 3 (parts >= 3): Multi-Faceted Diamond-Ice Royal Tiara Crown!
        if (qParts >= 3) {
          this._drawFacetedCrystal(ctx, [[-48, -376], [-44, -432], [-18, -382]], '#c7f9ff', '#ffffff', '#0284c7', '#ffffff');
          this._drawFacetedCrystal(ctx, [[16, -382], [40, -430], [44, -376]], '#c7f9ff', '#ffffff', '#0284c7', '#ffffff');
          this._drawFacetedCrystal(ctx, [[-26, -376], [-4, -456], [20, -376]], '#e0fbff', '#ffffff', '#0369a1', '#ffffff');
          // Central sapphire diamond gem in crown base
          this._drawFacetedCrystal(ctx, [[-4, -408], [8, -392], [-4, -378], [-16, -392]], '#00e5ff', '#ffffff', '#07467a', '#ffffff');
        } else {
          this._drawBrokenPartSocket(ctx, -6, -394, 20, 'ice', t);
        }

        // Fierce Winged Regal Cat-Eyes with Glowing Electric-Cyan Irises & Star Glints!
        ctx.strokeStyle = '#0c2440';
        ctx.lineWidth = 4;
        // Arched imperial eyebrows
        ctx.beginPath();
        ctx.moveTo(-40, -358); ctx.quadraticCurveTo(-28, -366, -15, -356);
        ctx.moveTo(-2, -356); ctx.quadraticCurveTo(12, -366, 24, -358);
        ctx.stroke();

        for (const [ex, flipE] of [[-28, -1], [10, 1]]) {
          ctx.fillStyle = '#00e5ff';
          ctx.strokeStyle = INK;
          ctx.lineWidth = 3.2;
          ctx.beginPath();
          ctx.moveTo(ex - 13, -346);
          ctx.quadraticCurveTo(ex, -356, ex + 13, -346);
          ctx.quadraticCurveTo(ex, -338, ex - 13, -346);
          ctx.closePath();
          ctx.fill(); ctx.stroke();
          // Bright luminous white specular pupil glint!
          ctx.fillStyle = '#ffffff';
          ctx.beginPath(); ctx.arc(ex - 2, -347, 4, 0, Math.PI * 2); ctx.fill();
        }
        // Subtle sculpted nose & cool frosty villainess smirk!
        ctx.strokeStyle = '#3898d4';
        ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.moveTo(-12, -340); ctx.lineTo(-15, -330); ctx.stroke();
        ctx.strokeStyle = '#0284c7';
        ctx.fillStyle = '#38bdf8';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-22, -318);
        ctx.quadraticCurveTo(-11, -311, 2, -320);
        ctx.quadraticCurveTo(-10, -322, -22, -318);
        ctx.closePath();
        ctx.fill(); ctx.stroke();

        // 3. Sculpted Frosted-Armor Outstretched Arm & Icicle Gauntlet!
        ctx.lineCap = 'round';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 24;
        ctx.beginPath(); ctx.moveTo(-42, -268); ctx.lineTo(-116, -242); ctx.stroke();
        ctx.strokeStyle = '#b5f3ff';
        ctx.lineWidth = 14;
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(-46, -271); ctx.lineTo(-112, -246); ctx.stroke();

        // PART 4 (parts >= 2): ORNATE MULTI-FACETED CRYSTAL FROST SCEPTER & SPINNING SNOWFLAKE DIAMOND!
        if (qParts >= 2) {
          ctx.strokeStyle = INK;
          ctx.lineWidth = 15;
          ctx.beginPath(); ctx.moveTo(-112, -70); ctx.lineTo(-124, -342); ctx.stroke();
          const stG = ctx.createLinearGradient(-130, -342, -106, -70);
          stG.addColorStop(0, '#ffffff');
          stG.addColorStop(0.5, '#7ee8ff');
          stG.addColorStop(1, '#0284c7');
          ctx.strokeStyle = stG;
          ctx.lineWidth = 8;
          ctx.stroke();

          const orbX = -126;
          const orbY = -362;
          const orbR = 34 + (en.charge || 0) * 38;
          const og = ctx.createRadialGradient(orbX, orbY, 4, orbX, orbY, orbR * 1.75);
          og.addColorStop(0, '#ffffff');
          og.addColorStop(0.45, '#7ee8ff');
          og.addColorStop(1, 'rgba(0, 180, 255, 0)');
          ctx.fillStyle = og;
          ctx.beginPath(); ctx.arc(orbX, orbY, orbR * 1.75, 0, Math.PI * 2); ctx.fill();

          // Spinning 6-spoke frost halo behind scepter diamond!
          ctx.save();
          ctx.translate(orbX, orbY);
          ctx.rotate(t * 2.2);
          ctx.strokeStyle = '#e0fbff';
          ctx.lineWidth = 3.5;
          for (let k = 0; k < 3; k++) {
            const a = (Math.PI * k) / 3;
            ctx.beginPath();
            ctx.moveTo(Math.cos(a) * -44, Math.sin(a) * -44);
            ctx.lineTo(Math.cos(a) * 44, Math.sin(a) * 44);
            ctx.stroke();
          }
          ctx.restore();

          // Ornate Multi-Faceted Diamond Crystal Scepter Head!
          this._drawFacetedCrystal(ctx, [[orbX, orbY - 40], [orbX + 26, orbY], [orbX, orbY + 40], [orbX - 26, orbY]], '#7ee8ff', '#ffffff', '#0284c7', '#ffffff');
        } else {
          this._drawBrokenPartSocket(ctx, -120, -242, 32, 'ice', t);
        }

        if ((en.webStacks || 0) > 0) {
          this._drawTrexProgressiveWebs(ctx, en, 400, 420, t);
        }

        ctx.restore();
      } else if (en.type === 'lava_minion') {
        // =====================================================
        // 🔥 MINION DE LAVA (Fiery Magma Imp spat out by the Lava Kaiju!)
        // =====================================================
        const isWebbed = (en.webTimer || 0) > 0;
        const squish = isWebbed ? 0 : Math.sin(t * 14 + en.id) * 0.1;
        const flameWave = Math.sin(t * 22 + en.id) * 5;
        ctx.translate(cx, bottomY);

        // Fiery glow puddle under feet (or comet trail if flying out of the Lava Kaiju's mouth!)
        if (en.airborneSpawn) {
          const tailAng = Math.atan2(-(en.vy || 0), -(en.vx || 1));
          ctx.save();
          ctx.translate(0, -32);
          ctx.rotate(tailAng);
          const tg = ctx.createRadialGradient(0, 0, 6, 18, 0, 56);
          tg.addColorStop(0, 'rgba(255, 220, 70, 0.85)');
          tg.addColorStop(0.55, 'rgba(255, 85, 0, 0.65)');
          tg.addColorStop(1, 'rgba(255, 30, 0, 0)');
          ctx.fillStyle = tg;
          ctx.beginPath();
          ctx.ellipse(22, 0, 48, 22, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else {
          ctx.fillStyle = 'rgba(255, 80, 0, 0.42)';
          ctx.beginPath();
          ctx.ellipse(0, 2, 30, 7, 0, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.scale((en.dir || 1) * (1 + squish) * (flash ? 1.14 : 1), (1 - squish) * (flash ? 0.86 : 1));

        // Animated Multi-Layer Blazing Crown of Fire Flames on top of its head!
        ctx.fillStyle = '#d61426';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.moveTo(-20, -48);
        ctx.quadraticCurveTo(-28, -74, -12 + flameWave * 0.4, -88);
        ctx.quadraticCurveTo(-4, -66, 2 + flameWave * 0.7, -96);
        ctx.quadraticCurveTo(11, -68, 20 - flameWave * 0.4, -84);
        ctx.quadraticCurveTo(26, -62, 20, -48);
        ctx.closePath();
        ctx.fill(); ctx.stroke();

        ctx.fillStyle = '#ff6a00';
        ctx.beginPath();
        ctx.moveTo(-14, -50);
        ctx.quadraticCurveTo(-8, -72, 2 + flameWave * 0.5, -86);
        ctx.quadraticCurveTo(12, -68, 16, -50);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#fff280';
        ctx.beginPath();
        ctx.moveTo(-8, -52);
        ctx.quadraticCurveTo(-2, -66, 2 + flameWave * 0.3, -76);
        ctx.quadraticCurveTo(7, -64, 10, -52);
        ctx.closePath();
        ctx.fill();

        // Craggy Hopping Basalt Magma Feet
        const step = isWebbed ? 0 : Math.sin(t * 18 + en.id) * 6;
        ctx.fillStyle = '#2d1e24';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.6;
        roundRect(ctx, -18 - step * 0.5, -13, 15, 13, 5);
        ctx.fill(); ctx.stroke();
        roundRect(ctx, 5 + step * 0.5, -13, 15, 13, 5);
        ctx.fill(); ctx.stroke();

        // Craggy Volcanic Magma Imp Body with Glowing Lava Fissures & Beveled Basalt Crust!
        const mGrad = ctx.createRadialGradient(3, -36, 5, 0, -34, 34);
        mGrad.addColorStop(0, flash ? '#ffffff' : '#fff280');
        mGrad.addColorStop(0.38, flash ? '#ffffff' : '#ff6200');
        mGrad.addColorStop(0.78, flash ? '#ffffff' : '#b81018');
        mGrad.addColorStop(1, '#301116');
        ctx.fillStyle = mGrad;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(-26, -8);
        ctx.bezierCurveTo(-33, -36, -25, -60, 0, -61);
        ctx.bezierCurveTo(25, -60, 33, -36, 26, -8);
        ctx.quadraticCurveTo(0, -1, -26, -8);
        ctx.closePath();
        ctx.fill(); ctx.stroke();

        // Craggy Obsidian Crust Armor Plates + Glowing Lava Crack Veins!
        const crustG = ctx.createLinearGradient(-26, -46, 26, -12);
        crustG.addColorStop(0, '#4d3c44');
        crustG.addColorStop(1, '#1e151a');
        ctx.fillStyle = crustG;
        ctx.beginPath();
        ctx.moveTo(-26, -38); ctx.lineTo(-12, -46); ctx.lineTo(-14, -20); ctx.lineTo(-27, -18); ctx.closePath();
        ctx.fill(); ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(25, -36); ctx.lineTo(13, -30); ctx.lineTo(17, -12); ctx.lineTo(26, -16); ctx.closePath();
        ctx.fill(); ctx.stroke();
        // Little obsidian horned brow ridge
        ctx.beginPath();
        ctx.moveTo(-14, -52); ctx.lineTo(0, -45); ctx.lineTo(16, -52); ctx.lineTo(12, -59); ctx.lineTo(-10, -59); ctx.closePath();
        ctx.fill(); ctx.stroke();

        // Clawed Fiery Magma Fist
        ctx.fillStyle = '#ff6a00';
        ctx.beginPath(); ctx.arc(23, -28 + step * 0.4, 8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#fff280';
        ctx.beginPath(); ctx.arc(22, -30 + step * 0.4, 3.5, 0, Math.PI * 2); ctx.fill();

        // Fierce Incandescent White-Gold Eyes + Jagged Fiery Grin!
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.moveTo(-8, -45); ctx.lineTo(4, -40); ctx.lineTo(-6, -35); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(20, -45); ctx.lineTo(8, -40); ctx.lineTo(18, -35); ctx.closePath(); ctx.fill(); ctx.stroke();

        ctx.fillStyle = '#24090c';
        ctx.beginPath();
        ctx.moveTo(-6, -27); ctx.lineTo(2, -21); ctx.lineTo(8, -26); ctx.lineTo(15, -21); ctx.lineTo(20, -27);
        ctx.quadraticCurveTo(7, -12, -6, -27);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
      } else if (en.type === 'lava_kaiju') {
        // =====================================================
        // 🌋 MONSTRO DE LAVA KAIJU (High-Detail Craggy Volcanic Obsidian & Molten Magma Titan!)
        // =====================================================
        const isWebLocked = (en.webLockTimer || 0) > 0;
        const parts = typeof en.partsLeft === 'number' ? en.partsLeft : Math.max(1, Math.ceil((en.hp || 1) / 100));
        const stomp = (en.charge > 0 || isWebLocked) ? 0 : Math.sin(t * 3.0 + en.id);
        const bob = Math.abs(stomp) * 8;
        const armSwing = isWebLocked ? 0 : Math.sin(t * 3.6 + en.id) * 18;
        const jawOpen = isWebLocked ? 0 : (en.charge || 0) * 34;
        const flipX = (en.dir || -1) === -1 ? 1 : -1;
        const breakShake = (en.partBreakAnim || 0) > 0 ? (Math.random() - 0.5) * 18 : 0;

        ctx.translate(cx, bottomY);

        // Colossal dark shadow & glowing molten scorch halo on the avenue!
        ctx.fillStyle = 'rgba(8, 8, 16, 0.58)';
        ctx.beginPath();
        ctx.ellipse(0, 4, 220, 25, 0, 0, Math.PI * 2);
        ctx.fill();

        const lavaGlow = ctx.createRadialGradient(0, -235 - bob, 25, 0, -235 - bob, 295);
        const glowBoost = 0.32 + (5 - parts) * 0.07 + (en.charge || 0) * 0.18;
        lavaGlow.addColorStop(0, `rgba(255, 130, 20, ${Math.min(0.68, glowBoost)})`);
        lavaGlow.addColorStop(0.58, 'rgba(220, 30, 15, 0.2)');
        lavaGlow.addColorStop(1, 'rgba(255, 40, 0, 0)');
        ctx.fillStyle = lavaGlow;
        ctx.beginPath();
        ctx.arc(0, -235 - bob, 295, 0, Math.PI * 2);
        ctx.fill();

        ctx.save();
        const shakeX = breakShake || (flash ? (Math.random() - 0.5) * 12 : (isWebLocked ? Math.sin(t * 34) * 2.5 : 0));
        ctx.translate(shakeX, -bob);
        ctx.scale(flipX * (flash ? 1.03 : 1), flash ? 0.97 : 1);

        // Helper for craggy beveled basalt-obsidian rock slab with warm lava under-lighting!
        const drawObsidianRock = (pts, lightTop = false) => {
          let minY = Infinity, maxY = -Infinity, minX = Infinity, maxX = -Infinity;
          for (const [px, py] of pts) {
            if (px < minX) minX = px; if (px > maxX) maxX = px;
            if (py < minY) minY = py; if (py > maxY) maxY = py;
          }
          const rg = ctx.createLinearGradient(minX, minY, maxX, maxY);
          rg.addColorStop(0, flash ? '#fff6e0' : (lightTop ? '#5e4b54' : '#4a3a42'));
          rg.addColorStop(0.45, flash ? '#ffe0b0' : '#2b2128');
          rg.addColorStop(0.85, '#191318');
          rg.addColorStop(1, '#541812'); // warm magma under-bounce!
          ctx.fillStyle = rg;
          ctx.strokeStyle = INK;
          ctx.lineWidth = 5.5;
          ctx.lineJoin = 'round';
          ctx.beginPath();
          pts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
          ctx.closePath();
          ctx.fill();

          // Crisp sunlit rocky top bevel rim!
          ctx.strokeStyle = 'rgba(255, 195, 150, 0.25)';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(pts[0][0], pts[0][1]);
          ctx.lineTo(pts[1][0], pts[1][1]);
          if (pts.length > 2) ctx.lineTo(pts[2][0], pts[2][1]);
          ctx.stroke();

          ctx.strokeStyle = INK;
          ctx.lineWidth = 5.5;
          ctx.beginPath();
          pts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
          ctx.closePath();
          ctx.stroke();
        };

        // Helper for glowing dripping molten wound when a body part has broken off!
        const drawBrokenLavaStump = (sx, sy, rad) => {
          const sg = ctx.createRadialGradient(sx, sy, 4, sx, sy, rad * 1.5);
          sg.addColorStop(0, '#ffffff');
          sg.addColorStop(0.35, '#ffd229');
          sg.addColorStop(0.7, '#ff4d00');
          sg.addColorStop(1, 'rgba(255, 40, 0, 0)');
          ctx.fillStyle = sg;
          ctx.beginPath(); ctx.arc(sx, sy, rad * 1.5, 0, Math.PI * 2); ctx.fill();

          ctx.fillStyle = '#ff5a00';
          ctx.strokeStyle = INK;
          ctx.lineWidth = 4;
          ctx.beginPath();
          for (let k = 0; k < 8; k++) {
            const a = (Math.PI * 2 * k) / 8;
            const rr = rad * (k % 2 === 0 ? 1.0 : 0.65);
            if (k === 0) ctx.moveTo(sx + Math.cos(a) * rr, sy + Math.sin(a) * rr);
            else ctx.lineTo(sx + Math.cos(a) * rr, sy + Math.sin(a) * rr);
          }
          ctx.closePath(); ctx.fill(); ctx.stroke();

          for (let d = 0; d < 2; d++) {
            const dropProg = ((t * 1.9 + d * 0.5) % 1);
            const dy = sy + 14 + dropProg * 68;
            const dx = sx + (d === 0 ? -12 : 12);
            ctx.fillStyle = '#ffd229';
            ctx.strokeStyle = '#ff3a00';
            ctx.lineWidth = 2;
            ctx.beginPath(); ctx.ellipse(dx, dy, 6, 10, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          }
        };

        // Helper for Craggy Sculpted Obsidian-Magma Giant Arm & Spiked Volcanic Fist!
        const drawLavaGiantArm = (tx, ty, rot, flipArm) => {
          ctx.save();
          ctx.translate(tx, ty);
          ctx.rotate(rot);
          ctx.scale(flipArm, 1);
          // Craggy Obsidian Shoulder Boulder
          drawObsidianRock([[-46, -24], [-10, -54], [38, -32], [44, 16], [10, 32], [-44, 18]], true);
          this._drawMagmaCrack(ctx, [[-12, -36], [4, -10], [-14, 18]], 6);
          // Faceted Volcanic Forearm
          drawObsidianRock([[-42, 16], [30, 14], [42, 128], [-54, 128]], false);
          this._drawMagmaCrack(ctx, [[-14, 24], [-26, 72], [-8, 120]], 7);
          this._drawMagmaCrack(ctx, [[12, 46], [-10, 74]], 4.5);
          // Colossal Jagged Obsidian Smashing Fist!
          drawObsidianRock([[-68, 122], [42, 120], [52, 186], [24, 208], [-56, 208], [-76, 174]], true);
          this._drawMagmaCrack(ctx, [[-44, 142], [-10, 158], [26, 146]], 6);
          // Blazing Molten Knuckle Claws!
          for (const kx of [-44, -14, 16]) {
            this._drawFacetedCrystal(ctx, [[kx - 12, 204], [kx, 240], [kx + 12, 204]], '#ff5a00', '#fff08a', '#990d14', '#ffffff');
          }
          ctx.restore();
        };

        // PART 1 (parts >= 5): COLOSSAL REAR/LEFT MAGMA FIST ARM! (Breaks off at 400 HP!)
        if (parts >= 5) {
          drawLavaGiantArm(108, -264, -0.18 + armSwing * 0.012, -0.92);
        } else {
          drawBrokenLavaStump(98, -258, 34);
        }

        // PART 3 (parts >= 3): TOWERING TWIN BACK VOLCANO SPIRES WITH ERUPTING LAVA & SMOKE! (Breaks off at 200 HP!)
        if (parts >= 3) {
          for (const [vx, vh, tilt] of [[-62, 122, -0.22], [68, 128, 0.24]]) {
            ctx.save();
            ctx.translate(vx, -326);
            ctx.rotate(tilt);
            // Dark smoking volcanic plume rising above crater!
            const smk = Math.sin(t * 5 + vx) * 8;
            ctx.fillStyle = 'rgba(42, 34, 42, 0.55)';
            ctx.beginPath();
            ctx.arc(smk, -vh - 48, 22, 0, Math.PI * 2);
            ctx.arc(-smk * 0.8, -vh - 76, 28, 0, Math.PI * 2);
            ctx.fill();
            // Craggy Beveled Volcano Cone
            drawObsidianRock([[-42, 16], [-28, -vh], [28, -vh], [44, 16]], true);
            this._drawMagmaCrack(ctx, [[0, 10], [-10, -vh * 0.45], [8, -vh * 0.78], [-2, -vh + 4]], 7.5);
            // Glowing Crater Rim + Layered Roaring Erupting Flame Plume!
            const fl = 34 + Math.sin(t * 18 + vx) * 12;
            ctx.fillStyle = '#e6192e';
            ctx.beginPath(); ctx.moveTo(-26, -vh); ctx.quadraticCurveTo(0, -vh - fl * 1.65, 26, -vh); ctx.closePath(); ctx.fill();
            ctx.fillStyle = '#ff6a00';
            ctx.beginPath(); ctx.moveTo(-18, -vh); ctx.quadraticCurveTo(0, -vh - fl * 1.25, 18, -vh); ctx.closePath(); ctx.fill();
            ctx.fillStyle = '#fff280';
            ctx.beginPath(); ctx.moveTo(-10, -vh); ctx.quadraticCurveTo(0, -vh - fl * 0.78, 10, -vh); ctx.closePath(); ctx.fill();
            ctx.restore();
          }
        } else {
          drawBrokenLavaStump(-56, -330, 22);
          drawBrokenLavaStump(60, -330, 22);
        }

        // 1. HEAVY CRAGGY VOLCANIC STOMPING LEGS & MAGMA-CLAWED BASALT FEET!
        const legOff = stomp * 12;
        for (const [lx, lo] of [[-74, legOff], [68, -legOff]]) {
          const ly = lo * 0.4;
          drawObsidianRock([
            [lx - 44, -148 + ly],
            [lx + 42, -148 + ly],
            [lx + 48, -26],
            [lx - 48, -26]
          ], false);
          this._drawMagmaCrack(ctx, [[lx - 26, -124 + ly], [lx + 6, -94 + ly], [lx - 12, -52]], 7);
          this._drawMagmaCrack(ctx, [[lx + 6, -94 + ly], [lx + 28, -104 + ly]], 4.5);

          // Craggy Heavy Stomping Basalt Foot + Glowing Molten Toe Claws!
          drawObsidianRock([[lx - 58, -36], [lx + 54, -36], [lx + 60, -2], [lx - 64, -2]], true);
          for (const tx of [-42, -14, 14]) {
            this._drawFacetedCrystal(ctx, [[lx + tx - 10, -4], [lx + tx - 18, -26], [lx + tx + 8, -4]], '#ff5a00', '#fff08a', '#990d14', '#ffffff');
          }
        }

        // 2. INNER INCANDESCENT MOLTEN MAGMA CORE TORSO (FULLY EXPOSED when Part 4 breaks!)
        const corePulse = 1 + Math.sin(t * (parts <= 1 ? 14 : 6)) * (parts <= 1 ? 0.06 : 0.025);
        ctx.save();
        ctx.translate(0, -230);
        ctx.scale(corePulse, corePulse);
        const coreGrad = ctx.createRadialGradient(-10, -10, 14, 0, 0, 128);
        coreGrad.addColorStop(0, '#ffffff');
        coreGrad.addColorStop(0.28, '#fff275');
        coreGrad.addColorStop(0.62, '#ff6200');
        coreGrad.addColorStop(1, '#990d14');
        ctx.fillStyle = coreGrad;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 6.5;
        ctx.beginPath();
        ctx.moveTo(-98, 96);
        ctx.lineTo(-118, -54);
        ctx.lineTo(-78, -106);
        ctx.lineTo(78, -106);
        ctx.lineTo(118, -54);
        ctx.lineTo(96, 96);
        ctx.closePath();
        ctx.fill(); ctx.stroke();

        // Exposed White-Hot Crystalline Magma Heart Reactor once Part 4 Chest Armor breaks!
        if (parts < 2) {
          const heartR = 48 + Math.sin(t * 16) * 8;
          this._drawFacetedCrystal(ctx, [[-6, -12 - heartR], [-6 + heartR * 0.85, -12], [-6, -12 + heartR], [-6 - heartR * 0.85, -12]], '#ffd229', '#ffffff', '#ff3a00', '#ffffff');
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 4;
          for (let k = 0; k < 8; k++) {
            const a = (Math.PI * 2 * k) / 8 + t * 2.2;
            ctx.beginPath();
            ctx.moveTo(-6 + Math.cos(a) * (heartR + 8), -12 + Math.sin(a) * (heartR + 8));
            ctx.lineTo(-6 + Math.cos(a) * (heartR + 36), -12 + Math.sin(a) * (heartR + 36));
            ctx.stroke();
          }
        }
        ctx.restore();

        // PART 4 (parts >= 2): SCULPTED FACETED OBSIDIAN CHEST & ABDOMINAL ROCK ARMOR PLATES!
        if (parts >= 2) {
          // Left jagged obsidian pectoral slab
          drawObsidianRock([[-118, -292], [-16, -334], [-10, -222], [-108, -206]], true);
          this._drawMagmaCrack(ctx, [[-86, -284], [-46, -258], [-64, -226]], 5.5);
          // Right jagged obsidian pectoral slab
          drawObsidianRock([[14, -334], [116, -292], [106, -206], [10, -222]], true);
          this._drawMagmaCrack(ctx, [[78, -282], [44, -252], [68, -224]], 5.5);
          // Segmented lower abdominal rock plates
          drawObsidianRock([[-98, -196], [96, -196], [86, -134], [0, -120], [-86, -134]], false);
          this._drawMagmaCrack(ctx, [[-56, -172], [0, -158], [56, -174]], 5);
          // Blazing molten fracture channels between all chest slabs!
          this._drawMagmaCrack(ctx, [[0, -330], [-4, -220], [0, -122]], parts === 2 ? 9 : 6);
          this._drawMagmaCrack(ctx, [[-106, -206], [0, -196], [104, -206]], parts === 2 ? 8 : 5.5);
        }

        // 3. CRAGGY HORNED VOLCANIC TITAN SKULL & INCANDESCENT FURNACE JAW!
        ctx.save();
        ctx.translate(-16, -346);
        drawObsidianRock([[-82, 10], [-88, -50], [-36, -88], [46, -84], [78, -32], [68, 22]], true);

        // Curved Obsidian-Lava Crown Horns (part of Part 3!)
        if (parts >= 3) {
          this._drawFacetedCrystal(ctx, [[-24, -76], [-62, -132], [8, -80]], '#241b22', '#5e4b54', '#0e0a0e', '#ff6200');
          this._drawFacetedCrystal(ctx, [[22, -74], [68, -130], [54, -62]], '#241b22', '#5e4b54', '#0e0a0e', '#ff6200');
        }

        // Glowing Magma Cracks branching across the Obsidian Forehead!
        this._drawMagmaCrack(ctx, [[-30, -80], [-14, -48], [-38, -32]], 5.5);
        this._drawMagmaCrack(ctx, [[16, -76], [24, -40], [48, -28]], 5);

        // Fierce Incandescent Volcanic Eyes with Molten Glare!
        const eyeCol = (en.charge || 0) > 0.3 ? '#ffffff' : '#fff08a';
        for (const [ex, ey] of [[-48, -24], [6, -24]]) {
          const eg = ctx.createRadialGradient(ex, ey, 2, ex, ey, 26);
          eg.addColorStop(0, '#ffffff');
          eg.addColorStop(0.45, 'rgba(255, 190, 30, 0.85)');
          eg.addColorStop(1, 'rgba(255, 60, 0, 0)');
          ctx.fillStyle = eg;
          ctx.beginPath(); ctx.arc(ex, ey, 26, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = eyeCol;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(-70, -36); ctx.lineTo(-24, -24); ctx.lineTo(-58, -10); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-12, -24); ctx.lineTo(28, -36); ctx.lineTo(16, -10); ctx.closePath(); ctx.fill(); ctx.stroke();

        // Blazing Furnace Mouth Interior (Opens wide as en.charge rises to spit Lava Minions!)
        const mH = 24 + jawOpen;
        const mGrad = ctx.createRadialGradient(-36, 16 + jawOpen * 0.35, 4, -36, 16 + jawOpen * 0.35, 62 + jawOpen);
        mGrad.addColorStop(0, '#ffffff');
        mGrad.addColorStop(0.45, '#ffd229');
        mGrad.addColorStop(0.85, '#ff4d00');
        mGrad.addColorStop(1, '#5e0808');
        ctx.fillStyle = mGrad;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 5;
        roundRect(ctx, -86, 2, 112, mH, 12);
        ctx.fill(); ctx.stroke();

        // Hinged Craggy Obsidian Lower Jaw + Jagged Incandescent Magma Fangs!
        drawObsidianRock([[-88, 16 + jawOpen], [34, 16 + jawOpen], [26, 46 + jawOpen], [-78, 46 + jawOpen]], false);
        ctx.fillStyle = '#fff29c';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3;
        for (const fx of [-68, -44, -20, 4]) {
          ctx.beginPath(); ctx.moveTo(fx - 7, 4); ctx.lineTo(fx, 20); ctx.lineTo(fx + 7, 4); ctx.closePath(); ctx.fill(); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(fx - 6, 18 + jawOpen); ctx.lineTo(fx + 1, 4 + jawOpen); ctx.lineTo(fx + 8, 18 + jawOpen); ctx.closePath(); ctx.fill(); ctx.stroke();
        }
        ctx.restore();

        // PART 2 (parts >= 4): COLOSSAL FRONT/RIGHT MAGMA FIST ARM! (Breaks off at 300 HP!)
        if (parts >= 4) {
          const raise = (en.charge || 0) * 0.55;
          drawLavaGiantArm(-104, -264, 0.22 - armSwing * 0.012 + raise, 1.0);
        } else {
          drawBrokenLavaStump(-102, -260, 36);
        }

        // Progressive 5-Layer Symbiote Webbing support (when Carnage webs the Lava Kaiju with V!)
        if ((en.webStacks || 0) > 0) {
          this._drawTrexProgressiveWebs(ctx, en, 440, 445, t);
        }

        ctx.restore();
      }

      ctx.restore();

      // World-space non-flipped overlays: Mini HP bar for tough small monsters, Web Cocoon, Lava 5-Part Badge, OR Giant Kaiju Web Counter!
      const isGiant = (window.CarnageGame && typeof window.CarnageGame.isGiantMonster === 'function')
        ? window.CarnageGame.isGiantMonster(en.type)
        : (en.type === 'trex' || en.type === 'mega_gorilla' || en.type === 'kraken_mech' || en.type === 'ice_wolf' || en.type === 'red_dragon' || en.type === 'ice_queen' || en.type === 'lava_kaiju');
      if (!isGiant && en.maxHp > 1 && en.hp < en.maxHp) {
        const bw = 48;
        const bx = cx - bw / 2;
        const by = en.y - 16;
        ctx.save();
        ctx.fillStyle = '#12121a';
        roundRect(ctx, bx - 2, by - 2, bw + 4, 10, 5);
        ctx.fill();
        ctx.fillStyle = '#ff2a44';
        roundRect(ctx, bx, by, Math.max(4, bw * (en.hp / en.maxHp)), 6, 3);
        ctx.fill();
        ctx.restore();
      }
      if (!isGiant && (en.webTimer || 0) > 0) {
        this._drawBanditWebCocoon(ctx, en, t);
      } else if (isGiant && (en.webStacks || 0) > 0) {
        this._drawTrexWebBadge(ctx, en, t);
      }
      if (isGiant) {
        this._drawKaijuPartsBadge(ctx, en, t);
      }
    }

    _drawFacetedCrystal(ctx, pts, baseCol, lightCol, darkCol, rimCol) {
      if (!pts || pts.length < 3) return;
      let cx = 0;
      let cy = 0;
      for (const [px, py] of pts) { cx += px; cy += py; }
      cx /= pts.length;
      cy /= pts.length;

      ctx.save();
      // Base polygon fill
      ctx.fillStyle = baseCol;
      ctx.beginPath();
      pts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
      ctx.closePath();
      ctx.fill();

      // Split into lit left prism facet & deep shadowed right prism facet!
      ctx.fillStyle = lightCol;
      ctx.globalAlpha = 0.65;
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      ctx.lineTo(pts[1][0], pts[1][1]);
      ctx.lineTo(cx, cy);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = darkCol;
      ctx.globalAlpha = 0.45;
      ctx.beginPath();
      ctx.moveTo(pts[1][0], pts[1][1]);
      ctx.lineTo(pts[2][0], pts[2][1]);
      ctx.lineTo(cx, cy);
      ctx.closePath();
      ctx.fill();

      ctx.globalAlpha = 1;
      // Crisp specular prism ridge
      ctx.strokeStyle = rimCol || '#ffffff';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(pts[1][0], pts[1][1]);
      ctx.lineTo(cx, cy);
      ctx.stroke();

      // Bold comic ink outer contour
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4.2;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      pts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
      ctx.closePath();
      ctx.stroke();
      ctx.restore();
    }

    _drawMetalPlate(ctx, x, y, w, h, r, darkCol, midCol, lightCol, rivets = false) {
      ctx.save();
      const mg = ctx.createLinearGradient(x, y, x + w * 0.6, y + h);
      mg.addColorStop(0, lightCol);
      mg.addColorStop(0.32, midCol);
      mg.addColorStop(0.75, darkCol);
      mg.addColorStop(1, '#181c29');
      ctx.fillStyle = mg;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4.8;
      roundRect(ctx, x, y, w, h, r);
      ctx.fill();

      // Diagonal brushed-chrome specular reflection band clipped inside armor panel!
      ctx.save();
      ctx.clip();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
      ctx.beginPath();
      ctx.moveTo(x + w * 0.12, y - 4);
      ctx.lineTo(x + w * 0.34, y - 4);
      ctx.lineTo(x + w * 0.08, y + h + 4);
      ctx.lineTo(x - w * 0.08, y + h + 4);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.15)';
      ctx.fillRect(x, y + 2, w, 5);
      ctx.restore();

      roundRect(ctx, x, y, w, h, r);
      ctx.stroke();

      if (rivets && w >= 46 && h >= 28) {
        const pad = 10;
        for (const [rx, ry] of [[x + pad, y + pad], [x + w - pad, y + pad], [x + pad, y + h - pad], [x + w - pad, y + h - pad]]) {
          ctx.fillStyle = '#181c29';
          ctx.beginPath(); ctx.arc(rx, ry, 4.2, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = lightCol;
          ctx.beginPath(); ctx.arc(rx - 1, ry - 1, 2.2, 0, Math.PI * 2); ctx.fill();
        }
      }
      ctx.restore();
    }

    _drawMagmaCrack(ctx, pts, width = 7) {
      if (!pts || pts.length < 2) return;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      const trace = () => {
        ctx.beginPath();
        pts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
        ctx.stroke();
      };
      // 1. Deep crimson heat bloom rim
      ctx.strokeStyle = 'rgba(180, 16, 18, 0.85)';
      ctx.lineWidth = width + 5;
      trace();
      // 2. Molten blazing orange river
      ctx.strokeStyle = '#ff5a00';
      ctx.lineWidth = width;
      trace();
      // 3. Incandescent white-gold center filament!
      ctx.strokeStyle = '#fff08a';
      ctx.lineWidth = Math.max(2, width * 0.36);
      trace();
      ctx.restore();
    }

    _drawTaperedTentacle(ctx, sx, sy, cx, cy, ex, ey, rStart, rEnd, baseCol, hiCol, darkCol, suckerCol) {
      const steps = 10;
      const leftPts = [];
      const rightPts = [];
      const centers = [];
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const m = 1 - u;
        const px = m * m * sx + 2 * m * u * cx + u * u * ex;
        const py = m * m * sy + 2 * m * u * cy + u * u * ey;
        const tx = 2 * m * (cx - sx) + 2 * u * (ex - cx);
        const ty = 2 * m * (cy - sy) + 2 * u * (ey - cy);
        const tLen = Math.hypot(tx, ty) || 1;
        const nx = -ty / tLen;
        const ny = tx / tLen;
        const rad = rStart + (rEnd - rStart) * Math.pow(u, 0.85);
        centers.push([px, py, nx, ny, rad, u]);
        leftPts.push([px + nx * rad, py + ny * rad]);
        rightPts.push([px - nx * rad, py - ny * rad]);
      }

      ctx.save();
      const grad = ctx.createLinearGradient(sx, sy, ex, ey);
      grad.addColorStop(0, darkCol);
      grad.addColorStop(0.35, baseCol);
      grad.addColorStop(0.85, hiCol);
      grad.addColorStop(1, baseCol);
      ctx.fillStyle = grad;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4.8;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      leftPts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
      for (let i = rightPts.length - 1; i >= 0; i--) {
        ctx.lineTo(rightPts[i][0], rightPts[i][1]);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Glossy bioluminescent ridge highlight running along tentacle!
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.34)';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      centers.forEach(([px, py, nx, ny, rad], i) => {
        const hx = px - nx * rad * 0.35;
        const hy = py - ny * rad * 0.35;
        if (i === 0) ctx.moveTo(hx, hy); else ctx.lineTo(hx, hy);
      });
      ctx.stroke();

      // 3D Ringed Glowing Electric-Cyan Cyber-Suckers along underside!
      for (let i = 2; i <= steps - 1; i += 2) {
        const [px, py, nx, ny, rad] = centers[i];
        const sxp = px + nx * rad * 0.62;
        const syp = py + ny * rad * 0.62;
        const sr = Math.max(3.8, rad * 0.48);
        ctx.fillStyle = '#181a2c';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.arc(sxp, syp, sr + 1.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = suckerCol;
        ctx.beginPath(); ctx.arc(sxp, syp, sr * 0.72, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(sxp - sr * 0.2, syp - sr * 0.2, sr * 0.28, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }

    _drawBrokenPartSocket(ctx, x, y, rad, theme, t) {
      ctx.save();
      ctx.translate(x, y);
      const isIce = theme === 'ice';
      const isFire = theme === 'fire';
      const innerCol = isIce ? '#ffffff' : (isFire ? '#ffd229' : '#7ee8ff');
      const midCol = isIce ? '#38bdf8' : (isFire ? '#ff5a00' : '#21d4fd');
      const rimCol = isIce ? '#0c4a6e' : (isFire ? '#4a1214' : '#181b2c');

      const g = ctx.createRadialGradient(0, 0, 3, 0, 0, rad * 1.45);
      g.addColorStop(0, innerCol);
      g.addColorStop(0.45, midCol);
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, rad * 1.45, 0, Math.PI * 2);
      ctx.fill();

      // Jagged torn battle-damage crater
      ctx.fillStyle = rimCol;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      for (let k = 0; k < 8; k++) {
        const a = (Math.PI * 2 * k) / 8;
        const rr = rad * (k % 2 === 0 ? 0.95 : 0.58);
        if (k === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
        else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Animated crackling sparks / frost glints / embers jumping out of the broken joint!
      ctx.strokeStyle = innerCol;
      ctx.lineWidth = 3;
      for (let s = 0; s < 3; s++) {
        const a = t * (isIce ? 2.5 : 8.5) + s * 2.1;
        const len = rad * (0.85 + Math.sin(t * 22 + s) * 0.35);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * len * 0.55 + Math.sin(a) * 6, Math.sin(a) * len * 0.55 - Math.cos(a) * 6);
        ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
        ctx.stroke();
      }
      ctx.restore();
    }

    _drawKaijuPartsBadge(ctx, en, t) {
      const cx = en.x + en.w / 2;
      const hasWebBadge = (en.webStacks || 0) > 0;
      const by = en.y - (hasWebBadge ? 92 : 42);
      const parts = typeof en.partsLeft === 'number'
        ? en.partsLeft
        : Math.max(1, Math.ceil(((en.hp || 1) / Math.max(1, en.maxHp || 1)) * 5 - 1e-6));
      const pulse = (en.partBreakAnim || 0) > 0 ? 1 + Math.sin(t * 28) * 0.1 : 1;

      const styles = {
        lava_kaiju:   { icon: '🌋', border: '#ff6200', fill: '#ff5a00', rim: '#ffd229', bg: 'rgba(26, 12, 16, 0.92)' },
        trex:         { icon: '🤖', border: '#21d4fd', fill: '#e6192e', rim: '#7ee8ff', bg: 'rgba(14, 20, 38, 0.92)' },
        mega_gorilla: { icon: '🦍', border: '#c77dff', fill: '#9b5de5', rim: '#ffd229', bg: 'rgba(22, 14, 38, 0.92)' },
        kraken_mech:  { icon: '🐙', border: '#21d4fd', fill: '#7b2cbf', rim: '#7ee8ff', bg: 'rgba(18, 12, 38, 0.92)' },
        ice_wolf:     { icon: '🐺', border: '#7ee8ff', fill: '#38bdf8', rim: '#ffffff', bg: 'rgba(10, 26, 46, 0.92)' },
        red_dragon:   { icon: '🐉', border: '#ff5a00', fill: '#e6192e', rim: '#ffd229', bg: 'rgba(30, 10, 14, 0.92)' },
        ice_queen:    { icon: '👑', border: '#7ee8ff', fill: '#00c6ff', rim: '#ffffff', bg: 'rgba(10, 26, 48, 0.92)' }
      };
      const st = styles[en.type] || styles.lava_kaiju;

      ctx.save();
      ctx.translate(cx, by);
      ctx.scale(pulse, pulse);

      ctx.fillStyle = st.bg;
      ctx.strokeStyle = st.border;
      ctx.lineWidth = 3.5;
      roundRect(ctx, -138, -22, 276, 40, 14);
      ctx.fill();
      ctx.stroke();

      ctx.font = '900 15px "Trebuchet MS", sans-serif';
      ctx.fillStyle = st.rim;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${st.icon} PARTES ${parts}/5`, -124, -1);

      for (let i = 0; i < 5; i++) {
        const intact = i < parts;
        const dx = 10 + i * 26;
        ctx.beginPath();
        ctx.moveTo(dx, -11);
        ctx.lineTo(dx + 9, -2);
        ctx.lineTo(dx + 6, 9);
        ctx.lineTo(dx - 6, 9);
        ctx.lineTo(dx - 9, -2);
        ctx.closePath();
        ctx.fillStyle = intact ? st.fill : '#282534';
        ctx.fill();
        ctx.strokeStyle = intact ? st.rim : '#555269';
        ctx.lineWidth = 2.4;
        ctx.stroke();
      }

      ctx.restore();
    }

    _drawFallingPart(ctx, fp, t) {
      const alpha = fp.life < 0.7 ? Math.max(0, fp.life / 0.7) : 1;
      const type = fp.enType || 'lava_kaiju';
      const n = fp.partNum || 1;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(fp.x, fp.y);
      ctx.rotate(fp.rot || 0);

      // Themed aura glow around every tumbling broken Kaiju body chunk!
      const glowCol = (type === 'ice_wolf' || type === 'ice_queen')
        ? 'rgba(110, 235, 255, 0.55)'
        : ((type === 'mega_gorilla' || type === 'kraken_mech' || type === 'trex')
          ? 'rgba(155, 93, 229, 0.45)'
          : 'rgba(255, 130, 20, 0.55)');
      const fg = ctx.createRadialGradient(0, 0, 8, 0, 0, fp.r * 1.4);
      fg.addColorStop(0, glowCol);
      fg.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.arc(0, 0, fp.r * 1.4, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = INK;
      ctx.lineWidth = 5;

      if (type === 'mega_gorilla') {
        if (n === 1 || n === 2) {
          // Tumbling 3D Shaded Cyber-Gorilla Power Gauntlet Arm!
          this._drawMetalPlate(ctx, -34, -64, 68, 78, 18, '#1b1d2b', '#3b3f57', '#7b84a6', false);
          const gg = ctx.createLinearGradient(-44, 6, 44, 72);
          gg.addColorStop(0, '#d896ff'); gg.addColorStop(0.5, '#8e3bf5'); gg.addColorStop(1, '#310a6b');
          ctx.fillStyle = gg;
          roundRect(ctx, -44, 6, 88, 66, 20);
          ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#ffd229';
          roundRect(ctx, -32, 30, 64, 14, 5);
          ctx.fill(); ctx.stroke();
        } else if (n === 3) {
          // Tumbling Brushed-Titanium Spiked Shoulder Pauldron!
          this._drawMetalPlate(ctx, -52, -30, 104, 60, 18, '#424b63', '#8c97b0', '#e6eeff', true);
          ctx.fillStyle = '#c5d0e6';
          for (const spx of [-22, 0, 22]) {
            ctx.beginPath(); ctx.moveTo(spx - 8, -30); ctx.lineTo(spx, -56); ctx.lineTo(spx + 8, -30); ctx.closePath(); ctx.fill(); ctx.stroke();
          }
        } else {
          // Tumbling Beveled Titanium Chest Armor & Purple Arc-Reactor!
          this._drawMetalPlate(ctx, -56, -40, 112, 80, 18, '#3a4259', '#7d89a6', '#dce4f5', true);
          ctx.fillStyle = '#c77dff';
          ctx.beginPath(); ctx.arc(0, 0, 22, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath(); ctx.arc(0, 0, 10, 0, Math.PI * 2); ctx.fill();
        }
      } else if (type === 'kraken_mech') {
        if (n === 1 || n === 2) {
          // Tumbling Tapered 3D Purple Tentacle with Glowing Ringed Cyan Suckers!
          this._drawTaperedTentacle(ctx, -52, -26, 0, 34, 56, -16, 20, 7, '#651da8', '#c77dff', '#26084d', '#21d4fd');
        } else if (n === 3) {
          // Tumbling Faceted Obsidian & Cyan Cyber-Crown Blade!
          this._drawFacetedCrystal(ctx, [[-42, 36], [0, -56], [42, 36]], '#262b45', '#5a6591', '#121524', '#21d4fd');
        } else {
          // Tumbling Armored Plasma Cannon Beak!
          this._drawFacetedCrystal(ctx, [[-50, -28], [0, 48], [50, -28]], '#252a40', '#6d799e', '#10121f', '#21d4fd');
          ctx.fillStyle = '#21d4fd';
          ctx.beginPath(); ctx.arc(0, -4, 14, 0, Math.PI * 2); ctx.fill();
        }
      } else if (type === 'ice_wolf') {
        if (n === 1) {
          // Tumbling Lush Multi-Tufted Crystal-Ice Wolf Tail!
          const tg = ctx.createLinearGradient(-56, -24, 56, 24);
          tg.addColorStop(0, '#3898d4'); tg.addColorStop(0.55, '#a8eeff'); tg.addColorStop(1, '#ffffff');
          ctx.fillStyle = tg;
          ctx.beginPath();
          ctx.moveTo(-54, 8); ctx.quadraticCurveTo(6, -46, 56, 2); ctx.lineTo(36, 18); ctx.lineTo(52, 28); ctx.quadraticCurveTo(4, 38, -54, 8);
          ctx.closePath(); ctx.fill(); ctx.stroke();
        } else if (n === 2) {
          // Tumbling Multi-Faceted Diamond-Ice Spine Crystal Cluster!
          this._drawFacetedCrystal(ctx, [[-46, 36], [-22, -54], [6, 36]], '#7ee8ff', '#ffffff', '#0284c7', '#e0fbff');
          this._drawFacetedCrystal(ctx, [[-4, 36], [26, -58], [48, 36]], '#7ee8ff', '#ffffff', '#0284c7', '#e0fbff');
        } else {
          // Tumbling Faceted Glacial Crystal Diamond Shard!
          this._drawFacetedCrystal(ctx, [[0, -54], [42, 0], [0, 54], [-42, 0]], '#7ee8ff', '#ffffff', '#0284c7', '#ffffff');
        }
      } else if (type === 'red_dragon') {
        if (n === 1) {
          // Tumbling Scaled Tapered Dragon Tail + Beveled Golden Spearhead!
          this._drawTaperedTentacle(ctx, -56, 12, -8, -16, 32, 0, 18, 8, '#c81022', '#ff5252', '#5e0610', '#ffd229');
          this._drawFacetedCrystal(ctx, [[22, -20], [72, 0], [22, 20]], '#ffd229', '#ffffff', '#b86e00', '#ffffff');
        } else if (n === 2) {
          // Tumbling Faceted Obsidian-Gold Dragon Horns!
          this._drawFacetedCrystal(ctx, [[-40, 32], [-14, -52], [8, 26]], '#242230', '#5a5670', '#0c0b12', '#ffd229');
          this._drawFacetedCrystal(ctx, [[2, 30], [34, -50], [46, 30]], '#242230', '#5a5670', '#0c0b12', '#ffd229');
        } else if (n === 4) {
          // Tumbling Backlit Crimson-to-Amber Bat-Dragon Wing!
          const wg = ctx.createLinearGradient(-56, 30, 62, -46);
          wg.addColorStop(0, '#780814'); wg.addColorStop(0.55, '#d61426'); wg.addColorStop(1, '#ff9e2c');
          ctx.fillStyle = wg;
          ctx.beginPath();
          ctx.moveTo(-56, 30); ctx.lineTo(-10, -58); ctx.lineTo(64, -16);
          ctx.quadraticCurveTo(22, 16, 6, 48); ctx.quadraticCurveTo(-24, 22, -56, 30);
          ctx.closePath(); ctx.fill(); ctx.stroke();
          ctx.strokeStyle = '#ffae34'; ctx.lineWidth = 4;
          ctx.beginPath(); ctx.moveTo(-10, -50); ctx.lineTo(6, 40); ctx.moveTo(-10, -50); ctx.lineTo(54, -14); ctx.stroke();
        } else {
          // Tumbling Ribbed Metallic Golden Belly Armor / Dragon Skull Scale Chunk!
          const bg = ctx.createLinearGradient(-52, -34, 52, 34);
          bg.addColorStop(0, n === 3 ? '#fff29c' : '#ff4757');
          bg.addColorStop(0.55, n === 3 ? '#ffd229' : '#c81022');
          bg.addColorStop(1, n === 3 ? '#b86e00' : '#5e0610');
          ctx.fillStyle = bg;
          ctx.beginPath(); ctx.ellipse(0, 0, 52, 34, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          this._drawMagmaCrack(ctx, [[-26, -10], [0, 4], [28, -8]], 4.5);
        }
      } else if (type === 'ice_queen') {
        if (n === 3) {
          // Tumbling Multi-Faceted Diamond-Ice Royal Crown!
          this._drawFacetedCrystal(ctx, [[-48, 28], [-40, -28], [-14, 28]], '#c7f9ff', '#ffffff', '#0284c7', '#ffffff');
          this._drawFacetedCrystal(ctx, [[14, 28], [40, -26], [48, 28]], '#c7f9ff', '#ffffff', '#0284c7', '#ffffff');
          this._drawFacetedCrystal(ctx, [[-24, 28], [0, -50], [24, 28]], '#e0fbff', '#ffffff', '#0369a1', '#ffffff');
        } else if (n === 4) {
          // Tumbling Ornate Crystal Frost Scepter + Faceted Diamond Head!
          ctx.strokeStyle = INK; ctx.lineWidth = 14;
          ctx.beginPath(); ctx.moveTo(0, 62); ctx.lineTo(0, -34); ctx.stroke();
          ctx.strokeStyle = '#7ee8ff'; ctx.lineWidth = 7; ctx.stroke();
          this._drawFacetedCrystal(ctx, [[0, -72], [26, -34], [0, 4], [-26, -34]], '#7ee8ff', '#ffffff', '#0284c7', '#ffffff');
        } else {
          // Tumbling Multi-Faceted Glacier Cloak / Shoulder Crystal Prism!
          this._drawFacetedCrystal(ctx, [[-48, 32], [-10, -52], [48, 12], [6, 44]], n === 1 ? '#0e69a8' : '#b5f3ff', '#ffffff', '#073b66', '#e0fbff');
        }
      } else if (type === 'trex') {
        // Tumbling Beveled Metallic Copper-Red & Cyan-Plasma Mecha T-Rex Cyber Armor Parts!
        if (n === 2) {
          this._drawMetalPlate(ctx, -52, -24, 104, 48, 14, '#7a2b14', '#c85532', '#ff9b70', true);
          this._drawMetalPlate(ctx, 18, -14, 42, 28, 6, '#1b1f2e', '#464e6b', '#8d99ba', false);
          ctx.fillStyle = '#21d4fd'; ctx.fillRect(-32, -7, 42, 14);
        } else if (n === 1 || n === 3) {
          this._drawFacetedCrystal(ctx, [[-54, 28], [-24, -48], [12, -12], [44, -46], [54, 28]], '#b84b2a', '#ff9b70', '#5c1d0c', '#21d4fd');
          ctx.fillStyle = '#21d4fd'; ctx.fillRect(-34, 4, 68, 12);
        } else {
          this._drawMetalPlate(ctx, -54, -40, 108, 80, 18, '#7a2b14', '#c85532', '#ff9b70', true);
          ctx.fillStyle = '#21d4fd';
          ctx.beginPath(); ctx.arc(0, 0, 22, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath(); ctx.arc(0, 0, 10, 0, Math.PI * 2); ctx.fill();
        }
      } else {
        // 🌋 LAVA KAIJU Tumbling Craggy Basalt-Obsidian & Glowing Magma-Vein Chunks!
        const rkG = ctx.createLinearGradient(-52, -56, 52, 56);
        rkG.addColorStop(0, '#5a4750'); rkG.addColorStop(0.5, '#2b2128'); rkG.addColorStop(1, '#541812');
        ctx.fillStyle = rkG;
        ctx.lineWidth = 5.5;
        if (n === 1 || n === 2) {
          ctx.beginPath();
          ctx.moveTo(-34, -66); ctx.lineTo(34, -62); ctx.lineTo(44, 18); ctx.lineTo(48, 66); ctx.lineTo(-46, 68); ctx.lineTo(-42, 16);
          ctx.closePath(); ctx.fill(); ctx.stroke();
          this._drawMagmaCrack(ctx, [[-8, -54], [10, -8], [-6, 48]], 7);
          for (const kx of [-24, 0, 24]) {
            this._drawFacetedCrystal(ctx, [[kx - 10, 66], [kx, 92], [kx + 10, 66]], '#ff5a00', '#fff08a', '#990d14', '#ffffff');
          }
        } else if (n === 3) {
          ctx.beginPath();
          ctx.moveTo(-48, 36); ctx.lineTo(-28, -58); ctx.lineTo(6, -16); ctx.lineTo(36, -60); ctx.lineTo(50, 36);
          ctx.closePath(); ctx.fill(); ctx.stroke();
          this._drawMagmaCrack(ctx, [[-26, 26], [-20, -38]], 6.5);
          this._drawMagmaCrack(ctx, [[28, 26], [30, -40]], 6.5);
        } else if (n === 4) {
          ctx.beginPath();
          ctx.moveTo(-62, -38); ctx.lineTo(0, -58); ctx.lineTo(62, -38); ctx.lineTo(50, 44); ctx.lineTo(0, 58); ctx.lineTo(-50, 44);
          ctx.closePath(); ctx.fill(); ctx.stroke();
          this._drawMagmaCrack(ctx, [[-44, -20], [0, 0], [46, -14]], 6.5);
          this._drawMagmaCrack(ctx, [[0, -50], [0, 50]], 6.5);
        } else {
          ctx.beginPath();
          for (let k = 0; k < 8; k++) {
            const a = (Math.PI * 2 * k) / 8;
            const rr = fp.r * (k % 2 === 0 ? 1.05 : 0.78);
            if (k === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
            else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
          }
          ctx.closePath(); ctx.fill(); ctx.stroke();
          this._drawFacetedCrystal(ctx, [[0, -24], [22, 0], [0, 24], [-22, 0]], '#ffd229', '#ffffff', '#ff3a00', '#ffffff');
        }
      }

      ctx.restore();
    }

    _drawPlayerIceBlock(ctx, p, t) {
      // =====================================================
      // ❄️ GLOSSY CRYSTAL ICE BLOCK ENCASING FROZEN PLAYER (2s!)
      // Scales cleanly to fit Carnage, Giant Carnage, LEGO Carnage Mecha OR Mecha T-Rex!
      // =====================================================
      const cx = p.x + p.w / 2;
      const bottomY = p.y + p.h;
      const gs = p.giantScale || 1;
      let bw = 112 * gs;
      let bh = 148 * gs;
      if (p.inCarnageMecha) {
        bw = 385;
        bh = 455;
      } else if (p.inMechaTrex) {
        bw = 460;
        bh = 465;
      }

      const shiver = p.frozenTimer < 0.65 ? Math.sin(t * 54) * 5 : Math.sin(t * 18) * 1.5;

      ctx.save();
      ctx.translate(cx + shiver, bottomY);

      // Outer frosty glow
      const ig = ctx.createRadialGradient(0, -bh * 0.5, bw * 0.15, 0, -bh * 0.5, Math.max(bw, bh) * 0.72);
      ig.addColorStop(0, 'rgba(180, 248, 255, 0.35)');
      ig.addColorStop(1, 'rgba(0, 180, 255, 0)');
      ctx.fillStyle = ig;
      ctx.beginPath();
      ctx.arc(0, -bh * 0.5, Math.max(bw, bh) * 0.72, 0, Math.PI * 2);
      ctx.fill();

      // Sculpted Jagged Faceted Ice Crystal Block!
      const iceFill = ctx.createLinearGradient(-bw * 0.5, -bh, bw * 0.5, 0);
      iceFill.addColorStop(0, 'rgba(210, 252, 255, 0.68)');
      iceFill.addColorStop(0.5, 'rgba(95, 222, 255, 0.52)');
      iceFill.addColorStop(1, 'rgba(18, 150, 220, 0.64)');
      ctx.fillStyle = iceFill;
      ctx.strokeStyle = '#0c4a6e';
      ctx.lineWidth = Math.max(4, bw * 0.018);

      ctx.beginPath();
      ctx.moveTo(-bw * 0.48, 2);
      ctx.lineTo(-bw * 0.52, -bh * 0.76);
      ctx.lineTo(-bw * 0.34, -bh * 0.96);
      ctx.lineTo(0, -bh * 1.03);
      ctx.lineTo(bw * 0.36, -bh * 0.94);
      ctx.lineTo(bw * 0.52, -bh * 0.72);
      ctx.lineTo(bw * 0.48, 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Diagonal Glossy White Crystal Reflection Bands!
      ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
      ctx.beginPath();
      ctx.moveTo(-bw * 0.36, -bh * 0.88);
      ctx.lineTo(-bw * 0.14, -bh * 0.94);
      ctx.lineTo(-bw * 0.42, -bh * 0.32);
      ctx.lineTo(-bw * 0.46, -bh * 0.52);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(bw * 0.12, -bh * 0.9);
      ctx.lineTo(bw * 0.28, -bh * 0.84);
      ctx.lineTo(-bw * 0.12, -bh * 0.12);
      ctx.lineTo(-bw * 0.24, -bh * 0.18);
      ctx.closePath();
      ctx.fill();

      // Floating Countdown Pill right above the Ice Block ("❄️ CONGELADO! 2s")
      const secs = Math.max(1, Math.ceil(p.frozenTimer));
      const py = -bh - 30;
      ctx.fillStyle = '#0c2440';
      ctx.strokeStyle = '#7ee8ff';
      ctx.lineWidth = 3.5;
      roundRect(ctx, -106, py - 20, 212, 38, 15);
      ctx.fill();
      ctx.stroke();
      ctx.font = '900 17px "Trebuchet MS", sans-serif';
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`❄️ CONGELADO! ${secs}s`, 0, py - 1);

      ctx.restore();
    }

    _drawWebBand(ctx, x1, y1, x2, y2, thickness = 9, curve = 0) {
      const mx = (x1 + x2) * 0.5;
      const my = (y1 + y2) * 0.5 + curve;
      ctx.save();
      ctx.lineCap = 'round';
      // Bold comic ink outer stroke
      ctx.strokeStyle = INK;
      ctx.lineWidth = thickness + 5;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.quadraticCurveTo(mx, my, x2, y2);
      ctx.stroke();

      // Bright glossy sticky white spiderweb band
      ctx.strokeStyle = '#f6f9ff';
      ctx.lineWidth = thickness;
      ctx.stroke();

      // Visceral Carnage crimson symbiote vein threaded through the silk!
      ctx.strokeStyle = 'rgba(230, 25, 46, 0.72)';
      ctx.lineWidth = Math.max(1.8, thickness * 0.25);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.quadraticCurveTo(mx, my + 2.5, x2, y2);
      ctx.stroke();
      ctx.restore();
    }

    _drawSpiderWebPatch(ctx, x, y, rx, ry, spokes = 8) {
      ctx.save();
      ctx.translate(x, y);
      // Translucent sticky white silk backing
      ctx.fillStyle = 'rgba(245, 250, 255, 0.42)';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Radial spokes
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.6;
      for (let i = 0; i < spokes; i++) {
        const a = (Math.PI * 2 * i) / spokes;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * rx, Math.sin(a) * ry);
        ctx.stroke();
      }
      // Concentric scalloped spiderweb rings
      for (const frac of [0.38, 0.7, 0.96]) {
        ctx.strokeStyle = frac === 0.7 ? '#ffd6dc' : '#ffffff';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        for (let i = 0; i <= spokes; i++) {
          const a = (Math.PI * 2 * i) / spokes;
          const px = Math.cos(a) * rx * frac;
          const py = Math.sin(a) * ry * frac;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
      ctx.restore();
    }

    _drawBanditWebCocoon(ctx, en, t) {
      const cx = en.x + en.w / 2;
      const cy = en.y + en.h * 0.52;
      const bottomY = en.y + en.h;
      const wiggle = Math.sin(t * 28 + en.id) * 2.2;
      const rw = en.w * 0.62;
      const rh = en.h * 0.54;

      ctx.save();
      ctx.translate(cx + wiggle, 0);

      // Anchor web guy-lines pinning bandit down to the street!
      if (en.type !== 'drone') {
        this._drawWebBand(ctx, -rw - 18, bottomY + 2, -rw * 0.55, cy + 8, 5, 4);
        this._drawWebBand(ctx, rw + 18, bottomY + 2, rw * 0.55, cy + 8, 5, 4);
      }

      // Sticky spiderweb cocoon net wrapping head-to-toe!
      this._drawSpiderWebPatch(ctx, 0, cy, rw, rh, 8);

      // Thick crisscrossing straps pinning arms & torso tight
      this._drawWebBand(ctx, -rw + 2, cy - rh * 0.55, rw - 2, cy - rh * 0.15, 6.5, 5);
      this._drawWebBand(ctx, rw - 2, cy - rh * 0.5, -rw + 2, cy + rh * 0.18, 6.5, -4);
      this._drawWebBand(ctx, -rw + 4, cy + rh * 0.25, rw - 4, cy + rh * 0.62, 6, 4);
      this._drawWebBand(ctx, -rw + 2, cy + rh * 0.55, rw - 2, cy + rh * 0.1, 5.5, -3);

      // Floating mini countdown badge above the webbed bandit!
      const secs = Math.max(1, Math.ceil(en.webTimer || 0));
      const by = en.y - 24;
      ctx.fillStyle = 'rgba(18, 18, 28, 0.9)';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      roundRect(ctx, -34, by - 12, 68, 22, 11);
      ctx.fill();
      ctx.stroke();

      ctx.font = '900 13px "Trebuchet MS", sans-serif';
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`🕸️ ${secs}s`, 0, by - 1);

      ctx.restore();
    }

    _drawTrexProgressiveWebs(ctx, en, drawW, drawH, t) {
      // Drawn inside Mecha T-Rex's local sprite space (facing LEFT, feet at y=0, head at y=-435)
      const stacks = en.webStacks || 0;
      const locked = (en.webLockTimer || 0) > 0;
      const pulse = locked ? 1 + Math.sin(t * 14) * 0.025 : 1;

      ctx.save();
      ctx.scale(pulse, 1);

      // STAGE 1: PÉS PRESOS! (Both colossal robotic claws pinned to the asphalt!)
      if (stacks >= 1) {
        // Front foot (-72, -26) & Rear foot (+152, -26)
        this._drawSpiderWebPatch(ctx, -74, -26, 76, 34, 10);
        this._drawSpiderWebPatch(ctx, 152, -26, 72, 34, 10);
        this._drawWebBand(ctx, -195, 2, -40, -48, 10, -8);
        this._drawWebBand(ctx, -125, -8, 18, -36, 9, 8);
        this._drawWebBand(ctx, 72, -32, 225, -6, 9, 6);
        this._drawWebBand(ctx, 130, -52, 255, 2, 10, -8);
        // Connecting ankle tether across both feet
        this._drawWebBand(ctx, -35, -24, 125, -24, 11, 10);
      }

      // STAGE 2: PERNAS PRESAS! (Thick bindings lashing both hydraulic knees & thighs together!)
      if (stacks >= 2) {
        this._drawSpiderWebPatch(ctx, -56, -118, 62, 54, 10);
        this._drawSpiderWebPatch(ctx, 136, -124, 68, 58, 10);
        this._drawWebBand(ctx, -118, -90, 195, -135, 11, 14);
        this._drawWebBand(ctx, -110, -158, 188, -82, 11, -12);
        this._drawWebBand(ctx, -95, -120, 178, -115, 10, 6);
        this._drawWebBand(ctx, -165, 2, -62, -132, 8, -10);
        this._drawWebBand(ctx, 230, 2, 150, -135, 8, -10);
      }

      // STAGE 3: BARRIGA E BRAÇOS PRESOS! (Giant spiderweb blanket over torso & pinning weapon-arms!)
      if (stacks >= 3) {
        this._drawSpiderWebPatch(ctx, -15, -230, 135, 76, 12);
        this._drawWebBand(ctx, -185, -210, 135, -265, 12, 16);
        this._drawWebBand(ctx, -172, -275, 142, -188, 12, -14);
        this._drawWebBand(ctx, -150, -178, 115, -218, 11, 10);
        this._drawWebBand(ctx, -145, -245, 95, -280, 11, -10);
      }

      // STAGE 4: PESCOÇO E OMBROS PRESOS! (Thick symbiote collar over the glowing cyber-neck!)
      if (stacks >= 4) {
        this._drawSpiderWebPatch(ctx, -98, -322, 88, 56, 10);
        this._drawWebBand(ctx, -190, -305, -8, -352, 12, 12);
        this._drawWebBand(ctx, -182, -360, 15, -282, 12, -10);
        this._drawWebBand(ctx, -158, -335, -20, -310, 11, 8);
        this._drawWebBand(ctx, -198, -285, -62, -372, 10, -8);
      }

      // STAGE 5: CABEÇA E BOCA LACRADAS! (Heavy web muzzle clamping jaws shut — NO FIRE for 5s!)
      if (stacks >= 5) {
        // Long dramatic Gulliver-style anchor cables tying the colossal head down to the street!
        this._drawWebBand(ctx, -290, 2, -212, -355, 9, -24);
        this._drawWebBand(ctx, 245, 2, -110, -395, 9, -28);

        // Dense spiderweb net wrapping entire skull & mechanical jaws!
        this._drawSpiderWebPatch(ctx, -188, -384, 92, 62, 12);

        // Heavy X-crossed MUZZLE STRAPS clamping upper and lower jaws completely shut!
        this._drawWebBand(ctx, -258, -412, -118, -342, 13, 8);
        this._drawWebBand(ctx, -252, -344, -124, -424, 13, -8);
        this._drawWebBand(ctx, -264, -378, -112, -382, 13, 4);
        this._drawWebBand(ctx, -238, -426, -156, -330, 11, -6);
      }

      ctx.restore();
    }

    _drawTrexWebBadge(ctx, en, t) {
      const cx = en.x + en.w / 2;
      const by = en.y - 34;
      const stacks = en.webStacks || 0;
      const locked = (en.webLockTimer || 0) > 0;

      ctx.save();
      ctx.translate(cx, by);

      if (locked) {
        const secs = Math.max(1, Math.ceil(en.webLockTimer));
        const frac = Math.max(0, Math.min(1, en.webLockTimer / 5.0));
        const pulse = 1 + Math.sin(t * 14) * 0.04;
        ctx.scale(pulse, pulse);

        // Bright pulsing lockdown banner above muzzled T-Rex!
        ctx.fillStyle = '#0f162c';
        ctx.strokeStyle = '#7ee8ff';
        ctx.lineWidth = 4;
        roundRect(ctx, -142, -28, 284, 52, 16);
        ctx.fill();
        ctx.stroke();

        ctx.font = '900 18px "Trebuchet MS", sans-serif';
        ctx.fillStyle = '#ffd229';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`🕸️ IMÓVEL! ${secs}s • SEM FOGO!`, 0, -9);

        // Draining 5-second countdown track
        ctx.fillStyle = '#253152';
        roundRect(ctx, -116, 7, 232, 10, 5);
        ctx.fill();
        ctx.fillStyle = '#21d4fd';
        roundRect(ctx, -116, 7, Math.max(8, 232 * frac), 10, 5);
        ctx.fill();
      } else {
        // 5-dot progressive spiderweb meter (1/5 .. 4/5)
        ctx.fillStyle = 'rgba(15, 16, 30, 0.9)';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3.5;
        roundRect(ctx, -108, -22, 216, 40, 14);
        ctx.fill();
        ctx.stroke();

        ctx.font = '900 15px "Trebuchet MS", sans-serif';
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(`🕸️ ${stacks}/5`, -92, -2);

        for (let i = 0; i < 5; i++) {
          const filled = i < stacks;
          const dx = -16 + i * 26;
          ctx.beginPath();
          ctx.arc(dx, -2, 8.5, 0, Math.PI * 2);
          ctx.fillStyle = filled ? '#e6192e' : '#2f334d';
          ctx.fill();
          ctx.strokeStyle = filled ? '#ffffff' : '#656c91';
          ctx.lineWidth = 2.4;
          ctx.stroke();
        }
      }

      ctx.restore();
    }

    _drawProjectile(ctx, pr, t) {
      ctx.save();
      ctx.translate(pr.x, pr.y);
      ctx.rotate(t * 10);

      if (pr.kind === 'fire') {
        // Blazing T-Rex Fireball!
        const ang = Math.atan2(pr.vy, pr.vx);
        ctx.rotate(-t * 10 + ang);
        const flicker = 1 + Math.sin(t * 45 + pr.x) * 0.16;

        // Outer glowing heat aura
        const aura = ctx.createRadialGradient(0, 0, 2, 0, 0, pr.r * 1.9);
        aura.addColorStop(0, 'rgba(255, 190, 40, 0.7)');
        aura.addColorStop(1, 'rgba(255, 50, 0, 0)');
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(0, 0, pr.r * 1.9, 0, Math.PI * 2);
        ctx.fill();

        // Sweeping Flame Tail + Teardrop Body
        ctx.fillStyle = pr.friendly ? '#e6192e' : '#ff4d00';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(pr.r * 1.15, 0);
        ctx.quadraticCurveTo(0, -pr.r * 1.15 * flicker, -pr.r * 2.1, 0);
        ctx.quadraticCurveTo(0, pr.r * 1.15 * flicker, pr.r * 1.15, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Bright Yellow Inner Flame
        ctx.fillStyle = '#ffd229';
        ctx.beginPath();
        ctx.ellipse(2, 0, pr.r * 0.68, pr.r * 0.54, 0, 0, Math.PI * 2);
        ctx.fill();

        // White-hot core
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(4, 0, pr.r * 0.3, 0, Math.PI * 2);
        ctx.fill();
      } else if (pr.kind === 'bullet') {
        // Carnage Mecha High-Speed Gatling Machine Gun Tracer!
        ctx.rotate(-t * 10 + Math.atan2(pr.vy, pr.vx));
        ctx.fillStyle = '#ff6b00';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.4;
        roundRect(ctx, -18, -5, 28, 10, 5);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#ffd229';
        roundRect(ctx, -10, -3, 18, 6, 3);
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(7, 0, 3.2, 0, Math.PI * 2);
        ctx.fill();
      } else if (pr.kind === 'flame') {
        // Carnage Mecha Roaring Flamethrower Plume!
        ctx.rotate(-t * 10);
        const age = 1 - Math.max(0, pr.life / (pr.maxLife || 0.48));
        const rad = (pr.r || 18) * (0.75 + age * 1.15);
        const alpha = age > 0.65 ? Math.max(0, (1 - age) / 0.35) : 0.92;
        ctx.globalAlpha = alpha;

        const fg = ctx.createRadialGradient(0, 0, 2, 0, 0, rad);
        if (age < 0.3) {
          fg.addColorStop(0, '#ffffff');
          fg.addColorStop(0.4, '#ffe14d');
          fg.addColorStop(0.78, '#ff6200');
          fg.addColorStop(1, 'rgba(230, 25, 46, 0)');
        } else {
          fg.addColorStop(0, '#ffd229');
          fg.addColorStop(0.48, '#ff5500');
          fg.addColorStop(0.82, '#c81022');
          fg.addColorStop(1, 'rgba(50, 20, 20, 0)');
        }
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.arc(0, 0, rad, 0, Math.PI * 2);
        ctx.fill();
      } else if (pr.kind === 'missile') {
        // Carnage Mecha Heavy Explosive Rocket Missile!
        const ang = Math.atan2(pr.vy, pr.vx);
        ctx.rotate(-t * 10 + ang);
        const flick = 1 + Math.sin(t * 55 + pr.x) * 0.25;

        // Blazing rocket thruster exhaust flame
        ctx.fillStyle = '#ff5a00';
        ctx.beginPath();
        ctx.moveTo(-18, -7);
        ctx.lineTo(-42 * flick, 0);
        ctx.lineTo(-18, 7);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ffd229';
        ctx.beginPath();
        ctx.moveTo(-18, -4);
        ctx.lineTo(-32 * flick, 0);
        ctx.lineTo(-18, 4);
        ctx.closePath();
        ctx.fill();

        // Black stabilizer tail fins
        ctx.fillStyle = '#181924';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(-19, -7); ctx.lineTo(-24, -15); ctx.lineTo(-8, -8); ctx.closePath();
        ctx.fill(); ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-19, 7); ctx.lineTo(-24, 15); ctx.lineTo(-8, 8); ctx.closePath();
        ctx.fill(); ctx.stroke();

        // Chunky Red-and-Black Rocket Fuselage
        ctx.fillStyle = '#252638';
        roundRect(ctx, -19, -8, 30, 16, 4);
        ctx.fill();
        ctx.stroke();

        // Yellow hazard band
        ctx.fillStyle = '#ffd229';
        ctx.fillRect(-5, -7, 7, 14);

        // Pointed Crimson Carnage Warhead Nose Cone!
        ctx.fillStyle = '#e6192e';
        ctx.beginPath();
        ctx.moveTo(9, -8.5);
        ctx.quadraticCurveTo(22, -6, 28, 0);
        ctx.quadraticCurveTo(22, 6, 9, 8.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Glossy white highlight on warhead
        ctx.fillStyle = 'rgba(255,255,255,0.65)';
        ctx.beginPath();
        ctx.ellipse(15, -3, 5, 1.8, -0.2, 0, Math.PI * 2);
        ctx.fill();
      } else if (pr.kind === 'handweb') {
        // Carnage's Hand-Shot Sticky Symbiote Spider-Web Net Projectile!
        ctx.rotate(-t * 10);
        const ang = Math.atan2(pr.vy, pr.vx);
        const elapsed = (pr.maxLife || 1.4) - pr.life;

        // Trailing sticky silk strand connecting straight back to Carnage's hands at launch!
        ctx.save();
        ctx.lineCap = 'round';
        let tx = -Math.cos(ang) * 72;
        let ty = -Math.sin(ang) * 72;
        if (elapsed < 0.16 && typeof pr.originX === 'number') {
          tx = pr.originX - pr.x;
          ty = pr.originY - pr.y;
        }
        ctx.strokeStyle = INK;
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(tx, ty);
        ctx.stroke();

        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 4.2;
        ctx.stroke();

        ctx.strokeStyle = '#e6192e';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(tx * 0.5, ty * 0.5 + 4, tx, ty);
        ctx.stroke();
        ctx.restore();

        // Spinning Symbiote Spider-Web Net Glob!
        ctx.rotate(t * 14);
        const r = pr.r || 18;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // 8 spiderweb radial spokes
        ctx.strokeStyle = '#2a2d40';
        ctx.lineWidth = 1.8;
        for (let k = 0; k < 8; k++) {
          const sa = (Math.PI * 2 * k) / 8;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(sa) * (r - 2), Math.sin(sa) * (r - 2));
          ctx.stroke();
        }
        // Inner crimson Carnage symbiote ring
        ctx.strokeStyle = '#e6192e';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.54, 0, Math.PI * 2);
        ctx.stroke();
      } else if (pr.kind === 'acid') {
        // Bubbling Neon-Green Toxic Slime Acid Glob!
        ctx.fillStyle = '#39ff14';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.arc(0, 0, pr.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#d9ff66';
        ctx.beginPath();
        ctx.arc(-3, -3, pr.r * 0.4, 0, Math.PI * 2);
        ctx.fill();
      } else if (pr.kind === 'sonic') {
        // Glowing Neon-Purple Gargoyle Sonic Energy Orb!
        ctx.fillStyle = '#c77dff';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.arc(0, 0, pr.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, pr.r * 0.55, 0, Math.PI * 2);
        ctx.stroke();
      } else if (pr.kind === 'boulder') {
        // Seismic Gorilla Kaiju Cracked Energy Rock!
        ctx.fillStyle = '#5a5f78';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        for (let k = 0; k < 7; k++) {
          const a = (Math.PI * 2 * k) / 7;
          const rr = pr.r * (k % 2 === 0 ? 1.05 : 0.78);
          if (k === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
          else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = '#c77dff';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(-7, -5); ctx.lineTo(0, 2); ctx.lineTo(8, -4);
        ctx.stroke();
      } else if (pr.kind === 'ice_shard') {
        // Ice Wolf Razor Crystal Spear!
        ctx.rotate(-t * 10 + Math.atan2(pr.vy, pr.vx));
        ctx.fillStyle = '#9eeeff';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.moveTo(pr.r * 1.45, 0);
        ctx.lineTo(0, -pr.r * 0.65);
        ctx.lineTo(-pr.r * 1.35, 0);
        ctx.lineTo(0, pr.r * 0.65);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(pr.r * 0.9, 0);
        ctx.lineTo(0, -pr.r * 0.28);
        ctx.lineTo(-pr.r * 0.6, 0);
        ctx.closePath();
        ctx.fill();
      } else if (pr.kind === 'ice_freeze') {
        // Ice Queen Crystalline Snowflake Freeze Bolt!
        const r = pr.r || 17;
        const ig = ctx.createRadialGradient(0, 0, 2, 0, 0, r * 1.9);
        ig.addColorStop(0, '#ffffff');
        ig.addColorStop(0.5, 'rgba(110, 235, 255, 0.85)');
        ig.addColorStop(1, 'rgba(0, 175, 255, 0)');
        ctx.fillStyle = ig;
        ctx.beginPath();
        ctx.arc(0, 0, r * 1.9, 0, Math.PI * 2);
        ctx.fill();

        // 6-pointed glowing snowflake crystal
        ctx.strokeStyle = '#0c4a6e';
        ctx.lineWidth = 6;
        for (let k = 0; k < 3; k++) {
          const a = (Math.PI * k) / 3;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * -r, Math.sin(a) * -r);
          ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
          ctx.stroke();
        }
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3;
        for (let k = 0; k < 3; k++) {
          const a = (Math.PI * k) / 3;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * -r, Math.sin(a) * -r);
          ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
          ctx.stroke();
        }
        ctx.fillStyle = '#7ee8ff';
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.38, 0, Math.PI * 2);
        ctx.fill();
      } else if (pr.kind === 'plasma') {
        // Kraken Kaiju Electric-Cyan Lightning Plasma Orb!
        const pg = ctx.createRadialGradient(0, 0, 2, 0, 0, pr.r * 1.7);
        pg.addColorStop(0, '#ffffff');
        pg.addColorStop(0.5, '#21d4fd');
        pg.addColorStop(1, 'rgba(33, 212, 253, 0)');
        ctx.fillStyle = pg;
        ctx.beginPath();
        ctx.arc(0, 0, pr.r * 1.7, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#21d4fd';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.arc(0, 0, pr.r * 0.85, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(0, 0, pr.r * 0.38, 0, Math.PI * 2);
        ctx.fill();
      } else if (pr.kind === 'web') {
        // Bouncy Spider-Man Web Ball!
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(0, 0, pr.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = INK;
        ctx.stroke();

        // Web crisscross lines
        ctx.strokeStyle = '#9db4d9';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(-pr.r + 3, 0);
        ctx.lineTo(pr.r - 3, 0);
        ctx.moveTo(0, -pr.r + 3);
        ctx.lineTo(0, pr.r - 3);
        ctx.stroke();
      } else {
        // Cartoon Foam Orb (turns crimson if deflected by Carnage!)
        ctx.fillStyle = pr.friendly ? '#ff2a44' : '#21d4fd';
        ctx.beginPath();
        ctx.arc(0, 0, pr.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = 2.8;
        ctx.strokeStyle = INK;
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(-3, -3, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    _drawSpiderBoss(ctx, boss, t) {
      ctx.save();
      const cx = boss.x + boss.w / 2;
      const cy = boss.y + boss.h / 2;
      const breathe = Math.sin(t * 4.2);

      // Web line when Spider-Man is swinging across the arena!
      if (boss.state === 'swing') {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(cx, cy - 18);
        ctx.lineTo(boss.swingAnchorX, 30);
        ctx.stroke();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }

      ctx.translate(cx, boss.y + boss.h);
      if (boss.hitFlash > 0 && Math.floor(boss.hitFlash * 20) % 2 === 0) {
        ctx.globalAlpha = 0.65;
      }

      const bScale = 1.36;
      ctx.scale(boss.facing * bScale * (boss.scaleX || 1), bScale * (boss.scaleY || 1));

      const drawSuitSeg = (x1, y1, x2, y2, r1, r2, color) => {
        const dx = x2 - x1;
        const dy = y2 - y1;
        const len = Math.hypot(dx, dy) || 1;
        const nx = -dy / len;
        const ny = dx / len;
        const mx = (x1 + x2) * 0.5;
        const my = (y1 + y2) * 0.5;
        const mr = (r1 + r2) * 0.55;
        ctx.beginPath();
        ctx.moveTo(x1 + nx * r1, y1 + ny * r1);
        ctx.quadraticCurveTo(mx + nx * mr, my + ny * mr, x2 + nx * r2, y2 + ny * r2);
        ctx.arc(x2, y2, r2, Math.atan2(ny, nx), Math.atan2(-ny, -nx), false);
        ctx.quadraticCurveTo(mx - nx * mr, my - ny * mr, x1 - nx * r1, y1 - ny * r1);
        ctx.arc(x1, y1, r1, Math.atan2(-ny, -nx), Math.atan2(ny, nx), false);
        ctx.closePath();
        ctx.fillStyle = color;
        ctx.fill();
        ctx.lineWidth = 2.4;
        ctx.strokeStyle = INK;
        ctx.stroke();
      };

      const swing = boss.state === 'swing';
      const pelvY = swing ? -42 : -36 + breathe * 1.4;
      const shX = 4;
      const shY = pelvY - 26;

      // Back Leg (Royal Blue thigh + Red Boot)
      drawSuitSeg(-5, pelvY + 2, swing ? -14 : -15, swing ? -24 : -18, 6.8, 5.2, '#1444b8');
      drawSuitSeg(swing ? -14 : -15, swing ? -24 : -18, swing ? -22 : -20, swing ? -8 : -3, 5.2, 3.8, '#c91c22');

      // Back Arm
      drawSuitSeg(shX - 6, shY + 3, shX - 16, shY + 14, 5.2, 4.2, '#1444b8');
      drawSuitSeg(shX - 16, shY + 14, shX - 12, shY + 24, 4.2, 3.5, '#c91c22');

      // Athletic V-Tapered Superhero Torso
      ctx.beginPath();
      ctx.moveTo(-9, pelvY + 3);
      ctx.quadraticCurveTo(-13, pelvY - 12, shX - 15, shY + 2);
      ctx.quadraticCurveTo(shX, shY - 5, shX + 15, shY + 2);
      ctx.quadraticCurveTo(13, pelvY - 10, 9, pelvY + 3);
      ctx.closePath();
      ctx.fillStyle = '#1b56db';
      ctx.fill();
      ctx.lineWidth = 2.6;
      ctx.strokeStyle = INK;
      ctx.stroke();

      // Red Chest & Belt Panel
      ctx.beginPath();
      ctx.moveTo(-5, pelvY + 3);
      ctx.lineTo(-9, shY + 1);
      ctx.lineTo(shX + 11, shY + 1);
      ctx.lineTo(7, pelvY + 3);
      ctx.closePath();
      ctx.fillStyle = '#e62429';
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.8;
      ctx.stroke();

      // Classic Black Spider Emblem on Chest
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(shX + 1, pelvY - 13, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 1.5;
      for (let s = -1; s <= 1; s += 2) {
        ctx.beginPath();
        ctx.moveTo(shX + 1, pelvY - 13); ctx.lineTo(shX + 1 + s * 7.5, pelvY - 17);
        ctx.moveTo(shX + 1, pelvY - 13); ctx.lineTo(shX + 1 + s * 8, pelvY - 12);
        ctx.moveTo(shX + 1, pelvY - 13); ctx.lineTo(shX + 1 + s * 7, pelvY - 7);
        ctx.stroke();
      }

      // Front Leg
      drawSuitSeg(5, pelvY + 2, swing ? 16 : 16, swing ? -27 : -19, 7.0, 5.4, '#1b56db');
      drawSuitSeg(swing ? 16 : 16, swing ? -27 : -19, swing ? 8 : 15, swing ? -12 : -3, 5.4, 3.8, '#e62429');

      // Athletic Spider-Man Head
      const hx = shX + 3;
      const hy = shY - 11;
      ctx.beginPath();
      ctx.ellipse(hx, hy, 11.5, 14, 0.08, 0, Math.PI * 2);
      ctx.fillStyle = '#e62429';
      ctx.fill();
      ctx.lineWidth = 2.6;
      ctx.strokeStyle = INK;
      ctx.stroke();

      // Subtle Web Lines on Mask
      ctx.strokeStyle = 'rgba(18, 18, 26, 0.34)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(hx, hy - 14); ctx.lineTo(hx, hy + 13);
      ctx.moveTo(hx - 11, hy - 2); ctx.lineTo(hx + 11, hy - 2);
      ctx.stroke();

      // Expressive Big White Comic Spider-Man Lenses
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(hx + 2, hy - 2);
      ctx.quadraticCurveTo(hx + 7, hy - 11, hx + 11.5, hy - 5);
      ctx.quadraticCurveTo(hx + 9.5, hy + 2, hx + 2, hy + 1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(hx - 1, hy - 2);
      ctx.quadraticCurveTo(hx - 6, hy - 10, hx - 9.5, hy - 4);
      ctx.quadraticCurveTo(hx - 8, hy + 2, hx - 1, hy + 1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Front Arm (Web-Shooting Pose!)
      const fx = boss.state === 'throw' ? shX + 26 : (swing ? shX + 18 : shX + 18);
      const fy = boss.state === 'throw' ? shY + 2 : (swing ? shY - 18 : shY + 12);
      drawSuitSeg(shX + 6, shY + 3, (shX + fx) * 0.5 + 2, (shY + fy) * 0.5 + 4, 5.4, 4.4, '#1b56db');
      drawSuitSeg((shX + fx) * 0.5 + 2, (shY + fy) * 0.5 + 4, fx, fy, 4.5, 3.6, '#e62429');

      // Circling Dizzy Stars when resting (clear cue for kids!)
      if (boss.state === 'rest') {
        for (let k = 0; k < 3; k++) {
          const ang = t * 5 + (k * Math.PI * 2) / 3;
          const sx = hx + Math.cos(ang) * 24;
          const sy = hy - 22 + Math.sin(ang) * 7;
          drawStarShape(ctx, sx, sy, 5, 7, 3.5);
          ctx.fillStyle = '#ffd229';
          ctx.fill();
          ctx.lineWidth = 1.8;
          ctx.strokeStyle = INK;
          ctx.stroke();
        }
      }

      ctx.restore();

      // Comic Speech Bubble above Spider-Man!
      if (boss.speech && boss.speechTimer > 0) {
        ctx.save();
        ctx.font = '900 14px "Trebuchet MS", sans-serif';
        const tw = ctx.measureText(boss.speech).width;
        const bw = Math.max(100, tw + 26);
        const bh = 32;
        const bx = cx - bw / 2;
        const by = boss.y - 54;

        roundRect(ctx, bx, by, bw, bh, 12);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = INK;
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(cx - 7, by + bh - 1);
        ctx.lineTo(cx + 7, by + bh - 1);
        ctx.lineTo(cx, by + bh + 10);
        ctx.closePath();
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = INK;
        ctx.textAlign = 'center';
        ctx.fillText(boss.speech, cx, by + 21);
        ctx.restore();
      }
    }

    _drawMegaExplosion(ctx, exp, t) {
      const elapsed = exp.maxLife - exp.life;
      const prog = Math.max(0, Math.min(1, elapsed / exp.maxLife));

      ctx.save();
      ctx.translate(exp.x, exp.y);
      if (exp.scale && exp.scale !== 1) {
        ctx.scale(exp.scale, exp.scale);
      }

      // 1. Blinding EMP White-Cyan Core Flash (0..0.28)
      if (prog < 0.35) {
        const flashAlpha = (1 - prog / 0.35) * 0.85;
        const flashR = 80 + prog * 480;
        const fg = ctx.createRadialGradient(0, 0, 10, 0, 0, flashR);
        fg.addColorStop(0, `rgba(255, 255, 255, ${flashAlpha})`);
        fg.addColorStop(0.45, `rgba(126, 232, 255, ${flashAlpha * 0.85})`);
        fg.addColorStop(0.8, `rgba(255, 110, 20, ${flashAlpha * 0.5})`);
        fg.addColorStop(1, 'rgba(255, 50, 0, 0)');
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.arc(0, 0, flashR, 0, Math.PI * 2);
        ctx.fill();
      }

      // 2. Three Expanding Concentric Shockwave Rings (Cyan Plasma, Gold Fire, Crimson Blast!)
      const rings = [
        { delay: 0.0, maxR: 420, color: '#21d4fd', width: 14 },
        { delay: 0.08, maxR: 360, color: '#ffd229', width: 12 },
        { delay: 0.16, maxR: 300, color: '#ff3a4d', width: 10 }
      ];
      for (const r of rings) {
        const rp = (prog - r.delay) / (1 - r.delay);
        if (rp <= 0 || rp >= 1) continue;
        const ease = 1 - Math.pow(1 - rp, 3);
        const rad = 25 + ease * r.maxR;
        ctx.save();
        ctx.globalAlpha = Math.max(0, (1 - rp) * 0.9);
        ctx.strokeStyle = r.color;
        ctx.lineWidth = r.width * (1 - rp * 0.65);
        ctx.beginPath();
        ctx.arc(0, 0, rad, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // 3. Staggered Billowing Comic Fireball Plumes across the Mecha's colossal frame!
      for (const puff of exp.puffs) {
        const pp = (elapsed - puff.delay) / puff.dur;
        if (pp <= 0 || pp >= 1) continue;
        const grow = pp < 0.3 ? (pp / 0.3) : (1 + (pp - 0.3) * 0.35);
        const alpha = pp > 0.6 ? (1 - (pp - 0.6) / 0.4) : 1;
        const rad = puff.r * grow;
        const px = puff.ox;
        const py = puff.oy - pp * 46;

        ctx.save();
        ctx.globalAlpha = Math.max(0, alpha);
        // Dark smoke comic outline cloud
        ctx.fillStyle = pp > 0.55 ? '#262335' : '#ff4d00';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(px, py, rad, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Bright golden-yellow fiery heart
        if (pp < 0.72) {
          ctx.fillStyle = '#ffd229';
          ctx.beginPath();
          ctx.arc(px - rad * 0.12, py - rad * 0.12, rad * 0.66, 0, Math.PI * 2);
          ctx.fill();
        }
        // White-hot flash center
        if (pp < 0.38) {
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(px, py, rad * 0.36, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      ctx.restore();
    }

    _drawParticle(ctx, pt) {
      const alpha = Math.max(0, pt.life / pt.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(pt.x, pt.y);
      ctx.rotate(pt.rot || 0);

      if (pt.shape === 'star') {
        drawStarShape(ctx, 0, 0, 5, pt.size, pt.size * 0.45);
        ctx.fillStyle = pt.color;
        ctx.fill();
        ctx.lineWidth = 1.6;
        ctx.strokeStyle = INK;
        ctx.stroke();
      } else if (pt.shape === 'confetti') {
        ctx.fillStyle = pt.color;
        ctx.fillRect(-pt.size, -pt.size * 0.5, pt.size * 2, pt.size);
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.2;
        ctx.strokeRect(-pt.size, -pt.size * 0.5, pt.size * 2, pt.size);
      } else {
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(0, 0, pt.size, 0, Math.PI * 2);
        ctx.fill();
        if (pt.outline) {
          ctx.lineWidth = 2;
          ctx.strokeStyle = INK;
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    _drawComicPopup(ctx, pop) {
      const progress = 1 - pop.life / pop.maxLife;
      const scale = progress < 0.2 ? 0.5 + (progress / 0.2) * 0.65 : 1.15 - progress * 0.15;
      const alpha = pop.life < 0.25 ? pop.life / 0.25 : 1;

      ctx.save();
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.translate(pop.x, pop.y);
      ctx.scale(scale, scale);
      ctx.rotate(pop.rot || -0.08);

      // Jagged starburst behind comic word
      drawStarShape(ctx, 0, 0, 9, pop.burstR || 34, (pop.burstR || 34) * 0.62);
      ctx.fillStyle = pop.bg || '#ffd229';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = INK;
      ctx.stroke();

      ctx.font = '900 18px "Trebuchet MS", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 4;
      ctx.strokeStyle = INK;
      ctx.strokeText(pop.text, 0, 1);
      ctx.fillStyle = pop.color || '#ffffff';
      ctx.fillText(pop.text, 0, 1);
      ctx.restore();
    }
  }

  window.CarnageGame.Renderer = Renderer;
})();
