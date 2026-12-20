/* app.js — real-time WebGL2 micro-text voxel birthday cake:
   live bake, 20 flickering candles, blow-out + smoke, fireworks, confetti, letter & music. */
(function () {
  'use strict';
  const TAU = Math.PI * 2, $ = id => document.getElementById(id);
  const glc = $('gl'), gl = glc.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
  if (!gl) { $('loading').textContent = 'WebGL2 is required to run this cake.'; return; }

  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  function mulberry32(a) { return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  // ---------------------------------------------------------------- config (config.js + URL overrides)
  const base = window.BDAY || {};
  const qs = new URLSearchParams(location.search);
  const CFG = {
    name: qs.get('name') || base.name || 'John Andrie Bael Tan',
    age: clamp(parseInt(qs.get('age') || base.age || 20, 10) || 20, 1, 199),
    from: qs.get('from') || base.from || 'pogi mong kaibigan, Jude Pogi',
    brand: base.brand || 'PARA SA BIRTHDAY BOI NA SI DRIETOTOT',
    letterTitle: base.letterTitle || 'Kapatid kong Drietotot,',
    letter: base.letter || ['Maligayang kaarawan sayo boi!'],
    photo: base.photo || '',
  };
  const ordinal = n => { const a = n % 100, b = n % 10; return n + (a >= 11 && a <= 13 ? 'TH' : b === 1 ? 'ST' : b === 2 ? 'ND' : b === 3 ? 'RD' : 'TH'); };
  $('brandTxt').textContent = CFG.brand;
  $('badgeAge').textContent = String(CFG.age);
  $('headline').textContent = 'Para sa Birthday Boi na si Drietotot';
  $('subline').textContent = 'Level ' + CFG.age + ' unlocked';
  $('letterTo').textContent = CFG.name;
  $('letterTitle').textContent = CFG.letterTitle;
  // sign-off: "pogi mong kaibigan, Jude Pogi" -> two right-aligned lines under the letter
  const signCut = CFG.from.lastIndexOf(',');
  $('letterFrom').textContent = (signCut > 0 ? CFG.from.slice(0, signCut).trim() : CFG.from) + (signCut > 0 ? ',' : '');
  $('letterSign').textContent = signCut > 0 ? CFG.from.slice(signCut + 1).trim() : '';
  document.title = 'Happy Birthday \u2014 Level ' + CFG.age + ' Unlocked \u00b7 a voxel birthday cake baked live';
  const letterBody = $('letterBody');
  for (const para of CFG.letter) { const p = document.createElement('p'); p.textContent = para; letterBody.appendChild(p); }
  const photoEl = $('photo'), photoWrap = $('photoWrap');
  if (CFG.photo) {
    photoEl.onload = () => { photoWrap.classList.add('show'); requestAnimationFrame(updateLetterScroll); };
    photoEl.onerror = () => { photoWrap.classList.remove('show'); requestAnimationFrame(updateLetterScroll); };
    photoEl.src = CFG.photo;
  }

  // ---------------------------------------------------------------- shaders
  const VS_BG = `#version 300 es
  out vec2 vUv;
  void main() {
    vec2 p = vec2(float((gl_VertexID & 1) << 2) - 1.0, float((gl_VertexID & 2) << 1) - 1.0);
    vUv = p * 0.5 + 0.5;
    gl_Position = vec4(p, 0.0, 1.0);
  }`;
  const FS_BG = `#version 300 es
  precision highp float;
  in vec2 vUv; out vec4 outColor;
  uniform float uTime, uAspect, uCelebrate;
  uniform vec2 uRes;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  void main() {
    vec2 uv = vUv;
    vec2 q = (uv - vec2(0.5, 0.44)) * vec2(uAspect, 1.0);
    float d = length(q);
    vec3 col = mix(vec3(0.085, 0.030, 0.135), vec3(0.022, 0.011, 0.045), smoothstep(0.0, 0.95, d));
    col += vec3(0.17, 0.032, 0.125) * smoothstep(0.85, 0.0, d) * 0.55;
    col += vec3(0.018, 0.045, 0.115) * smoothstep(0.35, 1.05, uv.y) * 0.7;
    vec2 a = uv * vec2(uAspect, 1.0);
    float w1 = sin(a.x * 3.1 + uTime * 0.35) * 0.5 + sin(a.x * 5.3 - uTime * 0.22 + a.y * 2.0) * 0.5;
    float w2 = sin(a.x * 2.4 - uTime * 0.28 + 1.7) * 0.5 + sin(a.y * 4.0 + uTime * 0.18) * 0.5;
    col += vec3(0.22, 0.05, 0.18) * smoothstep(0.15, 1.0, w1) * (0.22 + 0.38 * uCelebrate);
    col += vec3(0.19, 0.12, 0.04) * smoothstep(0.25, 1.0, w2) * (0.15 + 0.34 * uCelebrate);
    // small drifting star field
    vec2 sp = a * 46.0;
    vec2 cell = floor(sp), f = fract(sp) - 0.5;
    float r = hash(cell);
    vec2 jo = (vec2(hash(cell + 3.1), hash(cell + 7.7)) - 0.5) * 0.55;
    float star = step(0.968, r) * smoothstep(0.34, 0.02, length(f + jo));
    float tw = 0.55 + 0.45 * sin(uTime * (1.2 + r * 3.0) + r * 91.0);
    float twinkle = 0.55 + 0.45 * sin(uTime * (2.0 + r * 4.0) + r * 17.0) * sin(uTime * 0.7 + r * 40.0);
    col += vec3(1.0, 0.9, 0.95) * star * tw * mix(0.55, 1.0, 0.0) * (0.5 + 0.5 * uv.y);
    float star2 = step(0.988, r) * smoothstep(0.45, 0.04, length(f + jo * 0.5));
    col += vec3(1.0, 0.85, 0.65) * star2 * (0.8 + 0.6 * twinkle) * 1.4;
    col *= 1.0 - 0.44 * smoothstep(0.52, 1.12, length((uv - 0.5) * vec2(1.0, 1.12)));
    col += (hash(gl_FragCoord.xy + fract(uTime)) - 0.5) * 0.016;
    outColor = vec4(max(col, 0.0), 1.0);
  }`;
  const VS_MAIN = `#version 300 es
  precision highp float;
  layout(location=0) in vec3 aPos;
  layout(location=1) in vec3 aNrm;
  layout(location=2) in vec3 aCol;
  layout(location=3) in vec4 aMeta; // word, seed, settle time, part
  uniform mat4 uVP, uModel; // uModel places the animated envelope parts (identity for the static bake)
  uniform float uTime, uPointScale;
  uniform vec4 uClick; // xyz hit, w seconds since click (<0 none)
  out vec3 vCol; out float vWord; out float vSeed; out float vLod; out float vAlpha; out float vFlash;
  void main() {
    vec3 p = aPos;
    float alpha = 1.0, grow = 1.0;
    // assembly: every cell spirals in like sugar grains and settles at its t0
    float t0 = aMeta.z;
    float k = clamp((uTime - (t0 - 0.72)) / 0.72, 0.0, 1.0);
    if (k < 1.0) {
      float e = 1.0 - k; e = e * e;
      float seed = aMeta.y;
      float ang = e * (2.2 + seed * 3.4) * (1.0 + 0.25 * sin(seed * 37.0));
      float cs = cos(ang), sn = sin(ang);
      vec2 base = p.xz * (1.0 + 0.95 * e) + vec2(cos(seed * 50.0), sin(seed * 31.0)) * 0.14 * e;
      vec2 sw = vec2(base.x * cs - base.y * sn, base.x * sn + base.y * cs);
      float lift = e * (0.55 + 0.35 * sin(seed * 6.283 + uTime * 2.7));
      p = vec3(sw.x, p.y + lift, sw.y);
      alpha = smoothstep(0.0, 0.30, k);
      grow = 0.35 + 0.65 * smoothstep(0.12, 1.0, k);
    }
    // into world space (envelope body / hinged flap / rising paper carry their own model matrix)
    vec3 wp = (uModel * vec4(p, 1.0)).xyz;
    // tiny breathing sway once grown
    float grown = smoothstep(t0, t0 + 0.8, uTime);
    wp.y += 0.004 * grown * sin(uTime * 0.8 + wp.x * 1.7 + wp.z * 1.3);
    // click ripple
    float flash = 0.0;
    if (uClick.w >= 0.0) {
      float d = distance(wp, uClick.xyz);
      float ring = exp(-pow((d - uClick.w * 1.15) * 6.5, 2.0)) * exp(-uClick.w * 2.1);
      vec3 dir = normalize(wp - uClick.xyz + vec3(1e-4));
      wp += (dir + aNrm * 0.4) * ring * 0.045;
      flash = ring * 1.4;
    }
    vec4 clip = uVP * vec4(wp, 1.0);
    gl_Position = clip;
    vec3 N = normalize(aNrm);
    vec3 L1 = normalize(vec3(-0.42, 0.74, 0.64));
    vec3 L2 = normalize(vec3(0.74, 0.14, -0.32));
    float lit = 0.55 + 0.60 * max(dot(N, L1), 0.0) + 0.18 * max(dot(N, L2), 0.0) + 0.10 * max(N.y, 0.0);
    float tw = 0.965 + 0.035 * sin(uTime * 2.2 + aMeta.y * 60.0);
    vec3 col = aCol * lit * tw;
    col += flash * vec3(1.0, 0.78, 0.72) * 0.6;
    vCol = col; vWord = aMeta.x; vSeed = aMeta.y; vAlpha = alpha; vFlash = flash;
    float px = uPointScale * grow / max(clip.w, 0.05);
    gl_PointSize = clamp(px, 0.0, 120.0);
    vLod = clamp(log2(28.0 / max(px, 1.0)), 0.0, 5.0);
  }`;
  const FS_MAIN = `#version 300 es
  precision highp float;
  uniform sampler2D uAtlas;
  uniform float uAtlasCols, uAtlasRows, uTime;
  in vec3 vCol; in float vWord; in float vSeed; in float vLod; in float vAlpha; in float vFlash;
  out vec4 outColor;
  void main() {
    if (vAlpha < 0.03) discard;
    vec2 c = gl_PointCoord;
    float tx = mod(vWord, uAtlasCols), ty = floor(vWord / uAtlasCols);
    vec2 uv = vec2((tx + c.x) / uAtlasCols, (ty + c.y) / uAtlasRows);
    float m = textureLod(uAtlas, uv, vLod).r;
    float h = fract(sin(vSeed * 91.17) * 43758.55);
    float edge = smoothstep(0.0, 0.075, c.x) * smoothstep(0.0, 0.075, 1.0 - c.x)
               * smoothstep(0.0, 0.075, c.y) * smoothstep(0.0, 0.075, 1.0 - c.y);
    vec3 bg = vCol * (0.58 + 0.13 * h) * (0.84 + 0.16 * edge);
    vec3 txc = clamp(vCol * 1.06 + vec3(0.25), 0.0, 1.0);
    vec3 col = mix(bg, txc, smoothstep(0.22, 0.72, m));
    float glint = step(0.995, fract(sin(vSeed * 173.3 + floor(uTime * 7.0) * 0.713) * 24634.63));
    col = mix(col, vec3(1.0), glint * 0.9);
    col += vFlash * (0.28 + m * 0.65);
    outColor = vec4(col, vAlpha);
  }`;
  const VS_PART = `#version 300 es
  precision highp float;
  layout(location=0) in vec3 aPos;
  layout(location=1) in vec4 aCol; // rgb + size in css px
  layout(location=2) in float aAlpha;
  uniform mat4 uVP; uniform float uDpr;
  out vec4 vCol;
  void main() {
    gl_Position = uVP * vec4(aPos, 1.0);
    gl_PointSize = clamp(aCol.w * uDpr, 1.0, 64.0);
    vCol = vec4(aCol.rgb, aAlpha);
  }`;
  const FS_PART = `#version 300 es
  precision highp float;
  in vec4 vCol; out vec4 outColor;
  void main() {
    float d = length(gl_PointCoord - 0.5) * 2.0;
    float a = smoothstep(1.0, 0.25, d);
    a *= a;
    outColor = vec4(vCol.rgb * (0.55 + 0.75 * a), vCol.a * a);
  }`;
  function shader(type, src) {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }
  function program(vs, fs) {
    const p = gl.createProgram();
    gl.attachShader(p, shader(gl.VERTEX_SHADER, vs)); gl.attachShader(p, shader(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const info = gl.getActiveUniform(p, i); u[info.name.replace('[0]', '')] = gl.getUniformLocation(p, info.name); }
    return { p, u };
  }
  const PBG = program(VS_BG, FS_BG), PMAIN = program(VS_MAIN, FS_MAIN), PPART = program(VS_PART, FS_PART);
  const bgVAO = gl.createVertexArray();

  // ---------------------------------------------------------------- data upload
  const gen = CakeGen.build();
  const BUILD = gen.build, BOUNDS = gen.bounds, candles = gen.candles;
  const atlas = ATLAS.build();
  const atlasTex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, atlasTex);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlas.canvas);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  function makeCellVAO(data) { // interleaved: pos3 nrm3 col3 meta4 (13 floats)
    const vao = gl.createVertexArray(), buf = gl.createBuffer();
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    const S = 52;
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, S, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, S, 12);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 3, gl.FLOAT, false, S, 24);
    gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 4, gl.FLOAT, false, S, 36);
    gl.bindVertexArray(null);
    return { vao, buf };
  }
  const staticVAO = makeCellVAO(gen.points);
  const tableVAO = makeCellVAO(gen.table.points);
  const envGen = gen.envelope, envMeta = envGen.meta;
  const envBodyVAO = makeCellVAO(envGen.body.points), envFlapVAO = makeCellVAO(envGen.flap.points), envPaperVAO = makeCellVAO(envGen.paper.points);
  $('loadCount').textContent = 'stacking ' + gen.total.toLocaleString() + ' micro-text voxels';

  const MAXP = 3600;
  const pData = new Float32Array(MAXP * 8);
  const pVAO = gl.createVertexArray(), pBuf = gl.createBuffer();
  gl.bindVertexArray(pVAO); gl.bindBuffer(gl.ARRAY_BUFFER, pBuf);
  gl.bufferData(gl.ARRAY_BUFFER, pData.byteLength, gl.DYNAMIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 32, 0);
  gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, 12);
  gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 1, gl.FLOAT, false, 32, 28);
  gl.bindVertexArray(null);

  // ---------------------------------------------------------------- camera math + state
  const FOV = 26 * Math.PI / 180, TAN = Math.tan(FOV / 2), TGT_Y = -0.22, YAW0 = -0.48;
  // auto camera: a slow back-and-forth sway across the front of the table so the letter on the front-left tabletop stays in view
  const AUTO = { yawBase: YAW0, yawAmp: 0.34, yawRate: 0.165, yawPhase: -0.25, pitchBase: 0.20, pitchAmp: 0.028, pitchRate: 0.21, pitchPhase: 0.4, dkAmp: 0.012, dkRate: 0.17 };
  function perspective(o, fovy, asp, near, far) {
    const f = 1 / Math.tan(fovy / 2); o.fill(0);
    o[0] = f / asp; o[5] = f; o[10] = (far + near) / (near - far); o[11] = -1; o[14] = 2 * far * near / (near - far); return o;
  }
  function lookAt(o, e, c, up) {
    let zx = e[0] - c[0], zy = e[1] - c[1], zz = e[2] - c[2]; let l = Math.hypot(zx, zy, zz); zx /= l; zy /= l; zz /= l;
    let xx = up[1] * zz - up[2] * zy, xy = up[2] * zx - up[0] * zz, xz = up[0] * zy - up[1] * zx; l = Math.hypot(xx, xy, xz); xx /= l; xy /= l; xz /= l;
    const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
    o[0] = xx; o[1] = yx; o[2] = zx; o[3] = 0; o[4] = xy; o[5] = yy; o[6] = zy; o[7] = 0; o[8] = xz; o[9] = yz; o[10] = zz; o[11] = 0;
    o[12] = -(xx * e[0] + xy * e[1] + xz * e[2]); o[13] = -(yx * e[0] + yy * e[1] + yz * e[2]); o[14] = -(zx * e[0] + zy * e[1] + zz * e[2]); o[15] = 1; return o;
  }
  function mul4(o, a, b) {
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
      o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    }
    return o;
  }
  const mProj = new Float32Array(16), mView = new Float32Array(16), mVP = new Float32Array(16);
  const HALF_W = Math.max(Math.abs(BOUNDS.minX), Math.abs(BOUNDS.maxX));
  const HALF_H = Math.max(Math.abs(BOUNDS.minY), Math.abs(BOUNDS.maxY));
  const READY_T = BUILD.end + 0.50, REVEAL_T = 1.28;
  let W = 0, H = 0, dpr = 1, dWide = 7.2, simTime = 0, playing = true, lastNow = performance.now(), skyR = 1.8, halfH = 2.0, halfW = 3.0;
  let autoCam = true, eyePos = [0, 0, 7];
  const cam = { yaw: YAW0, pitch: AUTO.pitchBase, dk: 1, tgt: [0, TGT_Y, 0] };
  const lastCam = { yaw: YAW0, pitch: AUTO.pitchBase, dk: 1, tgt: [0, TGT_Y, 0] };
  function autoCamAt(t) {
    return {
      yaw: AUTO.yawBase + AUTO.yawAmp * Math.sin(t * AUTO.yawRate + AUTO.yawPhase),
      pitch: AUTO.pitchBase + AUTO.pitchAmp * Math.sin(t * AUTO.pitchRate + AUTO.pitchPhase),
      dk: 1.0 + AUTO.dkAmp * Math.sin(t * AUTO.dkRate),
      tgt: [0, TGT_Y + 0.008 * Math.sin(t * 0.23), 0],
    };
  }

  // ---------------------------------------------------------------- envelope-on-the-table animation (real time, runs even while the bake is paused)
  const REDUCED_MOTION = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const env = {
    state: 'closed', // closed -> opening -> open -> closing -> closed
    target: 0, k: 0, lastFocus: null,
    OPEN_DUR: REDUCED_MOTION ? 0.12 : 0.72, CLOSE_DUR: REDUCED_MOTION ? 0.08 : 0.48, REVEAL_AT: REDUCED_MOTION ? 0.20 : 0.36,
  };
  // column-major 4x4 helpers (translation in indices 12..14, same layout as mProj / mView / mul4)
  const mId = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  const mEnvBody = new Float32Array(16), mEnvFlap = new Float32Array(16), mEnvPaper = new Float32Array(16);
  const mTmpA = new Float32Array(16), mTmpB = new Float32Array(16), mTmpC = new Float32Array(16);
  function mT(o, x, y, z) { o.set(mId); o[12] = x; o[13] = y; o[14] = z; return o; }
  function mRy(o, a) { const c = Math.cos(a), s = Math.sin(a); o[0] = c; o[1] = 0; o[2] = -s; o[3] = 0; o[4] = 0; o[5] = 1; o[6] = 0; o[7] = 0; o[8] = s; o[9] = 0; o[10] = c; o[11] = 0; o[12] = 0; o[13] = 0; o[14] = 0; o[15] = 1; return o; }
  function mRx(o, a) { const c = Math.cos(a), s = Math.sin(a); o[0] = 1; o[1] = 0; o[2] = 0; o[3] = 0; o[4] = 0; o[5] = c; o[6] = s; o[7] = 0; o[8] = 0; o[9] = -s; o[10] = c; o[11] = 0; o[12] = 0; o[13] = 0; o[14] = 0; o[15] = 1; return o; }
  const clamp01 = x => (x < 0 ? 0 : x > 1 ? 1 : x);
  const easeOutCubic = x => 1 - Math.pow(1 - x, 3);
  const easeOutBack = (x, c1) => { const c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
  function updateEnvelopeMatrices() {
    const M = envMeta, k = env.k;
    const flapE = Math.max(0, easeOutBack(clamp01(k / 0.78), 1.15));
    const riseP = clamp01((k - 0.14) / 0.86);
    const riseE = Math.max(0, easeOutBack(riseP, 0.80));
    const tiltE = easeOutCubic(clamp01((k - 0.14) / 0.80));
    const spinE = easeOutCubic(clamp01((k - 0.14) / 0.86));
    // body rests on the tabletop, facing the opening camera
    mT(mTmpA, M.cx, 0, M.cz); mRy(mTmpB, M.yaw); mul4(mEnvBody, mTmpA, mTmpB);
    // flap: hinged at the back edge, swings up and back, with a small springy overshoot
    mRy(mTmpB, M.yaw); mRx(mTmpC, M.flapAngle * flapE); mul4(mTmpA, mTmpB, mTmpC);
    mT(mTmpB, M.hingeWorld[0], M.hingeWorld[1], M.hingeWorld[2]); mul4(mEnvFlap, mTmpB, mTmpA);
    // paper: rises out of the mouth, tilting its written side toward the viewer
    const py = lerp(M.paperRestY, M.paperOpenY, riseE);
    mRx(mTmpC, M.paperTilt * tiltE); mRy(mTmpB, M.yaw + M.paperSpin * spinE); mul4(mTmpA, mTmpB, mTmpC);
    mT(mTmpB, M.cx, py, M.cz); mul4(mEnvPaper, mTmpB, mTmpA);
  }
  function tickEnvelope(dt) {
    if (env.k !== env.target) {
      const step = dt / (env.target ? env.OPEN_DUR : env.CLOSE_DUR);
      env.k = env.target ? Math.min(1, env.k + step) : Math.max(0, env.k - step);
    }
    if (env.state === 'opening' && env.k >= env.REVEAL_AT) showLetterModal();
    else if (env.state === 'closing' && env.k <= 0) {
      env.state = 'closed';
      if (hoverAt) setHover(hoverAt.x, hoverAt.y);
    }
  }

  // ---------------------------------------------------------------- little happy-birthday chime (Web Audio)
  const NOTE = { G4: 392.00, A4: 440.00, B4: 493.88, C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99 };
  const MELODY = [
    ['G4', .75], ['G4', .25], ['A4', 1], ['G4', 1], ['C5', 1], ['B4', 2],
    ['G4', .75], ['G4', .25], ['A4', 1], ['G4', 1], ['D5', 1], ['C5', 2],
    ['G4', .75], ['G4', .25], ['G5', 1], ['E5', 1], ['C5', 1], ['B4', 1], ['A4', 1],
    ['F5', .75], ['F5', .25], ['E5', 1], ['C5', 1], ['D5', 1], ['C5', 2.25],
  ];
  let audioCtx = null, musicOn = true, musicStop = null;
  function stopMusic() { if (musicStop) { try { musicStop(); } catch (_) { /* ignore */ } musicStop = null; } }
  function playNote(out, f, at, dur) {
    const o1 = audioCtx.createOscillator(), o2 = audioCtx.createOscillator(), g = audioCtx.createGain();
    o1.type = 'triangle'; o1.frequency.value = f;
    o2.type = 'sine'; o2.frequency.value = f * 2.004;
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(0.60, at + 0.018);
    g.gain.exponentialRampToValueAtTime(0.17, at + Math.min(0.28, dur * 0.55));
    g.gain.exponentialRampToValueAtTime(0.0001, at + Math.max(0.34, dur * 1.45));
    const g2 = audioCtx.createGain(); g2.gain.value = 0.22; o2.connect(g2); g2.connect(g);
    o1.connect(g); g.connect(out);
    o1.start(at); o2.start(at); o1.stop(at + dur * 1.6 + 0.12); o2.stop(at + dur * 1.6 + 0.12);
    o1.onended = () => { try { g.disconnect(); g2.disconnect(); } catch (_) { /* ignore */ } };
  }
  function playBirthday() {
    if (!musicOn) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      audioCtx = audioCtx || new AC();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      stopMusic();
      const master = audioCtx.createGain(); master.gain.value = 0.15; master.connect(audioCtx.destination);
      const t0 = audioCtx.currentTime + 0.12, beat = 0.47;
      let t = t0;
      for (const [n, beats] of MELODY) { playNote(master, NOTE[n], t, beats * beat); t += beats * beat; }
      musicStop = () => {
        try {
          master.gain.cancelScheduledValues(audioCtx.currentTime);
          master.gain.setTargetAtTime(0, audioCtx.currentTime, 0.07);
          setTimeout(() => { try { master.disconnect(); } catch (_) { /* ignore */ } }, 420);
        } catch (_) { /* ignore */ }
      };
    } catch (_) { /* audio is a nice-to-have */ }
  }

  // ---------------------------------------------------------------- celebration state + particles
  const reveal = $('reveal'), badge = $('badge'), badgeTxt = $('badgeTxt');
  let blown = false, blowAt = 0, celebration = null, emberAcc = 0;
  let shake = { x: 0, y: 0, z: 0, age: -1 };
  const ageNow = () => (blown ? simTime - blowAt : -1);
  const WCOL = [[1, 0.95, 0.86], [1, 0.74, 0.82], [1, 0.84, 0.5], [0.74, 0.86, 1]];
  const rndFx = mulberry32(1234);
  const POP_COLS = [[1, 0.36, 0.55], [1, 0.84, 0.46], [1, 0.95, 0.86], [0.38, 0.8, 1], [0.64, 0.5, 1], [1, 0.68, 0.8]];
  const FW_PAL = [
    [[1.0, 0.32, 0.54], [1.0, 0.68, 0.80], [1.0, 0.95, 0.86]],
    [[1.0, 0.82, 0.36], [1.0, 0.54, 0.22], [1.0, 0.97, 0.80]],
    [[0.32, 0.78, 1.0], [0.60, 0.50, 1.0], [0.88, 0.94, 1.0]],
    [[0.40, 0.96, 0.72], [0.82, 1.0, 0.86], [1.0, 0.94, 0.54]],
    [[1.0, 0.50, 0.78], [1.0, 0.84, 0.38], [1.0, 1.0, 1.0]],
  ];
  // surface sparkles pinned to baked cells (only appear once their cell has settled)
  const sparks = [];
  for (let i = 0; i < 240; i++) {
    const idx = Math.floor(rndFx() * gen.count), b = idx * 13, d = gen.points;
    const off = gen.cellWorld * (0.5 + rndFx() * 0.8);
    sparks.push({
      x: d[b] + d[b + 3] * off, y: d[b + 1] + d[b + 4] * off, z: d[b + 2] + d[b + 5] * off,
      c: WCOL[Math.floor(rndFx() * 4)], size: 1.2 + rndFx() * 2.0, ph: rndFx() * TAU, sp: 1.2 + rndFx() * 2.6,
      t0: d[b + 11] + 0.9,
    });
  }
  const motes = [];
  for (let i = 0; i < 56; i++) motes.push({
    a0: rndFx() * TAU, rad: 1.35 + rndFx() * 0.75, y0: -0.8 + rndFx() * 1.9, sp: (rndFx() - 0.5) * 0.16,
    ph: rndFx() * TAU, c: WCOL[Math.floor(rndFx() * 4)], size: 1.1 + rndFx() * 1.5,
  });
  const pops = []; // dynamic: click pops + candle embers
  function spawnPop(p) {
    for (let i = 0; i < 110; i++) {
      const th = rndFx() * TAU, cp = rndFx() * 2 - 1, sq = Math.sqrt(1 - cp * cp);
      const dir = [sq * Math.cos(th), sq * Math.sin(th) * 0.9 + 0.22, cp * 0.62];
      const sp = 0.35 + rndFx() * 1.3;
      pops.push({
        x: p[0], y: p[1], z: p[2], vx: dir[0] * sp, vy: dir[1] * sp + 0.18, vz: dir[2] * sp * 0.6,
        c: POP_COLS[Math.floor(rndFx() * POP_COLS.length)], size: 1.6 + rndFx() * 2.8,
        age: 0, life: 0.6 + rndFx() * 0.7, g: 1.15, drag: 0.965,
      });
    }
    while (pops.length > 520) pops.shift();
  }
  function buildCelebration() {
    const rnd = mulberry32(2004);
    // first volley is dense and quick, then the sky keeps popping while the party settles in
    const times = [0.10, 0.34, 0.62, 0.92, 1.24, 1.58, 1.96, 2.42, 2.95, 3.55, 4.25, 5.05, 5.95, 6.95, 8.05, 9.25, 10.6, 12.1, 13.8, 15.7, 17.8, 20.2];
    const slots = [
      [-0.68, 0.55], [0.66, 0.46], [-0.30, 0.82], [0.34, 0.76], [-0.86, 0.18], [0.86, 0.12],
      [0.02, 0.92], [-0.52, 0.36], [0.52, 0.32], [-0.04, 0.58], [0.76, 0.64], [-0.74, 0.70],
      [-0.58, 0.06], [0.58, 0.04], [0.24, 0.94], [-0.24, 0.70], [0.42, 0.58], [-0.42, 0.56],
      [0.80, 0.38], [-0.80, 0.44], [0.16, 0.84], [-0.10, 0.40],
    ];
    const fw = [];
    times.forEach((tt, bi) => {
      const pal = FW_PAL[bi % FW_PAL.length], slot = slots[bi % slots.length];
      const big = bi === 0 || bi === 3 || bi === 6 || bi === 19;
      const count = big ? 138 : 98, bspeed = (big ? 0.94 : 0.80) + rnd() * 0.16;
      const parts = [];
      for (let k = 0; k < count; k++) {
        const u = rnd() * 2 - 1, th = rnd() * TAU, s = Math.sqrt(1 - u * u);
        const sp = bspeed * (0.34 + 0.66 * Math.pow(rnd(), 0.42));
        const roll = rnd();
        const c = roll < 0.16 ? [1.0, 0.96, 0.88] : roll < 0.30 ? pal[2] : roll < 0.66 ? pal[1] : pal[0];
        parts.push({ vx: s * Math.cos(th), vy: u, vz: s * Math.sin(th), sp, c, size: 3.2 + rnd() * 3.8, life: 1.0 + rnd() * 1.0, ph: rnd() * TAU });
      }
      fw.push({ t: tt, ax: slot[0] + (rnd() - 0.5) * 0.12, ay: slot[1] + (rnd() - 0.5) * 0.12, parts, seed: rnd() * 100, bright: big ? 1.12 : 0.96, spread: big ? 0.50 : 0.43 });
    });
    const confetti = [];
    for (let i = 0; i < 320; i++) {
      const pal = FW_PAL[Math.floor(rnd() * FW_PAL.length)];
      confetti.push({
        b: rnd() * 8.8, life: 4.8 + rnd() * 2.4, nx: rnd() * 2 - 1, nz: (rnd() * 2 - 1) * 0.65, yj: rnd(),
        vx: (rnd() - 0.5) * 0.26, vy: -(0.25 + rnd() * 0.18), vz: (rnd() - 0.5) * 0.13,
        ph: rnd() * TAU, ph2: rnd() * TAU, c: pal[Math.floor(rnd() * pal.length)], size: 4.2 + rnd() * 4.4,
      });
    }
    // a sparkle ring bursts off the plate the instant the candles go out
    const ring = [];
    for (let i = 0; i < 64; i++) ring.push({
      a: TAU * i / 64 + (rnd() - 0.5) * 0.06, r: 1.24 + rnd() * 0.12, y: -0.25 + rnd() * 0.60,
      c: i % 2 ? [1.0, 0.86, 0.52] : [1.0, 0.62, 0.78], size: 3.4 + rnd() * 2.4,
    });
    // the candles go out in a shuffled order rather than left-to-right
    const order = candles.map((_, i) => i);
    for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); const tmp = order[i]; order[i] = order[j]; order[j] = tmp; }
    order.forEach((ci, k) => { candles[ci].outDelay = k * 0.058; });
    celebration = { fw, confetti, ring };
  }

  const P = { count: 0 };
  function updateParticles(dt, t, age) {
    let cnt = 0;
    const put = (x, y, z, c, size, a) => {
      if (a <= 0.004 || cnt >= MAXP) return;
      const o = cnt * 8; pData[o] = x; pData[o + 1] = y; pData[o + 2] = z;
      pData[o + 3] = c[0]; pData[o + 4] = c[1]; pData[o + 5] = c[2]; pData[o + 6] = size; pData[o + 7] = a; cnt++;
    };
    const dtp = playing ? dt : 0;

    // candles: lit flames, then smoke once each one is blown out
    for (const c of candles) {
      const seed = c.idx * 1.37;
      let lit;
      if (blown && age >= 0) lit = 1 - smooth(0, 0.20, age - (c.outDelay || 0));
      else lit = smooth(c.tDone + 0.03, c.tDone + 0.30, t);
      if (lit > 0.01) {
        const fl = Math.sin(t * (9.5 + (c.idx % 5) * 1.3) + seed * 9);
        put(c.x, c.wickY + 0.05, c.z, [1.0, 0.50, 0.24], 24 * (0.8 + 0.2 * lit), 0.075 * lit * (0.85 + 0.15 * fl));
        for (let j = 0; j < 5; j++) {
          const k = j / 4;
          const h = 0.012 + k * 0.082 * (0.88 + 0.16 * Math.sin(t * 12 + seed + j * 1.7)) * (0.7 + 0.3 * lit);
          const sway = Math.sin(t * 11 + seed * 3 + j * 1.9) * 0.014 * k;
          const col = j < 2 ? [1.0, 0.94, 0.72] : j < 4 ? [1.0, 0.72, 0.30] : [1.0, 0.42, 0.22];
          put(c.x + sway, c.wickY + h, c.z + sway * 0.4, col, (j < 2 ? 4.6 - j * 0.5 : 6.2 - k * 1.8) * (0.55 + 0.45 * lit), 0.8 * Math.min(1, lit * 1.4));
        }
      }
      if (blown && age >= 0 && age > (c.outDelay || 0) + 0.10) {
        const sa0 = age - (c.outDelay || 0) - 0.10;
        for (let k = 0; k < 6; k++) {
          const sa = sa0 - k * 0.055;
          if (sa <= 0 || sa > 1.55) continue;
          const rise = 0.02 + sa * (0.20 + k * 0.02);
          const sw = Math.sin(sa * 3.4 + k * 1.9 + seed) * (0.02 + 0.055 * sa);
          const a = smooth(0, 0.22, sa) * (1 - smooth(0.75, 1.55, sa)) * 0.46;
          const cc = 0.60 + 0.06 * Math.sin(k * 2.1);
          put(c.x + sw, c.wickY - 0.01 + rise, c.z + sw * 0.5, [cc, cc * 0.96, cc * 1.05], 3.2 + sa * 7.5, a);
        }
      }
    }

    // celebration: fireworks + plate sparkle ring + falling confetti (closed-form, so freezing/seeking is exact)
    if (celebration && age >= 0) {
      for (const f of celebration.fw) {
        const a = age - f.t;
        if (a < 0 || a > 2.35) continue;
        // shells are anchored in view fractions, so they frame the cake on any aspect ratio
        const bx = f.ax * halfW * 0.88, by = TGT_Y + f.ay * halfH * 0.70, bz = 0.0;
        if (a < 0.26) {
          const q = 1 - a / 0.26;
          put(bx, by, bz, [1.0, 0.86, 0.72], 26 + 120 * q, 0.30 * q * f.bright);
          put(bx, by, bz, [1.0, 0.93, 0.84], 10 + 42 * q, 0.85 * q * f.bright);
        }
        const disp = (1 - Math.exp(-2.1 * a)) / 2.1;
        for (const p of f.parts) {
          if (a > p.life) continue;
          const tw = 0.42 + 0.58 * Math.pow(0.5 + 0.5 * Math.sin(a * 34 + f.seed + p.ph), 2.0);
          const k = 1 - a / p.life;
          const al = Math.pow(k, 1.25) * tw * f.bright;
          const off = p.sp * f.spread * disp * 2.7;
          put(bx + p.vx * off, by + p.vy * off - 0.15 * a * a, bz + p.vz * off, p.c, p.size * (0.82 + 0.30 * k), al);
        }
      }
      if (age < 1.5) for (const q of celebration.ring) {
        const k = 1 - Math.exp(-2.9 * age);
        const rad = q.r + 0.66 * k;
        const tw = 0.55 + 0.45 * Math.sin(age * 26 + q.a * 7.0);
        const al = smooth(0, 0.07, age) * (1 - smooth(0.55, 1.45, age)) * tw;
        put(Math.cos(q.a) * rad, q.y + 0.46 * k, Math.sin(q.a) * rad, q.c, q.size * (0.75 + 0.45 * (1 - k)), al);
      }
      const vs = halfH * 0.48, yCut = TGT_Y - halfH * 1.15;
      for (const q of celebration.confetti) {
        if (age < q.b) continue;
        const pa = age - q.b;
        if (pa > q.life) continue;
        const y = TGT_Y + halfH * (0.66 + q.yj * 0.32) + q.vy * vs * pa - 0.020 * vs * pa * pa;
        if (y < yCut) continue;
        const x = q.nx * skyR + q.vx * pa + 0.11 * Math.sin(pa * 2.4 + q.ph);
        const z = q.nz * skyR + q.vz * pa + 0.06 * Math.cos(pa * 1.9 + q.ph2);
        const al = smooth(0, 0.25, pa) * (1 - smooth(q.life - 1.0, q.life, pa)) * (0.58 + 0.42 * Math.sin(pa * 8.5 + q.ph));
        put(x, y, z, q.c, q.size * (0.82 + 0.18 * Math.cos(pa * 6.0 + q.ph2)), Math.max(0, al) * 0.95);
      }
    }

    // pinned twinkles + ambient motes
    for (const s of sparks) {
      if (t < s.t0) continue;
      const tw = Math.pow(0.5 + 0.5 * Math.sin(t * s.sp + s.ph), 3.0);
      put(s.x, s.y, s.z, s.c, s.size, (0.16 + 0.84 * tw) * smooth(s.t0, s.t0 + 0.6, t));
    }
    for (const m of motes) {
      const ang = m.a0 + t * m.sp, y = m.y0 + 0.12 * Math.sin(t * 0.6 + m.ph);
      const tw = 0.35 + 0.45 * Math.sin(t * 1.4 + m.ph);
      put(Math.cos(ang) * m.rad, y, Math.sin(ang) * m.rad * 0.85, m.c, m.size, Math.max(0, tw) * 0.75 * smooth(0.5, 1.5, t));
    }

    // embers rising from lit candles during the calm before the wish
    if (playing && !blown && t > candles[0].tDone + 0.25) {
      emberAcc += dt * 11;
      while (emberAcc > 1) {
        emberAcc -= 1;
        const c = candles[Math.floor(rndFx() * candles.length)];
        if (t < c.tDone + 0.3) continue;
        pops.push({
          x: c.x + (rndFx() - 0.5) * 0.03, y: c.wickY + 0.05, z: c.z + (rndFx() - 0.5) * 0.03,
          vx: (rndFx() - 0.5) * 0.16, vy: 0.16 + rndFx() * 0.24, vz: (rndFx() - 0.5) * 0.12,
          c: rndFx() < 0.4 ? [1, 0.86, 0.5] : [1, 0.56, 0.26], size: 1.5 + rndFx() * 1.5,
          age: 0, life: 0.9 + rndFx() * 0.8, g: -0.05, drag: 0.982, ember: true,
        });
      }
      if (pops.length > 520) pops.splice(0, pops.length - 520);
    }
    // dynamic pops (click bursts + embers)
    for (let i = pops.length - 1; i >= 0; i--) {
      const p = pops[i];
      p.age += dtp;
      if (p.age >= p.life) { pops.splice(i, 1); continue; }
      const dg = Math.pow(p.drag, dtp * 60);
      p.vx *= dg; p.vz *= dg; p.vy = p.vy * dg - p.g * dtp;
      p.x += p.vx * dtp; p.y += p.vy * dtp; p.z += p.vz * dtp;
      const fade = Math.pow(Math.max(0, 1 - p.age / p.life), 1.25);
      const tw = p.ember ? 0.65 + 0.35 * Math.sin(p.age * 26 + p.size * 9) : 1;
      put(p.x, p.y, p.z, p.c, p.size * (p.ember ? 1 : 0.75 + 0.25 * fade), fade * tw);
    }

    P.count = cnt;
    if (cnt) { gl.bindBuffer(gl.ARRAY_BUFFER, pBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, pData.subarray(0, cnt * 8)); }
  }

  // ---------------------------------------------------------------- layout + render
  let fitPts = null;
  function layout() {
    W = innerWidth; H = innerHeight; dpr = Math.min(devicePixelRatio || 1, 1.75);
    glc.width = Math.round(W * dpr); glc.height = Math.round(H * dpr);
    // Frame the whole gift for any viewport aspect: the "20" topper down to the table apron and upper legs,
    // and the full tabletop rim (the envelope sits inside it), clear of the headline above and the dock below.
    if (!fitPts) {
      fitPts = [];
      for (const x of [-0.30, 0, 0.30]) for (const z of [-0.50, -0.34, -0.16]) fitPts.push([x, 1.172, z]); // topper crown
      for (const [R, y, n] of [[1.90, -1.07, 40], [1.62, -1.39, 32], [1.43, -1.60, 32]]) { // tabletop rim, apron, leg slice
        for (let i = 0; i < n; i++) { const a = i / n * TAU; fitPts.push([Math.cos(a) * R, y, Math.sin(a) * R]); }
      }
    }
    const gx = 0.03 * W, top = 0.175 * H, bot = 0.865 * H, aspect = W / Math.max(1, H);
    const cams = [];
    for (const ys of [-1, -0.5, 0, 0.5, 1]) for (const ps of [-1, 1]) for (const ds of [-1, 1]) {
      cams.push({ yaw: AUTO.yawBase + AUTO.yawAmp * ys, pitch: AUTO.pitchBase + AUTO.pitchAmp * ps, dk: 1 + AUTO.dkAmp * ds });
    }
    const fits = d => { // smallest distance at which every extreme of the auto-cam sway keeps all fit points inside the safe band
      for (const cm of cams) {
        const dist = cm.dk * d, cp = Math.cos(cm.pitch);
        const eye = [Math.sin(cm.yaw) * cp * dist, TGT_Y + Math.sin(cm.pitch) * dist, Math.cos(cm.yaw) * cp * dist];
        perspective(mProj, FOV, aspect, 0.1, 90); lookAt(mView, eye, [0, TGT_Y, 0], [0, 1, 0]); mul4(mVP, mProj, mView);
        for (const q of fitPts) {
          const cw = mVP[3] * q[0] + mVP[7] * q[1] + mVP[11] * q[2] + mVP[15];
          const px = ((mVP[0] * q[0] + mVP[4] * q[1] + mVP[8] * q[2] + mVP[12]) / cw * 0.5 + 0.5) * W;
          const py = (1 - ((mVP[1] * q[0] + mVP[5] * q[1] + mVP[9] * q[2] + mVP[13]) / cw * 0.5 + 0.5)) * H;
          if (px < gx || px > W - gx || py < top || py > bot) return false;
        }
      }
      return true;
    };
    let lo = 3, hi = 70;
    for (let i = 0; i < 22; i++) { const mid = (lo + hi) * 0.5; if (fits(mid)) hi = mid; else lo = mid; }
    dWide = hi;
  }
  function render(dt) {
    const t = simTime, age = ageNow();
    const c = autoCam ? autoCamAt(t) : cam;
    lastCam.yaw = c.yaw; lastCam.pitch = c.pitch; lastCam.dk = c.dk; lastCam.tgt = c.tgt;
    const dist = c.dk * dWide, cp = Math.cos(c.pitch);
    const eye = [c.tgt[0] + Math.sin(c.yaw) * cp * dist, c.tgt[1] + Math.sin(c.pitch) * dist, c.tgt[2] + Math.cos(c.yaw) * cp * dist];
    const aspect = W / Math.max(1, H);
    perspective(mProj, FOV, aspect, 0.1, 90);
    lookAt(mView, eye, c.tgt, [0, 1, 0]);
    mul4(mVP, mProj, mView);
    eyePos = eye;
    halfH = dWide * TAN; halfW = halfH * aspect;
    skyR = clamp(halfW - 0.20, 0.86, 2.15);
    if (shake.age >= 0) { shake.age += dt; if (shake.age > 1.8) shake.age = -1; }
    updateParticles(dt, t, age);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, glc.width, glc.height);
    gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.depthMask(false);
    gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    // night-sky gradient + stars + celebration aurora
    const celebrate = (blown && age >= 0) ? smooth(0, 1.4, age) : 0;
    gl.useProgram(PBG.p);
    gl.uniform1f(PBG.u.uTime, t); gl.uniform1f(PBG.u.uAspect, aspect);
    gl.uniform1f(PBG.u.uCelebrate, celebrate); gl.uniform2f(PBG.u.uRes, glc.width, glc.height);
    gl.bindVertexArray(bgVAO); gl.drawArrays(gl.TRIANGLES, 0, 3);
    // voxels
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(PMAIN.p);
    const u = PMAIN.u;
    gl.uniformMatrix4fv(u.uVP, false, mVP);
    gl.uniform1f(u.uTime, t);
    const psBase = gen.cellWorld * (glc.height * 0.5) * mProj[5];
    gl.uniformMatrix4fv(u.uModel, false, mId);
    gl.uniform1f(u.uPointScale, psBase);
    gl.uniform4f(u.uClick, shake.x, shake.y, shake.z, shake.age);
    gl.uniform1f(u.uAtlasCols, atlas.cols); gl.uniform1f(u.uAtlasRows, atlas.rows);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, atlasTex); gl.uniform1i(u.uAtlas, 0);
    // 1) the cake (with click ripple)
    gl.bindVertexArray(staticVAO.vao); gl.drawArrays(gl.POINTS, 0, gen.count);
    // 2) the table under the plate (coarser cells; stays steady while the cake ripples)
    gl.uniform4f(u.uClick, 0, 0, 0, -1);
    gl.uniform1f(u.uPointScale, psBase * gen.table.cellScale);
    gl.bindVertexArray(tableVAO.vao); gl.drawArrays(gl.POINTS, 0, gen.table.count);
    // 3) the envelope on the tabletop: body, hinged flap, rising paper (each with its own model matrix)
    updateEnvelopeMatrices();
    gl.uniform1f(u.uPointScale, psBase * envMeta.cellScaleBody);
    gl.uniformMatrix4fv(u.uModel, false, mEnvBody); gl.bindVertexArray(envBodyVAO.vao); gl.drawArrays(gl.POINTS, 0, envGen.body.count);
    gl.uniformMatrix4fv(u.uModel, false, mEnvFlap); gl.bindVertexArray(envFlapVAO.vao); gl.drawArrays(gl.POINTS, 0, envGen.flap.count);
    gl.uniform1f(u.uPointScale, psBase * envMeta.cellScalePaper);
    gl.uniformMatrix4fv(u.uModel, false, mEnvPaper); gl.bindVertexArray(envPaperVAO.vao); gl.drawArrays(gl.POINTS, 0, envGen.paper.count);
    // additive glow points: candle flames, smoke, fireworks, confetti, sparkles
    if (P.count > 0) {
      gl.useProgram(PPART.p); gl.bindVertexArray(pVAO);
      gl.disable(gl.DEPTH_TEST); gl.depthMask(false); gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
      gl.uniformMatrix4fv(PPART.u.uVP, false, mVP); gl.uniform1f(PPART.u.uDpr, dpr);
      gl.drawArrays(gl.POINTS, 0, P.count);
      gl.depthMask(true);
    }
    gl.bindVertexArray(null);
  }

  // ---------------------------------------------------------------- UI: blow the candles / replay / letter / music
  const btnBlow = $('btnBlow'), btnBlowTxt = $('btnBlowTxt'), btnLetter = $('btnLetter'), btnMusic = $('btnMusic'), hintEl = $('hint');
  const letterEl = $('letter'), cardClose = $('cardClose'), letterScroll = $('letterScroll'), letterScrollWrap = $('letterScrollWrap'), scrollRail = $('scrollRail'), scrollThumb = $('scrollThumb');
  let uiKey = '', lastHint = '', scrollHideT = 0;

  // the letter's scrollbar stays out of sight; a slim thumb fades in only while the copy is actually scrolling
  function updateLetterScroll() {
    const sh = letterScroll.scrollHeight, ch = letterScroll.clientHeight, st = letterScroll.scrollTop;
    const max = Math.max(0, sh - ch), over = max > 2;
    letterScrollWrap.classList.toggle('overflowing', over);
    letterScrollWrap.classList.toggle('can-up', over && st > 2);
    letterScrollWrap.classList.toggle('can-down', over && st < max - 2);
    if (!over) { letterEl.classList.remove('scrolling'); return; }
    const track = scrollRail.clientHeight || 1;
    // the thumb is a slim pill: it never grows past ~46% of the rail, so even a near-full page reads as a handle, not a border
    const earned = Math.round(track * ch / sh);
    const cap = Math.max(30, Math.round(track * 0.46));
    const th = Math.min(track, Math.max(30, Math.min(earned, cap)));
    const y = max > 0 ? (st / max) * Math.max(0, track - th) : 0;
    scrollThumb.style.height = th + 'px';
    scrollThumb.style.transform = 'translate3d(0,' + y.toFixed(2) + 'px,0)';
  }
  function wakeScrollbar() {
    if (!letterScrollWrap.classList.contains('overflowing')) return;
    letterEl.classList.add('scrolling');
    clearTimeout(scrollHideT);
    scrollHideT = setTimeout(() => letterEl.classList.remove('scrolling'), 900);
  }
  function hideScrollbar() { clearTimeout(scrollHideT); letterEl.classList.remove('scrolling'); }
  letterScroll.addEventListener('scroll', () => { updateLetterScroll(); wakeScrollbar(); }, { passive: true });
  letterScroll.addEventListener('blur', () => letterScroll.classList.remove('no-ring'));
  addEventListener('resize', updateLetterScroll);

  function showLetterModal() { // called the moment the envelope is open far enough
    if (env.state !== 'opening') return;
    env.state = 'open';
    letterEl.classList.add('open'); letterEl.setAttribute('aria-hidden', 'false');
    hideScrollbar();
    letterScroll.scrollTop = 0;
    updateLetterScroll();
    letterScroll.classList.add('no-ring'); // programmatic focus just enables arrow-key scrolling; no ring until Tab reaches it
    try { letterScroll.focus({ preventScroll: true }); } catch (_) { /* ignore */ }
  }
  function openLetter() { // starts the 3D open; the modal slides up once the flap is up and the paper is rising
    if (env.state === 'opening' || env.state === 'open') return;
    const ae = document.activeElement;
    if (!ae || !letterEl.contains(ae)) env.lastFocus = ae;
    env.state = 'opening'; env.target = 1;
    btnLetter.classList.remove('attn');
    glc.classList.remove('pointing');
  }
  function closeLetter() { // reverses everything: card slides down while the letter folds back onto the table
    if (env.state === 'closed' || env.state === 'closing') return;
    const wasShown = env.state === 'open';
    env.state = 'closing'; env.target = 0;
    letterEl.classList.remove('open'); letterEl.setAttribute('aria-hidden', 'true');
    hideScrollbar();
    const f = env.lastFocus; env.lastFocus = null;
    if (wasShown) {
      if (f && f !== document.body && f.focus && document.contains(f) && !letterEl.contains(f)) { try { f.focus({ preventScroll: true }); } catch (_) { /* ignore */ } }
      else if (letterEl.contains(document.activeElement)) { try { document.activeElement.blur(); } catch (_) { /* ignore */ } }
    }
  }
  function toggleLetter() { (env.state === 'opening' || env.state === 'open') ? closeLetter() : openLetter(); }
  function resetLetter() {
    env.state = 'closed'; env.target = 0; env.k = 0; env.lastFocus = null;
    letterEl.classList.remove('open'); letterEl.setAttribute('aria-hidden', 'true');
    hideScrollbar();
    glc.classList.remove('pointing');
    if (letterEl.contains(document.activeElement)) { try { document.activeElement.blur(); } catch (_) { /* ignore */ } }
  }
  cardClose.addEventListener('click', closeLetter);
  letterEl.addEventListener('pointerdown', e => { if (e.target === letterEl) closeLetter(); });
  btnLetter.addEventListener('click', toggleLetter);
  btnLetter.classList.add('attn');

  function performBlow(silent) {
    if (blown) return;
    blown = true; blowAt = simTime; buildCelebration();
    if (!silent) playBirthday();
    uiKey = '';
  }
  function regrow() {
    blown = false; celebration = null; blowAt = 0; simTime = 0; shake.age = -1; pops.length = 0; emberAcc = 0;
    reveal.classList.remove('show'); badge.classList.remove('live'); resetLetter(); stopMusic();
    autoCam = true; playing = true; lastNow = performance.now(); uiKey = ''; lastHint = '';
    for (const c of candles) c.outDelay = 0;
  }
  function handoffToFree() {
    if (!autoCam) return;
    cam.yaw = lastCam.yaw; cam.pitch = lastCam.pitch; cam.dk = lastCam.dk; cam.tgt = lastCam.tgt.slice();
    autoCam = false;
  }
  function toggleMusic() {
    musicOn = !musicOn;
    btnMusic.classList.toggle('on', musicOn);
    btnMusic.setAttribute('aria-pressed', musicOn ? 'true' : 'false');
    if (!musicOn) stopMusic();
    else if (blown) playBirthday();
  }
  btnMusic.addEventListener('click', toggleMusic);
  btnBlow.addEventListener('click', () => {
    if (!blown) { if (simTime >= READY_T) performBlow(false); }
    else if (ageNow() >= REVEAL_T) regrow();
  });

  function updateUI() {
    const ready = simTime >= READY_T, age = ageNow(), done = blown && age >= REVEAL_T;
    if (done !== reveal.classList.contains('show')) reveal.classList.toggle('show', done);
    if (done !== badge.classList.contains('live')) badge.classList.toggle('live', done);
    const hint = !ready
      ? 'baking live \u00b7 layer by layer \u00b7 20 candles on the way'
      : !blown
        ? '<b>tap the cake</b> or press <b>space</b> to blow out the candles &amp; make a wish \u00b7 <b>drag</b> to look around \u00b7 click the <b>letter</b> on the table'
        : '<b>drag</b> to look around \u00b7 <b>click</b> for sparkles \u00b7 <b>R</b> to bake it again \u00b7 click the <b>letter</b> on the table or press <b>L</b>';
    if (hint !== lastHint) { lastHint = hint; hintEl.innerHTML = hint; }
    const state = done ? 'done' : blown ? 'blown' : ready ? 'ready' : 'bake';
    if (state !== uiKey) {
      uiKey = state;
      badgeTxt.textContent = state === 'done' ? 'WISH GRANTED' : 'LEVEL UNLOCKED';
      btnBlow.disabled = state === 'bake' || state === 'blown';
      btnBlow.classList.toggle('done', state === 'done');
      btnBlowTxt.textContent = state === 'done' ? 'Replay' : state === 'blown' ? 'Make a wish\u2026' : state === 'ready' ? 'Blow the candles' : 'Baking\u2026';
      btnBlow.title = state === 'done' ? 'Bake it all over again (R)' : state === 'ready' ? 'Blow out the candles (Space)' : '';
    }
  }

  // ---------------------------------------------------------------- input: keys, orbit drag, zoom, pinch, click
  addEventListener('keydown', e => {
    if (e.key === 'Escape') { closeLetter(); return; }
    if (env.state === 'opening' || env.state === 'open') {
      if (e.key === 'Tab') { // keep keyboard focus inside the open letter
        const f = [cardClose, letterScroll].filter(el => el && el.getClientRects().length);
        if (f.length) {
          const first = f[0], last = f[f.length - 1], ae = document.activeElement;
          if (e.shiftKey) { if (ae === first || !letterEl.contains(ae)) { e.preventDefault(); last.focus({ preventScroll: true }); } }
          else if (ae === last || !letterEl.contains(ae)) { e.preventDefault(); first.focus({ preventScroll: true }); }
        }
      }
      return;
    }
    const tag = (e.target && e.target.tagName) || '';
    if (tag === 'BUTTON' && (e.key === ' ' || e.key === 'Enter')) return;
    const k = e.key.toLowerCase();
    if (e.key === ' ' || k === 'spacebar') {
      e.preventDefault();
      if (!blown) { if (simTime >= READY_T) performBlow(false); }
      else if (ageNow() >= REVEAL_T) regrow();
    } else if (k === 'r') regrow();
    else if (k === 'l') openLetter();
    else if (k === 'm') toggleMusic();
    else if (k === 'a' || k === 't') autoCam = !autoCam;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      handoffToFree(); cam.yaw += (e.key === 'ArrowLeft' ? -0.12 : 0.12);
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      handoffToFree(); cam.pitch = clamp(cam.pitch + (e.key === 'ArrowUp' ? 0.06 : -0.06), -0.30, 1.18);
    }
  });
  const pointers = new Map();
  let drag = null, pinchDist = 0, hoverAt = null;
  function setHover(x, y) { // cursor feedback over the envelope resting on the table
    const on = (env.state === 'closed' || env.state === 'closing') && envelopeHit(x, y);
    if (glc.classList.contains('pointing') !== on) glc.classList.toggle('pointing', on);
  }
  glc.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    try { glc.setPointerCapture(e.pointerId); } catch (_) { /* synthetic pointers */ }
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    drag = { id: e.pointerId, sx: e.clientX, sy: e.clientY, moved: false, t: performance.now() };
    glc.classList.remove('pointing');
    glc.classList.add('grabbing');
  });
  glc.addEventListener('pointermove', e => {
    hoverAt = { x: e.clientX, y: e.clientY };
    if (!pointers.has(e.pointerId)) { setHover(e.clientX, e.clientY); return; }
    const prev = pointers.get(e.pointerId); pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2) {
      const p = [...pointers.values()], d = Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y);
      if (!drag || !drag.moved) { handoffToFree(); if (drag) drag.moved = true; }
      if (pinchDist > 0) cam.dk = clamp(cam.dk * pinchDist / Math.max(d, 1), 0.42, 2.4);
      pinchDist = d; return;
    }
    if (drag && drag.id === e.pointerId && pointers.size === 1) {
      if (!drag.moved) {
        if (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) <= 4) return;
        drag.moved = true; handoffToFree();
      }
      cam.yaw -= (e.clientX - prev.x) * 0.0062;
      cam.pitch = clamp(cam.pitch + (e.clientY - prev.y) * 0.0046, -0.30, 1.18);
      cam.tgt[1] = TGT_Y;
    }
  });
  function endPointer(e, click) {
    pointers.delete(e.pointerId);
    if (drag && drag.id === e.pointerId) {
      if (click && !drag.moved && performance.now() - drag.t < 650) stageClick(e.clientX, e.clientY);
      drag = null;
    }
    if (pointers.size < 2) pinchDist = 0;
    if (!pointers.size) {
      glc.classList.remove('grabbing');
      if (e.pointerType === 'mouse') setHover(e.clientX, e.clientY);
    }
  }
  glc.addEventListener('pointerleave', () => { hoverAt = null; glc.classList.remove('pointing'); });
  glc.addEventListener('pointerup', e => endPointer(e, true));
  glc.addEventListener('pointercancel', e => endPointer(e, false));
  glc.addEventListener('wheel', e => {
    e.preventDefault(); handoffToFree();
    cam.dk = clamp(cam.dk * Math.exp(e.deltaY * 0.0011), 0.42, 2.4);
  }, { passive: false });
  glc.addEventListener('dblclick', () => { autoCam = true; });
  addEventListener('resize', layout);

  function viewRay(cx, cy) { // camera ray through a css-pixel point on the canvas
    const nx = (cx / W) * 2 - 1, ny = 1 - (cy / H) * 2, aspect = W / Math.max(1, H);
    const right = [mView[0], mView[4], mView[8]], up = [mView[1], mView[5], mView[9]], fwd = [-mView[2], -mView[6], -mView[10]];
    const dx = right[0] * nx * aspect * TAN + up[0] * ny * TAN + fwd[0];
    const dy = right[1] * nx * aspect * TAN + up[1] * ny * TAN + fwd[1];
    const dz = right[2] * nx * aspect * TAN + up[2] * ny * TAN + fwd[2];
    const l = Math.hypot(dx, dy, dz) || 1;
    return [dx / l, dy / l, dz / l];
  }
  function envelopeHit(cx, cy) { // ray vs the envelope's local box (grows upward while the flap and paper are out)
    const d = viewRay(cx, cy), M = envMeta, c = Math.cos(M.yaw), s = Math.sin(M.yaw), k = env.k;
    const ox = eyePos[0] - M.cx, oz = eyePos[2] - M.cz;
    const o = [ox * c - oz * s, eyePos[1], ox * s + oz * c];
    const dl = [d[0] * c - d[2] * s, d[1], d[0] * s + d[2] * c];
    const lo = [-(M.W2 + 0.035), M.yBot - 0.014, -M.D2 - 0.02 - 0.14 * k];
    const hi = [M.W2 + 0.035, M.topY + 0.014 + 0.34 * k, M.D2 + 0.035];
    let t0 = 0, t1 = 1e9;
    for (let i = 0; i < 3; i++) {
      if (Math.abs(dl[i]) < 1e-7) { if (o[i] < lo[i] || o[i] > hi[i]) return false; continue; }
      let a = (lo[i] - o[i]) / dl[i], b = (hi[i] - o[i]) / dl[i];
      if (a > b) { const tmp = a; a = b; b = tmp; }
      if (a > t0) t0 = a; if (b < t1) t1 = b;
      if (t0 > t1) return false;
    }
    return t1 > 0;
  }

  function stageClick(cx, cy) {
    if (env.state === 'opening' || env.state === 'open') return;
    if (envelopeHit(cx, cy)) { openLetter(); return; }
    const nx = (cx / W) * 2 - 1, ny = 1 - (cy / H) * 2;
    const aspect = W / Math.max(1, H);
    const right = [mView[0], mView[4], mView[8]], up = [mView[1], mView[5], mView[9]], fwd = [-mView[2], -mView[6], -mView[10]];
    let dx = right[0] * nx * aspect * TAN + up[0] * ny * TAN + fwd[0];
    let dy = right[1] * nx * aspect * TAN + up[1] * ny * TAN + fwd[1];
    let dz = right[2] * nx * aspect * TAN + up[2] * ny * TAN + fwd[2];
    const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l;
    const center = [0, 0.10, 0], R = 1.05;
    const ox = eyePos[0] - center[0], oy = eyePos[1] - center[1], oz = eyePos[2] - center[2];
    const b = ox * dx + oy * dy + oz * dz, c0 = ox * ox + oy * oy + oz * oz - R * R, disc = b * b - c0;
    let tt = disc > 0 ? -b - Math.sqrt(disc) : -b;
    tt = clamp(tt, 0.4, 40);
    const hit = [eyePos[0] + dx * tt, eyePos[1] + dy * tt, eyePos[2] + dz * tt];
    shake = { x: hit[0], y: hit[1], z: hit[2], age: 0 };
    if (!blown && simTime >= READY_T) { performBlow(false); return; }
    spawnPop(hit);
  }

  // ---------------------------------------------------------------- main loop + debug hook
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = clamp((now - lastNow) / 1000, 0, 0.05); lastNow = now;
    if (playing) simTime += dt;
    tickEnvelope(dt);
    updateUI();
    render(dt);
  }
  layout(); updateUI();
  $('loading').classList.add('gone');
  requestAnimationFrame(t => { lastNow = t; requestAnimationFrame(frame); });

  window.__cake = {
    seek(t) { simTime = t; shake.age = -1; pops.length = 0; emberAcc = 0; uiKey = ''; },
    freeze(v) { playing = !v; },
    setAuto(v) { autoCam = !!v; },
    setCam(yaw, pitch, dk) { autoCam = false; cam.yaw = yaw; cam.pitch = pitch; cam.dk = dk; cam.tgt = [0, TGT_Y, 0]; },
    blow(silent) { if (!blown) performBlow(!!silent); },
    replay: regrow,
    openLetter, closeLetter,
    state() {
      return {
        simTime, playing, autoCam, blown, age: ageNow(), reveal: reveal.classList.contains('show'),
        count: gen.count, dWide, skyR, musicOn,
        envK: env.k, envTarget: env.target, envState: env.state, letterOpen: letterEl.classList.contains('open'),
        cam: { yaw: lastCam.yaw, pitch: lastCam.pitch, dk: lastCam.dk },
      };
    },
  };
})();
