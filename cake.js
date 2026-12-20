/* cake.js — bakes the voxel birthday cake in real time.
   Every point is a micro-text voxel cell: gold plate, berry bottom tier, vanilla top
   tier with strawberry drip, piped pearls, sprinkles, 20 candles and a golden "20" topper. */
(function () {
  'use strict';
  const TAU = Math.PI * 2;
  const CFG = { cell: 0.0225 };
  const PART = { PLATE: 1, TIER1: 2, TIER2: 3, PIPE: 4, SPRINKLE: 5, CANDLE: 6, TOPPER: 7, STICK: 8, TABLE: 9, ENV: 10, ENV_FLAP: 11, ENV_PAPER: 12 };
  const WIN = {
    [PART.PLATE]: [0.25, 1.0], [PART.TIER1]: [0.55, 2.1], [PART.TIER2]: [2.15, 3.5],
    [PART.PIPE]: [1.6, 2.35], [PART.SPRINKLE]: [1.5, 2.3], [PART.CANDLE]: [3.75, 4.2],
    [PART.TOPPER]: [5.8, 6.85], [PART.STICK]: [5.5, 6.0],
    [PART.TABLE]: [0.10, 1.02], [PART.ENV]: [4.95, 5.68], [PART.ENV_FLAP]: [5.04, 5.78], [PART.ENV_PAPER]: [5.12, 5.90],
  };
  const PAL = {
    plateHi: [1.0, 0.86, 0.50], plateMid: [0.86, 0.58, 0.20], plateDark: [0.46, 0.25, 0.08],
    doily: [1.0, 0.96, 0.90], doilySh: [0.86, 0.78, 0.76],
    berryDark: [0.38, 0.045, 0.16], berryMid: [0.88, 0.14, 0.36], berryLite: [1.0, 0.44, 0.60],
    creamDark: [0.80, 0.68, 0.58], creamMid: [1.0, 0.94, 0.84], creamLite: [1.0, 0.99, 0.96],
    pinkDark: [0.66, 0.20, 0.38], pinkMid: [0.99, 0.47, 0.63], pinkLite: [1.0, 0.80, 0.88],
    chocoDark: [0.22, 0.08, 0.06], chocoMid: [0.52, 0.27, 0.17], chocoLite: [0.78, 0.52, 0.34],
    lemon: [1.0, 0.87, 0.34], aqua: [0.30, 0.76, 0.98], mint: [0.40, 0.90, 0.74],
    violet: [0.68, 0.52, 1.0], white: [1, 1, 1], wick: [0.10, 0.07, 0.07],
    walnutDark: [0.17, 0.085, 0.05], walnutMid: [0.43, 0.23, 0.12], walnutLite: [0.66, 0.40, 0.22], walnutHi: [0.86, 0.60, 0.36],
    envPaper: [1.0, 0.955, 0.89], envShade: [0.88, 0.74, 0.72], envRose: [0.92, 0.33, 0.49], envRoseDark: [0.60, 0.15, 0.30],
    envInk: [0.52, 0.18, 0.31], envGold: [0.96, 0.74, 0.36],
  };
  // ---------------------------------------------------------------- table + envelope-on-the-table layout
  const TABLE = { R: 1.86, topY: -1.07, thick: 0.11, apronR: 1.60, apronBot: -1.39, legR: 1.38, legBot: -2.62, cellScale: 1.8 };
  const ENV = (() => {
    const dx = -0.60, dz = 0.80, rad = 1.47; // sits on the table at the front-left, facing the opening camera
    const cx = dx * rad, cz = dz * rad, yaw = Math.atan2(dx, dz);
    const cs = Math.cos(yaw), sn = Math.sin(yaw);
    const baseY = TABLE.topY, yBot = baseY + 0.004, height = 0.070, topY = yBot + height;
    return {
      cx, cz, yaw, cs, sn, baseY, yBot, height, topY,
      W2: 0.45, D2: 0.28,                                   // envelope half width / half depth (world)
      hingeY: topY + 0.002, hingeZ: -0.28, hingeWorld: [cx - 0.28 * sn, topY + 0.002, cz - 0.28 * cs],
      flapLen: 0.335, flapAngle: -1.95, flapThick: 0.013,  // triangle hinge -> tip, open angle (rad about local X)
      sealDz: 0.225, sealR: 0.072,
      paperW2: 0.33, paperD2: 0.21, paperThick: 0.013, paperRest: 0.028,
      paperLift: 0.60, paperTilt: 1.22, paperSpin: 0.14,
      paperOpenY: topY + 0.155,                              // sheet centre when fully risen (bottom tucks into the mouth)
      cellScaleBody: 1.06, cellScalePaper: 0.92,            // point-size multipliers used by the renderer
    };
  })();
  const CANDLE_COLORS = [PAL.pinkMid, PAL.aqua, PAL.lemon, PAL.violet, PAL.mint];
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
  const scl3 = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
  const V = {
    add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
    mul: (a, s) => [a[0] * s, a[1] * s, a[2] * s], dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
    cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
    norm(a) { const l = Math.hypot(a[0], a[1], a[2]); return l > 1e-9 ? [a[0] / l, a[1] / l, a[2] / l] : [0, 0, 1]; },
  };
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const TILE = name => ATLAS.tile(name);
  const BANK = {
    plate: ['cream', 'sat in', 'icing', 'sugar()', 'frost(', 'yay!!'].map(TILE),
    berry: ['berry', 'sugar()', 'cake[]', 'frost(', 'layer', 'icing', 'party'].map(TILE),
    cream: ['vanilla', 'cream', 'frost(', 'sugar()', 'icing', 'sat in'].map(TILE),
    pink: ['frost(', 'berry', 'sugar()', 'cake[]', 'magic', 'spark', 'party'].map(TILE),
    pipe: ['icing', 'frost(', 'cream', 'sugar()', 'yay!!', 'magic'].map(TILE),
    sprinkle: ['spark', 'magic', 'party', 'yay!!', 'xoxo', 'hbd', 'level'].map(TILE),
    candle: ['candle', 'wish()', 'flame()', 'happy', 'birth', 'day!', 'blow()', 'party'].map(TILE),
    topper: ['20', 'happy', 'birth', 'day!', 'level', 'party', 'magic', 'spark', 'yay!!'].map(TILE),
    table: ['ribbon', 'wrap()', 'cake[]', 'party', 'frost(', 'sat in', 'magic', 'level', 'cream', 'layer', 'yay!!', '20'].map(TILE),
    env: ['paper[]', 'fold()', 'flap()', 'xoxo', 'hbd', 'wish()', 'happy', 'birth', 'day!', 'magic', 'yay!!', 'spark', 'party'].map(TILE),
    paper: ['xoxo', 'hbd', 'happy', 'birth', 'day!', 'wish()', 'yay!!', 'magic', 'party', 'spark', 'frost(', 'cake[]', 'sugar()', 'level', 'blow()', '20'].map(TILE),
  };
  let B = null, ACTIVE = null;
  function emit(p, n, c, word, part, rnd) {
    const w = ACTIVE || WIN[part], t0 = w[0] + rnd() * (w[1] - w[0]);
    B.P.push(p[0], p[1], p[2]); B.N.push(n[0], n[1], n[2]);
    B.C.push(clamp(c[0], 0, 1), clamp(c[1], 0, 1), clamp(c[2], 0, 1));
    B.M.push(word, rnd(), t0, part);
  }
  function frame(axis) {
    const n = V.norm(axis), ref = Math.abs(n[1]) < 0.95 ? [0, 1, 0] : [1, 0, 0];
    const e1 = V.norm(V.cross(ref, n));
    return [n, e1, V.cross(n, e1)];
  }
  // parametric patch sampler; normals from finite differences (optionally aligned to `up`)
  function sweep(fn, colorFn, o) {
    const { ns, nu, s0 = 0, s1 = 1, u0 = 0, u1 = 1, up, word, part, rnd, flip, skip } = o;
    const e = 1e-3;
    for (let i = 0; i < ns; i++) {
      const s = lerp(s0, s1, i / (ns - 1));
      for (let j = 0; j < nu; j++) {
        const u = lerp(u0, u1, j / (nu - 1));
        if (skip && skip(s, u)) continue;
        const p = fn(s, u);
        const ds = V.sub(fn(s + e, u), fn(s - e, u)), du = V.sub(fn(s, u + e), fn(s, u - e));
        let n = V.cross(ds, du);
        if (Math.hypot(n[0], n[1], n[2]) < 1e-9) n = up || [0, 0, 1];
        n = V.norm(n);
        if (flip) n = V.mul(n, -1);
        if (up && V.dot(n, up) < 0) n = V.mul(n, -1);
        emit(p, n, colorFn(s, u, p), word[Math.floor(rnd() * word.length)], part, rnd);
      }
    }
  }
  // top-facing disc / annulus at height y
  function disc(y, r0, r1, colorFn, o) {
    const rmid = (r0 + r1) * 0.5;
    const fn = (s, u) => { const r = lerp(r0, r1, s), a = TAU * u; return [r * Math.cos(a), y, r * Math.sin(a)]; };
    sweep(fn, colorFn, Object.assign({
      ns: Math.max(2, Math.round((r1 - r0) / (o.cell || CFG.cell))), nu: Math.max(6, Math.round(TAU * rmid / (o.cell || CFG.cell))),
      s0: 0, s1: 1, u0: 0, u1: 1, up: [0, 1, 0], rnd: o.rnd || rnd0, part: o.part, word: o.word,
    }, o.fn ? { fn } : {}));
  }
  const rnd0 = mulberry32(99);

  // ---------- plate: gold charger with a cream doily top ----------
  function growPlate(rnd) {
    ACTIVE = WIN[PART.PLATE];
    // doily top
    disc(-0.99, 0.02, 1.22, (s, u, p) => {
      const a = TAU * u, r = Math.hypot(p[0], p[2]);
      const scallop = 0.5 + 0.5 * Math.cos(a * 22 + 0.7);
      let c = mix3(PAL.doilySh, PAL.doily, 0.55 + 0.45 * scallop);
      c = mix3(c, PAL.pinkLite, 0.30 * smooth(0.72, 0.98, r) * (0.5 + 0.5 * Math.cos(a * 11 - 0.4)));
      c = mix3(c, PAL.doilySh, 0.45 * smooth(0.90, 1.0, s));
      return scl3(c, 0.94 + 0.08 * Math.cos(r * 26));
    }, { ns: 46, nu: 176, s0: 0.02, cell: CFG.cell * 1.06, word: BANK.plate, part: PART.PLATE, rnd });
    // gilded rim
    sweep((s, u) => { const a = TAU * u, r = 1.225; return [r * Math.cos(a), lerp(-1.06, -0.99, s), r * Math.sin(a)]; },
      (s) => {
        let c = mix3(PAL.plateDark, PAL.plateMid, smooth(0.0, 0.5, s));
        c = mix3(c, PAL.plateHi, smooth(0.45, 0.85, s));
        return scl3(c, 0.92 + 0.10 * Math.sin(s * 46));
      }, { ns: 5, nu: 300, up: [0, 0, 0], word: BANK.plate, part: PART.PLATE, rnd });
    // underside (coarse — barely seen, but keeps the plate solid from below)
    disc(-1.06, 0.02, 1.225, (s) => mix3(PAL.plateDark, PAL.plateMid, 0.3 + 0.2 * Math.sin(s * 30)), {
      up: [0, -1, 0], cell: CFG.cell * 1.9, ns: 24, nu: 92, word: BANK.plate, part: PART.PLATE, rnd,
    });
    ACTIVE = null;
  }

  // ---------- tiers ----------
  function growTier1(rnd) {
    const y0 = -0.99, y1 = -0.42, R = 0.92;
    ACTIVE = WIN[PART.TIER1];
    // berry sponge wall with piped frosting drips along the top
    const dripLen = a => 0.085 + 0.105 * Math.pow(0.5 + 0.5 * Math.cos(a * 15 + 0.7), 1.5) + 0.032 * Math.cos(a * 29 + 2.1);
    sweep((s, u) => {
      const a = TAU * u, y = lerp(y0, y1, s);
      const dl = dripLen(a), inCap = y > y1 - dl - 0.004;
      const bulge = inCap ? 0.013 * smooth(0.0, 0.035, y1 - y + 0.01) * smooth(dl + 0.01, dl * 0.55, y1 - y) : 0;
      const r = R + bulge;
      return [r * Math.cos(a), y, r * Math.sin(a)];
    }, (s, u, p) => {
      const a = TAU * u, y = p[1], dl = dripLen(a);
      let c = mix3(PAL.berryDark, PAL.berryMid, 0.20 + 0.52 * smooth(0, 0.8, s));
      c = mix3(c, PAL.berryLite, 0.42 * smooth(0.60, 0.92, s));
      const piped = 0.5 + 0.5 * Math.cos(a * 34 + 0.6 * Math.sin(y * 18));
      c = scl3(c, 0.90 + 0.12 * piped);
      if (y > y1 - dl) {
        const k = clamp((y1 - y) / Math.max(dl, 1e-4), 0, 1);
        let f = mix3(PAL.creamMid, PAL.creamLite, smooth(0.0, 0.5, k) * 0.85);
        f = mix3(f, PAL.pinkLite, 0.25 * smooth(0.78, 1.0, k));
        f = scl3(f, 0.93 + 0.10 * Math.cos(a * 19 + k * 4.0));
        c = f;
      }
      return c;
    }, { ns: 27, nu: 258, word: BANK.berry, part: PART.TIER1, rnd, skip: (s) => s < 0.004 });
    // top ring of the bottom tier (iced cream with a berry ripple)
    disc(-0.42, 0.60, R, (s, u) => {
      const a = TAU * u, r = lerp(0.60, R, s);
      let c = mix3(PAL.creamMid, PAL.creamLite, 0.55 + 0.35 * Math.cos(a * 9 + s * 7));
      c = mix3(c, PAL.pinkLite, 0.30 * (0.5 + 0.5 * Math.cos(a * 5 - s * 4)));
      return scl3(c, 0.93 + 0.09 * Math.sin(r * 40 + a * 3));
    }, { ns: 14, nu: 216, word: BANK.cream, part: PART.TIER1, rnd });
    ACTIVE = null;
  }

  function growTier2(rnd) {
    const y0 = -0.42, y1 = 0.14, R = 0.62;
    ACTIVE = WIN[PART.TIER2];
    const dripLen = a => 0.075 + 0.095 * Math.pow(0.5 + 0.5 * Math.cos(a * 13 + 2.2), 1.45) + 0.028 * Math.cos(a * 27 - 0.5);
    // vanilla wall with strawberry drip
    sweep((s, u) => {
      const a = TAU * u, y = lerp(y0, y1, s), dl = dripLen(a);
      const inCap = y > y1 - dl - 0.004;
      const bulge = inCap ? 0.012 * smooth(0.0, 0.03, y1 - y + 0.006) * smooth(dl + 0.01, dl * 0.55, y1 - y) : 0;
      const r = R + bulge;
      return [r * Math.cos(a), y, r * Math.sin(a)];
    }, (s, u, p) => {
      const a = TAU * u, y = p[1], dl = dripLen(a);
      let c = mix3(PAL.creamDark, PAL.creamMid, 0.25 + 0.6 * smooth(0, 0.75, s));
      c = mix3(c, PAL.creamLite, 0.5 * smooth(0.62, 0.95, s));
      c = scl3(c, 0.94 + 0.07 * Math.cos(a * 30 + 1.0 + y * 9));
      if (y > y1 - dl) {
        const k = clamp((y1 - y) / Math.max(dl, 1e-4), 0, 1);
        let f = mix3(PAL.pinkMid, PAL.pinkLite, smooth(0.05, 0.6, k) * 0.85);
        f = mix3(f, PAL.pinkDark, 0.45 * smooth(0.72, 1.0, k));
        f = scl3(f, 0.93 + 0.10 * Math.cos(a * 17 + k * 4.5));
        c = f;
      }
      return c;
    }, { ns: 26, nu: 174, word: BANK.cream, part: PART.TIER2, rnd, skip: (s) => s < 0.004 });
    // pink glaze top with a cream rim
    disc(y1, 0.02, R, (s, u, p) => {
      const a = TAU * u, r = Math.hypot(p[0], p[2]);
      let c = mix3(PAL.pinkMid, PAL.pinkLite, 0.50 + 0.42 * Math.cos(a * 4 + r * 14));
      c = mix3(c, PAL.creamLite, 0.55 * smooth(0.80, 0.99, s) * (0.6 + 0.4 * Math.cos(a * 20)));
      c = mix3(c, PAL.pinkDark, 0.22 * (0.5 + 0.5 * Math.cos(a * 8 - r * 22)));
      return scl3(c, 0.95 + 0.07 * Math.cos(r * 34));
    }, { ns: 24, nu: 174, s0: 0.03, word: BANK.pink, part: PART.TIER2, rnd });
    ACTIVE = null;
  }

  // ---------- piped pearls, sprinkles ----------
  function dollop(x, y, z, rad, h, colA, colB, rnd, part) {
    sweep((s, u) => {
      const lat = s * Math.PI * 0.5, rr = rad * Math.cos(lat), a = TAU * u + s * 2.2;
      return [x + rr * Math.cos(a), y + h * Math.sin(lat), z + rr * Math.sin(a)];
    }, (s, u) => {
      let c = mix3(colA, colB, 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(u * TAU * 2 + s * 5)));
      return scl3(c, 0.92 + 0.12 * s);
    }, { ns: 4, nu: 8, s0: 0.06, s1: 0.99, up: [0, 1, 0], word: BANK.pipe, part, rnd });
  }
  function growPiping(rnd) {
    ACTIVE = [1.6, 2.32];
    for (let k = 0; k < 34; k++) {
      const a = TAU * (k + 0.5) / 34, r = 1.00;
      const pair = k % 2 === 0 ? [PAL.creamMid, PAL.creamLite] : [PAL.pinkMid, PAL.pinkLite];
      dollop(r * Math.cos(a), -0.99, r * Math.sin(a), 0.060, 0.072, pair[0], pair[1], rnd, PART.PIPE);
    }
    ACTIVE = [3.0, 3.78];
    for (let k = 0; k < 26; k++) {
      const a = TAU * (k + 0.25) / 26, r = 0.705;
      const pair = k % 3 === 0 ? [PAL.creamMid, PAL.creamLite] : k % 3 === 1 ? [PAL.pinkMid, PAL.pinkLite] : [PAL.plateMid, PAL.plateHi];
      dollop(r * Math.cos(a), -0.42, r * Math.sin(a), 0.046, 0.056, pair[0], pair[1], rnd, PART.PIPE);
    }
    // piped crown beads around the top edge
    for (let k = 0; k < 24; k++) {
      const a = TAU * (k + 0.5) / 24, r = 0.565;
      const pair = k % 2 === 0 ? [PAL.creamMid, PAL.creamLite] : [PAL.pinkMid, PAL.pinkLite];
      dollop(r * Math.cos(a), 0.14, r * Math.sin(a), 0.032, 0.040, pair[0], pair[1], rnd, PART.PIPE);
    }
    ACTIVE = null;
  }
  const SPR_COLS = [PAL.white, PAL.lemon, PAL.aqua, PAL.mint, PAL.violet, PAL.pinkLite, PAL.lemon];
  function sprinkle(x, y, z, nx, ny, nz, rnd, part) {
    const c = SPR_COLS[Math.floor(rnd() * SPR_COLS.length)], w = BANK.sprinkle[Math.floor(rnd() * BANK.sprinkle.length)];
    // small tangent squiggle: 3 cells stepping along a tangent direction
    let t = V.norm(V.cross([nx, ny, nz], [0.31, 0.77, 0.55]));
    const ang = rnd() * TAU, ca = Math.cos(ang), sa = Math.sin(ang), t2 = V.cross([nx, ny, nz], t);
    const dx = t[0] * ca + t2[0] * sa, dy = t[1] * ca + t2[1] * sa, dz = t[2] * ca + t2[2] * sa;
    for (let k = -1; k <= 1; k++) {
      const off = k * 0.020;
      emit([x + dx * off + nx * 0.008, y + dy * off + ny * 0.008, z + dz * off + nz * 0.008], V.norm([nx, ny, nz]), scl3(c, 1.0 + 0.08 * k), w, part, rnd);
    }
  }
  function growSprinkles(rnd) {
    ACTIVE = [1.5, 2.3];
    for (let k = 0; k < 58; k++) {
      const a = rnd() * TAU, y = lerp(-0.90, -0.56, rnd()), r = 0.932;
      sprinkle(r * Math.cos(a), y, r * Math.sin(a), Math.cos(a), 0.05, Math.sin(a), rnd, PART.SPRINKLE);
    }
    for (let k = 0; k < 16; k++) {
      const a = rnd() * TAU, r = lerp(0.70, 0.86, rnd());
      sprinkle(r * Math.cos(a), -0.414, r * Math.sin(a), 0, 1, 0, rnd, PART.SPRINKLE);
    }
    ACTIVE = [3.0, 3.72];
    for (let k = 0; k < 40; k++) {
      const a = rnd() * TAU, y = lerp(-0.36, -0.12, rnd()), r = 0.632;
      sprinkle(r * Math.cos(a), y, r * Math.sin(a), Math.cos(a), 0.05, Math.sin(a), rnd, PART.SPRINKLE);
    }
    for (let k = 0; k < 34; k++) {
      const a = rnd() * TAU, r = lerp(0.12, 0.44, rnd());
      sprinkle(r * Math.cos(a), 0.148, r * Math.sin(a), 0, 1, 0, rnd, PART.SPRINKLE);
    }
    ACTIVE = null;
  }

  // ---------- 20 candles ----------
  function growCandles(rnd) {
    const ys = 0.14, candles = [];
    const list = [];
    for (let k = 0; k < 12; k++) { const a = TAU * k / 12 + 0.26; list.push([0.45 * Math.cos(a), 0.45 * Math.sin(a), k]); }
    for (let k = 0; k < 8; k++) { const a = TAU * k / 8 + 0.62; list.push([0.21 * Math.cos(a), 0.21 * Math.sin(a), k + 12]); }
    const start = 3.75, step = 0.085, len = 0.45, rC = 0.030;
    list.forEach(([cx, cz, idx], i) => {
      const H = 0.34 + ((idx * 7) % 3) * 0.034, top = ys + H;
      const col = CANDLE_COLORS[idx % CANDLE_COLORS.length];
      ACTIVE = [start + i * step, start + i * step + len];
      // wax body with a candy spiral
      sweep((s, u) => {
        const a = TAU * u, y = lerp(ys, top, s), rr = rC * (1.0 + 0.05 * Math.sin(s * 26));
        return [cx + rr * Math.cos(a), y, cz + rr * Math.sin(a)];
      }, (s, u) => {
        const a = TAU * u, y = lerp(ys, top, s);
        let c = mix3(scl3(col, 0.72), mix3(col, PAL.white, 0.25), 0.25 + 0.7 * s);
        const spiral = Math.sin(a * 2 + s * 40 + idx * 1.3);
        c = mix3(c, PAL.white, smooth(0.45, 0.85, spiral) * 0.85);
        c = mix3(c, scl3(col, 0.55), 0.35 * smooth(0.86, 1.0, s));
        return scl3(c, 0.96 + 0.08 * Math.cos(a * 3 + s * 12));
      }, { ns: Math.max(8, Math.round(H / CFG.cell)), nu: 9, word: BANK.candle, part: PART.CANDLE, rnd });
      // wax top cap (tiny ring of cells around the wick)
      for (let k = 0; k < 7; k++) {
        const a = TAU * k / 7, rr = rC * (k === 6 ? 0.25 : 0.62);
        emit([cx + rr * Math.cos(a), top + 0.002, cz + rr * Math.sin(a)], [0, 1, 0], mix3(col, PAL.white, 0.6), BANK.candle[k % BANK.candle.length], PART.CANDLE, rnd);
      }
      // wick
      for (let k = 0; k < 3; k++) emit([cx, top + 0.008 + k * 0.012, cz], [0, 1, 0], PAL.wick, BANK.candle[0], PART.CANDLE, rnd);
      candles.push({ x: cx, z: cz, top, wickY: top + 0.036, y0: ys, col, idx, tDone: start + i * step + len });
    });
    ACTIVE = null;
    return candles;
  }

  // ---------- "20" topper in a chunky 5x7 pixel font ----------
  const DIGITS = {
    '2': ['01110', '10001', '00001', '00010', '00100', '01000', '11111'],
    '0': ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  };
  function growTopper(rnd) {
    const yBase = 0.14, zc = -0.31, block = 0.058, pitch = 0.068, depth = 0.075;
    // little gold posts holding the numbers
    ACTIVE = [5.48, 6.0];
    for (const px of [-0.23, 0.23]) {
      sweep((s, u) => { const a = TAU * u; return [px + 0.021 * Math.cos(a), lerp(yBase, 0.72, s), zc + 0.021 * Math.sin(a)]; },
        (s) => mix3(PAL.plateMid, PAL.plateHi, 0.25 + 0.6 * s), { ns: 24, nu: 7, word: BANK.topper, part: PART.STICK, rnd });
    }
    ACTIVE = [5.78, 6.85];
    const make = (ch, xoff, pal) => {
      const rows = DIGITS[ch];
      for (let r = 0; r < 7; r++) for (let c = 0; c < 5; c++) {
        if (rows[r][c] !== '1') continue;
        const bx = xoff + (c - 2) * pitch, by = 0.735 + (6 - r) * pitch;
        const grad = 1 - r / 6; // 1 top .. 0 bottom
        const tone = (k) => {
          let cc = mix3(pal[2], pal[1], smooth(0.0, 0.55, grad));
          cc = mix3(cc, pal[0], 0.35 + 0.65 * smooth(0.45, 1.0, grad));
          return scl3(cc, k);
        };
        // each pixel is a tiny voxel block: front + back faces and 4 rims, sampled on a 3x3 grid
        const n = 3, hb = block / 2, e = 1e-3;
        const face = (fn, nrm, col) => {
          for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
            const u = (i + 0.5) / n - 0.5, v = (j + 0.5) / n - 0.5;
            emit(fn(u, v), nrm, col, BANK.topper[Math.floor(rnd() * BANK.topper.length)], PART.TOPPER, rnd);
          }
        };
        face((u, v) => [bx + u * block, by + v * block, zc + depth / 2], [0, 0, 1], tone(1.05));
        face((u, v) => [bx + u * block, by + v * block, zc - depth / 2], [0, 0, -1], tone(0.62));
        face((u, v) => [bx - hb, by + v * block, zc + u * depth], [-1, 0, 0], tone(0.78));
        face((u, v) => [bx + hb, by + v * block, zc + u * depth], [1, 0, 0], tone(0.78));
        face((u, v) => [bx + v * block, by + hb, zc + u * depth], [0, 1, 0], tone(0.90));
        face((u, v) => [bx + v * block, by - hb, zc + u * depth], [0, -1, 0], tone(0.66));
        void e;
      }
    };
    make('2', -0.185, [PAL.plateDark, PAL.plateMid, PAL.plateHi]);
    make('0', 0.185, [PAL.pinkDark, PAL.pinkMid, PAL.pinkLite]);
    ACTIVE = null;
  }

  // ---------------------------------------------------------------- chunky "table + envelope" voxel helpers
  const newBuf = () => ({ P: [], N: [], C: [], M: [] });
  function packBuf(buf) {
    const P = buf.P, n = P.length / 3, pts = new Float32Array(n * 13);
    for (let i = 0; i < n; i++) {
      pts.set([P[i * 3], P[i * 3 + 1], P[i * 3 + 2], buf.N[i * 3], buf.N[i * 3 + 1], buf.N[i * 3 + 2],
        buf.C[i * 3], buf.C[i * 3 + 1], buf.C[i * 3 + 2], buf.M[i * 4], buf.M[i * 4 + 1], buf.M[i * 4 + 2], buf.M[i * 4 + 3]], i * 13);
    }
    return { points: pts, count: n };
  }
  // even-density disc: each ring gets as many cells around as its radius needs
  function ringDisc(y, r0, r1, upY, cell, colorFn, word, part, rnd) {
    const rings = Math.max(1, Math.round((r1 - r0) / cell));
    for (let i = 0; i < rings; i++) {
      const rr = r0 + (r1 - r0) * (i + 0.5) / rings;
      const n = Math.max(6, Math.round(TAU * rr / cell));
      const ph = (i % 2) * 0.5;
      for (let k = 0; k < n; k++) {
        const a = TAU * (k + ph) / n;
        const x = rr * Math.cos(a), z = rr * Math.sin(a);
        emit([x, y, z], [0, upY, 0], colorFn(rr, a, x, z), word[Math.floor(rnd() * word.length)], part, rnd);
      }
    }
  }

  // ---------- walnut table beneath the cake plate ----------
  const LEG_PROF = [[0, 0.092], [0.06, 0.092], [0.105, 0.066], [0.20, 0.082], [0.31, 0.050], [0.42, 0.048], [0.49, 0.070], [0.55, 0.050], [0.62, 0.042], [0.82, 0.040], [0.88, 0.054], [0.94, 0.076], [0.975, 0.080], [1, 0.080]];
  function legR(s) {
    for (let i = 1; i < LEG_PROF.length; i++) {
      if (s <= LEG_PROF[i][0]) {
        const a = LEG_PROF[i - 1], b = LEG_PROF[i], t = (s - a[0]) / (b[0] - a[0]);
        return a[1] + (b[1] - a[1]) * (t * t * (3 - 2 * t));
      }
    }
    return LEG_PROF[LEG_PROF.length - 1][1];
  }
  function growTable(rnd) {
    const cell = CFG.cell * TABLE.cellScale, R = TABLE.R, yT = TABLE.topY, thick = TABLE.thick;
    ACTIVE = WIN[PART.TABLE];
    const envShadow = (x, z) => {
      const dx = x - ENV.cx, dz = z - ENV.cz;
      const lx = dx * ENV.cs - dz * ENV.sn, lz = dx * ENV.sn + dz * ENV.cs;
      return (1 - smooth(ENV.W2 - 0.04, ENV.W2 + 0.17, Math.abs(lx))) * (1 - smooth(ENV.D2 - 0.04, ENV.D2 + 0.17, Math.abs(lz)));
    };
    // top: walnut grain, gold inlay rings near the rim, soft ambient shade under the plate + envelope contact shadow
    ringDisc(yT, 0.02, R, 1, cell, (r, a, x, z) => {
      const w = 0.5 + 0.5 * Math.sin(r * 15.0 + 1.9 * Math.sin(a * 2.0 + r * 2.4) + 0.7 * Math.sin(a * 6.0 - r * 4.0));
      const w2 = 0.5 + 0.5 * Math.sin(a * 9.0 + r * 7.5 + 1.3);
      let c = mix3(PAL.walnutDark, PAL.walnutMid, smooth(0.08, 0.62, w));
      c = mix3(c, PAL.walnutLite, 0.62 * smooth(0.52, 0.96, w) + 0.10 * w2 * w);
      c = scl3(c, 0.90 + 0.26 * smooth(0.82, 1.86, r));
      const glint = 0.82 + 0.18 * Math.sin(a * 24 + r * 9);
      const inlay = smooth(1.665, 1.688, r) * (1 - smooth(1.735, 1.758, r));
      const inlay2 = smooth(1.590, 1.606, r) * (1 - smooth(1.618, 1.634, r));
      c = mix3(c, PAL.envGold, 0.90 * inlay * glint);
      c = mix3(c, PAL.creamLite, 0.42 * inlay2 * glint);
      const ao = 0.64 + 0.36 * smooth(1.20, 1.52, r);
      c = scl3(c, ao * (1 - 0.50 * envShadow(x, z)));
      // subtle radial sheen so the top reads as rubbed wood
      return scl3(c, 0.955 + 0.065 * Math.sin(a * 3.0 + r * 5.0));
    }, BANK.table, PART.TABLE, rnd);
    // underside of the top (coarse, dark)
    ringDisc(yT - thick + 0.004, 0.02, R - 0.03, -1, cell * 2.4, (r, a) => scl3(mix3(PAL.walnutDark, [0.06, 0.03, 0.02], 0.45), 0.85 + 0.1 * Math.sin(a * 5 + r * 6)), BANK.table, PART.TABLE, rnd);
    // rounded bullnose edge
    sweep((s, u) => {
      const a = TAU * u;
      const bulge = 0.036 * Math.sin(Math.PI * clamp(s * 0.98 + 0.01, 0, 1));
      const r = R + bulge - 0.026 * smooth(0.72, 1.0, s);
      return [r * Math.cos(a), lerp(yT, yT - thick, s), r * Math.sin(a)];
    }, (s, u) => {
      const a = TAU * u;
      let c = mix3(PAL.walnutDark, PAL.walnutMid, smooth(0.0, 0.42, s));
      c = mix3(c, PAL.walnutLite, 0.90 * smooth(0.10, 0.32, s) * (1 - smooth(0.40, 0.64, s)));
      c = mix3(c, PAL.walnutHi, 0.55 * smooth(0.16, 0.27, s) * (1 - smooth(0.30, 0.42, s)));
      c = mix3(c, PAL.walnutDark, 0.62 * smooth(0.55, 1.0, s));
      return scl3(c, 0.93 + 0.08 * Math.cos(a * 64 + s * 2.0));
    }, { ns: 6, nu: Math.round(TAU * R / cell), up: [0, 0, 0], flip: true, word: BANK.table, part: PART.TABLE, rnd });
    // apron with fluted carving and a turned bead near its lower edge
    const apronTop = yT - thick + 0.004, apronBot = TABLE.apronBot;
    sweep((s, u) => {
      const a = TAU * u;
      const rr = TABLE.apronR - 0.035 * smooth(0.25, 0.75, s) + 0.030 * Math.exp(-Math.pow((s - 0.84) / 0.085, 2));
      return [rr * Math.cos(a), lerp(apronTop, apronBot, s), rr * Math.sin(a)];
    }, (s, u) => {
      const a = TAU * u, flute = 0.5 + 0.5 * Math.cos(a * 30);
      let c = mix3(PAL.walnutDark, PAL.walnutMid, 0.20 + 0.52 * flute);
      c = scl3(c, 0.78 + 0.26 * smooth(0.0, 0.45, s));
      const bead = Math.exp(-Math.pow((s - 0.84) / 0.085, 2));
      c = mix3(c, PAL.walnutLite, 0.55 * bead);
      c = mix3(c, PAL.walnutDark, 0.55 * Math.exp(-Math.pow((s - 0.66) / 0.075, 2)));
      c = mix3(c, PAL.walnutDark, 0.35 * smooth(0.9, 1.0, s));
      return scl3(c, 0.95 + 0.08 * Math.sin(a * 7 + s * 3));
    }, { ns: 7, nu: Math.round(TAU * TABLE.apronR / cell), up: [0, 0, 0], flip: true, word: BANK.table, part: PART.TABLE, rnd });
    // four turned legs
    const legTop = apronBot + 0.02, legBot = TABLE.legBot, legOff = TABLE.legR / Math.SQRT2;
    for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      const lx = sx * legOff, lz = sz * legOff;
      sweep((s, u) => {
        const a = TAU * u, rr = legR(s);
        return [lx + rr * Math.cos(a), lerp(legTop, legBot, s), lz + rr * Math.sin(a)];
      }, (s, u) => {
        const a = TAU * u, rr = legR(s), bead = smooth(0.060, 0.080, rr);
        let c = mix3(PAL.walnutDark, PAL.walnutMid, 0.28 + 0.52 * smooth(0.03, 0.30, rr / 0.095));
        c = mix3(c, PAL.walnutLite, 0.42 * bead);
        c = mix3(c, PAL.walnutHi, 0.20 * smooth(0.076, 0.084, rr));
        c = scl3(c, (0.82 + 0.22 * (1 - s)) * (0.95 + 0.09 * Math.sin(a * 3 + s * 26)));
        return mix3(c, PAL.walnutDark, 0.45 * smooth(0.95, 1.0, s));
      }, { ns: Math.round((legTop - legBot) / cell), nu: 12, up: [0, 0, 0], flip: true, word: BANK.table, part: PART.TABLE, rnd });
    }
    ACTIVE = null;
  }

  // ---------- envelope: body (static) ----------
  function growEnvelopeBody(rnd) {
    const prevB = B; B = newBuf(); ACTIVE = null;
    const { W2, D2, yBot, height, topY: yt, flapLen } = ENV;
    const cell = CFG.cell * ENV.cellScaleBody, words = BANK.env;
    const nx = Math.max(2, Math.round(2 * W2 / cell)), nz = Math.max(2, Math.round(2 * D2 / cell));
    // top face: rose back; dark mouth under the closed flap; cream piping; V seams of the folded flaps
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      const x = -W2 + (i + 0.5) * (2 * W2 / nx), z = -D2 + (j + 0.5) * (2 * D2 / nz);
      const dzp = z + D2, ax = Math.abs(x), ex = W2 - ax, ez = D2 - Math.abs(z);
      const flapEdge = flapLen * (1 - ax / W2);
      let c;
      if (dzp <= flapEdge - 0.007) {
        const k = clamp(dzp / Math.max(flapEdge, 1e-3), 0, 1);
        c = mix3([0.14, 0.03, 0.075], PAL.envRoseDark, 0.22 + 0.42 * k);
        c = scl3(c, 0.70 + 0.22 * (1 - ax / W2));
      } else if (Math.min(ex, ez) < cell * 1.25) {
        const b = 1 - Math.min(ex, ez) / (cell * 1.25);
        c = mix3(PAL.envPaper, PAL.envShade, 0.14 + 0.36 * b);
        c = scl3(c, 0.94 + 0.07 * Math.sin((x + z) * 55));
      } else {
        const vLine = dzp - (0.12 + 0.44 * ax / W2);
        if (Math.abs(vLine) < cell * 0.60) c = mix3(PAL.envRoseDark, PAL.envInk, 0.4);
        else if (vLine > 0) {
          c = mix3(PAL.envRose, [1.0, 0.52, 0.64], 0.24 + 0.28 * smooth(0.0, 0.26, vLine));
          c = mix3(c, PAL.envPaper, 0.14 * smooth(0.55, 0.95, vLine));
        } else {
          c = mix3(PAL.envRose, PAL.envRoseDark, 0.12 + 0.30 * smooth(0.0, -0.30, vLine));
        }
        c = scl3(c, 0.95 + 0.08 * Math.sin(x * 40 + z * 27));
      }
      emit([x, yt, z], [0, 1, 0], c, words[Math.floor(rnd() * words.length)], PART.ENV, rnd);
    }
    // walls: piping lip on top, shaded base
    const rows = Math.max(3, Math.round(height / cell));
    const wallCol = (s, k) => {
      let c = mix3(PAL.envRoseDark, PAL.envRose, 0.25 + 0.62 * smooth(0.0, 0.85, s));
      if (s > 1 - 1.05 / rows) c = mix3(PAL.envPaper, PAL.envShade, 0.28 + 0.32 * k);
      return scl3(c, 0.90 + 0.10 * k);
    };
    for (const zs of [1, -1]) {
      const n = Math.max(2, Math.round(2 * W2 / cell));
      for (let i = 0; i < n; i++) for (let r = 0; r < rows; r++) {
        const x = -W2 + (i + 0.5) * (2 * W2 / n), y = yBot + (r + 0.5) * (height / rows);
        emit([x, y, zs * D2], [0, 0, zs], wallCol((r + 0.5) / rows, 0.5 + 0.5 * Math.sin(i * 0.9 + zs)), words[Math.floor(rnd() * 3)], PART.ENV, rnd);
      }
    }
    for (const xs of [1, -1]) {
      const n = Math.max(2, Math.round(2 * D2 / cell));
      for (let j = 0; j < n; j++) for (let r = 0; r < rows; r++) {
        const z = -D2 + (j + 0.5) * (2 * D2 / n), y = yBot + (r + 0.5) * (height / rows);
        emit([xs * W2, y, z], [xs, 0, 0], wallCol((r + 0.5) / rows, 0.5 + 0.5 * Math.sin(j * 1.1 + xs)), words[Math.floor(rnd() * 3)], PART.ENV, rnd);
      }
    }
    const out = packBuf(B); B = prevB; return out;
  }

  // ---------- envelope: hinged triangular flap (baked in hinge-local coords: x across, y up, z = distance from hinge) ----------
  function growEnvelopeFlap(rnd) {
    const prevB = B; B = newBuf(); ACTIVE = null;
    const { W2, flapLen, flapThick, sealDz, sealR } = ENV;
    const cell = CFG.cell * ENV.cellScaleBody, words = BANK.env, L = Math.hypot(W2, flapLen);
    const nx = Math.max(2, Math.round(2 * W2 / cell)), nzz = Math.max(2, Math.round(flapLen / cell));
    const dx = 2 * W2 / nx, dz = flapLen / nzz;
    for (let i = 0; i < nx; i++) for (let j = 0; j < nzz; j++) {
      const x = -W2 + (i + 0.5) * dx, z = (j + 0.5) * dz, ax = Math.abs(x);
      const perp = (flapLen * (1 - ax / W2) - z) * (W2 / L); // perpendicular distance inside the slanted edges
      if (perp < -cell * 0.45) continue;
      let c;
      const sdx = x, sdz = z - sealDz, sd = Math.hypot(sdx, sdz);
      if (perp < cell * 1.15) {
        c = mix3(PAL.envPaper, PAL.envShade, 0.22 + 0.30 * (1 - Math.max(0, perp) / (cell * 1.15)));
      } else if (sd < sealR) {
        const inner = sd / sealR;
        if (inner < 0.36) c = mix3(PAL.envRose, PAL.envRoseDark, 0.25 + 0.35 * inner);
        else if (inner > 0.76) c = mix3(PAL.envGold, [0.72, 0.45, 0.16], 0.55);
        else c = mix3(PAL.envGold, [1.0, 0.93, 0.68], 0.30 + 0.55 * clamp(0.5 - (sdx * 0.55 + sdz * 0.85) / (2.4 * sealR), 0, 1));
      } else {
        c = mix3(PAL.envRose, [1.0, 0.46, 0.60], 0.20 + 0.24 * smooth(0.0, 0.10, perp));
        c = scl3(c, 0.94 + 0.08 * Math.sin(x * 33 + z * 21));
      }
      emit([x, 0, z], [0, 1, 0], c, words[Math.floor(rnd() * words.length)], PART.ENV_FLAP, rnd);
    }
    // underside: cream paper, ruled rose-ink lines (what you see when the flap stands open)
    for (let i = 0; i < nx; i++) for (let j = 0; j < nzz; j++) {
      const x = -W2 + (i + 0.5) * dx, z = (j + 0.5) * dz, ax = Math.abs(x);
      const perp = (flapLen * (1 - ax / W2) - z) * (W2 / L);
      if (perp < -cell * 0.45) continue;
      let c;
      if (perp < cell * 1.0) c = mix3(PAL.envPaper, PAL.envShade, 0.42 + 0.25 * (0.5 + 0.5 * Math.sin((x + z) * 40)));
      else {
        c = mix3(PAL.envPaper, [1.0, 0.90, 0.86], 0.35 + 0.30 * Math.sin(x * 17 + z * 9));
        const line = Math.sin((z - 0.075) * (TAU / 0.062));
        const ink = Math.exp(-Math.pow(line * 1.7, 2)) * smooth(0.10, 0.20, ax) * (1 - smooth(0.30, 0.40, ax)) * (0.7 + 0.3 * Math.sin(x * 55 + z * 13));
        c = mix3(c, PAL.envInk, clamp(0.62 * ink, 0, 0.8));
      }
      emit([x, -flapThick, z], [0, -1, 0], c, BANK.paper[(i + j * 3) % BANK.paper.length], PART.ENV_FLAP, rnd);
    }
    // chunky rims along the two slanted edges so the raised flap shows thickness
    const rimN = Math.max(4, Math.round(L / cell));
    for (const sx of [1, -1]) {
      const nX = sx * flapLen / L, nZ = W2 / L;
      for (let k = 0; k < rimN; k++) {
        const t = (k + 0.5) / rimN, x = sx * W2 * (1 - t), z = flapLen * t;
        for (const ly of [-flapThick * 0.25, -flapThick * 0.75]) {
          const c = mix3(PAL.envRoseDark, PAL.envPaper, ly < -flapThick * 0.5 ? 0.70 : 0.12);
          emit([x * 0.995, ly, z * 0.996], [nX, 0, nZ], c, BANK.env[k % 7], PART.ENV_FLAP, rnd);
        }
      }
    }
    const out = packBuf(B); B = prevB; return out;
  }

  // ---------- envelope: the letter sheet that rises out (paper-local: x across, y up, z = writing lines; -z is the top) ----------
  function growEnvelopePaper(rnd) {
    const prevB = B; B = newBuf(); ACTIVE = null;
    const { paperW2: PX, paperD2: PZ, paperThick: PT } = ENV;
    const cell = CFG.cell * ENV.cellScalePaper, pw = BANK.paper;
    const nx = Math.max(2, Math.round(2 * PX / cell)), nz = Math.max(2, Math.round(2 * PZ / cell));
    const dx = 2 * PX / nx, dz = 2 * PZ / nz;
    const lineZ = [-0.66, -0.45, -0.25, -0.05, 0.15, 0.36, 0.57].map(v => v * PZ);
    for (let side = 0; side < 2; side++) {
      const y = side === 0 ? 0 : -PT, ny = side === 0 ? 1 : -1;
      for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
        const x = -PX + (i + 0.5) * dx, z = -PZ + (j + 0.5) * dz;
        const ex = PX - Math.abs(x), ez = PZ - Math.abs(z);
        let c;
        if (Math.min(ex, ez) < Math.min(dx, dz) * 0.92) {
          c = mix3(PAL.envPaper, PAL.envShade, side === 0 ? 0.28 + 0.22 * Math.sin((x + z) * 34) : 0.62);
        } else if (side === 0) {
          let best = 9, li = 0;
          for (let l = 0; l < lineZ.length; l++) { const d = Math.abs(z - lineZ[l]); if (d < best) { best = d; li = l; } }
          const len = [0.50, 0.93, 0.90, 0.93, 0.90, 0.86, 0.58][li] * PX;
          const dash = Math.sin(x * 66 + li * 2.3 + 0.8 * Math.sin(x * 23 + li));
          const ink = best < Math.min(dx, dz) * 0.42 && Math.abs(x) < len && dash > -0.25;
          c = mix3(PAL.envPaper, [0.995, 0.97, 0.93], 0.55);
          if (ink) c = mix3(PAL.envInk, PAL.envRoseDark, 0.20 + 0.18 * Math.sin(x * 30 + li));
          if (li === 0) c = mix3(c, PAL.envRose, 0.10);
        } else {
          c = mix3(PAL.envShade, PAL.envPaper, 0.35 + 0.20 * Math.sin(x * 11 + z * 7));
        }
        const word = side === 0 ? pw[(i * 3 + j * 5) % pw.length] : BANK.plate[(i + j) % BANK.plate.length];
        emit([x, y, z], [0, ny, 0], c, word, PART.ENV_PAPER, rnd);
      }
    }
    const out = packBuf(B); B = prevB; return out;
  }

  const BUILD = {
    plateEnd: 1.0, tier1Start: 0.55, tier1End: 2.15, tier2Start: 2.15, tier2End: 3.55,
    candleStart: 3.75, candleStep: 0.085, candleLen: 0.45, topperStart: 5.8, end: 6.95,
    tableStart: WIN[PART.TABLE][0], tableEnd: WIN[PART.TABLE][1],
    envelopeStart: WIN[PART.ENV][0], envelopeEnd: WIN[PART.ENV_PAPER][1],
  };

  function buildCake() {
    B = { P: [], N: [], C: [], M: [] };
    ACTIVE = null;
    const rndA = mulberry32(2020), rndB = mulberry32(2021), rndC = mulberry32(2022), rndD = mulberry32(2023), rndE = mulberry32(2024), rndF = mulberry32(2025), rndG = mulberry32(2026);
    growPlate(rndA);
    growTier1(rndB);
    growTier2(rndC);
    growPiping(rndD);
    growSprinkles(rndE);
    const candles = growCandles(rndF);
    growTopper(rndG);
    // framing bounds = the cake itself (parts 1..8); the table, legs and envelope are staged around it
    const bounds = { minX: 1e9, maxX: -1e9, minY: 1e9, maxY: -1e9, minZ: 1e9, maxZ: -1e9 };
    const cakeN = B.P.length / 3;
    for (let i = 0; i < cakeN; i++) {
      const x = B.P[i * 3], y = B.P[i * 3 + 1], z = B.P[i * 3 + 2];
      if (x < bounds.minX) bounds.minX = x; if (x > bounds.maxX) bounds.maxX = x;
      if (y < bounds.minY) bounds.minY = y; if (y > bounds.maxY) bounds.maxY = y;
      if (z < bounds.minZ) bounds.minZ = z; if (z > bounds.maxZ) bounds.maxZ = z;
    }
    // the cake itself goes into the static buffer; bounds above are used for framing
    const cake = packBuf(B);
    // table = second static buffer (drawn with its coarser cell scale so the blocks stay solid)
    B = newBuf(); ACTIVE = null;
    growTable(mulberry32(2027));
    const table = packBuf(B);
    table.cellScale = TABLE.cellScale;
    // animated envelope parts = their own buffers (drawn with per-part model matrices)
    const envelope = {
      body: growEnvelopeBody(mulberry32(2028)),
      flap: growEnvelopeFlap(mulberry32(2029)),
      paper: growEnvelopePaper(mulberry32(2030)),
      meta: Object.assign({
        cx: ENV.cx, cz: ENV.cz, yaw: ENV.yaw, cs: ENV.cs, sn: ENV.sn, baseY: ENV.baseY, topY: ENV.topY,
        W2: ENV.W2, D2: ENV.D2, hingeWorld: ENV.hingeWorld.slice(), flapAngle: ENV.flapAngle,
        paperTilt: ENV.paperTilt, paperSpin: ENV.paperSpin, paperRestY: ENV.baseY + ENV.paperRest,
        paperOpenY: ENV.paperOpenY, cellScaleBody: ENV.cellScaleBody, cellScalePaper: ENV.cellScalePaper,
        legBot: TABLE.legBot, tableR: TABLE.R,
      }),
    };
    const total = cake.count + table.count + envelope.body.count + envelope.flap.count + envelope.paper.count;
    return {
      points: cake.points, count: cake.count, total, cellWorld: CFG.cell, bounds, build: BUILD, candles,
      table, envelope, focus: [0, 0.05, 0], topper: [0, 0.98, -0.31],
    };
  }
  window.CakeGen = { build: buildCake, CFG, PART, BUILD, TABLE, ENV };
})();
