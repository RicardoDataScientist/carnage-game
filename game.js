(function () {
  const CG = window.CarnageGame;
  const LEVELS = CG.LEVELS;
  const SoundEngine = CG.SoundEngine;
  const Renderer = CG.Renderer;

  const GRAVITY = 1850;
  const MOVE_SPEED = 245;
  const JUMP_VEL = -680;
  const DOUBLE_JUMP_VEL = -620;
  const BOUNCE_VEL = -940;
  const GRAPPLE_RANGE = 325;
  const STORAGE_KEY = 'carnage_aventura_progress_v1';

  const COMIC_HITS = ['POW!', 'ZAP!', 'BAM!', 'WHAM!', 'SPLASH!'];
  const CONFETTI_COLORS = ['#ff2a44', '#ffd229', '#21d4fd', '#ff7b1c', '#9b5de5', '#00f5d4'];
  const GIANT_SCALES = [1.0, 1.75, 2.6, 3.55];

  class GameController {
    constructor() {
      this.canvas = document.getElementById('game-canvas');
      this.renderer = new Renderer(this.canvas);
      this.sound = new SoundEngine();

      // UI Elements
      this.ui = {
        gameShell: document.getElementById('game-shell'),
        hud: document.getElementById('hud'),
        hearts: document.getElementById('hud-hearts'),
        superFill: document.getElementById('hud-super-fill'),
        superFill2: document.getElementById('hud-super-fill2'),
        superTier: document.getElementById('hud-super-tier'),
        superHint: document.getElementById('hud-super-hint'),
        giantBox: document.getElementById('hud-giant-box'),
        giantIcon: document.getElementById('hud-giant-icon'),
        giantLabel: document.getElementById('hud-giant-label'),
        giantFill: document.getElementById('hud-giant-fill'),
        giantTime: document.getElementById('hud-giant-time'),
        mechaBox: document.getElementById('hud-mecha-box'),
        btnCarnageMecha: document.getElementById('btn-carnage-mecha'),
        trexChoiceOverlay: document.getElementById('trex-choice-overlay'),
        keycapDock: document.getElementById('keycap-dock'),
        dockLblB: document.getElementById('dock-lbl-b'),
        dockLblWebshot: document.getElementById('dock-lbl-webshot'),
        dockIcoV: document.getElementById('dock-ico-v'),
        dockKeyMecha: document.getElementById('dock-key-mecha'),
        dockLblMecha: document.getElementById('dock-lbl-mecha'),
        dockIco0: document.getElementById('dock-ico-0'),
        dockIcoComma: document.getElementById('dock-ico-comma'),
        dockKeySuper: document.getElementById('dock-key-super'),
        dockLblNum: document.getElementById('dock-lbl-num'),
        dockGroupExit: document.getElementById('dock-group-exit'),
        dockGroupWebshot: document.getElementById('dock-group-webshot'),
        vkeys: Array.from(document.querySelectorAll('#keycap-dock [data-vkey]')),
        stageName: document.getElementById('hud-stage-name'),
        stars: document.getElementById('hud-stars'),
        score: document.getElementById('hud-score'),
        bossWrap: document.getElementById('boss-bar-wrap'),
        bossNameTag: document.getElementById('boss-name-tag'),
        bossFill: document.getElementById('boss-hp-fill'),
        bossSegments: document.getElementById('boss-segments'),
        toast: document.getElementById('toast-banner'),
        menuOverlay: document.getElementById('menu-overlay'),
        helpOverlay: document.getElementById('help-overlay'),
        pauseOverlay: document.getElementById('pause-overlay'),
        resultOverlay: document.getElementById('result-overlay'),
        resultBadge: document.getElementById('result-badge'),
        resultTitle: document.getElementById('result-title'),
        resultStars: document.getElementById('result-stars'),
        resultMessage: document.getElementById('result-message'),
        resultScore: document.getElementById('result-score'),
        resultDefeated: document.getElementById('result-defeated'),
        btnResultNext: document.getElementById('btn-result-next'),
        btnResultRetry: document.getElementById('btn-result-retry'),
        btnMute: document.getElementById('btn-mute'),
        btnTouchToggle: document.getElementById('btn-touch-toggle'),
        btnFullscreen: document.getElementById('btn-fullscreen'),
        btnMenuFullscreen: document.getElementById('btn-menu-fullscreen'),
        menuFsLabel: document.getElementById('menu-fs-label'),
        touchControls: document.getElementById('touch-controls'),
        touchGrapple: document.getElementById('touch-grapple'),
        touchSuper: document.getElementById('touch-super'),
        touchWebshot: document.getElementById('touch-webshot'),
        touchTendril: document.getElementById('touch-tendril'),
        touchAttack: document.getElementById('touch-attack')
      };

      this.mode = 'menu'; // menu | playing | paused | result
      this.difficulty = 'easy'; // easy | normal
      this.selectedLevelIdx = 'infinite'; // 'infinite' | 0 | 1 | 2
      this.progress = this._loadProgress();
      this.touchVisible = Boolean(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);

      // Input state
      this.keys = {
        left: false,
        right: false,
        up: false,
        down: false,
        jump: false,
        attack: false,
        grapple: false,
        webShot: false,
        superPower: false,
        tendrilStorm: false
      };
      this.prevKeys = { ...this.keys };
      this.attackBuffer = 0;
      this.webShotBuffer = 0;
      this.superBuffer = 0;
      this.tendrilBuffer = 0;

      this.state = {
        time: 0,
        level: null,
        camera: { x: 0, y: 170, zoom: 1.46 },
        shakeTime: 0,
        shakeIntensity: 0,
        player: null,
        movingPlatforms: [],
        awnings: [],
        grapples: [],
        checkpoints: [],
        crates: [],
        vehicles: [],
        orbs: [],
        hearts: [],
        stars: [],
        enemies: [],
        projectiles: [],
        particles: [],
        explosions: [],
        fallingParts: [],
        destroyedBuildings: new Set(),
        bigExplosion: null,
        popups: [],
        nearestGrapple: null,
        score: 0,
        defeatedCount: 0,
        starsCollected: 0,
        bossActive: false,
        boss: null,
        bossVictoryTimer: 0,
        bossAidTimer: 0,
        reachedCheckpoint: null
      };

      this.toastTimer = 0;
      this.lastFrameTime = performance.now();

      this._bindUI();
      this._bindInputs();
      this._refreshMenuUI();
      requestAnimationFrame((ts) => this._loop(ts));
    }

    _loadProgress() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && Array.isArray(parsed.stars)) {
            return {
              stars: parsed.stars,
              bestDistance: Number(parsed.bestDistance) || 0,
              bestInfiniteScore: Number(parsed.bestInfiniteScore) || 0
            };
          }
        }
      } catch (e) {
        // Ignore storage restrictions
      }
      return { stars: [0, 0, 0], bestDistance: 0, bestInfiniteScore: 0 };
    }

    _saveProgress() {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.progress));
      } catch (e) {
        // Ignore storage restrictions
      }
    }

    _bindUI() {
      // Difficulty buttons
      document.querySelectorAll('.diff-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.difficulty = btn.dataset.diff;
          document.querySelectorAll('.diff-btn').forEach((b) => b.classList.remove('active'));
          btn.classList.add('active');
          this.sound.orb();
        });
      });

      // Stage cards (Infinite Mode + 3 Story Stages)
      document.querySelectorAll('.stage-card').forEach((card) => {
        card.addEventListener('click', () => {
          const raw = card.dataset.level;
          this.selectedLevelIdx = raw === 'infinite' ? 'infinite' : (Number(raw) || 0);
          this._refreshMenuUI();
          this.sound.orb();
        });
      });

      document.getElementById('btn-play-main').addEventListener('click', (e) => {
        e.currentTarget.blur();
        this.startLevel(this.selectedLevelIdx);
      });

      document.getElementById('btn-controls-help').addEventListener('click', () => {
        this.ui.helpOverlay.classList.remove('hidden');
        this.sound.orb();
      });

      document.getElementById('btn-help-close').addEventListener('click', () => {
        this.ui.helpOverlay.classList.add('hidden');
        this.sound.orb();
      });

      document.getElementById('btn-pause').addEventListener('click', () => this.togglePause());
      document.getElementById('btn-resume').addEventListener('click', () => this.togglePause(false));
      document.getElementById('btn-restart-pause').addEventListener('click', () => {
        this.ui.pauseOverlay.classList.add('hidden');
        this.startLevel(this.selectedLevelIdx);
      });
      document.getElementById('btn-menu-pause').addEventListener('click', () => this.returnToMenu());

      this.ui.btnMute.addEventListener('click', () => {
        const muted = this.sound.toggleMute();
        this.ui.btnMute.textContent = muted ? '🔇' : '🔊';
        if (!muted && this.mode === 'playing') {
          this.sound.startMusic(this.state.bossActive);
        }
      });

      this.ui.btnTouchToggle.addEventListener('click', (e) => {
        e.currentTarget.blur();
        this.touchVisible = !this.touchVisible;
        this._syncTouchVisibility();
      });

      const handleFullscreenClick = (e) => {
        e.currentTarget.blur();
        this.toggleFullscreen();
      };
      if (this.ui.btnFullscreen) {
        this.ui.btnFullscreen.addEventListener('click', handleFullscreenClick);
      }
      if (this.ui.btnMenuFullscreen) {
        this.ui.btnMenuFullscreen.addEventListener('click', handleFullscreenClick);
      }
      document.addEventListener('fullscreenchange', () => this._syncFullscreenUI());
      document.addEventListener('webkitfullscreenchange', () => this._syncFullscreenUI());
      this._syncFullscreenUI();

      this.ui.btnResultNext.addEventListener('click', () => {
        if (this.ui.btnResultNext.dataset.action === 'checkpoint') {
          this._respawnFromCheckpoint();
        } else if (this.selectedLevelIdx === 'infinite') {
          this.startLevel('infinite');
        } else {
          const nextIdx = (Number(this.selectedLevelIdx) + 1) % LEVELS.length;
          this.selectedLevelIdx = nextIdx;
          this.startLevel(nextIdx);
        }
      });

      this.ui.btnResultRetry.addEventListener('click', () => {
        this.startLevel(this.selectedLevelIdx);
      });

      document.getElementById('btn-result-menu').addEventListener('click', () => {
        this.returnToMenu();
      });

      // Mecha T-Rex Defeated Choice Buttons + Exit Cockpit Button
      const btnDestroy = document.getElementById('btn-trex-destroy');
      const btnPilot = document.getElementById('btn-trex-pilot');
      const btnExitMecha = document.getElementById('btn-exit-mecha');
      if (btnDestroy) {
        btnDestroy.addEventListener('click', (e) => {
          e.currentTarget.blur();
          this._chooseDestroyTrex();
        });
      }
      if (btnPilot) {
        btnPilot.addEventListener('click', (e) => {
          e.currentTarget.blur();
          this._chooseEnterTrex();
        });
      }
      if (btnExitMecha) {
        btnExitMecha.addEventListener('click', (e) => {
          e.currentTarget.blur();
          this._exitMechaTrex();
        });
      }
      if (this.ui.btnCarnageMecha) {
        this.ui.btnCarnageMecha.addEventListener('click', (e) => {
          e.currentTarget.blur();
          this.toggleCarnageMecha();
        });
      }
      if (this.ui.superHint) {
        this.ui.superHint.addEventListener('click', (e) => {
          e.currentTarget.blur();
          if (this.mode === 'playing') this.superBuffer = 0.25;
        });
      }
    }

    _bindInputs() {
      const mapKey = (e, isDown) => {
        const code = e.code;
        const key = e.key;
        const isNumpad = e.location === 3;
        switch (code) {
          case 'ArrowLeft':
          case 'KeyA':
            this.keys.left = isDown;
            return true;
          case 'ArrowRight':
          case 'KeyD':
            this.keys.right = isDown;
            return true;
          case 'ArrowUp':
          case 'KeyW':
            this.keys.up = isDown;
            return true;
          case 'ArrowDown':
          case 'KeyS':
            this.keys.down = isDown;
            return true;
          case 'Space':
            this.keys.jump = isDown;
            return true;
          case 'KeyB':
            this.keys.tendrilStorm = isDown;
            if (isDown) this.tendrilBuffer = 0.2;
            return true;
          case 'KeyV':
          case 'KeyH':
          case 'Numpad1':
          case 'NumpadAdd':
            this.keys.webShot = isDown;
            if (isDown) this.webShotBuffer = 0.18;
            return true;
          case 'KeyZ':
          case 'KeyJ':
          case 'KeyF':
          case 'Numpad0':
            this.keys.attack = isDown;
            if (isDown) this.attackBuffer = 0.16;
            return true;
          case 'KeyX':
          case 'KeyK':
          case 'KeyE':
          case 'ShiftLeft':
          case 'ShiftRight':
          case 'NumpadDecimal':
          case 'NumpadComma':
            this.keys.grapple = isDown;
            return true;
          case 'KeyC':
          case 'KeyL':
          case 'KeyQ':
          case 'NumpadEnter':
          case 'Enter':
            this.keys.superPower = isDown;
            if (isDown) this.superBuffer = 0.22;
            return true;
          default:
            // Fallback for ABNT2 numpad keys when NumLock is toggled or OS remaps code
            if (isNumpad && (key === '0' || key === 'Insert')) {
              this.keys.attack = isDown;
              if (isDown) this.attackBuffer = 0.16;
              return true;
            }
            if (isNumpad && (key === ',' || key === '.' || key === 'Delete' || key === 'Decimal' || key === 'Separator')) {
              this.keys.grapple = isDown;
              return true;
            }
            if (isNumpad && (key === '1' || key === 'End' || key === '+')) {
              this.keys.webShot = isDown;
              if (isDown) this.webShotBuffer = 0.18;
              return true;
            }
            if (key === 'Enter') {
              this.keys.superPower = isDown;
              if (isDown) this.superBuffer = 0.22;
              return true;
            }
            return false;
        }
      };

      window.addEventListener('keydown', (e) => {
        // Handle 1 / 2 quick choice when Mecha T-Rex Defeated Choice Modal is open!
        if (this.mode === 'trex_choice') {
          if (e.code === 'Digit1' || e.code === 'Numpad1') {
            e.preventDefault();
            this._chooseDestroyTrex();
          } else if (e.code === 'Digit2' || e.code === 'Numpad2') {
            e.preventDefault();
            this._chooseEnterTrex();
          }
          return;
        }
        // Press M anytime to transform between Carnage <-> LEGO Carnage Mecha!
        if (this.mode === 'playing' && e.code === 'KeyM') {
          e.preventDefault();
          this.toggleCarnageMecha();
          return;
        }
        // Press E to hop back out of the Mecha T-Rex anytime!
        if (this.mode === 'playing' && e.code === 'KeyE' && this.state.player && this.state.player.inMechaTrex) {
          e.preventDefault();
          this._exitMechaTrex();
          return;
        }
        if (e.code === 'Escape' || e.code === 'KeyP') {
          if (this.mode === 'playing' || this.mode === 'paused') {
            e.preventDefault();
            this.togglePause();
          } else if (!this.ui.helpOverlay.classList.contains('hidden')) {
            this.ui.helpOverlay.classList.add('hidden');
          }
          return;
        }
        if (this.mode === 'playing' && mapKey(e, true)) {
          e.preventDefault();
        }
      });

      window.addEventListener('keyup', (e) => {
        mapKey(e, false);
      });

      window.addEventListener('blur', () => {
        Object.keys(this.keys).forEach((k) => (this.keys[k] = false));
      });

      // Touch Controls Binding (pointer events work seamlessly on touch & mouse)
      document.querySelectorAll('.touch-btn').forEach((btn) => {
        const action = btn.dataset.action;
        const keyMap = {
          left: 'left',
          right: 'right',
          up: 'up',
          down: 'down',
          jump: 'jump',
          attack: 'attack',
          webShot: 'webShot',
          tendrilStorm: 'tendrilStorm',
          grapple: 'grapple',
          super: 'superPower'
        };
        const prop = keyMap[action];
        if (!prop) return;

        const press = (e) => {
          e.preventDefault();
          this.keys[prop] = true;
          if (prop === 'attack') this.attackBuffer = 0.16;
          if (prop === 'webShot') this.webShotBuffer = 0.18;
          if (prop === 'tendrilStorm') this.tendrilBuffer = 0.2;
          if (prop === 'superPower') this.superBuffer = 0.22;
          btn.classList.add('pressed');
        };
        const release = (e) => {
          e.preventDefault();
          this.keys[prop] = false;
          btn.classList.remove('pressed');
        };
        btn.addEventListener('pointerdown', press);
        btn.addEventListener('pointerup', release);
        btn.addEventListener('pointercancel', release);
        btn.addEventListener('pointerleave', release);
      });

      // Mouse / Tap directly on Canvas: shoot Fireballs if piloting Mecha T-Rex, else shoot Free Web!
      this.canvas.addEventListener('pointerdown', (e) => {
        if (this.mode !== 'playing') return;
        if (e.button === 0) {
          const p = this.state.player;
          if (p && (p.frozenTimer || 0) > 0) return;
          if (p && p.inMechaTrex) {
            const worldPt = this._clientToWorld(e.clientX, e.clientY);
            if (worldPt && Math.abs(worldPt.x - (p.x + p.w / 2)) > 20) {
              p.facing = worldPt.x >= p.x + p.w / 2 ? 1 : -1;
            }
            this._fireMechaBreath(3, worldPt);
            return;
          }
          if (p && p.inCarnageMecha) {
            const worldPt = this._clientToWorld(e.clientX, e.clientY);
            if (worldPt) {
              this._fireMechaMissile(worldPt);
            }
            return;
          }
          const worldPt = this._clientToWorld(e.clientX, e.clientY);
          if (worldPt) {
            // If clicking directly on a bandit or Mecha T-Rex, shoot Hand Web to trap them!
            const clickedEnemy = this._findEnemyAtPoint(worldPt.x, worldPt.y, 44);
            if (clickedEnemy) {
              this._fireHandWeb(worldPt);
              return;
            }
            this.keys.grapple = true;
            this.mouseWebActive = true;
            this._startFreeWebSwing(worldPt);
          }
        }
      });

      const releaseCanvasWeb = () => {
        if (this.mouseWebActive) {
          this.mouseWebActive = false;
          this.keys.grapple = false;
        }
      };
      window.addEventListener('pointerup', releaseCanvasWeb);
      window.addEventListener('pointercancel', releaseCanvasWeb);
    }

    _clientToWorld(clientX, clientY) {
      const rect = this.canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return null;
      // Account for object-fit: contain letterboxing
      const canvasRatio = this.canvas.width / this.canvas.height;
      const elemRatio = rect.width / rect.height;
      let drawW = rect.width;
      let drawH = rect.height;
      let offX = 0;
      let offY = 0;
      if (elemRatio > canvasRatio) {
        drawW = rect.height * canvasRatio;
        offX = (rect.width - drawW) * 0.5;
      } else {
        drawH = rect.width / canvasRatio;
        offY = (rect.height - drawH) * 0.5;
      }
      const cx = ((clientX - rect.left - offX) / drawW) * this.canvas.width;
      const cy = ((clientY - rect.top - offY) / drawH) * this.canvas.height;
      const zoom = this.state.camera.zoom || 1;
      return {
        x: this.state.camera.x + cx / zoom,
        y: this.state.camera.y + cy / zoom
      };
    }

    _startFreeWebSwing(customAnchor = null) {
      const st = this.state;
      const p = st.player;
      const lv = st.level;
      if (!p || !lv || p.grappleTarget || p.grappleCooldown > 0) return;

      const gs = p.giantScale || 1;
      const pcx = p.x + p.w / 2;
      const pcy = p.y + p.h - 56 * gs;
      const minBound = st.bossActive && lv.bossArena ? lv.bossArena.leftWall + 25 : 25;
      const maxBound = st.bossActive && lv.bossArena
        ? lv.bossArena.rightWall - 25
        : (lv.infinite ? Infinity : lv.width - 25);

      let ax;
      let ay;
      if (customAnchor) {
        if (Math.abs(customAnchor.x - pcx) > 18) {
          p.facing = customAnchor.x >= pcx ? 1 : -1;
        }
        ax = Math.max(minBound, Math.min(maxBound, customAnchor.x));
        ay = Math.max(-240, Math.min(pcy - 95, customAnchor.y));
        const maxReach = 290 * Math.min(1.5, gs);
        const dClick = Math.hypot(ax - pcx, ay - pcy);
        if (dClick > maxReach) {
          ax = pcx + ((ax - pcx) / dClick) * maxReach;
          ay = pcy + ((ay - pcy) / dClick) * maxReach;
        }
      } else {
        const moveDir = (this.keys.right ? 1 : 0) - (this.keys.left ? 1 : 0);
        if (moveDir !== 0) p.facing = moveDir;
        ax = Math.max(minBound, Math.min(maxBound, pcx + p.facing * (205 + (gs - 1) * 70)));
        ay = Math.max(-240, p.y - 215 - (gs - 1) * 95);
      }

      const groundY = lv.groundY || 580;
      const launchingFromGround = p.onGround || p.y + p.h >= groundY - 14;
      if (launchingFromGround) {
        p.y -= 10;
        p.vy = -410;
        p.vx = p.facing * Math.max(245, Math.abs(p.vx));
      } else if (Math.abs(p.vx) < 210) {
        p.vx = p.facing * 235;
      }

      const dist = Math.hypot(ax - pcx, ay - (p.y + 18));
      p.grappleTarget = { x: ax, y: ay };
      p.grappleLen = launchingFromGround
        ? Math.max(125, Math.min(230, dist - 22))
        : Math.max(115, Math.min(255, dist));
      p.jumpsLeft = 2;
      p.onGround = false;
      p.climbing = false;
      p.ridingPlatform = null;
      p.scaleX = 0.85;
      p.scaleY = 1.18;

      this.sound.grapple();
      this._spawnPopup(ax, ay - 22, 'THWIP!', '#ffffff', '#e6192e', 30);
      this._spawnBurst(ax, ay, 8, '#0e0e16', 'circle');
      this._spawnBurst(ax, ay, 6, '#e6192e', 'star');
    }

    _findEnemyAtPoint(wx, wy, pad = 40) {
      for (const en of this.state.enemies) {
        if (en.dead) continue;
        if (wx >= en.x - pad && wx <= en.x + en.w + pad && wy >= en.y - pad && wy <= en.y + en.h + pad) {
          return en;
        }
      }
      return null;
    }

    _fireHandWeb(aimWorldPt = null) {
      const st = this.state;
      const p = st.player;
      if (!p || p.inMechaTrex || p.webShotCooldown > 0) return;

      const gs = p.giantScale || 1;
      const pcx = p.x + p.w / 2;

      if (aimWorldPt && Math.abs(aimWorldPt.x - pcx) > 16) {
        p.facing = aimWorldPt.x >= pcx ? 1 : -1;
      }

      const handX = pcx + p.facing * (34 * gs);
      const handY = p.y + p.h - 48 * gs;

      let targetX = handX + p.facing * 420;
      let targetY = handY - 12;

      if (aimWorldPt) {
        targetX = aimWorldPt.x;
        targetY = aimWorldPt.y;
      } else {
        // Kid-friendly forward auto-aim toward the closest bandit or Mecha T-Rex!
        let bestEnemy = null;
        let bestScore = Infinity;
        for (const en of st.enemies) {
          if (en.dead) continue;
          const ecx = en.x + en.w / 2;
          const dx = ecx - pcx;
          // Prefer enemies in front of Carnage (within 780px)
          if (dx * p.facing < -35) continue;
          const dist = Math.abs(dx);
          if (dist > 780) continue;
          // Slightly deprioritize already-bound enemies so Carnage can web fresh ones first
          const isG = this._isGiantMonster(en);
          const alreadyBound = isG ? (en.webLockTimer || 0) > 0 : (en.webTimer || 0) > 0;
          const score = dist + (alreadyBound ? 500 : 0);
          if (score < bestScore) {
            bestScore = score;
            bestEnemy = en;
          }
        }
        if (bestEnemy) {
          targetX = bestEnemy.x + bestEnemy.w / 2;
          if (this._isGiantMonster(bestEnemy)) {
            // Aim progressively up any colossal monster from FEET -> LEGS -> BELLY -> NECK -> HEAD!
            const stacks = bestEnemy.webStacks || 0;
            const zoneYs = [
              bestEnemy.y + bestEnemy.h - 38,
              bestEnemy.y + bestEnemy.h - 128,
              bestEnemy.y + bestEnemy.h - 228,
              bestEnemy.y + bestEnemy.h - 318,
              bestEnemy.y + 82
            ];
            targetY = zoneYs[Math.min(4, stacks)];
          } else {
            targetY = bestEnemy.y + bestEnemy.h * 0.45;
          }
        }
      }

      const ang = Math.atan2(targetY - handY, targetX - handX);
      const spd = 760;

      p.webShotTimer = 0.25;
      p.webShotCooldown = 0.22;
      p.scaleX = 1.13;
      p.scaleY = 0.93;

      st.projectiles.push({
        kind: 'handweb',
        x: handX,
        y: handY,
        originX: handX,
        originY: handY,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        r: Math.round(18 * Math.min(1.45, gs)),
        gravity: 45,
        friendly: true,
        life: 1.4,
        maxLife: 1.4
      });

      if (typeof this.sound.webShot === 'function') this.sound.webShot();
      else this.sound.grapple();
      this._spawnBurst(handX, handY, 6, '#ffffff', 'circle');
      this._spawnBurst(handX, handY, 4, '#e6192e', 'star');
    }

    _refreshMenuUI() {
      const bestEl = document.getElementById('menu-infinite-best');
      if (bestEl) {
        bestEl.textContent = `🏆 RECORDE: ${this.progress.bestDistance || 0}m`;
      }
      document.querySelectorAll('.stage-card').forEach((card) => {
        const raw = card.dataset.level;
        const key = raw === 'infinite' ? 'infinite' : Number(raw);
        card.classList.toggle('selected', key === this.selectedLevelIdx);
        if (raw !== 'infinite') {
          const idx = Number(raw);
          const starsEl = document.getElementById(`menu-stars-${idx}`);
          if (starsEl) {
            const earned = this.progress.stars[idx] || 0;
            starsEl.textContent = '★'.repeat(earned) + '☆'.repeat(3 - earned);
          }
        }
      });
    }

    _syncTouchVisibility() {
      const showTouch = this.mode === 'playing' && this.touchVisible;
      this.ui.touchControls.classList.toggle('hidden', !showTouch);
      if (this.ui.keycapDock) {
        const showDock = this.mode === 'playing' && !this.touchVisible;
        this.ui.keycapDock.classList.toggle('hidden', !showDock);
      }
    }

    _isFullscreen() {
      return Boolean(document.fullscreenElement || document.webkitFullscreenElement);
    }

    _syncFullscreenUI() {
      const active = this._isFullscreen();
      const buttons = [this.ui.btnFullscreen, this.ui.btnMenuFullscreen].filter(Boolean);
      for (const btn of buttons) {
        btn.classList.toggle('is-fullscreen', active);
        const enterIco = btn.querySelector('.fs-enter');
        const exitIco = btn.querySelector('.fs-exit');
        if (enterIco) enterIco.classList.toggle('hidden', active);
        if (exitIco) exitIco.classList.toggle('hidden', !active);
      }
      if (this.ui.btnFullscreen) {
        this.ui.btnFullscreen.title = active ? 'Sair da Tela Cheia (Esc)' : 'Modo Tela Cheia';
      }
      if (this.ui.menuFsLabel) {
        this.ui.menuFsLabel.textContent = active ? 'SAIR TELA CHEIA' : 'TELA CHEIA';
      }
    }

    toggleFullscreen() {
      const target = this.ui.gameShell || document.documentElement;
      try {
        if (!this._isFullscreen()) {
          const req = target.requestFullscreen || target.webkitRequestFullscreen;
          if (req) {
            const p = req.call(target);
            if (p && typeof p.catch === 'function') {
              p.catch(() => this.showToast('🖥️ Seu navegador bloqueou a tela cheia — tente F11!', 2.4));
            }
          } else {
            this.showToast('🖥️ Use F11 para ativar a tela cheia neste navegador!', 2.4);
          }
        } else {
          const exit = document.exitFullscreen || document.webkitExitFullscreen;
          if (exit) {
            const p = exit.call(document);
            if (p && typeof p.catch === 'function') p.catch(() => {});
          }
        }
      } catch (err) {
        this.showToast('🖥️ Use F11 para alternar tela cheia!', 2.4);
      }
      this.sound.orb();
    }

    showToast(text, duration = 2.6) {
      this.ui.toast.textContent = text;
      this.ui.toast.classList.remove('hidden');
      this.toastTimer = duration;
    }

    startLevel(levelIdx) {
      this.selectedLevelIdx = levelIdx;
      const isInfinite = levelIdx === 'infinite';
      const template = isInfinite ? CG.createInfiniteLevel() : LEVELS[levelIdx];
      const maxHearts = this.difficulty === 'easy' ? 6 : 4;

      this.sound.init();
      this.sound.stopMusic();

      this.state = {
        time: 0,
        level: isInfinite ? template : { ...template, platforms: template.platforms.map((p) => ({ ...p })), billboards: (template.billboards || []).map((b) => ({ ...b })) },
        camera: { x: 0, y: 170, zoom: 1.46 },
        shakeTime: 0,
        shakeIntensity: 0,
        player: {
          x: template.spawn.x,
          y: template.spawn.y,
          w: 44,
          h: 74,
          vx: 0,
          vy: 0,
          facing: 1,
          onGround: false,
          climbing: false,
          climbAnimPhase: 0,
          wallSlide: 0,
          coyoteTimer: 0,
          jumpBuffer: 0,
          jumpsLeft: 2,
          doubleJumpSpin: 0,
          attackTimer: 0,
          attackCooldown: 0,
          attackHitSet: new Set(),
          tendrilTimer: 0,
          tendrilCooldown: 0,
          tendrilHitSet: new Set(),
          tendrilSeed: 0,
          webShotTimer: 0,
          webShotCooldown: 0,
          grappleTarget: null,
          grappleLen: 180,
          grappleCooldown: 0,
          hearts: maxHearts,
          maxHearts: maxHearts,
          invulnTimer: 0,
          frozenTimer: 0,
          superEnergy: 0,
          superTimer: 0,
          wasSuper2x: false,
          giantTimer: 0,
          giantStage: 0,
          giantScale: 1,
          inMechaTrex: false,
          mechaFireFlash: 0,
          inCarnageMecha: false,
          mechaGunCooldown: 0,
          mechaGunFlash: 0,
          mechaFlameCooldown: 0,
          mechaFlameFlash: 0,
          mechaFlameSoundTimer: 0,
          mechaMissileCooldown: 0,
          mechaMissileFlash: 0,
          mechaLaserTimer: 0,
          mechaLaserTickCd: 0,
          scaleX: 1,
          scaleY: 1,
          lastSafeX: template.spawn.x,
          lastSafeY: template.spawn.y,
          rescueTimer: 0,
          ridingPlatform: null
        },
        movingPlatforms: template.movingPlatforms.map((mp) => ({
          ...mp,
          baseX: mp.x,
          baseY: mp.y,
          dx: 0,
          dy: 0,
          phase: 0
        })),
        awnings: template.awnings.map((aw) => ({ ...aw, h: 20, bounceAnim: 0 })),
        grapples: (template.grapples || []).map((g) => ({ ...g })),
        checkpoints: template.checkpoints.map((cp) => ({ ...cp, active: false })),
        crates: template.crates.map((cr) => ({ x: cr.x, y: cr.y, w: 44, h: 44, broken: false })),
        vehicles: (template.vehicles || []).map((v, i) => CG.createVehicleInstance(v, 5000 + i)),
        orbs: template.orbs.map((o) => ({ x: o.x, y: o.y, collected: false })),
        hearts: template.hearts.map((h) => ({ x: h.x, y: h.y, collected: false })),
        strawberries: (template.strawberries || []).map((sb) => ({ x: sb.x, y: sb.y, collected: false })),
        stars: template.stars.map((s) => ({ x: s.x, y: s.y, collected: false })),
        enemies: template.enemies.map((e, i) => CG.createEnemyInstance(e, i, this.difficulty, 0)),
        projectiles: [],
        particles: [],
        explosions: [],
        fallingParts: [],
        destroyedBuildings: new Set(),
        bigExplosion: null,
        popups: [],
        nearestGrapple: null,
        score: 0,
        defeatedCount: 0,
        starsCollected: 0,
        bossActive: false,
        boss: template.hasBoss ? this._createBoss(template.bossArena) : null,
        bossVictoryTimer: 0,
        bossAidTimer: 0,
        reachedCheckpoint: null,
        // Infinite procedural world streaming state
        nextChunkX: 680,
        chunkCount: 0,
        lastArchetype: -1,
        nextEnemyId: 100,
        distanceMeters: 0,
        zoneIndex: 0
      };

      if (isInfinite) {
        this._streamInfiniteWorld();
      }

      Object.keys(this.keys).forEach((k) => (this.keys[k] = false));
      this.prevKeys = { ...this.keys };

      this.mode = 'playing';
      this.ui.menuOverlay.classList.add('hidden');
      this.ui.helpOverlay.classList.add('hidden');
      this.ui.pauseOverlay.classList.add('hidden');
      this.ui.resultOverlay.classList.add('hidden');
      if (this.ui.trexChoiceOverlay) this.ui.trexChoiceOverlay.classList.add('hidden');
      this.pendingTrex = null;
      this._lastUiMode = null;
      this.ui.hud.classList.remove('hidden');
      this.ui.bossWrap.classList.add('hidden');
      this.ui.stageName.textContent = template.shortName;
      this._syncTouchVisibility();
      this._updateHUD();
      this.sound.startMusic(false);
      const endMark = template.name.endsWith('!') ? '' : '!';
      this.showToast(`🚀 ${template.name}${endMark}`, 2.4);
    }

    _createBoss(arena) {
      const maxHp = this.difficulty === 'easy' ? 10 : 14;
      return {
        x: arena.bossSpawnX,
        y: arena.floorY - 104,
        w: 66,
        h: 104,
        vx: 0,
        vy: 0,
        facing: -1,
        hp: maxHp,
        maxHp,
        state: 'waiting', // waiting | intro | throw | swing | rest | defeated
        stateTimer: 0,
        throwsLeft: 0,
        throwCooldown: 0,
        swingStartX: arena.bossSpawnX,
        swingTargetX: arena.leftWall + 140,
        swingAnchorX: (arena.leftWall + arena.rightWall) / 2,
        swingProgress: 0,
        hitFlash: 0,
        invulnTimer: 0,
        scaleX: 1,
        scaleY: 1,
        speech: '',
        speechTimer: 0,
        gone: false
      };
    }

    _respawnFromCheckpoint() {
      const cp = this.state.reachedCheckpoint;
      if (!cp) {
        this.startLevel(this.selectedLevelIdx);
        return;
      }
      const p = this.state.player;
      p.x = cp.x - p.w / 2;
      p.y = cp.y - p.h - 4;
      p.vx = 0;
      p.vy = 0;
      p.hearts = p.maxHearts;
      p.invulnTimer = 2.0;
      p.grappleTarget = null;
      p.lastSafeX = p.x;
      p.lastSafeY = p.y;

      // Reset boss if needed so player gets a fresh duel
      if (this.state.level.hasBoss && this.state.bossActive) {
        this.state.bossActive = false;
        this.state.boss = this._createBoss(this.state.level.bossArena);
        this.state.projectiles = [];
        this.ui.bossWrap.classList.add('hidden');
      }

      this.mode = 'playing';
      this.ui.resultOverlay.classList.add('hidden');
      this.ui.hud.classList.remove('hidden');
      this._syncTouchVisibility();
      this._updateHUD();
      this.sound.startMusic(false);
      this.showToast('🚩 De volta ao Checkpoint! Vamos nessa!', 2.2);
    }

    togglePause(force) {
      if (this.mode !== 'playing' && this.mode !== 'paused') return;
      const shouldPause = typeof force === 'boolean' ? force : this.mode === 'playing';
      if (shouldPause) {
        this.mode = 'paused';
        this.ui.pauseOverlay.classList.remove('hidden');
        this._syncTouchVisibility();
      } else {
        this.mode = 'playing';
        this.ui.pauseOverlay.classList.add('hidden');
        this._syncTouchVisibility();
      }
    }

    returnToMenu() {
      if (this.state.level && this.state.level.infinite) {
        this._saveProgress();
      }
      this.mode = 'menu';
      this.sound.stopMusic();
      this.ui.hud.classList.add('hidden');
      this.ui.pauseOverlay.classList.add('hidden');
      this.ui.resultOverlay.classList.add('hidden');
      if (this.ui.trexChoiceOverlay) this.ui.trexChoiceOverlay.classList.add('hidden');
      this.pendingTrex = null;
      this.ui.bossWrap.classList.add('hidden');
      this.ui.toast.classList.add('hidden');
      this.ui.menuOverlay.classList.remove('hidden');
      this._syncTouchVisibility();
      this._refreshMenuUI();
    }

    _loop(now) {
      const dt = Math.min(0.033, Math.max(0.001, (now - this.lastFrameTime) / 1000));
      this.lastFrameTime = now;

      try {
        if (this.mode === 'menu') {
          this.state.time += dt;
          this.renderer.renderMenuScene(this.state.time);
        } else if (this.mode === 'playing') {
          this._update(dt);
          this.renderer.render(this.state);
        } else {
          // paused or result: keep rendering frozen frame nicely
          this.renderer.render(this.state);
        }
      } catch (err) {
        console.error('Game loop error:', err);
      }

      requestAnimationFrame((ts) => this._loop(ts));
    }

    _justPressed(key) {
      return this.keys[key] && !this.prevKeys[key];
    }

    _justReleased(key) {
      return !this.keys[key] && this.prevKeys[key];
    }

    _update(dt) {
      const st = this.state;
      st.time += dt;

      // CINEMATIC BIG EXPLOSION CUTSCENE: Freezes the entire world during close-up & sky laser!
      if (st.bigExplosion) {
        this._updateBigExplosionCinematic(dt);
        this._updateHUD();
        this.prevKeys = { ...this.keys };
        return;
      }

      if (st.shakeTime > 0) st.shakeTime = Math.max(0, st.shakeTime - dt);
      if (this.toastTimer > 0) {
        this.toastTimer -= dt;
        if (this.toastTimer <= 0) this.ui.toast.classList.add('hidden');
      }

      // 0. Stream Infinite Procedural City Chunks & Cleanup behind camera
      if (st.level && st.level.infinite) {
        this._streamInfiniteWorld();
      }

      // 1. Update Moving Platforms
      for (const mp of st.movingPlatforms) {
        mp.phase += dt * mp.speed;
        const t = (Math.sin(mp.phase) + 1) * 0.5;
        const nx = mp.baseX + mp.moveX * t;
        const ny = mp.baseY + mp.moveY * t;
        mp.dx = nx - mp.x;
        mp.dy = ny - mp.y;
        mp.x = nx;
        mp.y = ny;
      }

      // 2. Update Bouncy Awnings animation
      for (const aw of st.awnings) {
        if (aw.bounceAnim > 0) aw.bounceAnim = Math.max(0, aw.bounceAnim - dt * 3.5);
      }

      // 3. Update Player
      this._updatePlayer(dt);

      // 4. Update Collectibles, Crates, Checkpoints, Goal
      this._updateWorldItems(dt);

      // 5. Update Enemies & Projectiles
      this._updateEnemies(dt);
      this._updateProjectiles(dt);

      // 6. Update Boss (Stage 3)
      if (st.boss) {
        this._updateBoss(dt);
      }

      // 7. Particles & Popups
      this._updateFX(dt);

      // 8. Camera Follow
      this._updateCamera(dt);

      // 9. Update HUD & Touch Highlights
      this._updateHUD();

      this.prevKeys = { ...this.keys };
    }

    _streamInfiniteWorld() {
      const st = this.state;
      const lv = st.level;
      const p = st.player;

      // Track furthest distance reached in meters
      const dist = Math.floor(Math.max(0, p.x - 110) / 14);
      if (dist > st.distanceMeters) {
        st.distanceMeters = dist;
        if (dist > (this.progress.bestDistance || 0)) {
          this.progress.bestDistance = dist;
        }
      }

      // Dynamically cycle city atmosphere every 300m (Entardecer -> Neon -> Noite Estrelada -> ...)
      const themes = ['sunset', 'neon', 'night'];
      const zoneNames = [
        '🌅 NOVO ENTARDECER NA AVENIDA!',
        '🌆 ZONA NEON ALCANÇADA!',
        '🌙 NOITE ESTRELADA NA CIDADE!'
      ];
      const newZone = Math.floor(st.distanceMeters / 300);
      if (newZone > st.zoneIndex) {
        st.zoneIndex = newZone;
        const themeIdx = newZone % themes.length;
        lv.theme = themes[themeIdx];
        st.score += 200;
        this.sound.checkpoint();
        this._spawnPopup(p.x + p.w / 2, p.y - 30, `${newZone * 300}m!`, '#12121a', '#ffd229', 42);
        this.showToast(`${zoneNames[themeIdx]} • ${newZone * 300}m (+200 pts)`, 2.8);
      }

      // Generate new randomized chunks well ahead of the camera
      const generateAhead = st.camera.x + 2300;
      while (st.nextChunkX < generateAhead) {
        const chunk = CG.generateInfiniteChunk(
          st.chunkCount,
          st.nextChunkX,
          this.difficulty,
          st.nextEnemyId,
          st.lastArchetype
        );
        lv.platforms.push(...chunk.platforms);
        st.movingPlatforms.push(...chunk.movingPlatforms);
        st.awnings.push(...chunk.awnings);
        st.crates.push(...chunk.crates);
        st.vehicles.push(...(chunk.vehicles || []));
        st.orbs.push(...chunk.orbs);
        st.hearts.push(...chunk.hearts);
        st.strawberries.push(...(chunk.strawberries || []));
        st.stars.push(...chunk.stars);
        st.enemies.push(...chunk.enemies);

        st.nextEnemyId = chunk.nextEnemyId;
        st.lastArchetype = chunk.archetype;
        st.nextChunkX += chunk.chunkWidth;
        st.chunkCount++;
      }

      // Prune old entities far behind the camera so memory stays flat forever
      const cutoff = st.camera.x - 1050;
      if (cutoff > 200) {
        lv.platforms = lv.platforms.filter((pl) => pl.infinite || pl.x + pl.w > cutoff);
        lv.billboards = (lv.billboards || []).filter((b) => b.x + b.w > cutoff);
        st.movingPlatforms = st.movingPlatforms.filter((mp) => mp.baseX + mp.w + Math.abs(mp.moveX) > cutoff);
        st.awnings = st.awnings.filter((aw) => aw.x + aw.w > cutoff);
        st.crates = st.crates.filter((cr) => !cr.broken && cr.x + cr.w > cutoff);
        st.vehicles = (st.vehicles || []).filter((v) => !v.destroyed && v.x + v.w > cutoff);
        st.orbs = st.orbs.filter((o) => !o.collected && o.x > cutoff);
        st.hearts = st.hearts.filter((h) => !h.collected && h.x > cutoff);
        st.strawberries = (st.strawberries || []).filter((sb) => !sb.collected && sb.x > cutoff);
        st.stars = st.stars.filter((s) => !s.collected && s.x > cutoff);
        st.enemies = st.enemies.filter((e) => !e.dead && (e.maxX > cutoff || e.x + e.w > cutoff));
      }
    }

    _updatePlayer(dt) {
      const st = this.state;
      const p = st.player;
      const lv = st.level;

      // Decay timers
      if (p.coyoteTimer > 0) p.coyoteTimer -= dt;
      if (p.jumpBuffer > 0) p.jumpBuffer -= dt;
      if (this.attackBuffer > 0) this.attackBuffer = Math.max(0, this.attackBuffer - dt);
      if (this.webShotBuffer > 0) this.webShotBuffer = Math.max(0, this.webShotBuffer - dt);
      if (this.superBuffer > 0) this.superBuffer = Math.max(0, this.superBuffer - dt);
      if (this.tendrilBuffer > 0) this.tendrilBuffer = Math.max(0, this.tendrilBuffer - dt);
      if (p.doubleJumpSpin > 0) p.doubleJumpSpin = Math.max(0, p.doubleJumpSpin - dt);
      if (p.attackTimer > 0) p.attackTimer = Math.max(0, p.attackTimer - dt);
      if (p.attackCooldown > 0) p.attackCooldown = Math.max(0, p.attackCooldown - dt);
      if (p.webShotTimer > 0) p.webShotTimer = Math.max(0, p.webShotTimer - dt);
      if (p.webShotCooldown > 0) p.webShotCooldown = Math.max(0, p.webShotCooldown - dt);
      if (p.tendrilTimer > 0) p.tendrilTimer = Math.max(0, p.tendrilTimer - dt);
      if (p.tendrilCooldown > 0) p.tendrilCooldown = Math.max(0, p.tendrilCooldown - dt);
      if (p.mechaFireFlash > 0) p.mechaFireFlash = Math.max(0, p.mechaFireFlash - dt);
      if (p.mechaGunCooldown > 0) p.mechaGunCooldown = Math.max(0, p.mechaGunCooldown - dt);
      if (p.mechaGunFlash > 0) p.mechaGunFlash = Math.max(0, p.mechaGunFlash - dt);
      if (p.mechaFlameCooldown > 0) p.mechaFlameCooldown = Math.max(0, p.mechaFlameCooldown - dt);
      if (p.mechaFlameFlash > 0) p.mechaFlameFlash = Math.max(0, p.mechaFlameFlash - dt);
      if (p.mechaFlameSoundTimer > 0) p.mechaFlameSoundTimer = Math.max(0, p.mechaFlameSoundTimer - dt);
      if (p.mechaMissileCooldown > 0) p.mechaMissileCooldown = Math.max(0, p.mechaMissileCooldown - dt);
      if (p.mechaMissileFlash > 0) p.mechaMissileFlash = Math.max(0, p.mechaMissileFlash - dt);
      if (p.mechaLaserTimer > 0) p.mechaLaserTimer = Math.max(0, p.mechaLaserTimer - dt);
      if (p.mechaLaserTickCd > 0) p.mechaLaserTickCd = Math.max(0, p.mechaLaserTickCd - dt);
      if (p.grappleCooldown > 0) p.grappleCooldown = Math.max(0, p.grappleCooldown - dt);
      if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);
      if (p.rescueTimer > 0) p.rescueTimer = Math.max(0, p.rescueTimer - dt);

      // ❄️ ICE QUEEN 2-SECOND PLAYER FREEZE STATE!
      if ((p.frozenTimer || 0) > 0) {
        p.frozenTimer = Math.max(0, p.frozenTimer - dt);
        this.attackBuffer = 0;
        this.webShotBuffer = 0;
        this.tendrilBuffer = 0;
        this.superBuffer = 0;
        p.vx = 0;
        p.vy = Math.min(820, p.vy + GRAVITY * dt);
        this._moveAndCollidePlayer(dt);
        const gY = lv.groundY || 580;
        if (p.y + p.h > gY) {
          p.y = gY - p.h;
          p.vy = 0;
          p.onGround = true;
        }
        if (Math.random() < 0.28) {
          this._spawnParticle(
            p.x + p.w / 2 + (Math.random() - 0.5) * 60,
            p.y + Math.random() * p.h - (p.inCarnageMecha ? 160 : 0),
            (Math.random() - 0.5) * 35,
            -35 - Math.random() * 45,
            '#b8f6ff',
            4.5,
            0.35,
            'star'
          );
        }
        if (p.frozenTimer === 0) {
          // Shatter free from the ice block!
          if (typeof this.sound.iceShatter === 'function') this.sound.iceShatter();
          else this.sound.crateBreak();
          this._addShake(5, 0.14);
          this._spawnPopup(p.x + p.w / 2, p.y - (p.inCarnageMecha ? 260 : 28), 'SOLTOU! ❄️', '#12121a', '#7ee8ff', 36);
          this._spawnBurst(p.x + p.w / 2, p.y - (p.inCarnageMecha ? 120 : -15), 22, '#9eeeff', 'confetti');
          this._spawnBurst(p.x + p.w / 2, p.y - (p.inCarnageMecha ? 120 : -15), 12, '#ffffff', 'star');
        }
        return;
      }

      // Giant Strawberry 10-Second Progressive 3-Stage Kaiju Growth! (1 -> 2 -> 3 strawberries!)
      if (p.giantTimer > 0) {
        p.giantTimer = Math.max(0, p.giantTimer - dt);
        if (p.giantTimer === 0) {
          p.giantStage = 0;
          if (typeof this.sound.giantShrink === 'function') this.sound.giantShrink();
          else this.sound.jump();
          this._spawnPopup(p.x + p.w / 2, p.y - 26, 'POOF!', '#12121a', '#ffd229', 30);
          this._spawnBurst(p.x + p.w / 2, p.y + p.h / 2, 12, '#ff4d6d', 'circle');
        }
      }
      const targetGiantScale = p.giantTimer > 0
        ? GIANT_SCALES[Math.min(3, Math.max(1, p.giantStage || 1))]
        : 1.0;
      p.giantScale += (targetGiantScale - p.giantScale) * Math.min(1, dt * 6.5);
      if (p.superTimer > 0) {
        p.superTimer = Math.max(0, p.superTimer - dt);
        const superMaxDur = p.mechaLaserTimer > 0 ? 3.4 : 4.8;
        p.superEnergy = (p.superTimer / superMaxDur) * 100;
        if (Math.random() < 0.45) {
          this._spawnParticle(
            p.x + p.w / 2 + (Math.random() - 0.5) * (p.inCarnageMecha ? 160 : 34),
            p.y + Math.random() * p.h - (p.inCarnageMecha ? 180 : 0),
            (Math.random() - 0.5) * 90,
            -60 - Math.random() * 80,
            p.mechaLaserTimer > 0 ? (Math.random() < 0.5 ? '#21d4fd' : '#ffffff') : (Math.random() < 0.5 ? '#ffd229' : '#ff2a44'),
            5.5,
            0.35,
            'star'
          );
        }
      }

      // Notify with hype chime the instant Double-SUPER (2x = 200%) unlocks BIG EXPLOSION!
      if (p.superEnergy >= 200 && !p.wasSuper2x) {
        p.wasSuper2x = true;
        if (typeof this.sound.superDoubleReady === 'function') this.sound.superDoubleReady();
        else this.sound.star();
        this._spawnPopup(p.x + p.w / 2, p.y - (p.inCarnageMecha ? 340 : 48), 'SUPER x2!! ☄️', '#7ee8ff', '#ff1e6b', 48);
        this.showToast('☄️ SUPER x2 CHEIO! APERTE [Num Enter] PARA O BIG EXPLOSION!!', 3.2);
      } else if (p.superEnergy < 200) {
        p.wasSuper2x = false;
      }

      // Smoothly return squash/stretch to (1, 1)
      p.scaleX += (1 - p.scaleX) * Math.min(1, dt * 14);
      p.scaleY += (1 - p.scaleY) * Math.min(1, dt * 14);

      // Super Power Activation:
      // - 200% (SUPER x2): CINEMATIC BIG EXPLOSION! (Freezes world + Face Close-up + Sky Laser + Explodes Skyscrapers!)
      // - 100..199% (SUPER 1x): 4-Blue-Laser KAMEHAMEHA in Carnage Mecha, else Super Furacão!
      if ((this._justPressed('superPower') || this.superBuffer > 0) && p.superEnergy >= 100 && p.superTimer <= 0) {
        this.superBuffer = 0;
        if (p.superEnergy >= 200) {
          this._startBigExplosion();
          return;
        } else if (p.inCarnageMecha) {
          p.superEnergy = 100;
          p.mechaLaserTimer = 3.4;
          p.mechaLaserTickCd = 0;
          p.superTimer = 3.4;
          p.invulnTimer = 3.8;
          if (typeof this.sound.kamehameha === 'function') this.sound.kamehameha();
          else this.sound.superActivate();
          this._addShake(14, 0.55);
          this._spawnPopup(p.x + p.w / 2 + p.facing * 95, p.y - 340, '⚡ KAMEHAMEHAAA!!', '#7ee8ff', '#0055ff', 62);
          this._spawnBurst(p.x + p.w / 2, p.y - 220, 30, '#21d4fd', 'star');
          this._spawnBurst(p.x + p.w / 2, p.y - 220, 18, '#ffffff', 'circle');
          this.showToast('⚡ KAMEHAMEHA! 4 LASERS AZUIS DOS TENTÁCULOS DO CARNAGE MECHA!', 3.2);
        } else {
          p.superEnergy = 100;
          p.superTimer = 4.8;
          p.invulnTimer = 5.0;
          this.sound.superActivate();
          this._addShake(8, 0.25);
          this._spawnPopup(p.x + p.w / 2, p.y - 24, 'FURACÃO!', '#ffd229', '#e6192e', 44);
          this._spawnBurst(p.x + p.w / 2, p.y + p.h / 2, 20, '#ffd229', 'star');
        }
      }

      // Active 4-Blue-Laser Kamehameha Beam Damage Corridor!
      if (p.inCarnageMecha && p.mechaLaserTimer > 0 && p.mechaLaserTimer < 3.16) {
        this._updateMechaKamehameha(dt);
      }

      // Screen-Wide Symbiote Tendril Storm (or Explosive Missile in Carnage Mecha / Mega 7-Fireball in Mecha T-Rex!)
      if ((this._justPressed('tendrilStorm') || this.tendrilBuffer > 0) && (p.inCarnageMecha ? p.mechaMissileCooldown <= 0 : p.tendrilCooldown <= 0)) {
        this.tendrilBuffer = 0;
        if (p.inMechaTrex) {
          p.tendrilCooldown = 1.1;
          this._fireMechaBreath(7, null);
          if (typeof this.sound.dinoRoar === 'function') this.sound.dinoRoar();
          this._spawnPopup(p.x + p.w / 2 + p.facing * 180, p.y - 320, '🔥 MEGA FOGO!', '#ffd229', '#e6192e', 52);
        } else if (p.inCarnageMecha) {
          this._fireMechaMissile(null);
        } else {
          p.tendrilTimer = 0.62;
          p.tendrilCooldown = 1.4;
          p.tendrilHitSet = new Set();
          p.tendrilSeed = Math.random() * 100;
          p.scaleX = 1.24;
          p.scaleY = 0.86;
          if (typeof this.sound.tendrilStorm === 'function') this.sound.tendrilStorm();
          else this.sound.whip();
          this._addShake(10, 0.28);
          this._spawnPopup(p.x + p.w / 2, p.y - 34, 'TENTÁCULOS!', '#ffd229', '#c81022', 46);
          this._spawnBurst(p.x + p.w / 2, p.y + p.h / 2, 22, '#e6192e', 'star');
          this._spawnBurst(p.x + p.w / 2, p.y + p.h / 2, 14, '#0c0c14', 'circle');
        }
      }

      // Free Web-Swinging: shoot a Symbiote Web ANYWHERE, ANYTIME!
      st.nearestGrapple = null;

      // Jump Input Buffer
      if (this._justPressed('jump')) {
        p.jumpBuffer = 0.14;
      }

      if (p.inCarnageMecha) {
        // =====================================================
        // 🤖 LEGO CARNAGE MECHA ARSENAL!
        // - Hold/Tap Num 0 / Z = 🔫 METRALHADORA (Rapid-Fire!)
        // - Hold/Tap V / Num , = 🔥 LANÇADOR DE FOGO (Flamethrower!)
        // - Tap B / Click      = 🚀 MÍSSIL QUE EXPLODE!
        // =====================================================
        if ((this.keys.attack || this.attackBuffer > 0) && p.mechaGunCooldown <= 0) {
          this.attackBuffer = 0;
          this._fireMechaMachineGun();
        }
        if ((this.keys.webShot || this.keys.grapple || this.webShotBuffer > 0) && p.mechaFlameCooldown <= 0) {
          this.webShotBuffer = 0;
          this._fireMechaFlamethrower();
        }
      } else {
        // Hand-Web Trap Shot (KeyV / Num 1): shoots sticky webbing from Carnage's hands to bind enemies!
        if ((this._justPressed('webShot') || this.webShotBuffer > 0) && p.webShotCooldown <= 0 && !p.inMechaTrex) {
          this.webShotBuffer = 0;
          this._fireHandWeb(null);
        }

        // Attack Input: Breathe Fireballs when piloting Mecha T-Rex, else Symbiote Blade Slash!
        if ((this._justPressed('attack') || this.attackBuffer > 0) && p.attackCooldown <= 0) {
          this.attackBuffer = 0;
          if (p.inMechaTrex) {
            p.attackCooldown = 0.34;
            this._fireMechaBreath(3, null);
          } else {
            p.attackTimer = 0.24;
            p.attackCooldown = 0.30;
            p.attackHitSet = new Set();
            p.scaleX = 1.18;
            p.scaleY = 0.9;
            this.sound.whip();
          }
        }

        // Grapple Key: Fireballs if piloting Mecha T-Rex, else Free Symbiote Web Swing!
        if (this._justPressed('grapple') && !p.grappleTarget && p.grappleCooldown <= 0) {
          if (p.inMechaTrex) {
            if (p.attackCooldown <= 0) {
              p.attackCooldown = 0.34;
              this._fireMechaBreath(3, null);
            }
          } else {
            this._startFreeWebSwing(null);
          }
        }
      }

      // Carry player along riding moving platform
      if (p.onGround && p.ridingPlatform) {
        p.x += p.ridingPlatform.dx;
        p.y += p.ridingPlatform.dy;
      }

      // Horizontal & Vertical Movement
      const moveDir = (this.keys.right ? 1 : 0) - (this.keys.left ? 1 : 0);
      const vertDir = (this.keys.down ? 1 : 0) - (this.keys.up ? 1 : 0);
      const maxSpd = p.superTimer > 0 ? MOVE_SPEED * 1.18 : MOVE_SPEED;
      const groundY = lv.groundY || 580;

      // Check if Carnage is in front of an intact climbable NYC building facade!
      const rawBldg = typeof CG.getBuildingAtX === 'function'
        ? CG.getBuildingAtX(lv, p.x + p.w / 2)
        : null;
      const bldg = (rawBldg && !(st.destroyedBuildings && st.destroyedBuildings.has(rawBldg.index)))
        ? rawBldg
        : null;

      // Latch onto building wall like Spider-Man:
      // - Press UP (↑ / W) while below a building roof to climb UP the facade
      // - Press DOWN (↓ / S) while standing right on a building roof to climb back DOWN the facade!
      const standingOnRoof = Boolean(bldg && p.onGround && Math.abs((p.y + p.h) - bldg.topY) <= 8);
      if (!p.inMechaTrex && !p.inCarnageMecha && !p.grappleTarget && !p.climbing && bldg) {
        if (this.keys.up && p.y + p.h > bldg.topY + 18) {
          p.climbing = true;
          p.onGround = false;
          p.ridingPlatform = null;
          p.vx = 0;
          p.vy = 0;
          p.jumpsLeft = 2;
          p.scaleX = 0.92;
          p.scaleY = 1.08;
          this._spawnBurst(p.x + p.w / 2, p.y + p.h * 0.5, 6, '#e6192e', 'circle');
        } else if (this.keys.down && standingOnRoof) {
          p.climbing = true;
          p.onGround = false;
          p.ridingPlatform = null;
          p.y = bldg.topY - p.h + 22;
          p.vx = 0;
          p.vy = 0;
          p.jumpsLeft = 2;
        }
      }

      if (p.climbing) {
        // =====================================================
        // SPIDER-MAN BUILDING WALL-CLIMBING! (Back to camera; vaults onto rooftop at top!)
        // =====================================================
        const climbSpd = 225;
        if (moveDir !== 0) p.facing = moveDir;
        p.vx = moveDir * climbSpd;
        p.vy = vertDir * climbSpd;
        p.x += p.vx * dt;
        p.y += p.vy * dt;

        // Advance back-view climbing limb animation ONLY while crawling
        const crawlMag = Math.hypot(p.vx, p.vy);
        if (crawlMag > 10) {
          p.climbAnimPhase = (p.climbAnimPhase || 0) + dt * 9.5;
          if (Math.random() < 0.25) {
            this._spawnParticle(
              p.x + p.w / 2 + (Math.random() - 0.5) * 26,
              p.y + p.h * 0.4 + (Math.random() - 0.5) * 34,
              (Math.random() - 0.5) * 40,
              25 + Math.random() * 35,
              Math.random() < 0.5 ? '#e6192e' : '#12121a',
              3.5,
              0.25,
              'circle'
            );
          }
        }

        // Check building bounds while climbing
        const rawCurBldg = typeof CG.getBuildingAtX === 'function'
          ? CG.getBuildingAtX(lv, p.x + p.w / 2)
          : null;
        const curBldg = (rawCurBldg && !(st.destroyedBuildings && st.destroyedBuildings.has(rawCurBldg.index)))
          ? rawCurBldg
          : null;

        if (!curBldg) {
          // Crawled off the side edge of the building into the alley!
          p.climbing = false;
          p.jumpsLeft = 2;
        } else {
          // Reached the top of the building while climbing UP -> Vault cleanly ONTO the rooftop to walk!
          if (p.y + p.h <= curBldg.topY + 12 && vertDir <= 0) {
            p.y = curBldg.topY - p.h;
            p.climbing = false;
            p.onGround = true;
            p.vy = 0;
            p.coyoteTimer = 0.13;
            p.jumpsLeft = 2;
            p.scaleX = 1.15;
            p.scaleY = 0.86;
            this._spawnBurst(p.x + p.w / 2, curBldg.topY, 7, '#ffd229', 'circle');
          } else if (p.y + p.h >= groundY) {
            // Step back smoothly onto the street sidewalk at the bottom
            p.y = groundY - p.h;
            p.climbing = false;
            p.onGround = true;
            p.vy = 0;
            p.jumpsLeft = 2;
          }
        }

        // Press SPACE while climbing to leap dramatically off the skyscraper!
        if (p.jumpBuffer > 0) {
          p.climbing = false;
          p.jumpBuffer = 0;
          p.vy = JUMP_VEL;
          p.vx = moveDir !== 0 ? moveDir * 280 : p.facing * 130;
          p.jumpsLeft = 1;
          p.scaleX = 0.8;
          p.scaleY = 1.24;
          this.sound.jump();
          this._spawnBurst(p.x + p.w / 2, p.y + p.h * 0.6, 8, '#ffffff', 'circle');
        }
      } else if (p.grappleTarget) {
        // Free Symbiote Web-Swinging Physics!
        if (moveDir !== 0) {
          p.facing = moveDir;
          p.vx += moveDir * 720 * dt;
        }
        p.vy += GRAVITY * 0.88 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;

        // Lift web slightly if skimming close to the street so swings always feel effortless!
        if (p.y + p.h > groundY - 46) {
          p.grappleLen = Math.max(110, p.grappleLen - 85 * dt);
        }

        // Enforce elastic symbiote tendril radius around anchor
        const gx = p.grappleTarget.x;
        const gy = p.grappleTarget.y;
        const cx = p.x + p.w / 2;
        const cy = p.y + 18;
        const dx = cx - gx;
        const dy = cy - gy;
        const dist = Math.hypot(dx, dy) || 1;

        if (dist > p.grappleLen) {
          const nx = dx / dist;
          const ny = dy / dist;
          p.x = gx + nx * p.grappleLen - p.w / 2;
          p.y = gy + ny * p.grappleLen - 18;

          // Remove outward radial velocity for smooth pendulum swing
          const radial = p.vx * nx + p.vy * ny;
          if (radial > 0) {
            p.vx -= radial * nx;
            p.vy -= radial * ny;
          }
          p.vx = Math.max(-420, Math.min(420, p.vx * 1.001));
        }

        // Never dip below the city street while swinging
        if (p.y + p.h > groundY) {
          p.y = groundY - p.h;
          if (p.vy > 0) p.vy = -120;
        }

        // Release Web or Tap Jump to Sky-Vault out of the swing!
        if (this._justReleased('grapple') || !this.keys.grapple || p.jumpBuffer > 0) {
          p.grappleTarget = null;
          p.grappleCooldown = 0.12;
          p.jumpBuffer = 0;
          p.vy = Math.min(p.vy - 165, -575);
          p.vx += p.facing * 80;
          p.vx = Math.max(-390, Math.min(390, p.vx));
          p.jumpsLeft = 1;
          p.scaleX = 0.84;
          p.scaleY = 1.22;
          this.sound.jump();
          this._spawnBurst(p.x + p.w / 2, p.y + p.h / 2, 8, '#e6192e', 'circle');
        }
      } else {
        // Normal Running & Air Control (smooth, controlled stride)
        const accel = p.onGround ? 1900 : 1400;
        const friction = p.onGround ? 2100 : 600;
        if (moveDir !== 0) {
          p.facing = moveDir;
          p.vx += moveDir * accel * dt;
          if (Math.abs(p.vx) > maxSpd) {
            p.vx = Math.sign(p.vx) * Math.max(maxSpd, Math.abs(p.vx) - 1200 * dt);
          }
        } else {
          if (Math.abs(p.vx) <= friction * dt) p.vx = 0;
          else p.vx -= Math.sign(p.vx) * friction * dt;
        }

        // Jumping (Ground / Coyote / Wall Jump / Double Jump)
        if (p.jumpBuffer > 0) {
          if (p.coyoteTimer > 0) {
            // Regular Jump
            p.vy = p.superTimer > 0 ? JUMP_VEL * 1.1 : JUMP_VEL;
            p.onGround = false;
            p.ridingPlatform = null;
            p.coyoteTimer = 0;
            p.jumpBuffer = 0;
            p.jumpsLeft = 1;
            p.scaleX = 0.8;
            p.scaleY = 1.24;
            this.sound.jump();
            this._spawnBurst(p.x + p.w / 2, p.y + p.h, 6, '#ffffff', 'circle');
          } else if (p.wallSlide !== 0) {
            // Wall Jump!
            p.vy = -685;
            p.vx = -p.wallSlide * 410;
            p.facing = -p.wallSlide;
            p.wallSlide = 0;
            p.jumpBuffer = 0;
            p.jumpsLeft = 1;
            p.scaleX = 0.82;
            p.scaleY = 1.2;
            this.sound.jump();
            this._spawnBurst(p.x + p.w / 2, p.y + p.h / 2, 7, '#ff2a44', 'circle');
          } else if (p.jumpsLeft > 0) {
            // Double Jump!
            p.vy = p.superTimer > 0 ? DOUBLE_JUMP_VEL * 1.08 : DOUBLE_JUMP_VEL;
            p.jumpsLeft--;
            p.jumpBuffer = 0;
            p.doubleJumpSpin = 0.34;
            p.scaleX = 1.18;
            p.scaleY = 0.82;
            this.sound.doubleJump();
            this._spawnBurst(p.x + p.w / 2, p.y + p.h, 10, '#ff2a44', 'star');
          }
        }

        // Variable jump cut if Jump released while ascending
        if (this._justReleased('jump') && p.vy < -280) {
          p.vy *= 0.56;
        }

        // Gravity (gentler when wall-sliding)
        const g = p.wallSlide !== 0 && p.vy > 0 ? GRAVITY * 0.25 : GRAVITY;
        p.vy = Math.min(980, p.vy + g * dt);
        if (p.wallSlide !== 0 && p.vy > 190) p.vy = 190;

        // Resolve Horizontal & Vertical Collisions cleanly
        this._moveAndCollidePlayer(dt);
      }

      // Keep inside World / Boss Arena Bounds (Infinite Mode never stops on the right!)
      const minX = st.bossActive && lv.bossArena
        ? lv.bossArena.leftWall
        : (lv.infinite ? Math.max(0, st.camera.x - 220) : 0);
      const maxX = st.bossActive && lv.bossArena
        ? lv.bossArena.rightWall - p.w
        : (lv.infinite ? Infinity : lv.width - p.w);
      if (p.x < minX) {
        p.x = minX;
        p.vx = Math.max(0, p.vx);
      }
      if (p.x > maxX) {
        p.x = maxX;
        p.vx = Math.min(0, p.vx);
      }

      // Check Bouncy Awnings!
      for (const aw of st.awnings) {
        if (
          p.vy >= 0 &&
          p.x + p.w > aw.x + 4 &&
          p.x < aw.x + aw.w - 4 &&
          p.y + p.h >= aw.y - 4 &&
          p.y + p.h <= aw.y + 26
        ) {
          p.y = aw.y - p.h;
          p.vy = BOUNCE_VEL;
          p.onGround = false;
          p.grappleTarget = null;
          p.jumpsLeft = 1;
          p.scaleX = 0.72;
          p.scaleY = 1.32;
          aw.bounceAnim = 1;
          this.sound.bounce();
          this._spawnPopup(aw.x + aw.w / 2, aw.y - 24, 'BOING!', '#ffffff', '#ff7b1c', 32);
          this._spawnBurst(p.x + p.w / 2, aw.y, 10, '#ffd229', 'star');
        }
      }

      // Solid continuous city street guarantee (never fall out of the map!)
      if (p.y + p.h > groundY) {
        p.y = groundY - p.h;
        p.vy = 0;
        p.onGround = true;
        p.coyoteTimer = 0.13;
        p.jumpsLeft = 2;
      }
      // Keep top ceiling generous so walking & jumping on the highest 6-story rooftops feels effortless!
      if (p.y < -520) {
        p.y = -520;
        if (p.vy < 0) p.vy = 0;
      }
    }

    _moveAndCollidePlayer(dt) {
      const st = this.state;
      const p = st.player;
      const wasOnGround = p.onGround;
      const prevBottom = p.y + p.h;

      // Move X
      p.x += p.vx * dt;
      p.wallSlide = 0;

      // Solid Building Horizontal Collisions
      for (const plat of st.level.platforms) {
        if (plat.kind !== 'building') continue;
        if (this._overlaps(p.x, p.y, p.w, p.h, plat.x, plat.y + 6, plat.w, plat.h)) {
          if (p.vx > 0) {
            p.x = plat.x - p.w;
            p.vx = 0;
            if (!wasOnGround && this.keys.right && p.vy > -50) p.wallSlide = 1;
          } else if (p.vx < 0) {
            p.x = plat.x + plat.w;
            p.vx = 0;
            if (!wasOnGround && this.keys.left && p.vy > -50) p.wallSlide = -1;
          }
        }
      }

      // Move Y
      p.y += p.vy * dt;
      p.onGround = false;
      p.ridingPlatform = null;

      // Static Platforms Landing
      for (const plat of st.level.platforms) {
        const horizOverlap = p.x + p.w > plat.x + 2 && p.x < plat.x + plat.w - 2;
        if (!horizOverlap) continue;

        if (p.vy >= 0 && prevBottom <= plat.y + 18 && p.y + p.h >= plat.y) {
          p.y = plat.y - p.h;
          if (!wasOnGround && p.vy > 280) {
            p.scaleX = 1.2;
            p.scaleY = 0.82;
            if ((p.giantTimer > 0 || p.inMechaTrex || p.inCarnageMecha) && p.vy > 360) {
              this._addShake(8, 0.2);
              this._spawnBurst(p.x + p.w / 2, plat.y, 14, p.inMechaTrex ? '#21d4fd' : '#ffd229', 'circle');
            }
          }
          p.vy = 0;
          p.onGround = true;
          p.coyoteTimer = 0.13;
          p.jumpsLeft = 2;

          // Record safe ledge spot on static buildings for tendril rescue
          if (plat.kind === 'building' && p.x > plat.x + 18 && p.x + p.w < plat.x + plat.w - 18) {
            p.lastSafeX = p.x;
            p.lastSafeY = plat.y - p.h;
          }
        }
      }

      // Moving Platforms Landing (pass-through from below)
      for (const mp of st.movingPlatforms) {
        const horizOverlap = p.x + p.w > mp.x + 2 && p.x < mp.x + mp.w - 2;
        if (!horizOverlap) continue;
        if (p.vy >= 0 && prevBottom <= mp.y + 22 && p.y + p.h >= mp.y) {
          p.y = mp.y - p.h;
          p.vy = 0;
          p.onGround = true;
          p.coyoteTimer = 0.13;
          p.jumpsLeft = 2;
          p.ridingPlatform = mp;
        }
      }

      // Walkable City Skyscraper Rooftops! (Pass-through from below so you can climb or jump UP onto ANY roof!)
      if (!p.inMechaTrex && typeof CG.getBuildingAtX === 'function' && p.vy >= 0) {
        const bLeft = CG.getBuildingAtX(st.level, p.x + 8);
        const bRight = CG.getBuildingAtX(st.level, p.x + p.w - 8);
        const candidates = [];
        if (bLeft) candidates.push(bLeft);
        if (bRight && (!bLeft || bRight.index !== bLeft.index)) candidates.push(bRight);
        for (const roofBldg of candidates) {
          if (st.destroyedBuildings && st.destroyedBuildings.has(roofBldg.index)) continue;
          if (prevBottom <= roofBldg.topY + 18 && p.y + p.h >= roofBldg.topY) {
            p.y = roofBldg.topY - p.h;
            if (!wasOnGround && p.vy > 280) {
              p.scaleX = 1.2;
              p.scaleY = 0.82;
            }
            p.vy = 0;
            p.onGround = true;
            p.coyoteTimer = 0.13;
            p.jumpsLeft = 2;
            break;
          }
        }
      }
    }

    _getAttackBox() {
      const p = this.state.player;
      if (p.attackTimer <= 0) return null;
      const gs = p.giantScale || 1;
      const w = Math.round(142 * gs);
      const h = Math.round(104 * gs);
      const x = p.facing === 1 ? p.x + p.w * 0.35 : p.x + p.w * 0.65 - w;
      const y = p.y + p.h - h - 6;
      return { x, y, w, h };
    }

    _updateWorldItems(dt) {
      const st = this.state;
      const p = st.player;
      const pcx = p.x + p.w / 2;
      const pcy = p.y + p.h / 2;
      const atkBox = this._getAttackBox();
      const isSuper = p.superTimer > 0;

      // Orbs (with Super Magnet!)
      for (const orb of st.orbs) {
        if (orb.collected) continue;
        const dx = pcx - orb.x;
        const dy = pcy - orb.y;
        const dist = Math.hypot(dx, dy);
        if (isSuper && dist < 240 && dist > 1) {
          orb.x += (dx / dist) * 520 * dt;
          orb.y += (dy / dist) * 520 * dt;
        }
        if (dist < 42) {
          orb.collected = true;
          st.score += 10;
          if (!isSuper) p.superEnergy = Math.min(200, p.superEnergy + 6);
          this.sound.orb();
          this._spawnBurst(orb.x, orb.y, 5, '#ff2a44', 'circle');
        }
      }

      // Power Hearts (With Infinite Life, collecting a Heart grants +100 pts & +30% SUPER!)
      const gs = p.giantScale || 1;
      const pickupReach = 44 * Math.min(1.5, gs);
      for (const ht of st.hearts) {
        if (ht.collected) continue;
        if (Math.hypot(pcx - ht.x, pcy - ht.y) < pickupReach) {
          ht.collected = true;
          st.score += 100;
          if (!isSuper) p.superEnergy = Math.min(200, p.superEnergy + 30);
          this._spawnPopup(ht.x, ht.y - 20, '+SUPER!', '#ffffff', '#ff3864', 34);
          this.sound.heal();
          this._spawnBurst(ht.x, ht.y, 12, '#ff3864', 'star');
        }
      }

      // Giant Power-Up Strawberries! Progressive 3-Stage Growth (3 strawberries = Full Kaiju Size!)
      for (const sb of st.strawberries || []) {
        if (sb.collected) continue;
        const closeToFeet = Math.hypot(pcx - sb.x, pcy - sb.y) < pickupReach + 16;
        const withinGiantBody = (p.giantTimer > 0 || p.inMechaTrex)
          && Math.abs(pcx - sb.x) < 52 * (p.inMechaTrex ? 3.0 : gs)
          && sb.y >= p.y + p.h - 110 * (p.inMechaTrex ? 3.2 : gs)
          && sb.y <= p.y + p.h + 26;
        if (closeToFeet || withinGiantBody) {
          sb.collected = true;
          st.score += 120;
          if (p.inMechaTrex || p.inCarnageMecha) {
            if (!isSuper) p.superEnergy = Math.min(200, p.superEnergy + 35);
            this.sound.star();
            this._spawnPopup(sb.x, sb.y - 38, '🍓 +SUPER!', '#ffd229', '#e6192e', 44);
            this._spawnBurst(sb.x, sb.y, 18, '#ff1f42', 'star');
            continue;
          }
          const nextStage = Math.min(3, (p.giantStage || 0) + 1);
          const wasAlreadyMax = p.giantStage >= 3 && p.giantTimer > 0;
          p.giantStage = nextStage;
          p.giantTimer = 10.0;
          p.scaleX = 1.24;
          p.scaleY = 1.24;
          if (!isSuper) p.superEnergy = Math.min(200, p.superEnergy + 20);
          if (typeof this.sound.giantPowerUp === 'function') this.sound.giantPowerUp();
          else this.sound.star();
          this._addShake(5 + nextStage * 2.5, 0.24 + nextStage * 0.04);

          const stagePopups = [
            '',
            '🍓 1/3 GRANDE!',
            '🍓🍓 2/3 GIGANTE!',
            wasAlreadyMax ? '🍓 +10s KAIJU!' : '🍓🍓🍓 KAIJU MÁXIMO!'
          ];
          const stageToasts = [
            '',
            '🍓 MORANGO 1/3! Carnage cresceu! Pegue mais 2 para virar KAIJU!',
            '🍓🍓 MORANGO 2/3! SUPER GIGANTE! Falta só 1 para tamanho de prédio!',
            '🍓🍓🍓 KAIJU MÁXIMO (3/3)! TAMANHO DE PRÉDIO POR 10 SEGUNDOS!'
          ];
          this._spawnPopup(
            sb.x,
            sb.y - 38,
            stagePopups[nextStage],
            '#ffffff',
            nextStage >= 3 ? '#c81022' : '#e6192e',
            42 + nextStage * 4
          );
          this._spawnBurst(sb.x, sb.y, 14 + nextStage * 6, '#ff1f42', 'star');
          this._spawnBurst(sb.x, sb.y, 10 + nextStage * 4, '#2ec44d', 'confetti');
          this.showToast(stageToasts[nextStage], 2.5);
        }
      }

      // Secret Stars
      for (const star of st.stars) {
        if (star.collected) continue;
        if (Math.hypot(pcx - star.x, pcy - star.y) < 48) {
          star.collected = true;
          st.starsCollected++;
          st.score += 150;
          if (!isSuper) p.superEnergy = Math.min(200, p.superEnergy + 18);
          this.sound.star();
          this._spawnPopup(star.x, star.y - 24, 'ESTRELA!', '#12121a', '#ffd229', 38);
          this._spawnBurst(star.x, star.y, 16, '#ffd229', 'star');
        }
      }

      // Crates (break with Whip, Tendril Storm, Super, Giant/Mecha Stomp, or Stomp!)
      const isColossal = p.giantTimer > 0 || p.inMechaTrex || p.inCarnageMecha;
      const colScale = (p.inMechaTrex || p.inCarnageMecha) ? 3.45 : gs;
      const giantPadX = isColossal ? Math.round(48 * colScale) : 0;
      const giantPadTop = isColossal ? Math.round(92 * colScale) : 0;
      const tendrilRadius = p.tendrilTimer > 0 ? 450 * Math.min(1.5, gs) : 0;
      for (const cr of st.crates) {
        if (cr.broken) continue;
        const hitByWhip = atkBox && this._overlaps(atkBox.x, atkBox.y, atkBox.w, atkBox.h, cr.x, cr.y, cr.w, cr.h);
        const hitByTendrils = tendrilRadius > 0 && Math.hypot((cr.x + cr.w / 2) - pcx, (cr.y + cr.h / 2) - pcy) <= tendrilRadius;
        const hitBySuper = isSuper && this._overlaps(p.x - 10, p.y - 10, p.w + 20, p.h + 20, cr.x, cr.y, cr.w, cr.h);
        const hitByGiant = isColossal && this._overlaps(p.x - giantPadX, p.y - giantPadTop, p.w + giantPadX * 2, p.h + giantPadTop, cr.x, cr.y, cr.w, cr.h);
        const hitByStomp = p.vy > 100 && this._overlaps(p.x, p.y + p.h - 14, p.w, 18, cr.x, cr.y, cr.w, 18);

        if (hitByWhip || hitByTendrils || hitBySuper || hitByGiant || hitByStomp) {
          cr.broken = true;
          if (hitByStomp) p.vy = -520;
          st.score += 40;
          if (!isSuper) p.superEnergy = Math.min(200, p.superEnergy + 10);
          this.sound.crateBreak();
          this._addShake(4, 0.14);
          this._spawnPopup(cr.x + cr.w / 2, cr.y - 12, 'CRASH!', '#ffffff', '#ff7b1c', 32);
          this._spawnBurst(cr.x + cr.w / 2, cr.y + cr.h / 2, 12, '#f4a261', 'confetti');

          // Spawn surprise reward (Heart if hurt, else 3 orbs!)
          if (p.hearts < p.maxHearts && Math.random() < 0.5) {
            st.hearts.push({ x: cr.x + cr.w / 2, y: cr.y + 8, collected: false });
          } else {
            for (let k = -1; k <= 1; k++) {
              st.orbs.push({ x: cr.x + cr.w / 2 + k * 28, y: cr.y + 10 - Math.abs(k) * 10, collected: false });
            }
          }
        }
      }

      // Destructible Street Vehicles (Cars, Police Cruisers & Cargo Trucks — beat them up until they EXPLODE!)
      for (const v of st.vehicles || []) {
        if (v.destroyed) continue;
        if (v.hitFlash > 0) v.hitFlash = Math.max(0, v.hitFlash - dt);
        if (v.hitCooldown > 0) v.hitCooldown = Math.max(0, v.hitCooldown - dt);
        if (v.wobble > 0) v.wobble = Math.max(0, v.wobble - dt);

        // Damaged vehicles emit smoke & engine fire sparks!
        const hpFrac = v.hp / v.maxHp;
        if (hpFrac < 1 && Math.random() < (hpFrac <= 0.5 ? 0.35 : 0.14)) {
          const hoodX = v.dir >= 0 ? v.x + v.w * 0.78 : v.x + v.w * 0.22;
          const hoodY = v.y + (v.type === 'truck' ? 42 : 18);
          const isBurning = hpFrac <= 0.5 && Math.random() < 0.55;
          this._spawnParticle(
            hoodX + (Math.random() - 0.5) * 16,
            hoodY,
            (Math.random() - 0.5) * 35,
            -55 - Math.random() * 55,
            isBurning ? (Math.random() < 0.5 ? '#ff5500' : '#ffd229') : '#454859',
            isBurning ? 5.5 : 7,
            0.48,
            'circle'
          );
        }

        const hitKey = `v_${v.id}`;
        const hitByWhip = atkBox && !p.attackHitSet.has(hitKey) && this._overlaps(atkBox.x, atkBox.y, atkBox.w, atkBox.h, v.x, v.y, v.w, v.h);
        const hitByTendrils = tendrilRadius > 0 && !p.tendrilHitSet.has(hitKey) && Math.hypot((v.x + v.w / 2) - pcx, (v.y + v.h / 2) - pcy) <= tendrilRadius;
        const hitBySuper = isSuper && v.hitCooldown <= 0 && this._overlaps(p.x - 12, p.y - 12, p.w + 24, p.h + 24, v.x, v.y, v.w, v.h);
        const hitByGiant = isColossal && v.hitCooldown <= 0 && this._overlaps(p.x - giantPadX, p.y - giantPadTop, p.w + giantPadX * 2, p.h + giantPadTop, v.x, v.y, v.w, v.h);
        const hitByStomp = p.vy > 100 && v.hitCooldown <= 0 && this._overlaps(p.x, p.y + p.h - 14, p.w, 18, v.x, v.y, v.w, 22);

        if (hitByWhip) {
          p.attackHitSet.add(hitKey);
          this._hitVehicle(v, p.giantTimer > 0 ? 2 : 1, 'AMASSOU!');
        } else if (hitByTendrils) {
          p.tendrilHitSet.add(hitKey);
          this._hitVehicle(v, 2, 'CRASH!');
        } else if (hitBySuper) {
          this._hitVehicle(v, 2, 'SUPER CRASH!');
        } else if (hitByGiant) {
          this._hitVehicle(v, 2, 'MECHA CRASH!');
        } else if (hitByStomp) {
          p.vy = -520;
          p.jumpsLeft = 1;
          this._hitVehicle(v, 1, 'AMASSOU!');
        }
      }

      // Checkpoints
      for (const cp of st.checkpoints) {
        if (!cp.active && Math.abs(pcx - cp.x) < 48 && Math.abs(p.y + p.h - cp.y) < 90) {
          cp.active = true;
          st.reachedCheckpoint = { x: cp.x, y: cp.y };
          p.lastSafeX = cp.x - p.w / 2;
          p.lastSafeY = cp.y - p.h;
          this.sound.checkpoint();
          this._spawnPopup(cp.x, cp.y - 95, 'CHECKPOINT!', '#ffffff', '#e6192e', 38);
          this._spawnBurst(cp.x, cp.y - 60, 18, '#ffd229', 'star');
          this.showToast('🚩 Checkpoint ativado!', 2.0);
        }
      }

      // Finish Portal (Stages 1 & 2)
      if (st.level.goal) {
        const g = st.level.goal;
        if (Math.hypot(pcx - g.x, pcy - (g.y - 58)) < 60) {
          this._completeStage(false);
        }
      }
    }

    _updateEnemies(dt) {
      const st = this.state;
      const p = st.player;
      const atkBox = this._getAttackBox();
      const isSuper = p.superTimer > 0;
      const spawnedEnemies = [];

      for (const en of st.enemies) {
        if (en.dead) continue;
        if (en.hitFlash > 0) en.hitFlash = Math.max(0, en.hitFlash - dt);
        if (en.hitCooldown > 0) en.hitCooldown = Math.max(0, en.hitCooldown - dt);
        if ((en.flameTickCd || 0) > 0) en.flameTickCd = Math.max(0, en.flameTickCd - dt);
        if ((en.webHitAnim || 0) > 0) en.webHitAnim = Math.max(0, en.webHitAnim - dt);
        if ((en.partBreakAnim || 0) > 0) en.partBreakAnim = Math.max(0, en.partBreakAnim - dt);

        // Update Web-Trapped timers!
        const isGiant = this._isGiantMonster(en);
        let enemyWebFrozen = false;
        if (isGiant) {
          if ((en.webLockTimer || 0) > 0) {
            en.webLockTimer = Math.max(0, en.webLockTimer - dt);
            en.fireBurstLeft = 0;
            en.charge = 0;
            enemyWebFrozen = true;
            if (en.webLockTimer === 0) {
              // 5s immobilization finished -> Giant Kaiju rips free with a roar!
              en.webStacks = 0;
              en.shootTimer = 2.1;
              if (typeof this.sound.dinoRoar === 'function') this.sound.dinoRoar();
              this._addShake(9, 0.25);
              this._spawnPopup(en.x + en.w / 2, en.y + 85, 'ARREBENTOU!', '#ffd229', '#e6192e', 44);
              this._spawnBurst(en.x + en.w / 2, en.y + en.h * 0.45, 28, '#ffffff', 'circle');
              this._spawnBurst(en.x + en.w / 2, en.y + en.h * 0.45, 16, '#e6192e', 'star');
            }
          } else if ((en.webStacks || 0) > 0) {
            en.webDecayTimer = (en.webDecayTimer || 0) - dt;
            if (en.webDecayTimer <= 0) {
              en.webStacks = Math.max(0, en.webStacks - 1);
              en.webDecayTimer = en.webStacks > 0 ? 8.0 : 0;
            }
          }
        } else if ((en.webTimer || 0) > 0) {
          en.webTimer = Math.max(0, en.webTimer - dt);
          en.charge = 0;
          enemyWebFrozen = true;
          if (en.webTimer === 0) {
            this._spawnBurst(en.x + en.w / 2, en.y + en.h / 2, 10, '#ffffff', 'circle');
          }
        }

        // Ambient battle-damage sparks / frost mist / lava drips on ANY Kaiju that has lost parts!
        if (isGiant && (en.partsLeft ?? 5) < 5 && en.type !== 'lava_kaiju') {
          const missing = 5 - (en.partsLeft ?? 5);
          if (Math.random() < 0.08 + missing * 0.05) {
            const isIce = en.type === 'ice_wolf' || en.type === 'ice_queen';
            const isFire = en.type === 'red_dragon';
            const sparkCol = isIce
              ? (Math.random() < 0.5 ? '#b8f6ff' : '#ffffff')
              : (isFire
                ? (Math.random() < 0.5 ? '#ff5a00' : '#ffd229')
                : (Math.random() < 0.5 ? '#21d4fd' : '#ffd229'));
            this._spawnParticle(
              en.x + en.w * (0.2 + Math.random() * 0.6),
              en.y + en.h * (0.18 + Math.random() * 0.55),
              (Math.random() - 0.5) * 65,
              -55 - Math.random() * 75,
              sparkCol,
              4.5 + Math.random() * 3,
              0.38,
              Math.random() < 0.5 ? 'star' : 'circle'
            );
          }
        }

        // Movement & AI (Completely skipped while fully Web-Trapped!)
        if (!enemyWebFrozen && (en.type === 'patrol' || en.type === 'drone')) {
          en.x += en.dir * en.speed * dt;
          if (en.x <= en.minX) {
            en.x = en.minX;
            en.dir = 1;
          } else if (en.x + en.w >= en.maxX) {
            en.x = en.maxX - en.w;
            en.dir = -1;
          }
          if (en.type === 'drone') {
            en.y = en.baseY + Math.sin(st.time * 3.5 + en.id) * 16;
          }
        } else if (!enemyWebFrozen && en.type === 'spider_bot') {
          // 🕷️ ARANHA-ROBÔ SALTADORA: fast scuttle + springy spider leaps!
          en.x += en.dir * en.speed * dt;
          if (en.x <= en.minX) { en.x = en.minX; en.dir = 1; }
          else if (en.x + en.w >= en.maxX) { en.x = en.maxX - en.w; en.dir = -1; }
          en.hopTimer = (en.hopTimer ?? 1.4) - dt;
          if (en.y >= en.baseY && en.hopTimer <= 0) {
            en.vy = -450;
            en.hopTimer = this.difficulty === 'easy' ? 2.1 : 1.5;
            if (Math.abs(p.x - en.x) < 520) en.dir = p.x < en.x ? -1 : 1;
          }
          if (en.y < en.baseY || (en.vy || 0) < 0) {
            en.vy = (en.vy || 0) + 1380 * dt;
            en.y += en.vy * dt;
            if (en.y >= en.baseY) { en.y = en.baseY; en.vy = 0; }
          }
        } else if (!enemyWebFrozen && en.type === 'slime_beast') {
          // 🧪 MONSTRO GOSMA TÓXICO: bouncy toxic prowl + spits glowing acid blobs!
          en.x += en.dir * en.speed * dt;
          if (en.x <= en.minX) { en.x = en.minX; en.dir = 1; }
          else if (en.x + en.w >= en.maxX) { en.x = en.maxX - en.w; en.dir = -1; }
          const distP = Math.abs(p.x - en.x);
          if (distP < 560) {
            en.shootTimer -= dt;
            en.charge = Math.max(0, 1 - en.shootTimer / 0.7);
            if (en.shootTimer <= 0) {
              en.shootTimer = this.difficulty === 'easy' ? 2.8 : 2.1;
              en.charge = 0;
              const aimDir = p.x < en.x ? -1 : 1;
              en.dir = aimDir;
              st.projectiles.push({
                kind: 'acid',
                x: en.x + en.w / 2 + aimDir * 24,
                y: en.y + 32,
                vx: aimDir * (this.difficulty === 'easy' ? 235 : 300),
                vy: -220,
                r: 12,
                gravity: 460,
                friendly: false,
                life: 3.0
              });
            }
          } else {
            en.charge = 0;
          }
        } else if (!enemyWebFrozen && en.type === 'gargoyle') {
          // 🦇 GÁRGULA ALADA MUTANTE: dramatic sky swoops + purple sonic energy orbs!
          en.x += en.dir * en.speed * dt;
          if (en.x <= en.minX) { en.x = en.minX; en.dir = 1; }
          else if (en.x + en.w >= en.maxX) { en.x = en.maxX - en.w; en.dir = -1; }
          en.y = en.baseY + Math.sin(st.time * 2.8 + en.id) * 38;
          const distP = Math.abs(p.x - en.x);
          if (distP < 640) {
            en.shootTimer -= dt;
            en.charge = Math.max(0, 1 - en.shootTimer / 0.75);
            if (en.shootTimer <= 0) {
              en.shootTimer = this.difficulty === 'easy' ? 2.7 : 2.0;
              en.charge = 0;
              const dx = (p.x + p.w / 2) - (en.x + en.w / 2);
              const dy = (p.y + p.h / 2) - (en.y + en.h / 2);
              const ang = Math.atan2(dy, dx);
              const spd = this.difficulty === 'easy' ? 260 : 330;
              st.projectiles.push({
                kind: 'sonic',
                x: en.x + en.w / 2,
                y: en.y + en.h * 0.55,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd,
                r: 12,
                gravity: 0,
                friendly: false,
                life: 3.2
              });
            }
          } else {
            en.charge = 0;
          }
        } else if (!enemyWebFrozen && en.type === 'mega_gorilla') {
          // 🦍 GORILA KAIJU CIBORGUE (55 HP — Giant Leaps & Ground-Pound Shockwave Boulders!)
          const gCenter = en.x + en.w / 2;
          const pcx = p.x + p.w / 2;
          const distToPlayer = Math.abs(pcx - gCenter);
          const webSlow = Math.max(0.18, 1 - (en.webStacks || 0) * 0.2);

          if (en.y < en.baseY || (en.vy || 0) < 0) {
            en.vy = (en.vy || 0) + 1450 * dt;
            en.y += en.vy * dt;
            en.x += en.dir * en.speed * 1.45 * webSlow * dt;
            en.x = Math.max(en.minX, Math.min(en.maxX - en.w, en.x));
            if (en.y >= en.baseY) {
              en.y = en.baseY;
              en.vy = 0;
              // Seismic Ground-Pound on Landing!
              this._addShake(10, 0.28);
              if (typeof this.sound.crateBreak === 'function') this.sound.crateBreak();
              this._spawnPopup(gCenter, en.y + 80, 'SMASH! 🦍', '#ffd229', '#7b2ff7', 46);
              this._spawnBurst(gCenter, en.y + en.h, 16, '#9b5de5', 'star');
              for (const sd of [-1, 1]) {
                st.projectiles.push({
                  kind: 'boulder',
                  x: gCenter + sd * 90,
                  y: en.y + en.h - 28,
                  vx: sd * (this.difficulty === 'easy' ? 275 : 345),
                  vy: -240,
                  r: 19,
                  gravity: 540,
                  friendly: false,
                  life: 2.8
                });
              }
            }
          } else if (distToPlayer < 880) {
            en.dir = pcx < gCenter ? -1 : 1;
            en.shootTimer -= dt;
            if (en.shootTimer < 0.75) {
              en.charge = Math.max(0, 1 - en.shootTimer / 0.75);
            } else {
              en.charge = 0;
              en.x += en.dir * en.speed * 0.65 * webSlow * dt;
              en.x = Math.max(en.minX, Math.min(en.maxX - en.w, en.x));
            }
            if (en.shootTimer <= 0) {
              en.charge = 0;
              en.vy = -590;
              en.shootTimer = this.difficulty === 'easy' ? 3.2 : 2.4;
              if (typeof this.sound.dinoRoar === 'function') this.sound.dinoRoar();
              this._spawnPopup(gCenter, en.y + 30, 'ROAAAR! 🦍', '#ffd229', '#7b2ff7', 44);
            }
          } else {
            en.charge = 0;
            en.x += en.dir * en.speed * webSlow * dt;
            if (en.x <= en.minX) { en.x = en.minX; en.dir = 1; }
            else if (en.x + en.w >= en.maxX) { en.x = en.maxX - en.w; en.dir = -1; }
          }
        } else if (!enemyWebFrozen && en.type === 'kraken_mech') {
          // 🐙 POLVO KAIJU GIGANTE (70 HP — Writhing Tentacles & 3-Way Plasma Lightning Volley!)
          const kCenter = en.x + en.w / 2;
          const pcx = p.x + p.w / 2;
          const pcy = p.y + p.h * 0.5;
          const distToPlayer = Math.abs(pcx - kCenter);
          const webSlow = Math.max(0.18, 1 - (en.webStacks || 0) * 0.2);

          if (distToPlayer < 920) {
            en.dir = pcx < kCenter ? -1 : 1;
            en.shootTimer -= dt;
            if (en.shootTimer < 0.85) {
              en.charge = Math.max(0, 1 - en.shootTimer / 0.85);
            } else {
              en.charge = 0;
              en.x += en.dir * en.speed * 0.55 * webSlow * dt;
              en.x = Math.max(en.minX, Math.min(en.maxX - en.w, en.x));
            }
            if (en.shootTimer <= 0) {
              en.charge = 0;
              en.shootTimer = this.difficulty === 'easy' ? 2.9 : 2.2;
              if (typeof this.sound.fireBreath === 'function') this.sound.fireBreath();
              this._spawnPopup(kCenter, en.y + 40, 'ZAAAP! 🐙', '#7ee8ff', '#6a1b9a', 44);
              const eyeX = kCenter + en.dir * 45;
              const eyeY = en.y + 118;
              const baseAng = Math.atan2(pcy - eyeY, pcx - eyeX);
              const spd = this.difficulty === 'easy' ? 285 : 355;
              for (let k = -1; k <= 1; k++) {
                const a = baseAng + k * 0.22;
                st.projectiles.push({
                  kind: 'plasma',
                  x: eyeX,
                  y: eyeY,
                  vx: Math.cos(a) * spd,
                  vy: Math.sin(a) * spd,
                  r: 15,
                  gravity: 0,
                  friendly: false,
                  life: 3.4
                });
              }
              this._spawnBurst(eyeX, eyeY, 10, '#21d4fd', 'star');
            }
          } else {
            en.charge = 0;
            en.x += en.dir * en.speed * webSlow * dt;
            if (en.x <= en.minX) { en.x = en.minX; en.dir = 1; }
            else if (en.x + en.w >= en.maxX) { en.x = en.maxX - en.w; en.dir = -1; }
          }
        } else if (!enemyWebFrozen && en.type === 'ice_wolf') {
          // 🐺 LOBO DO GELO KAIJU (60 HP — Howls, Frost Lunge & 3-Way Ice Crystal Shards!)
          const wCenter = en.x + en.w / 2;
          const pcx = p.x + p.w / 2;
          const pcy = p.y + p.h * 0.5;
          const distToPlayer = Math.abs(pcx - wCenter);
          const webSlow = Math.max(0.18, 1 - (en.webStacks || 0) * 0.2);

          if (distToPlayer < 920) {
            en.dir = pcx < wCenter ? -1 : 1;
            en.shootTimer -= dt;
            if (en.shootTimer < 0.78) {
              en.charge = Math.max(0, 1 - en.shootTimer / 0.78);
            } else {
              en.charge = 0;
              en.x += en.dir * en.speed * 0.85 * webSlow * dt;
              en.x = Math.max(en.minX, Math.min(en.maxX - en.w, en.x));
            }
            if (en.shootTimer <= 0) {
              en.charge = 0;
              en.shootTimer = this.difficulty === 'easy' ? 2.7 : 2.0;
              if (typeof this.sound.wolfHowl === 'function') this.sound.wolfHowl();
              else if (typeof this.sound.dinoRoar === 'function') this.sound.dinoRoar();
              this._spawnPopup(wCenter + en.dir * 85, en.y + 38, 'AUUUU! ❄️', '#ffffff', '#00a8e8', 44);
              const mouthX = wCenter + en.dir * 145;
              const mouthY = en.y + 125;
              const baseAng = Math.atan2(pcy - mouthY, pcx - mouthX);
              const spd = this.difficulty === 'easy' ? 320 : 395;
              for (let k = -1; k <= 1; k++) {
                const a = baseAng + k * 0.19;
                st.projectiles.push({
                  kind: 'ice_shard',
                  x: mouthX,
                  y: mouthY,
                  vx: Math.cos(a) * spd,
                  vy: Math.sin(a) * spd,
                  r: 15,
                  gravity: 35,
                  friendly: false,
                  life: 3.2
                });
              }
              this._spawnBurst(mouthX, mouthY, 12, '#7ee8ff', 'star');
            }
          } else {
            en.charge = 0;
            en.x += en.dir * en.speed * webSlow * dt;
            if (en.x <= en.minX) { en.x = en.minX; en.dir = 1; }
            else if (en.x + en.w >= en.maxX) { en.x = en.maxX - en.w; en.dir = -1; }
          }
        } else if (!enemyWebFrozen && en.type === 'red_dragon') {
          // 🐉 DRAGÃO VERMELHO VOADOR KAIJU (80 HP — Soars Through Sky & Rains Dragon Fireballs!)
          const dCenter = en.x + en.w / 2;
          const pcx = p.x + p.w / 2;
          const pcy = p.y + p.h * 0.5;
          const distToPlayer = Math.abs(pcx - dCenter);
          const webSlow = Math.max(0.18, 1 - (en.webStacks || 0) * 0.2);

          // Majestic flying wing-swoop across the skyline!
          en.x += en.dir * en.speed * webSlow * dt;
          if (en.x <= en.minX) { en.x = en.minX; en.dir = 1; }
          else if (en.x + en.w >= en.maxX) { en.x = en.maxX - en.w; en.dir = -1; }
          en.y = en.baseY + Math.sin(st.time * 2.1 + en.id) * 62;

          if (en.fireBurstLeft > 0) {
            en.dir = pcx < dCenter ? -1 : 1;
            en.charge = 1;
            en.fireBurstTimer -= dt;
            if (en.fireBurstTimer <= 0) {
              en.fireBurstLeft--;
              en.fireBurstTimer = 0.22;
              const mouthX = dCenter + en.dir * 165;
              const mouthY = en.y + 112;
              const baseAng = Math.atan2(pcy - mouthY, pcx - mouthX);
              const spd = this.difficulty === 'easy' ? 330 : 405;
              const spread = (1 - en.fireBurstLeft) * 0.16;
              const ang = baseAng + spread;
              st.projectiles.push({
                kind: 'fire',
                x: mouthX,
                y: mouthY,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd,
                r: 20,
                gravity: 85,
                friendly: false,
                life: 3.4
              });
              if (typeof this.sound.fireBreath === 'function') this.sound.fireBreath();
              this._spawnBurst(mouthX, mouthY, 8, '#ff5500', 'star');
              if (en.fireBurstLeft <= 0) {
                en.charge = 0;
                en.shootTimer = this.difficulty === 'easy' ? 2.7 : 2.0;
              }
            }
          } else if (distToPlayer < 960) {
            en.shootTimer -= dt;
            if (en.shootTimer < 0.8) {
              en.charge = Math.max(0, 1 - en.shootTimer / 0.8);
            } else {
              en.charge = 0;
            }
            if (en.shootTimer <= 0) {
              en.dir = pcx < dCenter ? -1 : 1;
              en.fireBurstLeft = 3;
              en.fireBurstTimer = 0.02;
              if (typeof this.sound.dinoRoar === 'function') this.sound.dinoRoar();
              this._spawnPopup(dCenter, en.y + 20, 'ROAAAR! 🐉🔥', '#ffd229', '#c81022', 46);
            }
          } else {
            en.charge = 0;
          }
        } else if (!enemyWebFrozen && en.type === 'lava_minion') {
          // 🔥 MINION DE LAVA: flies out of the Lava Kaiju's mouth, splashes on the street & hops to attack Carnage!
          const gY = (st.level && st.level.groundY) || 580;
          const floorY = gY - en.h;
          if (en.airborneSpawn) {
            en.vy = (en.vy || 0) + 1320 * dt;
            en.x += (en.vx || 0) * dt;
            en.y += en.vy * dt;
            if (Math.random() < 0.55) {
              this._spawnParticle(
                en.x + en.w / 2,
                en.y + en.h / 2,
                (Math.random() - 0.5) * 60,
                -40 - Math.random() * 50,
                Math.random() < 0.5 ? '#ff5a00' : '#ffd229',
                5.5,
                0.32,
                'circle'
              );
            }
            if (en.y >= floorY) {
              en.y = floorY;
              en.baseY = floorY;
              en.vy = 0;
              en.vx = 0;
              en.airborneSpawn = false;
              en.minX = Math.max(10, en.x - 950);
              en.maxX = en.x + 950;
              this._spawnBurst(en.x + en.w / 2, gY - 6, 10, '#ff5a00', 'star');
              this._spawnPopup(en.x + en.w / 2, en.y - 16, 'PLOP! 🔥', '#ffd229', '#c81022', 26);
            }
          } else {
            const pcx = p.x + p.w / 2;
            const mcx = en.x + en.w / 2;
            const dx = pcx - mcx;
            if (Math.abs(dx) > 18 && Math.abs(dx) < 1200) {
              en.dir = dx >= 0 ? 1 : -1;
            }
            en.x += en.dir * en.speed * dt;
            if (en.x < 12) { en.x = 12; en.dir = 1; }
            if (st.level && !st.level.infinite && en.x + en.w > st.level.width - 12) {
              en.x = st.level.width - 12 - en.w;
              en.dir = -1;
            }
            en.hopTimer = (en.hopTimer ?? 1.2) - dt;
            if (en.y >= floorY - 1 && en.hopTimer <= 0 && Math.abs(dx) < 680) {
              en.vy = -410;
              en.hopTimer = this.difficulty === 'easy' ? 1.75 : 1.25;
              this._spawnBurst(en.x + en.w / 2, gY - 4, 5, '#ff6b00', 'circle');
            }
            if (en.y < floorY || (en.vy || 0) < 0) {
              en.vy = (en.vy || 0) + 1380 * dt;
              en.y += en.vy * dt;
              if (en.y >= floorY) {
                en.y = floorY;
                en.vy = 0;
              }
            }
            if (Math.random() < 0.16) {
              this._spawnParticle(
                en.x + en.w / 2 + (Math.random() - 0.5) * 28,
                en.y + 10,
                (Math.random() - 0.5) * 35,
                -45 - Math.random() * 55,
                Math.random() < 0.5 ? '#ff5a00' : '#ffd229',
                4,
                0.28,
                'circle'
              );
            }
          }
        } else if (!enemyWebFrozen && en.type === 'lava_kaiju') {
          // =================================================
          // 🌋 MONSTRO DE LAVA KAIJU (500 HP • 5 PARTES QUE CAEM A CADA 100 HITS + COSPE MINIONS DE LAVA!)
          // =================================================
          const lCenter = en.x + en.w / 2;
          const pcx = p.x + p.w / 2;
          const pcy = p.y + p.h * 0.5;
          const distToPlayer = Math.abs(pcx - lCenter);
          const webSlow = Math.max(0.18, 1 - (en.webStacks || 0) * 0.2);
          const partsLeft = typeof en.partsLeft === 'number' ? en.partsLeft : 5;

          // Rising magma sparks from exposed volcanic cracks (more intense as parts break off!)
          if (Math.random() < 0.18 + (5 - partsLeft) * 0.08) {
            this._spawnParticle(
              lCenter + (Math.random() - 0.5) * 220,
              en.y + 90 + Math.random() * 240,
              (Math.random() - 0.5) * 55,
              -65 - Math.random() * 85,
              Math.random() < 0.45 ? '#ffd229' : '#ff4d00',
              5.5 + Math.random() * 3.5,
              0.42,
              Math.random() < 0.35 ? 'star' : 'circle'
            );
          }

          if (distToPlayer < 1020) {
            en.dir = pcx < lCenter ? -1 : 1;
            en.shootTimer -= dt;
            if (en.shootTimer < 0.9) {
              en.charge = Math.max(0, 1 - en.shootTimer / 0.9);
            } else {
              en.charge = 0;
              en.x += en.dir * en.speed * 0.52 * webSlow * dt;
              en.x = Math.max(en.minX, Math.min(en.maxX - en.w, en.x));
            }
            if (en.shootTimer <= 0) {
              en.charge = 0;
              const rageMult = partsLeft <= 2 ? 0.82 : 1.0;
              en.shootTimer = (this.difficulty === 'easy' ? 3.4 : 2.55) * rageMult;
              const mouthX = lCenter + en.dir * 126;
              const mouthY = en.y + 132;

              // Count currently active lava minions so the street stays fun & smooth!
              let liveMinions = spawnedEnemies.filter((m) => m.type === 'lava_minion').length;
              for (const other of st.enemies) {
                if (!other.dead && other.type === 'lava_minion') liveMinions++;
              }

              if (liveMinions < 5) {
                const want = partsLeft <= 2 ? 3 : 2;
                const count = Math.min(want, 6 - liveMinions);
                if (typeof this.sound.volcanoRoar === 'function') this.sound.volcanoRoar();
                else if (typeof this.sound.dinoRoar === 'function') this.sound.dinoRoar();
                if (typeof this.sound.lavaSpit === 'function') this.sound.lavaSpit();
                this._addShake(8, 0.24);
                this._spawnPopup(lCenter + en.dir * 75, en.y + 38, 'CUSPE MINIONS! 🌋', '#ffd229', '#c81022', 48);
                this._spawnBurst(mouthX, mouthY, 18, '#ff5a00', 'star');
                this._spawnBurst(mouthX, mouthY, 10, '#ffd229', 'circle');

                const gY = (st.level && st.level.groundY) || 580;
                for (let k = 0; k < count; k++) {
                  const mId = (st.nextEnemyId = (st.nextEnemyId || 500) + 1);
                  const minion = CG.createEnemyInstance(
                    {
                      type: 'lava_minion',
                      x: mouthX - 30,
                      y: gY - 42,
                      minX: Math.max(10, mouthX - 950),
                      maxX: mouthX + 950,
                      dir: en.dir
                    },
                    mId,
                    this.difficulty,
                    0
                  );
                  minion.x = mouthX - minion.w / 2;
                  minion.y = mouthY - minion.h / 2;
                  minion.baseY = gY - minion.h;
                  minion.airborneSpawn = true;
                  const spreadDist = 230 + k * 125 + Math.random() * 55;
                  minion.vx = en.dir * spreadDist;
                  minion.vy = -420 - k * 55;
                  spawnedEnemies.push(minion);
                }
              } else {
                // Full pack of minions already active -> launch blazing magma fireballs!
                if (typeof this.sound.lavaSpit === 'function') this.sound.lavaSpit();
                this._spawnPopup(lCenter + en.dir * 75, en.y + 38, 'BOLA DE LAVA! 🔥', '#ffd229', '#ff3a00', 44);
                const baseAng = Math.atan2(pcy - mouthY, pcx - mouthX);
                const spd = this.difficulty === 'easy' ? 310 : 385;
                for (const off of [-0.14, 0.14]) {
                  const a = baseAng + off;
                  st.projectiles.push({
                    kind: 'fire',
                    x: mouthX,
                    y: mouthY,
                    vx: Math.cos(a) * spd,
                    vy: Math.sin(a) * spd - 45,
                    r: 22,
                    gravity: 165,
                    friendly: false,
                    life: 3.4
                  });
                }
                this._spawnBurst(mouthX, mouthY, 14, '#ff5a00', 'star');
              }
            }
          } else {
            en.charge = 0;
            en.x += en.dir * en.speed * webSlow * dt;
            if (en.x <= en.minX) { en.x = en.minX; en.dir = 1; }
            else if (en.x + en.w >= en.maxX) { en.x = en.maxX - en.w; en.dir = -1; }
          }
        } else if (!enemyWebFrozen && en.type === 'ice_queen') {
          // 👑❄️ ICE QUEEN KAIJU (65 HP — Casts Crystal Freeze Bolts that FREEZE the Player for 2s!)
          const qCenter = en.x + en.w / 2;
          const pcx = p.x + p.w / 2;
          const pcy = p.y + p.h * 0.5;
          const distToPlayer = Math.abs(pcx - qCenter);
          const webSlow = Math.max(0.18, 1 - (en.webStacks || 0) * 0.2);

          if (distToPlayer < 940) {
            en.dir = pcx < qCenter ? -1 : 1;
            en.shootTimer -= dt;
            if (en.shootTimer < 0.85) {
              en.charge = Math.max(0, 1 - en.shootTimer / 0.85);
            } else {
              en.charge = 0;
              en.x += en.dir * en.speed * 0.55 * webSlow * dt;
              en.x = Math.max(en.minX, Math.min(en.maxX - en.w, en.x));
            }
            if (en.shootTimer <= 0) {
              en.charge = 0;
              en.shootTimer = this.difficulty === 'easy' ? 2.9 : 2.2;
              if (typeof this.sound.iceFreeze === 'function') this.sound.iceFreeze();
              this._spawnPopup(qCenter, en.y + 30, 'CONGELE!! ❄️👑', '#ffffff', '#00a8e8', 46);
              const staffX = qCenter + en.dir * 95;
              const staffY = en.y + 135;
              const targetY = (p.inCarnageMecha || p.inMechaTrex) ? p.y + p.h - 140 : pcy;
              const baseAng = Math.atan2(targetY - staffY, pcx - staffX);
              const spd = this.difficulty === 'easy' ? 310 : 380;
              for (const off of [-0.1, 0.1]) {
                const a = baseAng + off;
                st.projectiles.push({
                  kind: 'ice_freeze',
                  x: staffX,
                  y: staffY,
                  vx: Math.cos(a) * spd,
                  vy: Math.sin(a) * spd,
                  r: 17,
                  gravity: 0,
                  friendly: false,
                  life: 3.4
                });
              }
              this._spawnBurst(staffX, staffY, 14, '#7ee8ff', 'star');
            }
          } else {
            en.charge = 0;
            en.x += en.dir * en.speed * webSlow * dt;
            if (en.x <= en.minX) { en.x = en.minX; en.dir = 1; }
            else if (en.x + en.w >= en.maxX) { en.x = en.maxX - en.w; en.dir = -1; }
          }
        } else if (!enemyWebFrozen && en.type === 'trex') {
          // =================================================
          // COLOSSAL MECHA T-REX BOSS AI (100 HITS + PLASMA FIRE BREATH!)
          // =================================================
          const trexCenter = en.x + en.w / 2;
          const pcx = p.x + p.w / 2;
          const pcy = p.y + p.h * 0.5;
          const distToPlayer = Math.abs(pcx - trexCenter);
          const webSlow = Math.max(0.18, 1 - (en.webStacks || 0) * 0.2);

          if (en.fireBurstLeft > 0) {
            en.dir = pcx < trexCenter ? -1 : 1;
            en.charge = 1;
            en.fireBurstTimer -= dt;
            if (en.fireBurstTimer <= 0) {
              en.fireBurstLeft--;
              en.fireBurstTimer = 0.2;
              // Fire streams right out of his towering robotic jaws aimed toward Carnage!
              const mouthX = trexCenter + en.dir * 205;
              const mouthY = en.y + 88;
              const dx = pcx - mouthX;
              const dy = pcy - mouthY;
              const d = Math.hypot(dx, dy) || 1;
              const spd = this.difficulty === 'easy' ? 320 : 390;
              const spread = (1 - en.fireBurstLeft) * 0.14;
              const ang = Math.atan2(dy, dx) + spread;
              st.projectiles.push({
                kind: 'fire',
                x: mouthX,
                y: mouthY,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd - 35,
                r: 18,
                gravity: 110,
                friendly: false,
                life: 3.4
              });
              if (typeof this.sound.fireBreath === 'function') this.sound.fireBreath();
              this._spawnBurst(mouthX, mouthY, 7, '#ff7b1c', 'star');
              this._spawnBurst(mouthX, mouthY, 4, '#21d4fd', 'circle');
              if (en.fireBurstLeft <= 0) {
                en.charge = 0;
                en.shootTimer = this.difficulty === 'easy' ? 2.8 : 2.1;
              }
            }
          } else if (distToPlayer < 880) {
            en.dir = pcx < trexCenter ? -1 : 1;
            en.shootTimer -= dt;
            if (en.shootTimer < 0.8) {
              en.charge = Math.max(0, 1 - en.shootTimer / 0.8);
            } else {
              en.charge = 0;
              en.x += en.dir * en.speed * 0.45 * webSlow * dt;
              en.x = Math.max(en.minX, Math.min(en.maxX - en.w, en.x));
            }
            if (en.shootTimer <= 0) {
              en.fireBurstLeft = 3;
              en.fireBurstTimer = 0.02;
              if (typeof this.sound.dinoRoar === 'function') this.sound.dinoRoar();
              this._spawnPopup(trexCenter + en.dir * 130, en.y + 30, 'ROAAAR! 🔥', '#ffd229', '#c81022', 44);
            }
          } else {
            en.charge = 0;
            en.x += en.dir * en.speed * webSlow * dt;
            if (en.x <= en.minX) {
              en.x = en.minX;
              en.dir = 1;
            } else if (en.x + en.w >= en.maxX) {
              en.x = en.maxX - en.w;
              en.dir = -1;
            }
          }
        } else if (!enemyWebFrozen && en.type === 'turret') {
          const distToPlayer = Math.abs(p.x - en.x);
          en.dir = p.x < en.x ? -1 : 1;
          if (distToPlayer < 580) {
            en.shootTimer -= dt;
            en.charge = Math.max(0, 1 - en.shootTimer / 0.8);
            if (en.shootTimer <= 0) {
              en.shootTimer = this.difficulty === 'easy' ? 2.5 : 1.85;
              en.charge = 0;
              st.projectiles.push({
                kind: 'foam',
                x: en.x + en.w / 2 + en.dir * 42,
                y: en.y + 48,
                vx: en.dir * (this.difficulty === 'easy' ? 255 : 320),
                vy: -55,
                r: 11,
                gravity: 160,
                friendly: false,
                life: 3.2
              });
            }
          } else {
            en.charge = 0;
          }
        }

        // Check Hit by Screen-Wide Symbiote Tendril Storm (KeyB)!
        if (p.tendrilTimer > 0 && !p.tendrilHitSet.has(en.id)) {
          const tRadius = 465 * Math.min(1.5, p.giantScale || 1);
          const pcx = p.x + p.w / 2;
          const pcy = p.y + p.h * 0.45;
          const closestX = Math.max(en.x, Math.min(pcx, en.x + en.w));
          const closestY = Math.max(en.y, Math.min(pcy, en.y + en.h));
          if (Math.hypot(closestX - pcx, closestY - pcy) <= tRadius) {
            p.tendrilHitSet.add(en.id);
            const dmg = isGiant ? 3 : 2;
            this._hitEnemy(en, dmg, isGiant ? '-3 TENTÁCULOS!' : 'SLASH!');
            continue;
          }
        }

        // Check Hit by Carnage's Blade / Whip!
        if (atkBox && !p.attackHitSet.has(en.id) && this._overlaps(atkBox.x, atkBox.y, atkBox.w, atkBox.h, en.x, en.y, en.w, en.h)) {
          p.attackHitSet.add(en.id);
          const dmg = (isGiant && p.giantTimer > 0) ? 2 : 1;
          this._hitEnemy(en, dmg);
          continue;
        }

        // Check Contact with Carnage (Skyscraper-sized Giant Carnage, LEGO Carnage Mecha OR Piloted Mecha T-Rex SMASHES enemies!)
        const isColossal = p.giantTimer > 0 || p.inMechaTrex || p.inCarnageMecha;
        const colScale = (p.inMechaTrex || p.inCarnageMecha) ? 3.45 : (p.giantScale || 1);
        const padX = isColossal ? Math.round(48 * colScale) : -4;
        const padTop = isColossal ? Math.round(92 * colScale) : -4;
        if (this._overlaps(p.x - padX, p.y - padTop, p.w + padX * 2, p.h + padTop, en.x, en.y, en.w, en.h)) {
          const isStomp = p.vy > 80 && p.y + p.h - en.y < 42;
          if (isSuper) {
            if (en.hitCooldown <= 0) this._hitEnemy(en, isGiant ? 2 : 3, 'SUPER POW!');
          } else if (p.inMechaTrex || p.inCarnageMecha) {
            if (en.hitCooldown <= 0) this._hitEnemy(en, isGiant ? 3 : 3, 'MECHA SMASH!');
          } else if (p.giantTimer > 0) {
            if (en.hitCooldown <= 0) this._hitEnemy(en, isGiant ? 2 : 3, 'MEGA SMASH!');
          } else if (isStomp) {
            p.vy = -560;
            p.jumpsLeft = 1;
            p.scaleX = 1.16;
            p.scaleY = 0.86;
            if (en.hitCooldown <= 0) this._hitEnemy(en, 1, 'BOING!');
          } else if (!enemyWebFrozen) {
            if (en.type === 'ice_queen') {
              this._freezePlayer(2.0);
            } else {
              this._damagePlayer(1, true, Math.sign(p.x - en.x) || -1);
            }
          }
        }
      }

      if (spawnedEnemies.length > 0) {
        st.enemies.push(...spawnedEnemies);
      }
    }

    _isGiantMonster(en) {
      return Boolean(en && typeof CG.isGiantMonster === 'function' && CG.isGiantMonster(en.type));
    }

    _getGiantMonsterLabel(type) {
      if (type === 'mega_gorilla') return '🦍 GORILA KAIJU';
      if (type === 'kraken_mech') return '🐙 POLVO KAIJU';
      if (type === 'ice_wolf') return '🐺 LOBO DO GELO';
      if (type === 'red_dragon') return '🐉 DRAGÃO VERMELHO';
      if (type === 'ice_queen') return '👑 ICE QUEEN';
      if (type === 'lava_kaiju') return '🌋 MONSTRO DE LAVA';
      return '🤖 MECHA T-REX';
    }

    _webTrapEnemy(en, hitX, hitY) {
      if (en.dead) return;
      const st = this.state;
      const p = st.player;

      if (this._isGiantMonster(en)) {
        if ((en.webLockTimer || 0) > 0) {
          // Already fully bound for 5s! Add a juicy sticky splash without resetting the countdown
          en.webHitAnim = 0.22;
          if (typeof this.sound.webTrap === 'function') this.sound.webTrap();
          this._spawnBurst(hitX, hitY, 9, '#ffffff', 'circle');
          return;
        }
        en.webStacks = Math.min(5, (en.webStacks || 0) + 1);
        en.webHitAnim = 0.32;
        en.webDecayTimer = 14.0;
        st.score += 50;
        if (p.superTimer <= 0) p.superEnergy = Math.min(200, p.superEnergy + 6);

        const stageLabels = [
          '',
          '🕸️ 1/5 PÉS!',
          '🕸️ 2/5 PERNAS!',
          '🕸️ 3/5 BARRIGA!',
          '🕸️ 4/5 PESCOÇO!',
          '🕸️ 5/5 IMÓVEL 5s!'
        ];

        if (en.webStacks >= 5) {
          // 5th web locks ANY colossal Kaiju head-to-toe for 5 FULL SECONDS with NO ATTACKS!
          en.webLockTimer = 5.0;
          en.fireBurstLeft = 0;
          en.charge = 0;
          en.shootTimer = 2.6;
          if (typeof this.sound.trexWebLocked === 'function') this.sound.trexWebLocked();
          else this.sound.checkpoint();
          this._addShake(11, 0.34);
          this._spawnPopup(en.x + en.w / 2, en.y + 62, stageLabels[5], '#ffffff', '#14a6db', 54);
          this._spawnBurst(en.x + en.w / 2, en.y + 100, 26, '#ffffff', 'star');
          this._spawnBurst(en.x + en.w / 2, en.y + 100, 14, '#e6192e', 'circle');
          const gName = this._getGiantMonsterLabel(en.type);
          this.showToast(`🕸️ ${gName} PRESO DOS PÉS À CABEÇA! IMÓVEL POR 5s!`, 3.2);
        } else {
          if (typeof this.sound.webTrap === 'function') this.sound.webTrap();
          else this.sound.grapple();
          this._addShake(4, 0.14);
          this._spawnPopup(hitX, Math.max(en.y + 30, hitY - 22), stageLabels[en.webStacks], '#ffffff', '#e6192e', 38);
          this._spawnBurst(hitX, hitY, 14, '#ffffff', 'circle');
          this._spawnBurst(hitX, hitY, 7, '#e6192e', 'star');
        }
        return;
      }

      // Regular Street Bandits (patrol, drone, turret): immediately cocooned & immobilized for 5s!
      en.webTimer = 5.0;
      en.webHitAnim = 0.28;
      en.charge = 0;
      st.score += 30;
      if (p.superTimer <= 0) p.superEnergy = Math.min(200, p.superEnergy + 5);
      if (typeof this.sound.webTrap === 'function') this.sound.webTrap();
      else this.sound.grapple();
      this._spawnPopup(en.x + en.w / 2, en.y - 18, 'PRESO! 🕸️', '#ffffff', '#e6192e', 34);
      this._spawnBurst(en.x + en.w / 2, en.y + en.h / 2, 14, '#ffffff', 'circle');
      this._spawnBurst(en.x + en.w / 2, en.y + en.h / 2, 7, '#e6192e', 'star');
    }

    _hitEnemy(en, damage = 1, customWord) {
      if (en.dead) return;
      const st = this.state;
      const p = st.player;
      en.hp = Math.max(0, (en.hp || 1) - damage);
      if (this._isGiantMonster(en)) {
        this._checkKaijuPartBreak(en);
      }
      if (en.hp <= 0) {
        if (en.type === 'trex') {
          if (p.inMechaTrex) {
            // Already piloting a Mecha T-Rex: rival T-Rex INSTANTLY explodes in an epic blast!
            this._triggerEpicMechaExplosion(en);
          } else {
            this._openTrexChoice(en);
          }
          return;
        }
        if (this._isGiantMonster(en)) {
          this._triggerEpicMechaExplosion(en);
          return;
        }
        this._defeatEnemy(en, customWord);
        return;
      }
      // Survived hit (Giant Monsters & tough small monsters!)
      const isG = this._isGiantMonster(en);
      en.hitFlash = 0.22;
      en.hitCooldown = isG ? 0.16 : 0.24;
      st.score += isG ? 25 : 20;
      if (p.superTimer <= 0) p.superEnergy = Math.min(200, p.superEnergy + (isG ? 4 : 6));
      this.sound.bossHit();
      this._addShake(5, 0.14);
      const word = customWord || `${en.hp}/${en.maxHp}`;
      const popX = isG ? p.x + p.w / 2 + p.facing * 45 : en.x + en.w / 2;
      const popY = isG ? p.y - 18 : en.y - 12;
      this._spawnPopup(popX, popY, word, '#ffffff', '#e6192e', 32);
      this._spawnBurst(popX, popY + 25, 8, '#21d4fd', 'star');
      this._spawnBurst(popX, popY + 25, 6, '#ffd229', 'circle');
    }

    _getKaijuPartSpec(type) {
      const specs = {
        lava_kaiju: {
          icon: '🌋',
          spark: '#ff5a00',
          accent: '#ffd229',
          debris: '#2b2228',
          popupBg: '#ff3a00',
          sound: 'lava',
          names: ['', 'BRAÇO ESQUERDO DE LAVA', 'BRAÇO DIREITO DE LAVA', 'COROA VULCÂNICA', 'ARMADURA DO PEITO', 'NÚCLEO DE LAVA'],
          offsets: {
            1: { ox: 120,  oy: -240, vx: 195,  vy: -380, r: 58 },
            2: { ox: -125, oy: -250, vx: -225, vy: -410, r: 62 },
            3: { ox: 18,   oy: -410, vx: 115,  vy: -475, r: 56 },
            4: { ox: -25,  oy: -235, vx: -170, vy: -355, r: 66 },
            5: { ox: 0,    oy: -345, vx: -95,  vy: -460, r: 64 }
          }
        },
        trex: {
          icon: '🤖',
          spark: '#21d4fd',
          accent: '#ffd229',
          debris: '#b84b2a',
          popupBg: '#e6192e',
          sound: 'metal',
          names: ['', 'CAUDA BLINDADA', 'CANHÃO DO BRAÇO', 'ESPINHOS DE PLASMA', 'BLINDAGEM DO PEITO', 'MANDÍBULA ROBÓTICA'],
          offsets: {
            1: { ox: 190,  oy: -190, vx: 235,  vy: -385, r: 58 },
            2: { ox: -80,  oy: -245, vx: -215, vy: -390, r: 54 },
            3: { ox: 20,   oy: -340, vx: 135,  vy: -455, r: 56 },
            4: { ox: -35,  oy: -215, vx: -175, vy: -360, r: 62 },
            5: { ox: -155, oy: -365, vx: -190, vy: -440, r: 60 }
          }
        },
        mega_gorilla: {
          icon: '🦍',
          spark: '#c77dff',
          accent: '#ffd229',
          debris: '#5c667d',
          popupBg: '#7b2ff7',
          sound: 'metal',
          names: ['', 'BRAÇO CIBORGUE ESQUERDO', 'BRAÇO CIBORGUE DIREITO', 'OMBREIRAS E CAPACETE', 'ARMADURA DO PEITO', 'REATOR CIBORGUE'],
          offsets: {
            1: { ox: -150, oy: -210, vx: -215, vy: -385, r: 60 },
            2: { ox: 125,  oy: -205, vx: 215,  vy: -395, r: 62 },
            3: { ox: 0,    oy: -355, vx: 125,  vy: -460, r: 58 },
            4: { ox: -10,  oy: -245, vx: -165, vy: -365, r: 62 },
            5: { ox: -24,  oy: -345, vx: -120, vy: -450, r: 58 }
          }
        },
        kraken_mech: {
          icon: '🐙',
          spark: '#21d4fd',
          accent: '#c77dff',
          debris: '#5e1a99',
          popupBg: '#6a1b9a',
          sound: 'metal',
          names: ['', 'TENTÁCULOS EXTERNOS', 'TENTÁCULOS LATERAIS', 'COROA DE BARBATANAS', 'BICO DE PLASMA', 'DOMO DO POLVO'],
          offsets: {
            1: { ox: -155, oy: -120, vx: -225, vy: -350, r: 58 },
            2: { ox: 145,  oy: -120, vx: 220,  vy: -360, r: 58 },
            3: { ox: 0,    oy: -405, vx: 115,  vy: -470, r: 56 },
            4: { ox: -25,  oy: -225, vx: -185, vy: -375, r: 54 },
            5: { ox: 0,    oy: -305, vx: -110, vy: -440, r: 64 }
          }
        },
        ice_wolf: {
          icon: '🐺',
          spark: '#7ee8ff',
          accent: '#ffffff',
          debris: '#6ecbf5',
          popupBg: '#0284c7',
          sound: 'ice',
          names: ['', 'CAUDA DE GELO', 'CRISTA DE CRISTAIS', 'ORELHAS E JUBA DE GELO', 'GARRAS CONGELADAS', 'CORAÇÃO DE GELO'],
          offsets: {
            1: { ox: 185,  oy: -180, vx: 235,  vy: -395, r: 58 },
            2: { ox: 10,   oy: -275, vx: 120,  vy: -465, r: 58 },
            3: { ox: -95,  oy: -240, vx: -185, vy: -415, r: 56 },
            4: { ox: -75,  oy: -90,  vx: -210, vy: -340, r: 52 },
            5: { ox: -135, oy: -245, vx: -165, vy: -440, r: 58 }
          }
        },
        red_dragon: {
          icon: '🐉',
          spark: '#ff5a00',
          accent: '#ffd229',
          debris: '#c81022',
          popupBg: '#c81022',
          sound: 'lava',
          names: ['', 'CAUDA DE DRAGÃO', 'CHIFRES DO DRAGÃO', 'ESCAMAS DOURADAS', 'ASA DO DRAGÃO', 'CABEÇA DO DRAGÃO'],
          offsets: {
            1: { ox: 195,  oy: -145, vx: 235,  vy: -340, r: 60 },
            2: { ox: -135, oy: -285, vx: -155, vy: -430, r: 52 },
            3: { ox: 0,    oy: -115, vx: -165, vy: -290, r: 56 },
            4: { ox: 115,  oy: -230, vx: 205,  vy: -395, r: 68 },
            5: { ox: -190, oy: -255, vx: -180, vy: -390, r: 62 }
          }
        },
        ice_queen: {
          icon: '👑',
          spark: '#7ee8ff',
          accent: '#ffffff',
          debris: '#38bdf8',
          popupBg: '#00a8e8',
          sound: 'ice',
          names: ['', 'MANTO DE GELO', 'OMBREIRAS DE CRISTAL', 'COROA DE DIAMANTE', 'CETRO CONGELANTE', 'CRISTAL REAL'],
          offsets: {
            1: { ox: 85,   oy: -165, vx: 215,  vy: -355, r: 60 },
            2: { ox: 55,   oy: -295, vx: 175,  vy: -410, r: 54 },
            3: { ox: -4,   oy: -420, vx: -120, vy: -475, r: 52 },
            4: { ox: -124, oy: -255, vx: -225, vy: -405, r: 62 },
            5: { ox: 0,    oy: -315, vx: -110, vy: -435, r: 58 }
          }
        }
      };
      return specs[type] || specs.lava_kaiju;
    }

    _checkKaijuPartBreak(en) {
      const st = this.state;
      const prevParts = typeof en.partsLeft === 'number' ? en.partsLeft : 5;
      const maxHp = Math.max(1, en.maxHp || 1);
      const newParts = (en.hp || 0) <= 0
        ? 0
        : Math.max(1, Math.min(5, Math.ceil(((en.hp || 0) / maxHp) * 5 - 1e-6)));
      if (newParts >= prevParts) return;

      const spec = this._getKaijuPartSpec(en.type);
      let lastBrokenNum = 1;
      en.partsLeft = prevParts;
      while (en.partsLeft > newParts) {
        const brokenNum = 6 - en.partsLeft; // 1, 2, 3, 4, 5
        en.partsLeft--;
        en.partBreakAnim = 0.62;
        lastBrokenNum = brokenNum;
        this._spawnKaijuFallingPart(en, brokenNum);
      }

      if (spec.sound === 'ice') {
        if (typeof this.sound.iceShatter === 'function') this.sound.iceShatter();
        if (typeof this.sound.lavaPartBreak === 'function') this.sound.lavaPartBreak();
      } else {
        if (typeof this.sound.lavaPartBreak === 'function') this.sound.lavaPartBreak();
        else this.sound.crateBreak();
      }
      this._addShake(en.type === 'lava_kaiju' ? 14 : 11, 0.38);

      const cx = en.x + en.w / 2;
      const partBonus = en.type === 'lava_kaiju' ? 400 : 200;
      st.score += partBonus;

      if (en.partsLeft > 0) {
        const partLabel = spec.names[lastBrokenNum];
        const isPlural = /^(TENTÁCULOS|OMBREIRAS|CHIFRES|ESCAMAS|GARRAS|ESPINHOS|ORELHAS)/.test(partLabel);
        const brokeVerb = isPlural ? 'QUEBRARAM E CAÍRAM!' : 'QUEBROU E CAIU!';
        const remainTxt = en.partsLeft === 1 ? 'FALTA 1/5 PARTE!' : `FALTAM ${en.partsLeft}/5 PARTES!`;
        this._spawnPopup(cx, en.y + 66, `💥 PARTE ${lastBrokenNum}/5 CAIU!`, '#ffffff', spec.popupBg, 54);
        this.showToast(`${spec.icon} ${partLabel} ${brokeVerb} ${remainTxt} (+${partBonus})`, 2.9);
        const orbDrop = en.type === 'lava_kaiju' ? 4 : 3;
        for (let k = 0; k < orbDrop; k++) {
          st.orbs.push({ x: cx + (k - (orbDrop - 1) / 2) * 42, y: en.y + en.h - 56 - Math.abs(k - 1) * 14, collected: false });
        }
        if (en.type === 'lava_kaiju' || en.partsLeft === 2) {
          st.strawberries.push({ x: cx - (en.dir || -1) * 55, y: en.y + en.h - 58, collected: false });
        }
      }
    }

    _spawnKaijuFallingPart(en, partNum) {
      const st = this.state;
      if (!st.fallingParts) st.fallingParts = [];
      const cx = en.x + en.w / 2;
      const bottomY = en.y + en.h;
      const flip = (en.dir || -1) === -1 ? 1 : -1;
      const spec = this._getKaijuPartSpec(en.type);
      const cfg = spec.offsets[partNum] || spec.offsets[1];

      const sx = cx + cfg.ox * flip;
      const sy = bottomY + cfg.oy;
      const vx = cfg.vx * flip + (Math.random() - 0.5) * 60;

      st.fallingParts.push({
        enType: en.type,
        partNum,
        x: sx,
        y: sy,
        vx,
        vy: cfg.vy,
        rot: (Math.random() - 0.5) * 0.4,
        vrot: (vx >= 0 ? 1 : -1) * (3.6 + Math.random() * 2.4),
        r: cfg.r,
        spark: spec.spark,
        accent: spec.accent,
        debris: spec.debris,
        life: 3.3,
        maxLife: 3.3,
        bounces: 0
      });

      // Comic snap-off mini explosion right where the Kaiju's body part broke off!
      if (!st.explosions) st.explosions = [];
      st.explosions.push({
        x: sx,
        y: sy,
        scale: 0.52,
        life: 0.66,
        maxLife: 0.66,
        puffs: [
          { ox: 0, oy: 0, r: 80, delay: 0.0, dur: 0.54 },
          { ox: -50, oy: -34, r: 58, delay: 0.05, dur: 0.5 },
          { ox: 54, oy: -26, r: 60, delay: 0.09, dur: 0.5 },
          { ox: 0, oy: 40, r: 54, delay: 0.13, dur: 0.48 }
        ]
      });

      for (let i = 0; i < 22; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 120 + Math.random() * 340;
        const col = i % 3 === 0 ? spec.debris : (i % 3 === 1 ? spec.spark : spec.accent);
        this._spawnParticle(
          sx + (Math.random() - 0.5) * 44,
          sy + (Math.random() - 0.5) * 44,
          Math.cos(ang) * spd,
          Math.sin(ang) * spd - 120,
          col,
          5.5 + Math.random() * 6,
          0.5 + Math.random() * 0.45,
          i % 2 === 0 ? 'confetti' : 'star'
        );
      }
    }

    _defeatEnemy(en, customWord) {
      const st = this.state;
      const p = st.player;
      const isTrex = en.type === 'trex';
      en.dead = true;
      st.defeatedCount++;
      st.score += isTrex ? 1500 : 50;
      if (p.superTimer <= 0) p.superEnergy = Math.min(200, p.superEnergy + (isTrex ? 50 : 10));
      if (isTrex) {
        this.sound.victory();
        this._addShake(14, 0.45);
        this.showToast('🤖 MECHA T-REX DESTRUÍDO! +1500 PONTOS!', 3.0);
      } else {
        this.sound.bonk();
        this._addShake(5, 0.16);
      }
      const word = customWord || COMIC_HITS[Math.floor(Math.random() * COMIC_HITS.length)];
      this._spawnPopup(en.x + en.w / 2, en.y + (isTrex ? 140 : -14), word, '#ffffff', '#e6192e', isTrex ? 56 : 34);
      this._spawnBurst(en.x + en.w / 2, en.y + en.h / 2, isTrex ? 55 : 14, null, 'confetti');
      if (isTrex) {
        for (let k = -3; k <= 3; k++) {
          st.orbs.push({ x: en.x + en.w / 2 + k * 42, y: en.y + en.h - 56 - Math.abs(k) * 16, collected: false });
        }
        st.stars.push({ x: en.x + en.w / 2 - 45, y: en.y + en.h - 120, collected: false });
        st.strawberries.push({ x: en.x + en.w / 2 + 45, y: en.y + en.h - 60, collected: false });
      } else {
        st.orbs.push({ x: en.x + en.w / 2, y: en.y + en.h / 2, collected: false });
      }
    }

    _openTrexChoice(en) {
      this.pendingTrex = en;
      this.mode = 'trex_choice';
      Object.keys(this.keys).forEach((k) => (this.keys[k] = false));
      this.attackBuffer = 0;
      this.webShotBuffer = 0;
      this.superBuffer = 0;
      this.tendrilBuffer = 0;
      this.sound.victory();
      this._addShake(10, 0.3);
      if (this.ui.trexChoiceOverlay) {
        this.ui.trexChoiceOverlay.classList.remove('hidden');
      }
      this._syncTouchVisibility();
    }

    _chooseDestroyTrex() {
      const en = this.pendingTrex;
      this.pendingTrex = null;
      if (this.ui.trexChoiceOverlay) this.ui.trexChoiceOverlay.classList.add('hidden');
      this.mode = 'playing';
      if (en && !en.dead) {
        this._triggerEpicMechaExplosion(en);
      }
      this._syncTouchVisibility();
    }

    _triggerEpicMechaExplosion(en) {
      const st = this.state;
      const p = st.player;
      const reward = en.type === 'lava_kaiju' ? 3000 : 1500;
      en.dead = true;
      st.defeatedCount++;
      st.score += reward;
      if (p.superTimer <= 0) p.superEnergy = Math.min(200, p.superEnergy + 50);

      const cx = en.x + en.w / 2;
      const cy = en.y + en.h * 0.48;

      // Colossal multi-wave EMP + comic fireball chain explosion!
      if (!st.explosions) st.explosions = [];
      st.explosions.push({
        x: cx,
        y: cy,
        life: 1.35,
        maxLife: 1.35,
        puffs: [
          { ox: 0, oy: 0, r: 95, delay: 0.0, dur: 0.85 },
          { ox: -105, oy: -75, r: 78, delay: 0.07, dur: 0.82 },
          { ox: 115, oy: -95, r: 84, delay: 0.12, dur: 0.86 },
          { ox: -125, oy: 65, r: 74, delay: 0.17, dur: 0.80 },
          { ox: 105, oy: 80, r: 76, delay: 0.22, dur: 0.82 },
          { ox: -35, oy: -135, r: 72, delay: 0.27, dur: 0.78 },
          { ox: 55, oy: -15, r: 88, delay: 0.32, dur: 0.84 },
          { ox: -70, oy: 115, r: 66, delay: 0.37, dur: 0.76 },
          { ox: 145, oy: -20, r: 68, delay: 0.42, dur: 0.76 },
          { ox: 0, oy: -60, r: 102, delay: 0.48, dur: 0.82 }
        ]
      });

      if (typeof this.sound.megaExplosion === 'function') this.sound.megaExplosion();
      else this.sound.victory();
      this._addShake(18, 0.72);

      // Massive shower of plasma sparks, blazing fire, copper armor debris & comic stars!
      const explosionPalette = ['#ff4d00', '#ffd229', '#21d4fd', '#b84b2a', '#ff1e38', '#ffffff'];
      for (let i = 0; i < 85; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 140 + Math.random() * 520;
        const col = explosionPalette[i % explosionPalette.length];
        const shape = i % 3 === 0 ? 'star' : (i % 3 === 1 ? 'confetti' : 'circle');
        this._spawnParticle(
          cx + (Math.random() - 0.5) * 220,
          cy + (Math.random() - 0.5) * 240,
          Math.cos(ang) * spd,
          Math.sin(ang) * spd - 160,
          col,
          5.5 + Math.random() * 7.5,
          0.65 + Math.random() * 0.65,
          shape
        );
      }

      const gName = this._getGiantMonsterLabel(en.type);
      this._spawnPopup(cx, en.y + 85, 'KA-BOOOOM!! 💥', '#ffffff', '#ff3a00', 64);
      this._spawnPopup(cx + 75, en.y + 185, `+${reward}!`, '#12121a', '#ffd229', 42);
      this.showToast(
        (en.type === 'trex' && p.inMechaTrex)
          ? '💥 KA-BOOOOM! T-REX RIVAL EXPLODIDO EM MIL PEDAÇOS! +1500!'
          : (en.type === 'lava_kaiju'
            ? '🌋💥 TODAS AS 5 PARTES DESTRUÍDAS! MONSTRO DE LAVA EXPLODIU! +3000 PONTOS!'
            : `💥 KA-BOOOOM! ${gName} EXPLODIU! +1500 PONTOS!`),
        3.2
      );

      // Drop epic loot (orbs, golden star & strawberry)
      for (let k = -3; k <= 3; k++) {
        st.orbs.push({ x: cx + k * 42, y: en.y + en.h - 56 - Math.abs(k) * 16, collected: false });
      }
      st.stars.push({ x: cx - 50, y: en.y + en.h - 125, collected: false });
      st.strawberries.push({ x: cx + 50, y: en.y + en.h - 60, collected: false });
    }

    _chooseEnterTrex() {
      const en = this.pendingTrex;
      this.pendingTrex = null;
      if (this.ui.trexChoiceOverlay) this.ui.trexChoiceOverlay.classList.add('hidden');
      this.mode = 'playing';

      const st = this.state;
      const p = st.player;
      const groundY = st.level.groundY || 580;

      if (en && !en.dead) {
        en.dead = true;
        st.defeatedCount++;
        st.score += 500;
        p.x = en.x + en.w / 2 - p.w / 2;
        p.y = groundY - p.h;
        p.facing = en.dir || 1;
      }

      p.vx = 0;
      p.vy = 0;
      p.inMechaTrex = true;
      p.inCarnageMecha = false;
      p.mechaFireFlash = 0.35;
      p.climbing = false;
      p.grappleTarget = null;
      p.giantTimer = 0;
      p.giantStage = 0;
      p.giantScale = 1;
      p.onGround = true;

      if (typeof this.sound.dinoRoar === 'function') this.sound.dinoRoar();
      this._addShake(11, 0.35);
      this._spawnPopup(p.x + p.w / 2, p.y - 340, '🤖 PILOTO T-REX!', '#7ee8ff', '#14192b', 52);
      this._spawnBurst(p.x + p.w / 2, p.y - 180, 28, '#21d4fd', 'star');
      this._spawnBurst(p.x + p.w / 2, p.y - 180, 18, '#e6192e', 'confetti');
      this.showToast('🦖 VOCÊ ESTÁ NO MECHA T-REX! [NUM 0] BOLA DE FOGO • [B] MEGA FOGO • [E] SAIR', 3.4);
      this._syncTouchVisibility();
    }

    _exitMechaTrex() {
      const p = this.state.player;
      if (!p || !p.inMechaTrex) return;
      p.inMechaTrex = false;
      p.vy = -560;
      p.jumpsLeft = 2;
      p.onGround = false;
      p.scaleX = 0.85;
      p.scaleY = 1.2;
      this.sound.jump();
      this._spawnPopup(p.x + p.w / 2, p.y - 40, 'EJETAR!', '#ffd229', '#e6192e', 38);
      this._spawnBurst(p.x + p.w / 2, p.y, 18, '#21d4fd', 'star');
      this.showToast('🕷️ Carnage de volta fora da cabine!', 2.0);
    }

    _fireMechaBreath(count = 3, aimWorldPt = null) {
      const st = this.state;
      const p = st.player;
      if (!p || !p.inMechaTrex) return;

      const pcx = p.x + p.w / 2;
      const bottomY = p.y + p.h;
      const mouthX = pcx + p.facing * 205;
      const mouthY = bottomY - 355;

      p.mechaFireFlash = 0.34;
      this._addShake(count >= 5 ? 9 : 5, 0.2);
      if (typeof this.sound.fireBreath === 'function') this.sound.fireBreath();

      // Base aim angle: toward click target if clicked, else sweeping forward-downward over the avenue!
      let baseAng = p.facing === 1 ? 0.36 : Math.PI - 0.36;
      if (aimWorldPt) {
        baseAng = Math.atan2(aimWorldPt.y - mouthY, aimWorldPt.x - mouthX);
      }

      const spreadStep = count >= 5 ? 0.16 : 0.19;
      const half = (count - 1) / 2;
      for (let i = 0; i < count; i++) {
        const ang = baseAng + (i - half) * spreadStep;
        const spd = 480 + (i % 2) * 55;
        st.projectiles.push({
          kind: 'fire',
          x: mouthX,
          y: mouthY,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          r: count >= 5 ? 24 : 21,
          gravity: 130,
          friendly: true,
          fromMecha: true,
          life: 2.8
        });
      }
      this._spawnBurst(mouthX, mouthY, 12, '#ff7b1c', 'star');
      this._spawnBurst(mouthX, mouthY, 7, '#21d4fd', 'circle');
    }

    toggleCarnageMecha() {
      const p = this.state.player;
      if (!p || this.mode !== 'playing' || (p.frozenTimer || 0) > 0) return;

      if (p.inMechaTrex) {
        p.inMechaTrex = false;
        p.inCarnageMecha = true;
      } else {
        p.inCarnageMecha = !p.inCarnageMecha;
      }

      p.climbing = false;
      p.grappleTarget = null;
      p.attackTimer = 0;
      p.tendrilTimer = 0;
      p.webShotTimer = 0;
      p.mechaLaserTimer = 0;
      p.scaleX = 1.24;
      p.scaleY = 0.84;

      if (p.inCarnageMecha) {
        p.giantTimer = 0;
        p.giantStage = 0;
        p.giantScale = 1;
        if (typeof this.sound.mechaTransform === 'function') this.sound.mechaTransform();
        else this.sound.superActivate();
        this._addShake(11, 0.3);
        this._spawnPopup(p.x + p.w / 2, p.y - 340, '🤖 CARNAGE MECHA!', '#ffd229', '#e6192e', 56);
        this._spawnBurst(p.x + p.w / 2, p.y - 180, 32, '#e6192e', 'star');
        this._spawnBurst(p.x + p.w / 2, p.y - 180, 22, '#ffd229', 'confetti');
        this.showToast('🤖 CARNAGE MECHA! [Num 0] 🔫 METRALHADORA • [V] 🔥 FOGO • [B] 🚀 MÍSSIL!', 3.2);
      } else {
        p.vy = Math.min(p.vy, -320);
        p.jumpsLeft = 2;
        if (typeof this.sound.mechaTransform === 'function') this.sound.mechaTransform();
        else this.sound.jump();
        this._addShake(5, 0.16);
        this._spawnPopup(p.x + p.w / 2, p.y - 36, '🕷️ CARNAGE!', '#ffffff', '#e6192e', 40);
        this._spawnBurst(p.x + p.w / 2, p.y + 10, 18, '#e6192e', 'circle');
        this.showToast('🕷️ Modo Carnage ativado! Aperte [M] quando quiser voltar ao Mecha!', 2.2);
      }
      this._updateHUD();
    }

    _fireMechaMachineGun() {
      const st = this.state;
      const p = st.player;
      if (!p || !p.inCarnageMecha) return;

      const pcx = p.x + p.w / 2;
      const bottomY = p.y + p.h;
      const gunX = pcx + p.facing * 134;
      const gunY = bottomY - 196;
      const spread = (Math.random() - 0.5) * 0.09;
      const baseAng = p.facing === 1 ? 0.16 : Math.PI - 0.16;
      const ang = baseAng + spread;
      const spd = 1020;

      p.mechaGunCooldown = 0.085;
      p.mechaGunFlash = 0.08;

      st.projectiles.push({
        kind: 'bullet',
        x: gunX,
        y: gunY,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        r: 12,
        gravity: 0,
        friendly: true,
        fromCarnageMecha: true,
        life: 1.15
      });

      if (typeof this.sound.machineGun === 'function') this.sound.machineGun();
      // Ejected hot brass shell spark
      this._spawnParticle(
        gunX - p.facing * 12,
        gunY - 6,
        -p.facing * (70 + Math.random() * 60),
        -150 - Math.random() * 80,
        '#ffd229',
        3.5,
        0.35,
        'confetti'
      );
    }

    _fireMechaFlamethrower() {
      const st = this.state;
      const p = st.player;
      if (!p || !p.inCarnageMecha) return;

      const pcx = p.x + p.w / 2;
      const bottomY = p.y + p.h;
      const nozzleX = pcx + p.facing * 132;
      const nozzleY = bottomY - 208;

      p.mechaFlameCooldown = 0.055;
      p.mechaFlameFlash = 0.14;

      for (let k = 0; k < 2; k++) {
        const spread = (Math.random() - 0.5) * 0.36;
        const baseAng = p.facing === 1 ? 0.24 : Math.PI - 0.24;
        const ang = baseAng + spread;
        const spd = 500 + Math.random() * 170;
        st.projectiles.push({
          kind: 'flame',
          x: nozzleX,
          y: nozzleY + (Math.random() - 0.5) * 20,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          r: 28,
          gravity: -55,
          friendly: true,
          fromCarnageMecha: true,
          life: 0.56,
          maxLife: 0.56
        });
      }

      if (p.mechaFlameSoundTimer <= 0) {
        p.mechaFlameSoundTimer = 0.14;
        if (typeof this.sound.flamethrower === 'function') this.sound.flamethrower();
        else if (typeof this.sound.fireBreath === 'function') this.sound.fireBreath();
      }
    }

    _fireMechaMissile(aimWorldPt = null) {
      const st = this.state;
      const p = st.player;
      if (!p || !p.inCarnageMecha || p.mechaMissileCooldown > 0) return;

      const pcx = p.x + p.w / 2;
      const bottomY = p.y + p.h;
      if (aimWorldPt && Math.abs(aimWorldPt.x - pcx) > 16) {
        p.facing = aimWorldPt.x >= pcx ? 1 : -1;
      }

      const podX = pcx + p.facing * 56;
      const podY = bottomY - 310;

      let ang = p.facing === 1 ? 0.28 : Math.PI - 0.28;
      if (aimWorldPt) {
        ang = Math.atan2(aimWorldPt.y - podY, aimWorldPt.x - podX);
      } else {
        // Gentle smart aim toward closest bandit or Mecha T-Rex ahead!
        let best = null;
        let bestD = 880;
        for (const en of st.enemies) {
          if (en.dead) continue;
          const dx = (en.x + en.w / 2) - pcx;
          if (dx * p.facing < -20) continue;
          const d = Math.abs(dx);
          if (d < bestD) {
            bestD = d;
            best = en;
          }
        }
        if (best) {
          ang = Math.atan2((best.y + best.h * 0.45) - podY, (best.x + best.w / 2) - podX);
        }
      }

      const spd = 560;
      p.mechaMissileCooldown = 0.5;
      p.mechaMissileFlash = 0.24;
      p.scaleX = 0.92;
      p.scaleY = 1.08;

      st.projectiles.push({
        kind: 'missile',
        x: podX,
        y: podY,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        r: 16,
        gravity: 30,
        friendly: true,
        fromCarnageMecha: true,
        life: 2.1,
        maxLife: 2.1
      });

      if (typeof this.sound.missileLaunch === 'function') this.sound.missileLaunch();
      else this.sound.whip();
      this._addShake(5, 0.14);
      this._spawnBurst(podX, podY, 8, '#ffd229', 'circle');
      this._spawnPopup(podX + p.facing * 20, podY - 26, '🚀 MÍSSIL!', '#ffd229', '#e6192e', 34);
    }

    _explodeMissile(x, y) {
      const st = this.state;
      const p = st.player;

      // Juicy scaled comic fireball + shockwave explosion!
      if (!st.explosions) st.explosions = [];
      st.explosions.push({
        x,
        y,
        scale: 0.48,
        life: 0.72,
        maxLife: 0.72,
        puffs: [
          { ox: 0, oy: 0, r: 92, delay: 0.0, dur: 0.58 },
          { ox: -72, oy: -42, r: 68, delay: 0.05, dur: 0.54 },
          { ox: 75, oy: -38, r: 72, delay: 0.08, dur: 0.56 },
          { ox: -52, oy: 48, r: 62, delay: 0.11, dur: 0.52 },
          { ox: 58, oy: 46, r: 64, delay: 0.14, dur: 0.52 }
        ]
      });

      if (typeof this.sound.missileExplode === 'function') this.sound.missileExplode();
      else this.sound.crateBreak();
      this._addShake(11, 0.28);
      this._spawnPopup(x, y - 34, 'BOOM! 💥', '#ffffff', '#ff3a00', 46);
      this._spawnBurst(x, y, 22, '#ff5a00', 'star');
      this._spawnBurst(x, y, 16, '#ffd229', 'confetti');

      // Splash Damage Radius (165px) blasts ALL bandits, crates, vehicles, Mecha T-Rex & Boss in range!
      const blastR = 165;
      for (const cr of st.crates) {
        if (!cr.broken && Math.hypot((cr.x + cr.w / 2) - x, (cr.y + cr.h / 2) - y) <= blastR) {
          cr.broken = true;
          st.score += 40;
          st.orbs.push({ x: cr.x + cr.w / 2, y: cr.y + 8, collected: false });
        }
      }
      for (const v of st.vehicles || []) {
        if (!v.destroyed && Math.hypot((v.x + v.w / 2) - x, (v.y + v.h / 2) - y) <= blastR + 40) {
          this._hitVehicle(v, 4, 'BOOM!');
        }
      }
      for (const en of st.enemies) {
        if (en.dead) continue;
        const closestX = Math.max(en.x, Math.min(x, en.x + en.w));
        const closestY = Math.max(en.y, Math.min(y, en.y + en.h));
        if (Math.hypot(closestX - x, closestY - y) <= blastR) {
          const isG = this._isGiantMonster(en);
          const dmg = isG ? 8 : 3;
          this._hitEnemy(en, dmg, isG ? '-8 MÍSSIL! 💥' : 'BOOM!');
        }
      }
      if (st.boss && st.bossActive && st.boss.state !== 'defeated') {
        const b = st.boss;
        const cx = Math.max(b.x, Math.min(x, b.x + b.w));
        const cy = Math.max(b.y, Math.min(y, b.y + b.h));
        if (Math.hypot(cx - x, cy - y) <= blastR) {
          this._damageBoss(2, '🚀 BOOM!');
        }
      }
    }

    _hitVehicle(v, damage = 1, customWord) {
      if (!v || v.destroyed) return;
      const st = this.state;
      const p = st.player;
      v.hp = Math.max(0, v.hp - damage);
      v.hitFlash = 0.18;
      v.hitCooldown = 0.22;
      v.wobble = 0.28;
      if (v.hp <= 0) {
        this._explodeVehicle(v);
        return;
      }
      st.score += 25;
      if (p.superTimer <= 0) p.superEnergy = Math.min(200, p.superEnergy + 4);
      if (typeof this.sound.carHit === 'function') this.sound.carHit();
      else this.sound.crateBreak();
      this._addShake(4, 0.12);
      const words = ['CRASH!', 'AMASSOU!', 'SMASH!', 'BANG!'];
      const word = customWord || words[Math.floor(Math.random() * words.length)];
      this._spawnPopup(v.x + v.w / 2, v.y - 16, word, '#ffffff', '#ff7b1c', 32);
      this._spawnBurst(v.x + v.w / 2, v.y + v.h * 0.4, 9, v.color || '#ffd229', 'confetti');
      this._spawnBurst(v.x + v.w / 2, v.y + v.h * 0.4, 5, '#c8f0ff', 'star');
    }

    _explodeVehicle(v) {
      if (!v || v.destroyed) return;
      const st = this.state;
      const p = st.player;
      const isTruck = v.type === 'truck';
      v.destroyed = true;
      st.score += isTruck ? 350 : 200;
      if (p.superTimer <= 0) p.superEnergy = Math.min(200, p.superEnergy + (isTruck ? 28 : 18));

      const cx = v.x + v.w / 2;
      const cy = v.y + v.h * 0.5;
      if (!st.explosions) st.explosions = [];
      st.explosions.push({
        x: cx,
        y: cy,
        scale: isTruck ? 0.65 : 0.48,
        life: 0.85,
        maxLife: 0.85,
        puffs: [
          { ox: 0, oy: 0, r: 96, delay: 0.0, dur: 0.64 },
          { ox: -78, oy: -44, r: 72, delay: 0.05, dur: 0.58 },
          { ox: 82, oy: -40, r: 74, delay: 0.09, dur: 0.60 },
          { ox: -54, oy: 38, r: 64, delay: 0.13, dur: 0.54 },
          { ox: 60, oy: 36, r: 66, delay: 0.16, dur: 0.56 },
          { ox: 0, oy: -68, r: 78, delay: 0.2, dur: 0.60 }
        ]
      });

      if (typeof this.sound.missileExplode === 'function') this.sound.missileExplode();
      else this.sound.crateBreak();
      this._addShake(isTruck ? 13 : 10, 0.34);

      // Flying car scrap, rubber tires, flames & sparks!
      const scrapCols = [v.color || '#ffd229', '#181924', '#ff5500', '#ffd229', '#9aa8bd'];
      for (let i = 0; i < (isTruck ? 42 : 30); i++) {
        const ang = -Math.PI * Math.random();
        const spd = 160 + Math.random() * 380;
        this._spawnParticle(
          cx + (Math.random() - 0.5) * v.w * 0.7,
          cy,
          Math.cos(ang) * spd,
          Math.sin(ang) * spd - 140,
          scrapCols[i % scrapCols.length],
          i % 4 === 0 ? 8 : 5.5,
          0.55 + Math.random() * 0.5,
          i % 3 === 0 ? 'circle' : 'confetti'
        );
      }

      this._spawnPopup(cx, v.y - 26, isTruck ? 'CAMINHÃO BOOM! 💥' : 'KA-BOOM! 💥', '#ffffff', '#ff3a00', isTruck ? 52 : 44);

      // Drop loot (orbs + bonus strawberry from cargo trucks!)
      const orbCount = isTruck ? 5 : 3;
      for (let k = 0; k < orbCount; k++) {
        st.orbs.push({ x: cx + (k - (orbCount - 1) / 2) * 34, y: v.y + v.h - 36, collected: false });
      }
      if (isTruck) {
        st.strawberries.push({ x: cx, y: v.y + v.h - 56, collected: false });
      }

      // Chain-reaction splash blast onto nearby enemies & adjacent parked vehicles!
      const blastR = isTruck ? 175 : 135;
      for (const en of st.enemies) {
        if (en.dead) continue;
        const ex = Math.max(en.x, Math.min(cx, en.x + en.w));
        const ey = Math.max(en.y, Math.min(cy, en.y + en.h));
        if (Math.hypot(ex - cx, ey - cy) <= blastR) {
          this._hitEnemy(en, this._isGiantMonster(en) ? 6 : 3, '💥 EXPLOSÃO!');
        }
      }
      for (const other of st.vehicles || []) {
        if (!other.destroyed && other.id !== v.id && Math.hypot((other.x + other.w / 2) - cx, (other.y + other.h / 2) - cy) <= blastR) {
          this._hitVehicle(other, 2, 'CADEIA!');
        }
      }
    }

    _updateMechaKamehameha(dt) {
      const st = this.state;
      const p = st.player;
      const pcx = p.x + p.w / 2;
      const bottomY = p.y + p.h;
      const beamLen = 1180;
      const bx = p.facing === 1 ? pcx - 20 : pcx - beamLen + 20;
      const by = bottomY - 455;
      const bw = beamLen;
      const bh = 475;

      // Continuous subtle Kamehameha rumble + blue crackling sparks!
      this._addShake(4.2, 0.08);
      if (Math.random() < 0.75) {
        this._spawnParticle(
          pcx + p.facing * (120 + Math.random() * 760),
          bottomY - 60 - Math.random() * 340,
          p.facing * (280 + Math.random() * 240),
          (Math.random() - 0.5) * 140,
          Math.random() < 0.5 ? '#21d4fd' : '#ffffff',
          4.5 + Math.random() * 4,
          0.25,
          'star'
        );
      }

      // Vaporize hostile projectiles caught in the 4 blue Kamehameha lasers!
      for (let i = st.projectiles.length - 1; i >= 0; i--) {
        const pr = st.projectiles[i];
        if (!pr.friendly && this._overlaps(bx, by, bw, bh, pr.x - pr.r, pr.y - pr.r, pr.r * 2, pr.r * 2)) {
          this._spawnBurst(pr.x, pr.y, 6, '#21d4fd', 'star');
          st.projectiles.splice(i, 1);
        }
      }

      // Break crates instantly in the laser beam path!
      for (const cr of st.crates) {
        if (!cr.broken && this._overlaps(bx, by, bw, bh, cr.x, cr.y, cr.w, cr.h)) {
          cr.broken = true;
          st.score += 40;
          this._spawnBurst(cr.x + cr.w / 2, cr.y + cr.h / 2, 10, '#21d4fd', 'star');
          st.orbs.push({ x: cr.x + cr.w / 2, y: cr.y + 8, collected: false });
        }
      }

      // Rapid Kamehameha multi-hit damage ticks (every 0.11s)!
      if (p.mechaLaserTickCd <= 0) {
        p.mechaLaserTickCd = 0.11;
        for (const en of st.enemies) {
          if (!en.dead && this._overlaps(bx, by, bw, bh, en.x, en.y, en.w, en.h)) {
            const isG = this._isGiantMonster(en);
            this._hitEnemy(en, isG ? 3 : 3, isG ? '⚡ LASER!' : '⚡ KAMEHAMEHA!');
            this._spawnBurst(en.x + en.w / 2, en.y + en.h * 0.45, 7, '#21d4fd', 'star');
          }
        }
        for (const v of st.vehicles || []) {
          if (!v.destroyed && this._overlaps(bx, by, bw, bh, v.x, v.y, v.w, v.h)) {
            this._hitVehicle(v, 2, '⚡ LASER!');
          }
        }
        if (st.boss && st.bossActive && st.boss.state !== 'defeated') {
          const b = st.boss;
          if (this._overlaps(bx, by, bw, bh, b.x, b.y, b.w, b.h)) {
            this._damageBoss(2, '⚡ KAMEHAMEHA!');
          }
        }
      }
    }

    _startBigExplosion() {
      const st = this.state;
      const p = st.player;
      p.superEnergy = 0;
      p.superTimer = 0;
      p.mechaLaserTimer = 0;
      p.wasSuper2x = false;
      p.invulnTimer = 5.5;
      p.attackTimer = 0;
      p.tendrilTimer = 0;
      p.webShotTimer = 0;

      // Freeze everything and launch the 4.55s Anime Cinematic BIG EXPLOSION!
      st.bigExplosion = {
        time: 0,
        duration: 4.55,
        phase: 'cutin',
        laserDropped: false,
        detonated: false,
        beamX: p.x + p.w / 2 + p.facing * 260
      };

      if (typeof this.sound.bigExplosionCutin === 'function') this.sound.bigExplosionCutin();
      else this.sound.superActivate();
      this._addShake(10, 0.4);
      this.showToast('⚡ BIG EXPLOSION!! PREPARAR PARA O IMPACTO!!', 2.2);
    }

    _updateBigExplosionCinematic(dt) {
      const st = this.state;
      const bx = st.bigExplosion;
      if (!bx) return;

      bx.time += dt;
      if (st.shakeTime > 0) st.shakeTime = Math.max(0, st.shakeTime - dt);
      if (this.toastTimer > 0) {
        this.toastTimer -= dt;
        if (this.toastTimer <= 0) this.ui.toast.classList.add('hidden');
      }

      // ACT 2 (1.45s): Pull camera wide so the ENTIRE skyline is visible as the Giant Sky Laser plunges down!
      if (bx.time >= 1.45) {
        if (!bx.laserDropped) {
          bx.laserDropped = true;
          bx.phase = 'laser';
          if (typeof this.sound.orbitalLaserDrop === 'function') this.sound.orbitalLaserDrop();
          this._addShake(20, 0.9);
        }
        // Smoothly pull camera wide across the avenue & skyscrapers
        const targetZoom = 0.78;
        st.camera.zoom += (targetZoom - st.camera.zoom) * Math.min(1, dt * 6.5);
        const viewW = this.canvas.width / st.camera.zoom;
        const viewH = this.canvas.height / st.camera.zoom;
        const targetX = Math.max(0, bx.beamX - viewW * 0.5);
        const targetY = Math.min(678 - viewH, 580 - viewH * 0.86);
        st.camera.x += (targetX - st.camera.x) * Math.min(1, dt * 7);
        st.camera.y += (targetY - st.camera.y) * Math.min(1, dt * 7);
      }

      // ACT 3 (2.18s): DETONATE EVERYTHING — MONSTERS, CARS, TRUCKS, AND ALL SKYSCRAPERS BEHIND!
      if (bx.time >= 2.18 && !bx.detonated) {
        bx.detonated = true;
        bx.phase = 'boom';
        this._detonateBigExplosion();
      }

      // Keep explosions, flying skyscraper rubble & comic popups animating during Act 3!
      if (bx.detonated) {
        this._updateFX(dt);
      }

      // ACT 4 (4.55s): End cinematic and resume action in the smoking ruins!
      if (bx.time >= bx.duration) {
        st.bigExplosion = null;
      }
    }

    _detonateBigExplosion() {
      const st = this.state;
      const p = st.player;
      const lv = st.level;
      const groundY = (lv && lv.groundY) || 580;
      const zoom = st.camera.zoom || 0.78;
      const viewW = this.canvas.width / zoom;
      const leftX = st.camera.x - 160;
      const rightX = st.camera.x + viewW + 160;

      if (!st.destroyedBuildings) st.destroyedBuildings = new Set();
      if (!st.explosions) st.explosions = [];

      // 1. SHATTER & EXPLODE EVERY SKYSCRAPER VISIBLE BEHIND THE AVENUE!
      const blockPitch = 520;
      const firstB = Math.max(0, Math.floor(leftX / blockPitch));
      const lastB = Math.floor(rightX / blockPitch);
      for (let i = firstB; i <= lastB; i++) {
        st.destroyedBuildings.add(i);
        const bCenterX = i * blockPitch + 243;
        // Massive staggered comic explosions ripping through each building from roof to street!
        st.explosions.push({
          x: bCenterX,
          y: groundY - 260,
          scale: 1.05,
          life: 1.5,
          maxLife: 1.5,
          puffs: [
            { ox: 0, oy: 0, r: 105, delay: 0.0, dur: 0.95 },
            { ox: -135, oy: -95, r: 88, delay: 0.08, dur: 0.9 },
            { ox: 135, oy: -85, r: 92, delay: 0.14, dur: 0.92 },
            { ox: -95, oy: 110, r: 85, delay: 0.2, dur: 0.88 },
            { ox: 110, oy: 120, r: 86, delay: 0.25, dur: 0.88 },
            { ox: 0, oy: -165, r: 98, delay: 0.3, dur: 0.94 }
          ]
        });

        // Shower concrete slabs, shattered glass, steel beams & fiery smoke out of the collapsing building!
        const rubblePalette = ['#525870', '#2b2f42', '#ff5500', '#ffd229', '#9ee5ff', '#ff2a44'];
        for (let k = 0; k < 28; k++) {
          const ang = -Math.PI * (0.1 + Math.random() * 0.8);
          const spd = 160 + Math.random() * 520;
          this._spawnParticle(
            bCenterX + (Math.random() - 0.5) * 380,
            groundY - 90 - Math.random() * 340,
            Math.cos(ang) * spd,
            Math.sin(ang) * spd - 120,
            rubblePalette[k % rubblePalette.length],
            6.5 + Math.random() * 8,
            0.95 + Math.random() * 0.8,
            k % 3 === 0 ? 'confetti' : (k % 3 === 1 ? 'circle' : 'star')
          );
        }
      }

      // 2. Clear ALL hostile projectiles in the sky
      st.projectiles = st.projectiles.filter((pr) => pr.friendly);

      // 3. Smash ALL crates in view
      for (const cr of st.crates) {
        if (!cr.broken && cr.x + cr.w >= leftX && cr.x <= rightX) {
          cr.broken = true;
          st.score += 40;
          st.orbs.push({ x: cr.x + cr.w / 2, y: cr.y + 8, collected: false });
        }
      }

      // 4. Explode ALL cars & trucks in view!
      for (const v of st.vehicles || []) {
        if (!v.destroyed && v.x + v.w >= leftX && v.x <= rightX) {
          this._explodeVehicle(v);
        }
      }

      // 5. OBLITERATE EVERY ENEMY & COLOSSAL KAIJU IN VIEW (Shatters parts flying off every Kaiju!)
      for (const en of st.enemies) {
        if (en.dead) continue;
        if (en.x + en.w >= leftX && en.x <= rightX) {
          if (en.type === 'lava_kaiju') {
            this._hitEnemy(en, 200, '☄️ -200 BIG EXP!');
          } else if (this._isGiantMonster(en)) {
            const rem = typeof en.partsLeft === 'number' ? en.partsLeft : 5;
            for (let pIdx = Math.max(1, 6 - rem); pIdx <= Math.min(5, 7 - rem); pIdx++) {
              this._spawnKaijuFallingPart(en, pIdx);
            }
            en.partsLeft = 0;
            this._triggerEpicMechaExplosion(en);
          } else {
            this._defeatEnemy(en, '☄️ BIG EXPLOSION!');
          }
        }
      }

      // 6. Blast Stage 3 Spider-Man Boss heavily if active!
      if (st.boss && st.bossActive && st.boss.state !== 'defeated') {
        st.boss.invulnTimer = 0;
        this._damageBoss(5, '☄️ BIG EXPLOSION!');
      }

      // 7. Grand Finale Audio, Colossal Quake & Bonus Score!
      if (typeof this.sound.bigExplosionBoom === 'function') this.sound.bigExplosionBoom();
      else if (typeof this.sound.megaExplosion === 'function') this.sound.megaExplosion();
      this._addShake(26, 1.1);
      st.score += 2500;
      const beamX = st.bigExplosion ? st.bigExplosion.beamX : (p.x + p.w / 2);
      this._spawnPopup(beamX, groundY - 260, '☄️ BIG EXPLOSION!!', '#ffffff', '#ff1e38', 74);
      this._spawnPopup(beamX, groundY - 150, '+2500 PONTOS!', '#12121a', '#ffd229', 48);
      this.showToast('☄️ BIG EXPLOSION!! TUDO E TODOS OS PRÉDIOS EXPLODIRAM! +2500!', 3.6);
    }

    _updateProjectiles(dt) {
      const st = this.state;
      const p = st.player;
      const atkBox = this._getAttackBox();
      const isSuper = p.superTimer > 0;

      for (let i = st.projectiles.length - 1; i >= 0; i--) {
        const pr = st.projectiles[i];
        pr.life -= dt;
        pr.vy += (pr.gravity || 0) * dt;
        pr.x += pr.vx * dt;
        pr.y += pr.vy * dt;

        // Smoke trail & ground detonation for Carnage Mecha Explosive Missiles!
        if (pr.kind === 'missile') {
          if (Math.random() < 0.72) {
            this._spawnParticle(
              pr.x - Math.cos(Math.atan2(pr.vy, pr.vx)) * 22,
              pr.y - Math.sin(Math.atan2(pr.vy, pr.vx)) * 22,
              (Math.random() - 0.5) * 45,
              -20 - Math.random() * 40,
              Math.random() < 0.45 ? '#ffd229' : '#d8dce8',
              4.5 + Math.random() * 3.5,
              0.32,
              'circle'
            );
          }
          const gY = (st.level && st.level.groundY) || 580;
          if (pr.y + pr.r >= gY) {
            this._explodeMissile(pr.x, gY - 8);
            st.projectiles.splice(i, 1);
            continue;
          }
        }

        // Bounce web balls on arena floor!
        if (pr.kind === 'web' && st.level.bossArena && pr.y + pr.r >= st.level.bossArena.floorY) {
          pr.y = st.level.bossArena.floorY - pr.r;
          pr.vy = -Math.abs(pr.vy) * 0.78;
          if (Math.abs(pr.vy) < 180) pr.vy = -340;
        }

        // Deflect with Symbiote Whip, Tendril Storm (KeyB), or Super!
        if (!pr.friendly) {
          const hitWhip = atkBox && this._overlaps(atkBox.x, atkBox.y, atkBox.w, atkBox.h, pr.x - pr.r, pr.y - pr.r, pr.r * 2, pr.r * 2);
          const hitTendrils = p.tendrilTimer > 0 && Math.hypot(pr.x - (p.x + p.w / 2), pr.y - (p.y + p.h * 0.45)) <= 460;
          const hitSuper = isSuper && this._overlaps(p.x - 14, p.y - 14, p.w + 28, p.h + 28, pr.x - pr.r, pr.y - pr.r, pr.r * 2, pr.r * 2);
          if (hitWhip || hitTendrils || hitSuper) {
            pr.friendly = true;
            pr.vx = (p.facing || 1) * 520;
            pr.vy = -120;
            pr.life = 2.0;
            this.sound.bonk();
            this._spawnPopup(pr.x, pr.y - 18, 'REBATEU!', '#12121a', '#21d4fd', 32);
            this._spawnBurst(pr.x, pr.y, 8, '#21d4fd', 'star');
            continue;
          }
        }

        // Friendly projectile hits enemies, crates, or boss!
        if (pr.friendly) {
          let consumed = false;
          if (pr.kind === 'missile') {
            let hitSomething = false;
            for (const cr of st.crates) {
              if (!cr.broken && this._overlaps(pr.x - pr.r, pr.y - pr.r, pr.r * 2, pr.r * 2, cr.x, cr.y, cr.w, cr.h)) {
                hitSomething = true;
                break;
              }
            }
            if (!hitSomething) {
              for (const v of st.vehicles || []) {
                if (!v.destroyed && this._overlaps(pr.x - pr.r, pr.y - pr.r, pr.r * 2, pr.r * 2, v.x, v.y, v.w, v.h)) {
                  hitSomething = true;
                  break;
                }
              }
            }
            if (!hitSomething) {
              for (const en of st.enemies) {
                if (!en.dead && this._overlaps(pr.x - pr.r, pr.y - pr.r, pr.r * 2, pr.r * 2, en.x, en.y, en.w, en.h)) {
                  hitSomething = true;
                  break;
                }
              }
            }
            if (!hitSomething && st.boss && st.bossActive && st.boss.state !== 'defeated') {
              const b = st.boss;
              if (this._overlaps(pr.x - pr.r, pr.y - pr.r, pr.r * 2, pr.r * 2, b.x, b.y, b.w, b.h)) {
                hitSomething = true;
              }
            }
            if (hitSomething || pr.life <= 0) {
              this._explodeMissile(pr.x, pr.y);
              st.projectiles.splice(i, 1);
              continue;
            }
            continue;
          }

          if (pr.kind !== 'handweb') {
            for (const cr of st.crates) {
              if (!cr.broken && this._overlaps(pr.x - pr.r, pr.y - pr.r, pr.r * 2, pr.r * 2, cr.x, cr.y, cr.w, cr.h)) {
                cr.broken = true;
                st.score += 40;
                this.sound.crateBreak();
                this._spawnPopup(cr.x + cr.w / 2, cr.y - 12, 'CRASH!', '#ffffff', '#ff7b1c', 32);
                this._spawnBurst(cr.x + cr.w / 2, cr.y + cr.h / 2, 12, '#f4a261', 'confetti');
                st.orbs.push({ x: cr.x + cr.w / 2, y: cr.y + 8, collected: false });
              }
            }
            for (const v of st.vehicles || []) {
              if (!v.destroyed && this._overlaps(pr.x - pr.r, pr.y - pr.r, pr.r * 2, pr.r * 2, v.x, v.y, v.w, v.h)) {
                if (pr.kind === 'flame') {
                  if (v.hitCooldown <= 0) this._hitVehicle(v, 1, '🔥 FOGO!');
                } else if (pr.kind === 'bullet') {
                  this._hitVehicle(v, 1, 'CRASH!');
                  consumed = true;
                  break;
                } else {
                  this._hitVehicle(v, pr.fromMecha ? 2 : 1, 'BOOM!');
                  consumed = true;
                  break;
                }
              }
            }
          }
          if (!consumed) for (const en of st.enemies) {
            if (!en.dead && this._overlaps(pr.x - pr.r, pr.y - pr.r, pr.r * 2, pr.r * 2, en.x, en.y, en.w, en.h)) {
              if (pr.kind === 'handweb') {
                this._webTrapEnemy(en, pr.x, pr.y);
                consumed = true;
              } else if (pr.kind === 'flame') {
                if (!this._isGiantMonster(en) || (en.flameTickCd || 0) <= 0) {
                  en.flameTickCd = 0.14;
                  this._hitEnemy(en, 1, '🔥 FOGO!');
                }
              } else if (pr.kind === 'bullet') {
                const isG = this._isGiantMonster(en);
                this._hitEnemy(en, 1, isG ? `${Math.max(0, en.hp - 1)}/${en.maxHp}` : 'RATATA!');
                consumed = true;
              } else {
                const isG = this._isGiantMonster(en);
                const dmg = isG ? (pr.fromMecha ? 5 : 2) : (pr.fromMecha ? 3 : 1);
                this._hitEnemy(en, dmg, pr.fromMecha ? '🔥 TORRADO!' : 'ZAP!');
                consumed = true;
              }
              if (consumed) break;
            }
          }
          if (!consumed && st.boss && st.bossActive && st.boss.state !== 'defeated') {
            const b = st.boss;
            if (this._overlaps(pr.x - pr.r, pr.y - pr.r, pr.r * 2, pr.r * 2, b.x, b.y, b.w, b.h)) {
              if (pr.kind === 'handweb') {
                this._damageBoss(1, 'TEIA NA TEIA! 🕸️');
              } else if (pr.kind === 'flame') {
                this._damageBoss(1, '🔥 FOGO!');
              } else if (pr.kind === 'bullet') {
                this._damageBoss(1, '🔫 RATATA!');
              } else {
                this._damageBoss(pr.fromMecha ? 3 : 2, pr.fromMecha ? '🔥 FOGO T-REX!' : 'SUPER REBATE!');
              }
              consumed = true;
            }
          }
          if (consumed) {
            st.projectiles.splice(i, 1);
            continue;
          }
        } else {
          // Enemy projectile hits player (Ice Queen's freeze bolt hits giant mecha bodies too & FREEZES for 2s!)
          const isGiantBody = p.inCarnageMecha || p.inMechaTrex || (p.giantTimer > 0 && (p.giantScale || 1) > 1.5);
          const pBoxX = isGiantBody && pr.kind === 'ice_freeze' ? p.x - 52 : p.x + 4;
          const pBoxY = isGiantBody && pr.kind === 'ice_freeze' ? p.y + p.h - 320 : p.y + 4;
          const pBoxW = isGiantBody && pr.kind === 'ice_freeze' ? p.w + 104 : p.w - 8;
          const pBoxH = isGiantBody && pr.kind === 'ice_freeze' ? 320 : p.h - 8;
          if (this._overlaps(pr.x - pr.r + 2, pr.y - pr.r + 2, pr.r * 2 - 4, pr.r * 2 - 4, pBoxX, pBoxY, pBoxW, pBoxH)) {
            st.projectiles.splice(i, 1);
            if (pr.kind === 'ice_freeze') {
              this._freezePlayer(2.0);
            } else {
              this._damagePlayer(1, true, Math.sign(pr.vx) || -1);
            }
            continue;
          }
        }

        if (pr.life <= 0) {
          st.projectiles.splice(i, 1);
        }
      }
    }

    _updateBoss(dt) {
      const st = this.state;
      const b = st.boss;
      const p = st.player;
      const arena = st.level.bossArena;
      if (!arena || b.gone) return;

      if (b.hitFlash > 0) b.hitFlash = Math.max(0, b.hitFlash - dt);
      if (b.invulnTimer > 0) b.invulnTimer = Math.max(0, b.invulnTimer - dt);
      if (b.speechTimer > 0) b.speechTimer = Math.max(0, b.speechTimer - dt);
      b.scaleX += (1 - b.scaleX) * Math.min(1, dt * 12);
      b.scaleY += (1 - b.scaleY) * Math.min(1, dt * 12);

      // Trigger Boss Fight when Carnage lands on the Tower Rooftop!
      if (!st.bossActive && p.x >= arena.triggerX) {
        st.bossActive = true;
        b.state = 'intro';
        b.stateTimer = 1.9;
        b.speech = 'Ei Carnage! Duelo nos telhados!';
        b.speechTimer = 2.4;
        this.ui.bossWrap.classList.remove('hidden');
        this.sound.stopMusic();
        this.sound.startMusic(true);
        this.showToast('🕷️ CHEFÃO: HOMEM-ARANHA! Desvie das teias e use o Chicote!', 3.2);
      }

      if (!st.bossActive) return;

      // Boss Victory Sequence
      if (b.state === 'defeated') {
        st.bossVictoryTimer -= dt;
        if (Math.random() < 0.35) {
          this._spawnBurst(
            arena.leftWall + 140 + Math.random() * 900,
            180 + Math.random() * 240,
            6,
            null,
            'confetti'
          );
        }
        if (st.bossVictoryTimer <= 0) {
          this._completeStage(true);
        }
        return;
      }

      // Friendly Heart Aid if player is low on hearts during boss battle!
      if (p.hearts <= 2) {
        st.bossAidTimer += dt;
        if (st.bossAidTimer > 10.5) {
          st.bossAidTimer = 0;
          st.hearts.push({ x: 2975, y: 280, collected: false });
          this._spawnPopup(2975, 250, 'VIDA EXTRA!', '#ffffff', '#ff3864', 34);
        }
      }

      // Boss State Machine
      b.facing = p.x + p.w / 2 < b.x + b.w / 2 ? -1 : 1;
      b.stateTimer -= dt;

      if (b.state === 'intro') {
        b.y = arena.floorY - b.h;
        if (b.stateTimer <= 0) {
          b.state = 'throw';
          b.throwsLeft = this.difficulty === 'easy' ? 2 : 3;
          b.throwCooldown = 0.55;
          b.speech = 'Toma bola de teia!';
          b.speechTimer = 1.7;
        }
      } else if (b.state === 'throw') {
        b.y = arena.floorY - b.h;
        b.throwCooldown -= dt;
        if (b.throwCooldown <= 0 && b.throwsLeft > 0) {
          b.throwsLeft--;
          b.throwCooldown = this.difficulty === 'easy' ? 0.85 : 0.65;
          b.scaleX = 1.22;
          b.scaleY = 0.84;
          const speed = this.difficulty === 'easy' ? 310 : 380;
          st.projectiles.push({
            kind: 'web',
            x: b.x + b.w / 2 + b.facing * 24,
            y: b.y + 24,
            vx: b.facing * speed,
            vy: -240,
            r: 14,
            gravity: 660,
            friendly: false,
            life: 4.0
          });
          this.sound.grapple();
        }
        if (b.throwsLeft <= 0 && b.throwCooldown <= -0.3) {
          // Transition to Web Swing across the rooftop!
          b.state = 'swing';
          b.swingProgress = 0;
          b.swingStartX = b.x;
          const midX = (arena.leftWall + arena.rightWall) / 2;
          b.swingTargetX = b.x > midX ? arena.leftWall + 145 : arena.rightWall - 195;
          b.swingAnchorX = (b.swingStartX + b.swingTargetX) / 2 + b.w / 2;
          b.speech = 'Olha a teiaaa!';
          b.speechTimer = 1.6;
          this.sound.grapple();
        }
      } else if (b.state === 'swing') {
        const dur = this.difficulty === 'easy' ? 1.55 : 1.25;
        b.swingProgress += dt / dur;
        const u = Math.min(1, b.swingProgress);
        const smooth = u * u * (3 - 2 * u);
        b.x = b.swingStartX + (b.swingTargetX - b.swingStartX) * smooth;
        // Graceful pendulum swoop arc
        b.y = arena.floorY - b.h - Math.sin(u * Math.PI) * 195;
        b.vx = (b.swingTargetX - b.swingStartX) * 0.5;
        if (u >= 1) {
          b.y = arena.floorY - b.h;
          b.vx = 0;
          b.state = 'rest';
          b.stateTimer = this.difficulty === 'easy' ? 2.6 : 2.0;
          b.scaleX = 1.22;
          b.scaleY = 0.8;
          b.speech = 'Ufa! Que corrida!';
          b.speechTimer = 2.0;
        }
      } else if (b.state === 'rest') {
        b.y = arena.floorY - b.h;
        if (b.stateTimer <= 0) {
          b.state = 'throw';
          b.throwsLeft = this.difficulty === 'easy' ? 2 : 3;
          b.throwCooldown = 0.5;
          b.speech = 'Lá vai mais teia!';
          b.speechTimer = 1.5;
        }
      }

      // Check Carnage Tendril Storm (KeyB) Hit on Boss!
      if (p.tendrilTimer > 0 && !p.tendrilHitSet.has('boss') && b.invulnTimer <= 0) {
        const dBoss = Math.hypot((b.x + b.w / 2) - (p.x + p.w / 2), (b.y + b.h / 2) - (p.y + p.h / 2));
        if (dBoss <= 465) {
          p.tendrilHitSet.add('boss');
          this._damageBoss(2, 'TENTÁCULOS!');
        }
      }

      // Check Carnage Whip Hit on Boss!
      const atkBox = this._getAttackBox();
      if (
        atkBox &&
        b.invulnTimer <= 0 &&
        this._overlaps(atkBox.x, atkBox.y, atkBox.w, atkBox.h, b.x, b.y, b.w, b.h)
      ) {
        this._damageBoss(1);
      }

      // Check Contact (Super Furacão, Stomp, or Bump)
      if (this._overlaps(p.x + 4, p.y + 4, p.w - 8, p.h - 8, b.x + 4, b.y + 4, b.w - 8, b.h - 8)) {
        const isStomp = p.vy > 70 && p.y + p.h - b.y < 32;
        if (p.superTimer > 0 && b.invulnTimer <= 0) {
          this._damageBoss(2, 'SUPER POW!');
        } else if (isStomp && b.invulnTimer <= 0) {
          p.vy = -640;
          p.jumpsLeft = 1;
          this._damageBoss(1, 'BOING!');
        } else if (b.state === 'swing' && p.superTimer <= 0) {
          this._damagePlayer(1, true, Math.sign(p.x - b.x) || -1);
        }
      }
    }

    _damageBoss(amount, customWord) {
      const st = this.state;
      const b = st.boss;
      if (!b || b.state === 'defeated' || b.invulnTimer > 0) return;

      b.hp = Math.max(0, b.hp - amount);
      b.hitFlash = 0.45;
      b.invulnTimer = 0.55;
      b.scaleX = 1.28;
      b.scaleY = 0.78;
      st.score += 75;
      if (st.player.superTimer <= 0) {
        st.player.superEnergy = Math.min(200, st.player.superEnergy + 12);
      }

      this.sound.bossHit();
      this._addShake(7, 0.2);
      const word = customWord || COMIC_HITS[Math.floor(Math.random() * COMIC_HITS.length)];
      this._spawnPopup(b.x + b.w / 2, b.y - 12, word, '#ffffff', '#e6192e', 38);
      this._spawnBurst(b.x + b.w / 2, b.y + b.h / 2, 16, '#ffd229', 'star');

      if (b.hp <= 0) {
        b.state = 'defeated';
        b.y = st.level.bossArena.floorY - b.h;
        b.speech = 'Haha! Você venceu, Carnage! Super jogada!';
        b.speechTimer = 4.0;
        st.projectiles = [];
        st.defeatedCount++;
        st.score += 500;
        st.bossVictoryTimer = 2.4;
        this.sound.stopMusic();
        this.sound.victory();
        this._spawnPopup(b.x + b.w / 2, b.y - 45, 'VITÓRIA!', '#12121a', '#ffd229', 48);
        this._spawnBurst(b.x + b.w / 2, b.y + 10, 36, null, 'confetti');
      } else {
        b.speech = b.hp <= 3 ? 'Uau, você é muito rápido!' : 'Ei, boa jogada!';
        b.speechTimer = 1.4;
      }
    }

    _damagePlayer(amount, knockback = true, pushDir = -1) {
      const p = this.state.player;
      if (p.invulnTimer > 0 || p.superTimer > 0 || (p.frozenTimer || 0) > 0) return;

      // INFINITE LIFE: Carnage gets a fun comic knockback & brief flash, NEVER dies!
      p.invulnTimer = 1.25;
      p.grappleTarget = null;
      p.climbing = false;
      if (knockback) {
        p.vx = pushDir * 250;
        p.vy = -310;
      }
      this.sound.hurt();
      this._addShake(6, 0.18);
      this._spawnPopup(p.x + p.w / 2, p.y - 16, 'AI!', '#ffffff', '#ff7b1c', 30);
      this._spawnBurst(p.x + p.w / 2, p.y + p.h / 2, 10, '#ff7b1c', 'star');
    }

    _freezePlayer(duration = 2.0) {
      const p = this.state.player;
      if (!p || p.invulnTimer > 0 || p.superTimer > 0 || (p.frozenTimer || 0) > 0 || this.state.bigExplosion) return;

      p.frozenTimer = duration;
      p.invulnTimer = duration + 0.65;
      p.vx = 0;
      p.grappleTarget = null;
      p.climbing = false;
      p.attackTimer = 0;
      p.tendrilTimer = 0;
      p.webShotTimer = 0;

      if (typeof this.sound.iceFreeze === 'function') this.sound.iceFreeze();
      else this.sound.hurt();
      this._addShake(8, 0.24);
      const popY = p.y - (p.inCarnageMecha || p.inMechaTrex ? 290 : 32);
      this._spawnPopup(p.x + p.w / 2, popY, '❄️ CONGELADO! 2s', '#ffffff', '#00a8e8', 46);
      this._spawnBurst(p.x + p.w / 2, p.y - (p.inCarnageMecha ? 120 : -15), 22, '#7ee8ff', 'star');
      this._spawnBurst(p.x + p.w / 2, p.y - (p.inCarnageMecha ? 120 : -15), 14, '#ffffff', 'confetti');
      this.showToast('❄️ A ICE QUEEN CONGELOU VOCÊ POR 2 SEGUNDOS!', 2.2);
    }

    _completeStage(isBossVictory) {
      const st = this.state;
      this.mode = 'result';
      this.sound.stopMusic();
      if (!isBossVictory) this.sound.victory();

      // Guarantee at least 1 star for completing + bonus stars collected
      const earned = Math.max(1, Math.min(3, st.starsCollected || 1));
      if (earned > (this.progress.stars[this.selectedLevelIdx] || 0)) {
        this.progress.stars[this.selectedLevelIdx] = earned;
        this._saveProgress();
      }

      const isFinal = this.selectedLevelIdx >= LEVELS.length - 1;
      this.ui.resultBadge.textContent = isFinal ? '🏆 CAMPEÃO DOS TELHADOS!' : '⭐ MANDOU SUPER BEM!';
      this.ui.resultTitle.textContent = isFinal ? 'VOCÊ VENCEU O DESAFIO!' : 'FASE COMPLETA!';
      this.ui.resultStars.textContent = '★'.repeat(earned) + '☆'.repeat(3 - earned);
      this.ui.resultMessage.textContent = isFinal
        ? 'O Homem-Aranha deu risada e aplaudiu! O Carnage brilhou em todas as fases!'
        : `Você dominou ${st.level.name} com estilo simbionte!`;
      this.ui.resultScore.textContent = st.score;
      this.ui.resultDefeated.textContent = st.defeatedCount;

      this.ui.btnResultNext.dataset.action = 'next';
      this.ui.btnResultNext.textContent = isFinal ? '🎮 JOGAR DA FASE 1' : '▶ PRÓXIMA FASE!';
      this.ui.btnResultNext.classList.remove('hidden');

      this.ui.resultOverlay.classList.remove('hidden');
      this._syncTouchVisibility();
    }

    _showTryAgain() {
      const st = this.state;
      this.mode = 'result';
      this.sound.stopMusic();

      if (st.level && st.level.infinite) {
        const dist = st.distanceMeters || 0;
        let isNewRecord = false;
        if (dist >= (this.progress.bestDistance || 0) && dist > 0) {
          this.progress.bestDistance = dist;
          isNewRecord = true;
        }
        if (st.score > (this.progress.bestInfiniteScore || 0)) {
          this.progress.bestInfiniteScore = st.score;
        }
        this._saveProgress();

        this.ui.resultBadge.textContent = isNewRecord ? '🏆 NOVO RECORDE!' : '♾️ FIM DA CORRIDA!';
        this.ui.resultTitle.textContent = `${dist} METROS!`;
        this.ui.resultStars.textContent = `🏆 RECORDE: ${this.progress.bestDistance}m`;
        this.ui.resultMessage.textContent = isNewRecord
          ? 'INCRÍVEL! Você bateu o recorde da Cidade Sem Fim!'
          : 'Mande ver de novo — a cidade vai gerar um caminho totalmente novo!';
        this.ui.resultScore.textContent = st.score;
        this.ui.resultDefeated.textContent = st.defeatedCount;
        this.ui.btnResultNext.classList.add('hidden');
        this.ui.resultOverlay.classList.remove('hidden');
        this._syncTouchVisibility();
        return;
      }

      this.ui.resultBadge.textContent = '💪 QUASE LÁ!';
      this.ui.resultTitle.textContent = 'TENTE DE NOVO!';
      this.ui.resultStars.textContent = '★'.repeat(st.starsCollected) + '☆'.repeat(3 - st.starsCollected);
      this.ui.resultMessage.textContent = st.reachedCheckpoint
        ? 'Você já pegou um Checkpoint! Pode continuar direto de lá!'
        : 'Todo super-herói tenta mais uma vez! Você consegue!';
      this.ui.resultScore.textContent = st.score;
      this.ui.resultDefeated.textContent = st.defeatedCount;

      if (st.reachedCheckpoint) {
        this.ui.btnResultNext.dataset.action = 'checkpoint';
        this.ui.btnResultNext.textContent = '🚩 CONTINUAR DO CHECKPOINT';
        this.ui.btnResultNext.classList.remove('hidden');
      } else {
        this.ui.btnResultNext.classList.add('hidden');
      }

      this.ui.resultOverlay.classList.remove('hidden');
      this._syncTouchVisibility();
    }

    _updateFX(dt) {
      const st = this.state;
      for (let i = st.particles.length - 1; i >= 0; i--) {
        const pt = st.particles[i];
        pt.life -= dt;
        pt.vy += (pt.gravity || 320) * dt;
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.rot = (pt.rot || 0) + (pt.vrot || 4) * dt;
        if (pt.life <= 0) st.particles.splice(i, 1);
      }
      for (let i = st.popups.length - 1; i >= 0; i--) {
        const pop = st.popups[i];
        pop.life -= dt;
        pop.y -= 36 * dt;
        if (pop.life <= 0) st.popups.splice(i, 1);
      }
      for (let i = (st.explosions || []).length - 1; i >= 0; i--) {
        const exp = st.explosions[i];
        exp.life -= dt;
        if (exp.life <= 0) st.explosions.splice(i, 1);
      }
      const gY = (st.level && st.level.groundY) || 580;
      for (let i = (st.fallingParts || []).length - 1; i >= 0; i--) {
        const fp = st.fallingParts[i];
        fp.life -= dt;
        fp.vy += 1320 * dt;
        fp.x += fp.vx * dt;
        fp.y += fp.vy * dt;
        fp.rot += fp.vrot * dt;
        if (fp.y + fp.r * 0.55 >= gY) {
          fp.y = gY - fp.r * 0.55;
          if (Math.abs(fp.vy) > 155) {
            fp.vy = -fp.vy * 0.4;
            fp.vx *= 0.66;
            fp.vrot *= 0.55;
            fp.bounces = (fp.bounces || 0) + 1;
            if (fp.bounces === 1) {
              this._addShake(7, 0.16);
              if (typeof this.sound.crateBreak === 'function') this.sound.crateBreak();
              this._spawnBurst(fp.x, gY - 8, 14, fp.spark || '#ff5a00', 'star');
              this._spawnBurst(fp.x, gY - 8, 8, fp.accent || '#ffd229', 'circle');
            }
          } else {
            fp.vy = 0;
            fp.vx *= 0.84;
            fp.vrot *= 0.78;
          }
        }
        if (Math.random() < 0.34) {
          this._spawnParticle(
            fp.x + (Math.random() - 0.5) * fp.r,
            fp.y + (Math.random() - 0.5) * fp.r * 0.6,
            (Math.random() - 0.5) * 45,
            -55 - Math.random() * 65,
            Math.random() < 0.5 ? (fp.spark || '#ff5a00') : (fp.debris || '#4a434a'),
            5.5,
            0.42,
            'circle'
          );
        }
        if (fp.life <= 0) {
          this._spawnBurst(fp.x, fp.y, 12, fp.spark || '#ff5a00', 'circle');
          st.fallingParts.splice(i, 1);
        }
      }
    }

    _getNearbyTrex() {
      const st = this.state;
      const p = st.player;
      if (!p) return null;
      const pcx = p.x + p.w / 2;
      let best = null;
      let bestD = 980;
      for (const en of st.enemies) {
        if (!en.dead && this._isGiantMonster(en)) {
          const d = Math.abs(en.x + en.w / 2 - pcx);
          if (d < bestD) {
            bestD = d;
            best = en;
          }
        }
      }
      return best;
    }

    _updateCamera(dt) {
      const st = this.state;
      const p = st.player;
      const W = this.canvas.width;
      const H = this.canvas.height;
      const lv = st.level;
      const nearTrex = this._getNearbyTrex();

      // Dynamic cinematic zoom: pulls back progressively across 3 strawberry stages, Colossal Carnage Mecha, Mecha T-Rex, or Wild T-Rex!
      let targetZoom = 1.46;
      if (p.inMechaTrex || p.inCarnageMecha || nearTrex || (p.giantTimer > 0 && (p.giantStage || 0) >= 3)) {
        targetZoom = 0.84;
      } else if (p.giantTimer > 0 && p.giantStage === 2) {
        targetZoom = 1.04;
      } else if (p.giantTimer > 0 && p.giantStage === 1) {
        targetZoom = 1.24;
      } else if (st.bossActive && lv.bossArena) {
        targetZoom = 1.22;
      } else if (p.grappleTarget) {
        targetZoom = 1.32;
      }
      st.camera.zoom += (targetZoom - st.camera.zoom) * Math.min(1, dt * 4.2);

      const zoom = st.camera.zoom;
      const viewW = W / zoom;
      const viewH = H / zoom;

      let targetX;
      let targetY;
      if (st.bossActive && lv.bossArena) {
        const arenaMid = (lv.bossArena.leftWall + lv.bossArena.rightWall) / 2;
        const playerBias = (p.x + p.w / 2 - arenaMid) * 0.25;
        targetX = arenaMid + playerBias - viewW / 2;
        targetY = 665 - viewH;
      } else {
        targetX = p.x + p.w / 2 - viewW * 0.34 + p.facing * 52;
        const gs = (p.inMechaTrex || p.inCarnageMecha) ? 3.55 : (p.giantScale || 1);
        const focusY = p.y + p.h - 42 * gs;
        targetY = focusY - viewH * 0.56;
      }

      const maxCamX = lv.infinite ? Infinity : Math.max(0, lv.width - viewW);
      const maxCamY = 678 - viewH;
      const minCamY = Math.min(-480, maxCamY);
      targetX = Math.max(0, Math.min(maxCamX, targetX));
      targetY = Math.max(minCamY, Math.min(maxCamY, targetY));

      st.camera.x += (targetX - st.camera.x) * Math.min(1, dt * 6.8);
      st.camera.y += (targetY - st.camera.y) * Math.min(1, dt * 5.2);
    }

    _updateHUD() {
      const st = this.state;
      const p = st.player;
      if (!p) return;

      // 2-Tier Super Bar (0..100 = 1x SUPER, 100..200 = 2x BIG EXPLOSION!)
      const rawEnergy = Math.max(0, Math.min(200, Math.round(p.superEnergy)));
      const pct1 = Math.min(100, rawEnergy);
      const pct2 = Math.max(0, rawEnergy - 100);
      this.ui.superFill.style.width = `${pct1}%`;
      if (this.ui.superFill2) {
        this.ui.superFill2.style.width = `${pct2}%`;
        this.ui.superFill2.classList.toggle('maxed', rawEnergy >= 200);
      }
      const superReady = rawEnergy >= 100 && p.superTimer <= 0 && !st.bigExplosion;
      const super2xReady = rawEnergy >= 200 && p.superTimer <= 0 && !st.bigExplosion;
      this.ui.superFill.classList.toggle('ready', superReady || p.superTimer > 0);
      if (this.ui.superTier) {
        this.ui.superTier.classList.toggle('hidden', rawEnergy < 100);
        this.ui.superTier.classList.toggle('tier2', rawEnergy >= 200);
        this.ui.superTier.textContent = rawEnergy >= 200 ? '2× MAX!' : '1×';
      }
      this.ui.superHint.classList.toggle('hidden', !superReady);
      this.ui.superHint.classList.toggle('big-exp', super2xReady);
      if (super2xReady) {
        this.ui.superHint.textContent = '☄️ BIG EXPLOSION! [Num Enter]';
      } else if (superReady) {
        this.ui.superHint.textContent = p.inCarnageMecha ? '⚡ KAMEHAMEHA! [Num Enter]' : 'PRONTO! [Num Enter]';
      }

      // Giant Strawberry 10s Countdown HUD, Carnage Mecha Toggle Button & Piloting Mecha T-Rex HUD!
      const uiMode = p.inCarnageMecha ? 'mecha' : (p.inMechaTrex ? 'trex' : 'carnage');
      const uiModeChanged = this._lastUiMode !== uiMode;
      this._lastUiMode = uiMode;

      if (this.ui.mechaBox) {
        this.ui.mechaBox.classList.toggle('hidden', !p.inMechaTrex);
      }
      if (uiModeChanged && this.ui.btnCarnageMecha) {
        this.ui.btnCarnageMecha.classList.toggle('active', Boolean(p.inCarnageMecha));
        this.ui.btnCarnageMecha.innerHTML = p.inCarnageMecha
          ? '🕷️ VOLTAR CARNAGE <kbd>M</kbd>'
          : '🤖 CARNAGE MECHA <kbd>M</kbd>';
      }
      if (this.ui.giantBox && this.ui.giantFill && this.ui.giantTime) {
        const isGiant = p.giantTimer > 0 && !p.inMechaTrex && !p.inCarnageMecha;
        this.ui.giantBox.classList.toggle('hidden', !isGiant);
        if (isGiant) {
          const stage = Math.min(3, Math.max(1, p.giantStage || 1));
          const gPct = Math.max(0, Math.min(100, (p.giantTimer / 10) * 100));
          this.ui.giantFill.style.width = `${gPct}%`;
          this.ui.giantTime.textContent = `${Math.ceil(p.giantTimer)}s`;
          if (this.ui.giantIcon) this.ui.giantIcon.textContent = '🍓'.repeat(stage);
          if (this.ui.giantLabel) this.ui.giantLabel.textContent = stage >= 3 ? 'KAIJU!' : `${stage}/3`;
          this.ui.giantBox.classList.toggle('ending', p.giantTimer <= 3.0);
        }
      }

      // Stage / Distance & Stars / Score
      if (st.level && st.level.infinite) {
        this.ui.stageName.textContent = `♾️ ${st.distanceMeters}m`;
        this.ui.stars.textContent = `🏆 ${this.progress.bestDistance || 0}m`;
      } else {
        this.ui.stars.textContent = '★'.repeat(st.starsCollected) + '☆'.repeat(3 - st.starsCollected);
      }
      this.ui.score.textContent = st.score;

      // Boss Bar (Spider-Man Boss OR ANY 5-Part Colossal Kaiju!)
      const nearTrex = this._getNearbyTrex();
      if (st.boss && st.bossActive) {
        this.ui.bossWrap.classList.remove('hidden');
        if (this.ui.bossNameTag) {
          this.ui.bossNameTag.textContent = '🕷️ HOMEM-ARANHA — DESAFIO NO TOPO!';
        }
        const bossPct = Math.max(0, (st.boss.hp / st.boss.maxHp) * 100);
        this.ui.bossFill.style.width = `${bossPct}%`;
        this.ui.bossFill.classList.remove('lava-fill', 'ice-fill', 'cyber-fill');
        if (this.ui.bossSegments) this.ui.bossSegments.classList.add('hidden');
      } else if (nearTrex) {
        this.ui.bossWrap.classList.remove('hidden');
        const partsNow = typeof nearTrex.partsLeft === 'number'
          ? nearTrex.partsLeft
          : Math.max(1, Math.ceil((nearTrex.hp / Math.max(1, nearTrex.maxHp)) * 5 - 1e-6));
        if (this.ui.bossNameTag) {
          const gLabel = this._getGiantMonsterLabel(nearTrex.type);
          const partTxt = ` • PARTES: ${partsNow}/5`;
          if ((nearTrex.webLockTimer || 0) > 0) {
            this.ui.bossNameTag.textContent = `${gLabel} — 🕸️ IMÓVEL (${Math.ceil(nearTrex.webLockTimer)}s)${partTxt} • ${nearTrex.hp}/${nearTrex.maxHp}`;
          } else if ((nearTrex.webStacks || 0) > 0) {
            this.ui.bossNameTag.textContent = `${gLabel} — 🕸️ ${nearTrex.webStacks}/5 TEIAS${partTxt} • ${nearTrex.hp}/${nearTrex.maxHp}`;
          } else {
            this.ui.bossNameTag.textContent = `${gLabel} — ${nearTrex.hp} / ${nearTrex.maxHp} GOLPES${partTxt}`;
          }
        }
        const trexPct = Math.max(0, (nearTrex.hp / nearTrex.maxHp) * 100);
        this.ui.bossFill.style.width = `${trexPct}%`;
        const isLavaTheme = nearTrex.type === 'lava_kaiju' || nearTrex.type === 'red_dragon';
        const isIceTheme = nearTrex.type === 'ice_wolf' || nearTrex.type === 'ice_queen';
        const isCyberTheme = nearTrex.type === 'mega_gorilla' || nearTrex.type === 'kraken_mech';
        this.ui.bossFill.classList.toggle('lava-fill', isLavaTheme);
        this.ui.bossFill.classList.toggle('ice-fill', isIceTheme);
        this.ui.bossFill.classList.toggle('cyber-fill', isCyberTheme);
        if (this.ui.bossSegments) this.ui.bossSegments.classList.remove('hidden');
      } else {
        this.ui.bossWrap.classList.add('hidden');
        this.ui.bossFill.classList.remove('lava-fill', 'ice-fill', 'cyber-fill');
        if (this.ui.bossSegments) this.ui.bossSegments.classList.add('hidden');
      }

      // Touch button contextual highlights & Carnage Mecha / Mecha T-Rex mode labels!
      this.ui.touchGrapple.classList.toggle('highlight', true);
      this.ui.touchSuper.classList.toggle('ready', superReady || p.superTimer > 0);
      this.ui.touchSuper.classList.toggle('super-max', super2xReady);
      const superTouchSpan = this.ui.touchSuper.querySelector('span');
      if (superTouchSpan) {
        superTouchSpan.textContent = super2xReady ? 'BIG EXP!' : (p.inCarnageMecha && superReady ? 'LASER!' : 'SUPER');
      }
      if (uiModeChanged) {
        if (this.ui.touchWebshot) {
          this.ui.touchWebshot.style.opacity = p.inMechaTrex ? '0.35' : '';
          this.ui.touchWebshot.innerHTML = p.inCarnageMecha
            ? '🔥<span>FOGO</span>'
            : '🕸️<span>PRENDER</span>';
        }
        if (this.ui.touchTendril) {
          this.ui.touchTendril.innerHTML = p.inCarnageMecha
            ? '🚀<span>MÍSSIL</span>'
            : (p.inMechaTrex ? '🔥<span>MEGA 🔥</span>' : '🦑<span>TENTÁC.</span>');
        }
        if (this.ui.touchGrapple) {
          this.ui.touchGrapple.innerHTML = (p.inCarnageMecha || p.inMechaTrex)
            ? '🔥<span>FOGO</span>'
            : '🕸️<span>BALANÇO</span>';
        }
        if (this.ui.touchAttack) {
          this.ui.touchAttack.innerHTML = p.inCarnageMecha
            ? '🔫<span>METRALH.</span>'
            : (p.inMechaTrex ? '🔥<span>FOGO 🔥</span>' : '💥<span>GOLPE</span>');
        }
      }

      // Live Visual Keycap Dock (PC): lights up pressed keys & adapts icons for Carnage Mecha / Mecha T-Rex!
      if (this.ui.vkeys && this.ui.vkeys.length) {
        for (const el of this.ui.vkeys) {
          const k = el.dataset.vkey;
          el.classList.toggle('vk-active', Boolean(k && this.keys[k]));
        }
      }
      if (this.ui.dockKeySuper) {
        this.ui.dockKeySuper.classList.toggle('vk-ready-glow', superReady || p.superTimer > 0);
      }
      if (this.ui.dockKeyMecha) {
        this.ui.dockKeyMecha.classList.toggle('vk-mecha-on', Boolean(p.inCarnageMecha));
      }
      if (this.ui.dockLblMecha) {
        this.ui.dockLblMecha.textContent = p.inCarnageMecha ? '🕷️ Carnage' : '🤖 Mecha';
      }
      if (this.ui.dockGroupExit) {
        this.ui.dockGroupExit.classList.toggle('hidden', !p.inMechaTrex);
      }
      if (this.ui.dockGroupWebshot) {
        this.ui.dockGroupWebshot.classList.toggle('hidden', p.inMechaTrex);
      }
      if (this.ui.dockIcoV) {
        this.ui.dockIcoV.textContent = p.inCarnageMecha ? '🔥' : '🕸️';
      }
      if (this.ui.dockLblWebshot) {
        this.ui.dockLblWebshot.textContent = p.inCarnageMecha ? '🔥 Fogo' : '🕸️ Prender';
      }
      if (this.ui.dockLblB) {
        this.ui.dockLblB.textContent = p.inCarnageMecha
          ? '🚀 Míssil'
          : (p.inMechaTrex ? '🔥 Mega Fogo' : '🦑 Tentáculos');
      }
      if (this.ui.dockIco0) {
        this.ui.dockIco0.textContent = p.inCarnageMecha ? '🔫' : (p.inMechaTrex ? '🔥' : '💥');
      }
      if (this.ui.dockIcoComma) {
        this.ui.dockIcoComma.textContent = (p.inCarnageMecha || p.inMechaTrex) ? '🔥' : '🕸️';
      }
      if (this.ui.dockLblNum) {
        this.ui.dockLblNum.textContent = p.inCarnageMecha
          ? 'Numérico: 🔫 • 🔥 • ⚡'
          : (p.inMechaTrex ? 'Numérico: 🔥 • 🔥 • 🌪️' : 'Numérico: 💥 • 🕸️ • 🌪️');
      }
    }

    _spawnParticle(x, y, vx, vy, color, size, life, shape = 'circle') {
      this.state.particles.push({
        x,
        y,
        vx,
        vy,
        color: color || CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
        size,
        life,
        maxLife: life,
        shape,
        outline: shape === 'circle',
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 10
      });
    }

    _spawnBurst(x, y, count, color, shape = 'circle') {
      for (let i = 0; i < count; i++) {
        const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
        const spd = 110 + Math.random() * 240;
        this._spawnParticle(
          x,
          y,
          Math.cos(ang) * spd,
          Math.sin(ang) * spd - 70,
          color,
          4.5 + Math.random() * 4.5,
          0.42 + Math.random() * 0.35,
          shape
        );
      }
    }

    _spawnPopup(x, y, text, color = '#ffffff', bg = '#ffd229', burstR = 34) {
      this.state.popups.push({
        x,
        y,
        text,
        color,
        bg,
        burstR,
        life: 0.78,
        maxLife: 0.78,
        rot: (Math.random() - 0.5) * 0.24
      });
    }

    _addShake(intensity, duration) {
      this.state.shakeIntensity = Math.max(this.state.shakeIntensity, intensity);
      this.state.shakeTime = Math.max(this.state.shakeTime, duration);
    }

    _overlaps(ax, ay, aw, ah, bx, by, bw, bh) {
      return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
    }
  }

  window.addEventListener('DOMContentLoaded', () => {
    window.carnageGameInstance = new GameController();
  });
})();
