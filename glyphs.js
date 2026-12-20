/* glyphs.js — 3x5 pixel font + tiled word atlas for micro-text voxel cells */
(function () {
  const F = {
    a: '010101111101101', b: '110101110101110', c: '011100100100011', d: '011101101101011',
    e: '010101111100011', f: '011100110100100', g: '011101011001110', h: '101101110101101',
    i: '111010010010111', j: '001001001101011', k: '101101110101101', l: '110010010010111',
    m: '101111111101101', n: '110101101101101', o: '010101101101010', p: '110101110100100',
    q: '011101011001001', r: '101110100100100', s: '011100010001110', t: '111010010010011',
    u: '101101101101111', v: '101101101101010', w: '101101111111101', x: '101101010101101',
    y: '101101010001110', z: '111001010100111',
    '0': '111101101101111', '1': '010110010010111', '2': '111001111100111', '3': '111001111001111',
    '4': '101101111001001', '5': '111100111001111', '6': '111100111101111', '7': '111001010010010',
    '8': '111101111101111', '9': '111101111001111',
    '(': '001010010010001', ')': '100010010010100', '[': '011010010010011', ']': '110010010010110',
    '{': '001010011010001', '}': '100010110010100', '+': '000010111010000', '-': '000000111000000',
    '*': '000101010101000', '/': '001001010100100', '=': '000111000111000', '<': '001010100010001',
    '>': '100010001010100', '.': '000000000000010', ',': '000000000010100', ';': '000010000010100',
    ':': '000010000010000', '!': '010010010000010', '_': '000000000000111', '#': '101111101111101',
    ' ': '000000000000000', "'": '010010000000000', '"': '101101000000000', '%': '101001010100101',
    '&': '010101010101011', '|': '010010010010010', '^': '010101000000000', '~': '000011110000000',
  };
  const TILE_W = 28, TILE_H = 8, COLS = 8;
  const TILES = [
    'paper[]', 'fold()', 'crease', 'wrap()', 'mesh[]', 'patch()', 'skirt[]', 'pleat(',
    'bow()', 'loop()', 'knot()', 'ribbon', 'tail[]', 'ribbon', 't+=0.1', 'leaf()',
    'vein[]', 'green', 'leaf[]', 'stem()', 'chloro', 'bloom()', 'ray[]', 'aster()',
    'petal[]', 'for(i=0', 'sin(a)', 'cos(a)', 'crimson', '10101', '01010', '11101',
    '00110', 'floret', '10110', '01101', 'rose()', 'curl()', 'spiral', 'twist(',
    'r+=0.05', 'rose[]', 'fly()', 'wing()', 'flap()', 'blue[]', 'morpho', 'iris()',
    'flutter', 'i++', 'r*0.9', 'p+=du', 'sat in', 'cream', 'x++;', 'creep',
    'frost(', 'sugar()', 'cake[]', 'candle', 'wish()', 'happy', 'birth', 'day!',
    'level', 'party', 'magic', 'spark', 'blow()', 'pop()', '20', 'choco',
    'berry', 'vanilla', 'flame()', 'yay!!', 'hbd', 'xoxo', 'icing', 'layer',
  ];
  window.ATLAS = {
    tiles: TILES,
    tile(name) { const id = TILES.indexOf(name); return id < 0 ? 0 : id; },
    build: buildAtlas,
  };
  // short words (<=3 chars) are repeated so the cell reads as a stream, as in the reference
  function tileText(w) {
    let s = w;
    if (w.length <= 4) { s = (w + ' ' + w + ' ' + w + ' ' + w).slice(0, 7); }
    return s.PAD || s;
  }
  function buildAtlas() {
    const rows = Math.ceil(TILES.length / COLS);
    const c = document.createElement('canvas'); c.width = COLS * TILE_W; c.height = rows * TILE_H;
    const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#fff';
    TILES.forEach((word, idx) => {
      const txt = tileText(word);
      const ox = (idx % COLS) * TILE_W, oy = Math.floor(idx / COLS) * TILE_H + 1;
      for (let k = 0; k < txt.length && k < 7; k++) {
        const gl = F[txt[k]] || F[' '];
        for (let r = 0; r < 5; r++) for (let q = 0; q < 3; q++) {
          if (gl[r * 3 + q] === '1') g.fillRect(ox + 1 + k * 4 + q, oy + r, 1, 1);
        }
      }
    });
    return { canvas: c, cols: COLS, rows, tileW: TILE_W, tileH: TILE_H, words: TILES };
  }
})();
