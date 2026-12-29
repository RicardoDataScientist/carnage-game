(function () {
  window.CarnageGame = window.CarnageGame || {};

  function orbArc(startX, startY, count, stepX, arcHeight) {
    const out = [];
    for (let i = 0; i < count; i++) {
      const t = count === 1 ? 0.5 : i / (count - 1);
      const lift = Math.sin(t * Math.PI) * arcHeight;
      out.push({ x: Math.round(startX + i * stepX), y: Math.round(startY - lift) });
    }
    return out;
  }

  function orbRow(startX, y, count, stepX = 48) {
    const out = [];
    for (let i = 0; i < count; i++) {
      out.push({ x: Math.round(startX + i * stepX), y: Math.round(y) });
    }
    return out;
  }

  const STREET_Y = 580;

  const LEVELS = [
    // =========================================================
    // FASE 1: AVENIDA AO ENTARDECER (NÍVEL DA RUA + TEIA LIVRE!)
    // =========================================================
    {
      id: 0,
      name: 'FASE 1: Avenida ao Entardecer',
      shortName: 'FASE 1',
      theme: 'sunset',
      width: 5200,
      groundY: STREET_Y,
      spawn: { x: 110, y: STREET_Y - 74 },
      goal: { x: 5020, y: STREET_Y },
      hasBoss: false,
      billboards: [
        { x: 190, y: 395, w: 270, h: 84, title: 'TEIA LIVRE!', text: 'SEGURE [NUM ,] OU [X] PRA BALANÇAR!' },
        { x: 870, y: 395, w: 270, h: 84, title: 'LÂMINA SIMBIONTE!', text: 'APERTE [NUM 0] PRA BATER NOS BANDIDOS!' },
        { x: 2040, y: 395, w: 270, h: 84, title: 'ESPECIAL!', text: 'APERTE [NUM ENTER] QUANDO ENCHER!' }
      ],
      // Continuous street floor + aerial balconies, awnings & rooftop decks!
      platforms: [
        // Chão contínuo da avenida (zero quedas!)
        { x: 0, y: STREET_Y, w: 5200, h: 200, kind: 'street' },

        // Varandas, escadas de incêndio e passarelas aéreas para explorar com teia!
        { x: 640, y: 425, w: 200, h: 24, kind: 'ledge' },
        { x: 1090, y: 365, w: 210, h: 24, kind: 'ledge' },
        { x: 1520, y: 420, w: 230, h: 24, kind: 'ledge' },
        { x: 1790, y: 270, w: 230, h: 24, kind: 'ledge' },

        { x: 2440, y: 385, w: 240, h: 24, kind: 'ledge' },
        { x: 2780, y: 260, w: 220, h: 24, kind: 'ledge' },
        { x: 3150, y: 410, w: 250, h: 24, kind: 'ledge' },

        { x: 3680, y: 420, w: 230, h: 24, kind: 'ledge' },
        { x: 3980, y: 300, w: 220, h: 24, kind: 'ledge' },
        { x: 4540, y: 350, w: 220, h: 24, kind: 'ledge' }
      ],
      movingPlatforms: [],
      awnings: [
        { x: 520, y: STREET_Y - 18, w: 112 },
        { x: 1410, y: STREET_Y - 18, w: 112 },
        { x: 2320, y: STREET_Y - 18, w: 112 },
        { x: 3560, y: STREET_Y - 18, w: 112 },
        { x: 4420, y: STREET_Y - 18, w: 112 }
      ],
      checkpoints: [
        { x: 2210, y: STREET_Y },
        { x: 4260, y: STREET_Y }
      ],
      crates: [
        { x: 455, y: STREET_Y - 44 },
        { x: 1325, y: STREET_Y - 44 },
        { x: 2630, y: STREET_Y - 44 },
        { x: 3440, y: STREET_Y - 44 },
        { x: 4720, y: STREET_Y - 44 }
      ],
      vehicles: [
        { type: 'taxi', x: 640 },
        { type: 'truck', x: 1520 },
        { type: 'police', x: 2440 },
        { type: 'sedan', x: 3180 },
        { type: 'truck', x: 4320 }
      ],
      hearts: [
        { x: 1900, y: 220 },
        { x: 3270, y: 360 }
      ],
      strawberries: [
        { x: 405, y: STREET_Y - 54 },
        { x: 745, y: 370 },
        { x: 1185, y: STREET_Y - 54 },
        { x: 2560, y: 335 },
        { x: 3250, y: 355 },
        { x: 4090, y: 250 }
      ],
      stars: [
        { x: 1195, y: 305 },
        { x: 2890, y: 195 },
        { x: 4650, y: 285 }
      ],
      orbs: [
        ...orbRow(270, STREET_Y - 45, 4, 48),
        ...orbArc(590, 340, 5, 58, 70),
        ...orbRow(1120, 325, 3, 62),
        ...orbArc(1590, 290, 5, 58, 75),
        ...orbArc(2120, 290, 6, 62, 85),
        ...orbRow(2475, 340, 4, 52),
        ...orbArc(2920, 250, 5, 62, 75),
        ...orbRow(3190, 365, 4, 54),
        ...orbArc(3750, 280, 5, 58, 75),
        ...orbRow(4015, 255, 3, 62),
        ...orbArc(4500, 260, 5, 60, 70),
        ...orbRow(4640, STREET_Y - 45, 4, 54)
      ],
      enemies: [
        { type: 'spider_bot', x: 960, y: STREET_Y - 42, minX: 780, maxX: 1140 },
        { type: 'gargoyle', x: 1450, y: 315, minX: 1280, maxX: 1640 },
        { type: 'ice_wolf', x: 1860, y: STREET_Y - 42, minX: 1600, maxX: 2340, dir: -1 },
        { type: 'slime_beast', x: 2850, y: STREET_Y - 42, minX: 2680, maxX: 3120 },
        { type: 'drone', x: 2620, y: 260, minX: 2440, maxX: 2820 },
        { type: 'turret', x: 3340, y: 368, dir: -1 },
        { type: 'red_dragon', x: 3920, y: 215, minX: 3560, maxX: 4320, dir: -1 },
        { type: 'spider_bot', x: 4680, y: STREET_Y - 42, minX: 4480, maxX: 4920 },
        { type: 'drone', x: 4820, y: 335, minX: 4600, maxX: 4940 }
      ]
    },

    // =========================================================
    // FASE 2: AVENIDA NEON & VIADUTOS
    // =========================================================
    {
      id: 1,
      name: 'FASE 2: Avenida Neon',
      shortName: 'FASE 2',
      theme: 'neon',
      width: 5820,
      groundY: STREET_Y,
      spawn: { x: 100, y: STREET_Y - 74 },
      goal: { x: 5640, y: STREET_Y },
      hasBoss: false,
      billboards: [
        { x: 170, y: 395, w: 265, h: 84, title: 'FASE 2: NEON!', text: 'BALANCE COM TEIAS PELOS VIADUTOS!' },
        { x: 2540, y: 395, w: 255, h: 84, title: 'COMBO NO AR!', text: 'SEGURE [X] DE NOVO PRA VOAR LONGE!' }
      ],
      platforms: [
        // Avenida contínua
        { x: 0, y: STREET_Y, w: 5820, h: 200, kind: 'street' },

        // Viadutos e passarelas neon em vários níveis
        { x: 640, y: 420, w: 240, h: 24, kind: 'ledge' },
        { x: 1120, y: 335, w: 260, h: 24, kind: 'ledge' },
        { x: 1620, y: 410, w: 260, h: 24, kind: 'ledge' },
        { x: 1960, y: 265, w: 240, h: 24, kind: 'ledge' },

        { x: 2740, y: 415, w: 250, h: 24, kind: 'ledge' },
        { x: 3320, y: 340, w: 560, h: 26, kind: 'ledge' },
        { x: 3540, y: 215, w: 200, h: 24, kind: 'ledge' },

        { x: 4240, y: 410, w: 240, h: 24, kind: 'ledge' },
        { x: 4860, y: 330, w: 240, h: 24, kind: 'ledge' },
        { x: 5220, y: 260, w: 210, h: 24, kind: 'ledge' }
      ],
      movingPlatforms: [
        { x: 920, y: 455, w: 150, h: 24, moveX: 160, moveY: 0, speed: 1.5 },
        { x: 3060, y: 480, w: 150, h: 24, moveX: 0, moveY: -170, speed: 1.45 },
        { x: 4560, y: 380, w: 155, h: 24, moveX: 210, moveY: 0, speed: 1.7 }
      ],
      awnings: [
        { x: 510, y: STREET_Y - 18, w: 112 },
        { x: 1500, y: STREET_Y - 18, w: 112 },
        { x: 2610, y: STREET_Y - 18, w: 112 },
        { x: 3960, y: STREET_Y - 18, w: 112 },
        { x: 5100, y: STREET_Y - 18, w: 112 }
      ],
      checkpoints: [
        { x: 2420, y: STREET_Y },
        { x: 4130, y: STREET_Y }
      ],
      crates: [
        { x: 430, y: STREET_Y - 44 },
        { x: 1410, y: STREET_Y - 44 },
        { x: 2940, y: STREET_Y - 44 },
        { x: 4440, y: STREET_Y - 44 }
      ],
      vehicles: [
        { type: 'police', x: 680 },
        { type: 'truck', x: 1890 },
        { type: 'taxi', x: 2740 },
        { type: 'sedan', x: 3820 },
        { type: 'truck', x: 4760 }
      ],
      hearts: [
        { x: 2080, y: 220 },
        { x: 3440, y: 295 },
        { x: 4360, y: 365 }
      ],
      strawberries: [
        { x: 690, y: 368 },
        { x: 2865, y: 360 },
        { x: 4980, y: 278 }
      ],
      stars: [
        { x: 1250, y: 270 },
        { x: 3640, y: 155 },
        { x: 5325, y: 200 }
      ],
      orbs: [
        ...orbRow(230, STREET_Y - 45, 4, 48),
        ...orbArc(680, 290, 5, 62, 80),
        ...orbRow(1160, 295, 4, 54),
        ...orbArc(1660, 270, 6, 62, 85),
        ...orbRow(2780, 370, 4, 54),
        ...orbRow(3440, 300, 6, 56),
        ...orbRow(3500, STREET_Y - 45, 5, 58),
        ...orbArc(4420, 260, 6, 65, 85),
        ...orbRow(4900, 290, 4, 52),
        ...orbRow(5340, STREET_Y - 45, 4, 54)
      ],
      enemies: [
        { type: 'slime_beast', x: 960, y: STREET_Y - 42, minX: 760, maxX: 1240 },
        { type: 'turret', x: 1320, y: 293, dir: -1 },
        { type: 'ice_queen', x: 1580, y: STREET_Y - 42, minX: 1380, maxX: 1960, dir: -1 },
        { type: 'gargoyle', x: 1820, y: 295, minX: 1620, maxX: 2040 },
        { type: 'spider_bot', x: 2060, y: STREET_Y - 42, minX: 1840, maxX: 2300 },
        { type: 'drone', x: 2880, y: 295, minX: 2680, maxX: 3060 },
        { type: 'red_dragon', x: 3660, y: 210, minX: 3360, maxX: 4020, dir: -1 },
        { type: 'patrol', x: 3660, y: STREET_Y - 42, minX: 3420, maxX: 3880 },
        { type: 'mega_gorilla', x: 4180, y: STREET_Y - 42, minX: 3960, maxX: 4480, dir: -1 },
        { type: 'turret', x: 4410, y: 368, dir: -1 },
        { type: 'slime_beast', x: 4920, y: STREET_Y - 42, minX: 4680, maxX: 5060 },
        { type: 'spider_bot', x: 5360, y: STREET_Y - 42, minX: 5220, maxX: 5540 },
        { type: 'drone', x: 5420, y: 325, minX: 5200, maxX: 5560 }
      ]
    },

    // =========================================================
    // FASE 3: PRAÇA DA TORRE! (CHEFÃO HOMEM-ARANHA NO NÍVEL DA RUA)
    // =========================================================
    {
      id: 2,
      name: 'FASE 3: Praça da Torre!',
      shortName: 'FASE 3 • CHEFÃO',
      theme: 'night',
      width: 3640,
      groundY: STREET_Y,
      spawn: { x: 100, y: STREET_Y - 74 },
      goal: null,
      hasBoss: true,
      bossArena: {
        triggerX: 2410,
        leftWall: 2380,
        rightWall: 3560,
        floorY: STREET_Y,
        bossSpawnX: 3320,
        bossSpawnY: STREET_Y - 80
      },
      billboards: [
        { x: 160, y: 395, w: 265, h: 84, title: 'PRAÇA DA TORRE!', text: 'BALANCE COM TEIAS ATÉ O CHEFÃO!' },
        { x: 1740, y: 395, w: 265, h: 84, title: 'CHEFÃO À FRENTE!', text: 'USE A TEIA [X] E A LÂMINA [Z]!' }
      ],
      platforms: [
        // Avenida noturna contínua até a Praça da Torre!
        { x: 0, y: STREET_Y, w: 3640, h: 200, kind: 'street' },

        // Plataformas aéreas no caminho
        { x: 640, y: 410, w: 220, h: 24, kind: 'ledge' },
        { x: 1020, y: 315, w: 220, h: 24, kind: 'ledge' },
        { x: 1520, y: 390, w: 230, h: 24, kind: 'ledge' },

        // Plataformas estratégicas na Arena do Chefão
        { x: 2510, y: 430, w: 190, h: 24, kind: 'ledge' },
        { x: 3250, y: 430, w: 190, h: 24, kind: 'ledge' },
        { x: 2880, y: 335, w: 190, h: 24, kind: 'ledge' }
      ],
      movingPlatforms: [
        { x: 1300, y: 440, w: 145, h: 24, moveX: 0, moveY: -130, speed: 1.5 }
      ],
      awnings: [
        { x: 520, y: STREET_Y - 18, w: 110 },
        { x: 1420, y: STREET_Y - 18, w: 110 },
        { x: 2400, y: STREET_Y - 18, w: 108 },
        { x: 3440, y: STREET_Y - 18, w: 108 }
      ],
      checkpoints: [
        { x: 2150, y: STREET_Y }
      ],
      crates: [
        { x: 440, y: STREET_Y - 44 },
        { x: 1160, y: STREET_Y - 44 },
        { x: 2020, y: STREET_Y - 44 }
      ],
      vehicles: [
        { type: 'taxi', x: 580 },
        { type: 'truck', x: 1020 },
        { type: 'police', x: 1840 }
      ],
      hearts: [
        { x: 1130, y: 270 },
        { x: 2090, y: STREET_Y - 48 }
      ],
      strawberries: [
        { x: 750, y: 358 },
        { x: 2605, y: 378 }
      ],
      stars: [
        { x: 1130, y: 210 },
        { x: 1635, y: 325 },
        { x: 2975, y: 225 }
      ],
      orbs: [
        ...orbRow(220, STREET_Y - 45, 4, 48),
        ...orbArc(590, 290, 5, 62, 80),
        ...orbRow(940, STREET_Y - 45, 4, 56),
        ...orbArc(1520, 265, 5, 62, 75),
        ...orbRow(2540, 390, 3, 56),
        ...orbRow(3280, 390, 3, 56)
      ],
      enemies: [
        { type: 'spider_bot', x: 760, y: STREET_Y - 42, minX: 640, maxX: 960 },
        { type: 'kraken_mech', x: 960, y: STREET_Y - 42, minX: 800, maxX: 1240, dir: -1 },
        { type: 'gargoyle', x: 1160, y: 255, minX: 940, maxX: 1340 },
        { type: 'lava_kaiju', x: 1620, y: STREET_Y - 42, minX: 1360, maxX: 2040, dir: -1 },
        { type: 'turret', x: 1700, y: 348, dir: -1 }
      ]
    }
  ];

  function randRange(min, max) {
    return min + Math.random() * (max - min);
  }

  function randInt(min, max) {
    return Math.floor(randRange(min, max + 1));
  }

  function createInfiniteLevel() {
    return {
      id: 'infinite',
      infinite: true,
      name: 'MODO INFINITO: Cidade Sem Fim!',
      shortName: '♾️ 0m',
      theme: 'sunset',
      citySeed: randInt(1, 99999),
      width: 1e9,
      groundY: STREET_Y,
      spawn: { x: 110, y: STREET_Y - 74 },
      goal: null,
      hasBoss: false,
      billboards: [
        { x: 185, y: 395, w: 310, h: 84, title: 'CIDADE INFINITA!', text: 'NUM 0: BATER • NUM ,: TEIA • ENTER: SUPER!' }
      ],
      platforms: [
        { x: -400, y: STREET_Y, w: 1e9, h: 200, kind: 'street', infinite: true }
      ],
      movingPlatforms: [],
      awnings: [
        { x: 515, y: STREET_Y - 18, w: 112 }
      ],
      checkpoints: [],
      crates: [
        { x: 435, y: STREET_Y - 44 }
      ],
      vehicles: [
        { type: 'taxi', x: 295 },
        { type: 'truck', x: 650 }
      ],
      hearts: [],
      strawberries: [
        { x: 395, y: STREET_Y - 54 },
        { x: 645, y: STREET_Y - 54 }
      ],
      stars: [],
      orbs: [
        ...orbRow(250, STREET_Y - 45, 4, 48)
      ],
      enemies: [
        { type: 'spider_bot', x: 540, y: STREET_Y - 42, minX: 420, maxX: 670, dir: -1 },
        { type: 'gargoyle', x: 640, y: 300, minX: 480, maxX: 780, dir: -1 }
      ]
    };
  }

  function isGiantMonster(type) {
    return type === 'trex'
      || type === 'mega_gorilla'
      || type === 'kraken_mech'
      || type === 'ice_wolf'
      || type === 'red_dragon'
      || type === 'ice_queen'
      || type === 'lava_kaiju';
  }

  function createVehicleInstance(v, id) {
    const type = v.type || 'taxi';
    const specs = {
      taxi:   { w: 132, h: 60,  hp: 4, color: '#ffd229', accent: '#181924', dir: v.dir || 1 },
      sedan:  { w: 130, h: 58,  hp: 4, color: v.color || '#21a0ff', accent: '#12284a', dir: v.dir || -1 },
      police: { w: 136, h: 62,  hp: 5, color: '#f4f7fc', accent: '#161b2e', dir: v.dir || 1 },
      truck:  { w: 222, h: 112, hp: 8, color: v.color || '#ff5a1f', accent: '#f2f5fa', dir: v.dir || -1 }
    };
    const sp = specs[type] || specs.taxi;
    return {
      id,
      type,
      x: v.x,
      y: STREET_Y - sp.h,
      w: sp.w,
      h: sp.h,
      hp: sp.hp,
      maxHp: sp.hp,
      color: sp.color,
      accent: sp.accent,
      dir: sp.dir,
      destroyed: false,
      hitFlash: 0,
      hitCooldown: 0,
      wobble: 0
    };
  }

  function createEnemyInstance(e, id, difficulty, heat = 0) {
    const easy = difficulty === 'easy';
    const type = e.type;
    const specs = {
      patrol:       { w: 60,  h: 96,  hp: 1,   spd: (easy ? 88 : 118) + heat * 26, flying: false },
      drone:        { w: 64,  h: 86,  hp: 1,   spd: (easy ? 95 : 128) + heat * 26, flying: true  },
      turret:       { w: 64,  h: 98,  hp: 1,   spd: 0,                             flying: false },
      spider_bot:   { w: 78,  h: 64,  hp: 2,   spd: (easy ? 118 : 152) + heat * 28, flying: false },
      slime_beast:  { w: 76,  h: 84,  hp: 3,   spd: (easy ? 72 : 96) + heat * 20,  flying: false },
      gargoyle:     { w: 88,  h: 82,  hp: 2,   spd: (easy ? 105 : 138) + heat * 28, flying: true  },
      lava_minion:  { w: 60,  h: 66,  hp: 2,   spd: (easy ? 132 : 168) + heat * 24, flying: false },
      trex:         { w: 350, h: 420, hp: 100, spd: easy ? 42 : 56,               flying: false },
      mega_gorilla: { w: 300, h: 390, hp: 55,  spd: easy ? 58 : 76,               flying: false },
      kraken_mech:  { w: 315, h: 405, hp: 70,  spd: easy ? 46 : 62,               flying: false },
      ice_wolf:     { w: 340, h: 340, hp: 60,  spd: easy ? 76 : 98,               flying: false },
      red_dragon:   { w: 370, h: 310, hp: 80,  spd: easy ? 74 : 96,               flying: true  },
      ice_queen:    { w: 290, h: 405, hp: 65,  spd: easy ? 50 : 66,               flying: false },
      lava_kaiju:   { w: 360, h: 435, hp: 500, spd: easy ? 36 : 48,               flying: false }
    };
    const sp = specs[type] || specs.patrol;
    const adjY = type === 'red_dragon'
      ? Math.min(220, e.y - 40)
      : (sp.flying ? e.y - 26 : e.y - (sp.h - 42));
    const giant = isGiantMonster(type);
    return {
      id,
      type,
      x: e.x,
      y: adjY,
      w: sp.w,
      h: sp.h,
      vy: 0,
      dir: e.dir || 1,
      minX: e.minX ?? e.x - 180,
      maxX: e.maxX ?? e.x + 280,
      baseY: adjY,
      speed: sp.spd,
      hp: sp.hp,
      maxHp: sp.hp,
      partsLeft: type === 'lava_kaiju' ? 5 : 0,
      partBreakAnim: 0,
      dead: false,
      hitFlash: 0,
      hitCooldown: 0,
      flameTickCd: 0,
      charge: 0,
      fireBurstLeft: 0,
      fireBurstTimer: 0,
      hopTimer: type === 'spider_bot' ? (1.1 + (id % 3) * 0.45) : (type === 'lava_minion' ? 0.9 : (type === 'mega_gorilla' ? 2.4 : 0)),
      shootTimer: giant
        ? (type === 'lava_kaiju' ? (easy ? 2.4 : 1.9) : (easy ? 2.6 : 2.0))
        : ((easy ? 2.4 : 1.75) - heat * 0.3 + (id % 3) * 0.4)
    };
  }

  function generateInfiniteChunk(chunkIdx, startX, difficulty, nextEnemyId, lastArchetype) {
    const out = {
      chunkWidth: 780,
      platforms: [],
      movingPlatforms: [],
      awnings: [],
      crates: [],
      vehicles: [],
      orbs: [],
      hearts: [],
      strawberries: [],
      stars: [],
      enemies: [],
      nextEnemyId,
      archetype: 0
    };

    // Pick a fresh random city block pattern (never repeating twice in a row)
    let archetype = randInt(0, 5);
    if (archetype === lastArchetype) {
      archetype = (archetype + randInt(1, 4)) % 6;
    }
    out.archetype = archetype;

    // Gently scale speed/action as the player swings deeper into the city
    const heat = Math.min(1, chunkIdx / 24);
    const groundTypes = ['patrol', 'spider_bot', 'slime_beast'];
    const skyTypes = ['drone', 'gargoyle'];
    const pickGround = () => groundTypes[randInt(0, groundTypes.length - 1)];
    const pickSky = () => skyTypes[randInt(0, skyTypes.length - 1)];
    const makeEnemy = (type, x, y, minX, maxX, dir = -1) =>
      createEnemyInstance({ type, x, y, minX, maxX, dir }, out.nextEnemyId++, difficulty, heat);

    if (archetype === 0) {
      // Avenida Clássica: varanda + toldo elástico + arco de orbes no céu + monstros de rua
      out.chunkWidth = randInt(720, 820);
      const ledgeY = randInt(365, 425);
      out.platforms.push({ x: startX + 220, y: ledgeY, w: randInt(200, 250), h: 24, kind: 'ledge' });
      out.awnings.push({ x: startX + 85, y: STREET_Y - 18, w: 112, h: 20, bounceAnim: 0 });
      out.crates.push({ x: startX + 540, y: STREET_Y - 44, w: 44, h: 44, broken: false });
      out.orbs.push(...orbArc(startX + 120, 310, 5, 62, randInt(65, 95)).map((o) => ({ ...o, collected: false })));
      out.orbs.push(...orbRow(startX + 250, ledgeY - 40, 3, 56).map((o) => ({ ...o, collected: false })));
      out.enemies.push(makeEnemy(pickGround(), startX + 340, STREET_Y - 42, startX + 180, startX + 510, 1));
      if (chunkIdx >= 1 && Math.random() < 0.72) {
        out.enemies.push(makeEnemy(pickSky(), startX + 560, randInt(250, 330), startX + 410, startX + 680, -1));
      }
    } else if (archetype === 1) {
      // Corredor Aéreo: Gárgulas & Bandidos a Jato + monstro terrestre!
      out.chunkWidth = randInt(780, 880);
      out.platforms.push({ x: startX + 110, y: 425, w: 210, h: 24, kind: 'ledge' });
      out.platforms.push({ x: startX + 410, y: randInt(265, 315), w: 220, h: 24, kind: 'ledge' });
      out.orbs.push(...orbArc(startX + 140, 260, 6, 68, 85).map((o) => ({ ...o, collected: false })));
      out.enemies.push(makeEnemy('gargoyle', startX + 260, 305, startX + 120, startX + 430, 1));
      out.enemies.push(makeEnemy(pickSky(), startX + 540, 210, startX + 390, startX + 710, -1));
      if (Math.random() < 0.78) {
        out.enemies.push(makeEnemy(pickGround(), startX + 470, STREET_Y - 42, startX + 310, startX + 690, -1));
      }
    } else if (archetype === 2) {
      // Zona dos Guindastes: plataforma móvel neon + atirador + aranha/gosma na rua
      out.chunkWidth = randInt(780, 860);
      const vertical = Math.random() < 0.5;
      out.movingPlatforms.push({
        x: startX + 180,
        y: vertical ? 465 : randInt(360, 420),
        baseX: startX + 180,
        baseY: vertical ? 465 : randInt(360, 420),
        w: 155,
        h: 24,
        moveX: vertical ? 0 : randInt(170, 230),
        moveY: vertical ? -randInt(140, 195) : 0,
        speed: 1.45 + heat * 0.45,
        dx: 0,
        dy: 0,
        phase: Math.random() * Math.PI * 2
      });
      const deckY = randInt(340, 395);
      out.platforms.push({ x: startX + 490, y: deckY, w: 220, h: 24, kind: 'ledge' });
      out.enemies.push(makeEnemy('turret', startX + 635, deckY - 42, startX + 500, startX + 700, -1));
      out.enemies.push(makeEnemy(Math.random() < 0.5 ? 'spider_bot' : 'slime_beast', startX + 380, STREET_Y - 42, startX + 220, startX + 590, -1));
      out.crates.push({ x: startX + 110, y: STREET_Y - 44, w: 44, h: 44, broken: false });
      out.orbs.push(...orbRow(startX + 200, STREET_Y - 45, 5, 56).map((o) => ({ ...o, collected: false })));
      out.orbs.push(...orbArc(startX + 340, 250, 4, 62, 60).map((o) => ({ ...o, collected: false })));
    } else if (archetype === 3) {
      // Parque de Toldos & Monstros Saltadores!
      out.chunkWidth = randInt(780, 860);
      out.awnings.push({ x: startX + 110, y: STREET_Y - 18, w: 112, h: 20, bounceAnim: 0 });
      out.awnings.push({ x: startX + 440, y: STREET_Y - 18, w: 112, h: 20, bounceAnim: 0 });
      out.platforms.push({ x: startX + 275, y: 295, w: 185, h: 24, kind: 'ledge' });
      out.orbs.push(...orbArc(startX + 110, 250, 7, 68, 95).map((o) => ({ ...o, collected: false })));
      out.enemies.push(makeEnemy('spider_bot', startX + 310, STREET_Y - 42, startX + 235, startX + 430, 1));
      out.enemies.push(makeEnemy(pickSky(), startX + 580, 290, startX + 440, startX + 730, -1));
    } else if (archetype === 4) {
      // Viaduto Elevado: passarela longa com monstros em cima e embaixo
      out.chunkWidth = randInt(820, 920);
      const bridgeW = randInt(350, 430);
      const bridgeY = randInt(365, 405);
      out.platforms.push({ x: startX + 180, y: bridgeY, w: bridgeW, h: 26, kind: 'ledge' });
      out.orbs.push(...orbRow(startX + 220, bridgeY - 44, 5, 60).map((o) => ({ ...o, collected: false })));
      out.orbs.push(...orbRow(startX + 240, STREET_Y - 45, 4, 64).map((o) => ({ ...o, collected: false })));
      out.enemies.push(makeEnemy(pickGround(), startX + 320, bridgeY - 42, startX + 195, startX + 170 + bridgeW - 20, 1));
      out.enemies.push(makeEnemy('slime_beast', startX + 410, STREET_Y - 42, startX + 180, startX + 640, -1));
      out.crates.push({ x: startX + 660, y: STREET_Y - 44, w: 44, h: 44, broken: false });
    } else {
      // Beco do Tesouro: caixas de bônus + monstros guardiões!
      out.chunkWidth = randInt(720, 800);
      out.platforms.push({ x: startX + 250, y: 270, w: 220, h: 24, kind: 'ledge' });
      out.awnings.push({ x: startX + 115, y: STREET_Y - 18, w: 112, h: 20, bounceAnim: 0 });
      out.crates.push({ x: startX + 320, y: STREET_Y - 44, w: 44, h: 44, broken: false });
      out.crates.push({ x: startX + 375, y: STREET_Y - 44, w: 44, h: 44, broken: false });
      out.orbs.push(...orbRow(startX + 275, 225, 4, 52).map((o) => ({ ...o, collected: false })));
      out.enemies.push(makeEnemy('gargoyle', startX + 510, 315, startX + 380, startX + 660, -1));
      out.enemies.push(makeEnemy(pickGround(), startX + 540, STREET_Y - 42, startX + 430, startX + 670, -1));
    }

    // Spawn a Golden Star high in the sky every 3 chunks for big aerial combo rewards!
    if ((chunkIdx + 1) % 3 === 0) {
      out.stars.push({
        x: startX + Math.round(out.chunkWidth * 0.52),
        y: randInt(165, 235),
        collected: false
      });
    }

    // Spawn a helpful Med-Heart every 4 chunks so kids can enjoy epic long runs!
    if ((chunkIdx + 1) % 4 === 0) {
      out.hearts.push({
        x: startX + Math.round(out.chunkWidth * 0.72),
        y: randInt(290, 440),
        collected: false
      });
    }

    // Spawn Strawberries frequently (every chunk early on, then every 2 chunks) so kids can chain 3 to reach full Kaiju!
    if (chunkIdx <= 2 || chunkIdx % 2 === 0) {
      out.strawberries.push({
        x: startX + Math.round(out.chunkWidth * 0.36),
        y: randInt(320, STREET_Y - 56),
        collected: false
      });
    }

    // Spawn Destructible Street Vehicles (Cars, Police Cruisers & Big Cargo Trucks!) in every city block!
    const vPool = ['taxi', 'truck', 'police', 'sedan'];
    const vType1 = vPool[(chunkIdx + randInt(0, 1)) % vPool.length];
    const vColors = ['#21a0ff', '#10c96b', '#ff6b1c', '#9b5de5', '#e63946'];
    out.vehicles.push(createVehicleInstance({
      type: vType1,
      x: startX + randInt(150, 310),
      color: vColors[chunkIdx % vColors.length],
      dir: chunkIdx % 2 === 0 ? 1 : -1
    }, out.nextEnemyId++));
    if (chunkIdx % 2 === 0) {
      const vType2 = vType1 === 'truck' ? 'police' : 'truck';
      out.vehicles.push(createVehicleInstance({
        type: vType2,
        x: startX + randInt(480, 620),
        color: vColors[(chunkIdx + 2) % vColors.length],
        dir: chunkIdx % 2 === 0 ? -1 : 1
      }, out.nextEnemyId++));
    }

    // Spawn a Rotating Colossal Kaiju Titan every 2 chunks!
    // Cycles all 7 Titans: 🌋 Monstro de Lava -> 🐺 Lobo do Gelo -> 🐉 Dragão Vermelho -> 👑❄️ Ice Queen -> 🤖 Mecha T-Rex -> 🦍 Gorila -> 🐙 Polvo!
    if (chunkIdx % 2 === 1) {
      const titanCycle = ['lava_kaiju', 'ice_wolf', 'red_dragon', 'ice_queen', 'trex', 'mega_gorilla', 'kraken_mech'];
      const titanIdx = Math.floor(chunkIdx / 2) % titanCycle.length;
      const titanType = titanCycle[titanIdx];
      const tx = startX + Math.round(out.chunkWidth * 0.44);
      const ty = titanType === 'red_dragon' ? 215 : STREET_Y - 42;
      out.enemies.push(makeEnemy(titanType, tx, ty, startX + 20, startX + out.chunkWidth + 160, -1));
    }

    return out;
  }

  function getBuildingAtX(level, x) {
    if (!level || !level.groundY || x < 0) return null;
    const blockPitch = 520;
    const bw = 486;
    const i = Math.floor(x / blockPitch);
    const localX = x - i * blockPitch;
    if (localX < 4 || localX > bw - 4) return null;
    const seedOff = level.citySeed || 0;
    const h = Math.abs((i * 2654435761 + seedOff * 1597334677) >>> 0);
    const bh = 440 + (h % 230);
    const topY = level.groundY - bh;
    return { index: i, x: i * blockPitch, w: bw, h: bh, topY, hash: h };
  }

  window.CarnageGame.LEVELS = LEVELS;
  window.CarnageGame.createInfiniteLevel = createInfiniteLevel;
  window.CarnageGame.generateInfiniteChunk = generateInfiniteChunk;
  window.CarnageGame.createEnemyInstance = createEnemyInstance;
  window.CarnageGame.createVehicleInstance = createVehicleInstance;
  window.CarnageGame.isGiantMonster = isGiantMonster;
  window.CarnageGame.getBuildingAtX = getBuildingAtX;
})();
