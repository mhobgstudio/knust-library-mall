// Every painted (non-photo) surface in the game is drawn here on small canvases.
// M[key] = {mat, tile:[metres wide, metres high]} - boxes repeat a texture by those metres.
const M = {};
let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const rr = (a, b) => a + rnd() * (b - a);
const pick = a => a[Math.floor(rnd() * a.length)];

function canvas(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h); return c;
}
function tex(c, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function speckle(g, w, h, n, cols, a = .3, s = 2) {
  for (let i = 0; i < n; i++) { g.globalAlpha = rnd() * a; g.fillStyle = pick(cols); g.fillRect(rnd() * w, rnd() * h, rr(1, s), rr(1, s)); }
  g.globalAlpha = 1;
}
function solid(key, color, o = {}) { M[key] = { mat: new THREE.MeshStandardMaterial({ color, roughness: .85, ...o }), tile: [4, 4] }; }
function painted(key, tile, w, h, draw, o = {}) {
  M[key] = { mat: new THREE.MeshStandardMaterial({ map: tex(canvas(w, h, draw)), roughness: .92, ...o }), tile };
}

// A facade bay: one tile = `bays` windows wide, 2 floors high. Lit windows go in the emissive map.
const facades = [];
function facade(key, o) {
  const W = 512, H = 512, n = o.bays || 4, bw = W / n, fh = H / 2;
  const wins = [];
  const map = canvas(W, H, g => {
    g.fillStyle = o.wall; g.fillRect(0, 0, W, H); speckle(g, W, H, 2500, ['#000', '#fff'], .05, 5);
    for (let f = 0; f < 2; f++) for (let b = 0; b < n; b++) {
      const x = b * bw, y = f * fh;
      const wx = x + bw * .14, ww = bw * .72, wy = y + fh * (o.balcony ? .1 : .2), wh = fh * (o.balcony ? .58 : .46);
      g.fillStyle = o.deep || '#2b3338'; g.fillRect(wx, wy, ww, wh);
      g.fillStyle = o.glass || '#50636b';
      if (o.door) {
        g.fillRect(wx + ww * .48, wy + 6, ww * .46, wh * .5);
        g.fillStyle = o.door; g.fillRect(wx + ww * .06, wy + 6, ww * .34, wh - 6);
        wins.push([wx + ww * .48, wy + 6, ww * .46, wh * .5]);
      } else {
        for (let k = 0; k < 2; k++) g.fillRect(wx + 5 + k * ww / 2, wy + 5, ww / 2 - 9, wh - 10);
        // louvre blades, the look of almost every window on campus
        g.strokeStyle = 'rgba(230,238,240,.35)'; g.lineWidth = 2;
        for (let l = wy + 12; l < wy + wh - 6; l += 11) { g.beginPath(); g.moveTo(wx + 5, l); g.lineTo(wx + ww - 5, l); g.stroke(); }
        wins.push([wx + 5, wy + 5, ww - 10, wh - 10]);
      }
      const sh = g.createLinearGradient(0, wy, 0, wy + wh * .4);
      sh.addColorStop(0, 'rgba(0,0,0,.5)'); sh.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = sh; g.fillRect(wx, wy, ww, wh * .4);
      if (o.panel) { g.fillStyle = o.panel; g.fillRect(wx, wy + wh + 6, ww, fh * .17); }
      if (o.ac && rnd() < .4) { g.fillStyle = '#e9e9e4'; g.fillRect(wx + 8, wy + wh + 8, bw * .28, fh * .11); g.fillStyle = '#9a9a95'; g.beginPath(); g.arc(wx + 8 + bw * .1, wy + wh + 8 + fh * .055, fh * .04, 0, 7); g.fill(); }
    }
    if (o.fin) for (let b = 0; b <= n * (o.fins || 1); b++) {
      const x = b * bw / (o.fins || 1);
      g.fillStyle = o.fin; g.fillRect(x - 7, 0, 14, H); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x + 7, 0, 5, H);
    }
    if (o.slab) for (let f = 0; f < 2; f++) { g.fillStyle = o.slab; g.fillRect(0, f * fh, W, fh * .075); g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(0, f * fh + fh * .075, W, 5); }
    if (o.balcony) for (let f = 0; f < 2; f++) { g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, f * fh, W, fh * .1); }
  });
  const em = canvas(W, H, g => { g.fillStyle = '#000'; g.fillRect(0, 0, W, H); for (const w of wins) if (rnd() < .6) { g.fillStyle = pick(['#ffd58a', '#ffe9bd', '#e8f2ff']); g.fillRect(...w); } });
  const mat = new THREE.MeshStandardMaterial({ map: tex(map), emissiveMap: tex(em), emissive: 0xffffff, emissiveIntensity: 0, roughness: .8 });
  facades.push(mat); M[key] = { mat, tile: [n * (o.bay || 3), 6.4], fit: true };
}

function makeMaterials(photo) {
  painted('grass', [9, 9], 512, 512, (g, w, h) => {
    g.fillStyle = '#60803a'; g.fillRect(0, 0, w, h);
    speckle(g, w, h, 16000, ['#466526', '#768f45', '#8a9a55', '#38531f', '#978c55'], .55, 4);
  });
  painted('lawn', [10, 10], 512, 512, (g, w, h) => {
    g.fillStyle = '#5f8534'; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,255,170,.05)'; g.fillRect(0, 0, w / 2, h);
    speckle(g, w, h, 15000, ['#4d7428', '#7fa446', '#446823', '#93ad56'], .5, 3);
  });
  painted('asphalt', [8, 8], 512, 512, (g, w, h) => {
    g.fillStyle = '#6d6862'; g.fillRect(0, 0, w, h); speckle(g, w, h, 16000, ['#4c4844', '#8d867d', '#a0988c', '#3a3734'], .5, 3);
    speckle(g, w, h, 14, ['#a08064'], .12, 150);
  });
  painted('paver', [1.7, 1.7], 512, 512, (g, w, h) => {
    g.fillStyle = '#6f6255'; g.fillRect(0, 0, w, h);
    const c = ['#a8927b', '#9b8570', '#b29d87', '#8f7b68', '#a48b75'], u = 64;
    for (let y = -2; y < 10; y++) for (let x = -2; x < 10; x++) { // herringbone, as on the hall forecourts
      const k = ((x - y) % 4 + 4) % 4; g.fillStyle = pick(c);
      if (k === 0) g.fillRect(x * u + 2, y * u + 2, u * 2 - 4, u - 4); else if (k === 2) g.fillRect(x * u + 2, y * u + 2 - u, u - 4, u * 2 - 4);
    }
    speckle(g, w, h, 5000, ['#5b4d40', '#d6c8b6'], .3, 3);
  });
  painted('paverGrey', [1.8, 1.8], 256, 256, (g, w, h) => {
    g.fillStyle = '#6e747b'; g.fillRect(0, 0, w, h); const c = ['#969da5', '#8a9199', '#a3a9b0'];
    for (let y = 0; y < 8; y++) for (let x = -1; x < 4; x++) { g.fillStyle = pick(c); g.fillRect(x * 64 + (y % 2) * 32 + 1, y * 32 + 1, 62, 30); }
    speckle(g, w, h, 2000, ['#4d5359', '#c6ccd2'], .3, 3);
  });
  painted('slab', [4, 4], 256, 256, (g, w, h) => { g.fillStyle = '#c9b9a2'; g.fillRect(0, 0, w, h); speckle(g, w, h, 3000, ['#8b7a64', '#efe4d2'], .3, 4); g.strokeStyle = '#8d7f6c'; g.lineWidth = 3; g.strokeRect(0, 0, 128, 128); g.strokeRect(128, 0, 128, 128); g.strokeRect(0, 128, 128, 128); g.strokeRect(128, 128, 128, 128); });
  painted('hedge', [1.6, 1.6], 256, 256, (g, w, h) => { g.fillStyle = '#2f4f1e'; g.fillRect(0, 0, w, h); for (let i = 0; i < 1500; i++) { g.save(); g.translate(rnd() * w, rnd() * h); g.rotate(rnd() * 6.28); g.fillStyle = rnd() < .035 ? '#c93a3a' : pick(['#4a7429', '#5d8a34', '#3b6122', '#6f9c42']); g.beginPath(); g.ellipse(0, 0, 9, 4, 0, 0, 7); g.fill(); g.restore(); } });
  painted('kerb', [2, 2], 64, 8, g => { g.fillStyle = '#efefe8'; g.fillRect(0, 0, 32, 8); g.fillStyle = '#23242a'; g.fillRect(32, 0, 32, 8); });
  painted('concrete', [6, 6], 256, 256, (g, w, h) => { g.fillStyle = '#e3c997'; g.fillRect(0, 0, w, h); speckle(g, w, h, 5000, ['#a98f62', '#f6e6c4'], .2, 4); });
  painted('corrug', [2, 2], 128, 16, g => { for (let i = 0; i < 128; i++) { const v = 200 + 45 * Math.sin(i / 128 * Math.PI * 16); g.fillStyle = `rgb(${v},${v},${v - 4})`; g.fillRect(i, 0, 1, 16); } });
  painted('breeze', [2, 2], 256, 256, (g, w, h) => { // pierced screen blocks
    g.fillStyle = '#ebe5d6'; g.fillRect(0, 0, w, h); g.fillStyle = '#3c3a35';
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { const X = x * 64 + 10, Y = y * 64 + 10; (x + y) % 2 ? (g.fillRect(X, Y + 4, 44, 14), g.fillRect(X, Y + 28, 44, 14)) : (g.fillRect(X + 4, Y, 14, 44), g.fillRect(X + 28, Y, 14, 44)); }
  });
  painted('africaRail', [3, 1.25], 256, 106, (g, w, h) => { // Africa Hall's cream balcony panels
    g.fillStyle = '#efe6d2'; g.fillRect(0, 0, w, h); g.fillStyle = '#5b4a35';
    for (let i = 0; i < 4; i++) { g.fillRect(i * 64 + 20, 24, 26, 9); g.fillRect(i * 64 + 20, 62, 26, 9); g.fillStyle = '#c9b88f'; g.fillRect(i * 64, 0, 4, h); g.fillStyle = '#5b4a35'; }
    g.fillStyle = '#d9a63a'; g.fillRect(0, 0, w, 8);
  });
  painted('wood', [2, 2], 128, 128, (g, w, h) => { for (let i = 0; i < 8; i++) { g.fillStyle = pick(['#6b3a22', '#7a452a', '#5d311c']); g.fillRect(i * 16, 0, 15, h); } });
  for (const [k, a, b] of [['rRust', 122, .86], ['rPale', 190, .87], ['rRed', 128, .5], ['rGrey', 140, 1], ['rGreyD', 84, 1]]) painted(k, [2, 2], 128, 128, (g, w, h) => { for (let i = 0; i < 128; i++) { const v = a + a * .13 * Math.sin(i / 128 * Math.PI * 20); g.fillStyle = `rgb(${v},${v * (k === 'rRed' ? .48 : /^rGrey/.test(k) ? 1 : b)},${v * (k === 'rRed' ? .42 : /^rGrey/.test(k) ? 1.02 : k === 'rPale' ? .7 : .74)})`; g.fillRect(i, 0, 1, h); } speckle(g, w, h, 900, ['#3a332a', '#d8cbb8'], .22, 9); });
  for (const [k, R, Gn, Bl] of [['rTeal', 128, 178, 166], ['rGreen', 40, 112, 92], ['rTealD', 92, 138, 134], ['rGreenD', 66, 108, 96], ['rBlue', 118, 156, 182], ['rPaleG', 186, 200, 172], ['rHarp', 150, 184, 138]]) painted(k, [2, 2], 128, 128, (g, w, h) => { for (let i = 0; i < 128; i++) { const v = 1 + .09 * Math.sin(i / 128 * Math.PI * 12); g.fillStyle = `rgb(${R * v},${Gn * v},${Bl * v})`; g.fillRect(i, 0, 1, h); } speckle(g, w, h, 500, ['#38433c', '#e8efe8'], .14, 9); }, { roughness: .6 });
  painted('roofRib', [2, 2], 64, 16, g => { for (let i = 0; i < 64; i++) { const v = 150 + 30 * Math.sin(i / 64 * Math.PI * 8); g.fillStyle = `rgb(${v},${v - 2},${v - 8})`; g.fillRect(i, 0, 1, 16); } });

  facade('fAfrica', { wall: '#e2b04a', balcony: 1, door: '#c77a2c', deep: '#5b4630', glass: '#6d7f86', bays: 4 });
  facade('fUnity', { wall: '#b9ab97', balcony: 1, door: '#7c6753', deep: '#2f2b27', glass: '#59676d', bays: 4 });
  facade('fQueens', { wall: '#eef1f2', fin: '#2f7fb5', fins: 1, panel: '#3f97cf', slab: '#ffffff', ac: 1 });
  facade('fRepublic', { wall: '#f1f3ee', fin: '#2f8a4c', fins: 1, panel: '#52b04f', slab: '#ffffff', ac: 1 });
  facade('fIndece', { wall: '#7d2630', fin: '#f1ebe2', slab: '#f1ebe2', deep: '#1d1b18', glass: '#34383c', balcony: 1, bay: 3.4 });
  facade('fUniv', { wall: '#ded3b6', fin: '#a8692c', slab: '#a8692c', deep: '#1d1b18', glass: '#37332c', balcony: 1, bay: 3.4 }); for (const [k, c] of [['kaYel', 0xe5b32c], ['kaNavy', 0x1f2c6b], ['kaCream', 0xe6dcc2], ['kaOch', 0xa8692c], ['inBeige', 0xcbb3a2], ['inBurg', 0x7d2630], ['reMint', 0xb9d5cb]]) M[k] = { mat: new THREE.MeshStandardMaterial({ color: c, roughness: .75 }), tile: null }; for (const [q, V, a, b] of [['kaVault', 118, .58, .52], ['inVault', 168, .8, .64], ['kaPink', 176, .74, .62]]) painted(q, [2, 2], 128, 128, (g, w, h) => { for (let i = 0; i < 128; i++) { const v = V + 14 * Math.sin(i / 128 * Math.PI * 16); g.fillStyle = `rgb(${v},${v * a},${v * b})`; g.fillRect(i, 0, 1, h); } speckle(g, w, h, 600, ['#3a2a26', '#b98a7c'], .18, 8); });
  facade('fAdmin', { wall: '#f3f1ea', fin: '#dd9a3f', fins: 1, slab: '#dd9a3f', ac: 1 });
  facade('fLibrary', { wall: '#d8c7a5', fin: '#e6d8ba', fins: 3, deep: '#4c4334', glass: '#5b5f58' });
  facade('fCollege', { wall: '#d3bf9d', slab: '#7c3a2c', fin: '#c4ae8a', fins: 1, glass: '#7b7f78' });
  facade('fLab', { wall: '#e8e2d2', slab: '#9a4a34', panel: '#c9bda2', ac: 1 });
  facade('fHostel', { wall: '#e9d3b0', balcony: 1, door: '#6b4a32', deep: '#453a30', bays: 4 });
  facade('fBlue', { wall: '#e8edf0', panel: '#2d6fae', fin: '#dfe6ea', fins: 1, slab: '#3b7dba', glass: '#3f5a70' });
  facade('fPink', { wall: '#c98f93', panel: '#b4777d', fin: '#d9a9aa', fins: 1, slab: '#e2bfbd' });
  facade('fIndeceT', { wall: '#a8443f', panel: '#93302f', fin: '#f1ece4', fins: 1, slab: '#f3eee6' });
  facade('fGreen', { wall: '#eef1ea', panel: '#5bb548', fin: '#ffffff', fins: 1, slab: '#ffffff' });
  facade('fUnivY', { wall: '#f0e3bd', panel: '#e3b03a', slab: '#f6f0dc', fin: '#e8c25a', fins: 1 });
  facade('fUnivG', { wall: '#d4d6d8', panel: '#9097a0', slab: '#7d848c' });
  facade('fCream', { wall: '#eee3c4', slab: '#dccfa8', panel: '#e4d6b0', ac: 1 });
  facade('fFacW', { wall: '#f0efe8', slab: '#d9d8cf', panel: '#dfe5e6', ac: 1 });
  facade('fFacY', { wall: '#eac978', slab: '#d79a35', panel: '#e0b04e', fin: '#f1ddb0', fins: 1 });
  facade('fFacO', { wall: '#f2efe6', slab: '#ffffff', panel: '#dd8a3a', fin: '#e39a4a', fins: 1 });
  facade('fClinic', { wall: '#f3f5f4', slab: '#3c8f7e', panel: '#cfe3de', ac: 1 });

  for (const [k, c, o] of [
    ['white', 0xf2efe8], ['yellow', 0xdfa53a], ['cream', 0xe9dfc6], ['sand', 0xcdb78f], ['grey', 0x8b8d90], ['dark', 0x2c2e33], ['blue', 0x2f7fb5], ['green', 0x2c7a45],
    ['red', 0xa03a45], ['brown', 0x6a3a26], ['steel', 0x9aa1a6, { metalness: .6, roughness: .4 }], ['gold', 0xe0a020, { metalness: .8, roughness: .32 }], ['unity', 0xc3b6a2], ['lampOn', 0xfff3d2, { emissive: 0xffdf9a, emissiveIntensity: 0 }],
    ['stone', 0xa58f78], ['brown2', 0x5a3a26], ['bin', 0x24477f], ['bench', 0xc9972e], ['water', 0x4aa0c4, { roughness: .08, metalness: .25 }], ['pond', 0x35564a, { roughness: .07, metalness: .1 }], ['mud', 0x6b5539], ['poolT', 0x58b4cf, { roughness: .4 }], ['line', 0xf1ede2], ['court', 0x4d86b8], ['trunk', 0x6e5a48]
    , ['seatR', 0xb5333a], ['seatY', 0xe0b62c], ['seatG', 0x2f8a4c], ['foldD', 0x6d6964, { roughness: .95 }], ['foldW', 0xeeebe2, { emissive: 0x55524c, emissiveIntensity: .35 }], ['black2', 0x202226], ['ochre2', 0xc8883a], ['unityEnd', 0xc9bba9], ['pitchB', 0x1f55b5], ['courtR', 0xb5615e], ['wallB', 0x7f8f98], ['glazeD', 0x2b3438, { roughness: .12, metalness: .5 }], ['ochre', 0xc9822b], ['bronze', 0x7a4a34, { metalness: .5, roughness: .42 }], ['fenceG', 0x2c6b46]
  ]) solid(k, c, o);
  painted('solar', [2, 1], 128, 64, g => { g.fillStyle = '#e8eaec'; g.fillRect(0, 0, 128, 64); for (let i = 0; i < 2; i++) { g.fillStyle = '#1b2436'; g.fillRect(i * 64 + 2, 2, 60, 60); g.strokeStyle = '#33425e'; g.lineWidth = 1; for (let k = 1; k < 6; k++) { g.beginPath(); g.moveTo(i * 64 + 2 + k * 10, 2); g.lineTo(i * 64 + 2 + k * 10, 62); g.moveTo(i * 64 + 2, 2 + k * 10); g.lineTo(i * 64 + 62, 2 + k * 10); g.stroke(); } } });
  facade('fCasely', { wall: '#d8ccb4', slab: '#eee6d6', panel: '#cfc2a8', ac: 1, bays: 4 });
  // Annex towers and ribbon-window blocks, drawn from the campus photos
  const ribbon2 = (key, o) => { const W = 512, H = 256; const map = canvas(W, H, g => { g.fillStyle = o.wall; g.fillRect(0, 0, W, H); const y = H * .12, h = H * (o.wh || .5); g.fillStyle = o.deep || '#23282b'; g.fillRect(0, y, W, h); for (let i = 0; i < (o.n || 8); i++) { const w = W / (o.n || 8), x = i * w; if (o.door && i % 4 === 1) { g.fillStyle = o.door; g.fillRect(x + 8, y + 6, w - 16, H * .72); continue; } g.fillStyle = o.glass || '#4d5d62'; g.fillRect(x + 6, y + 8, w - 12, h - 14); g.strokeStyle = 'rgba(225,235,235,.32)'; g.lineWidth = 2; for (let l = y + 16; l < y + h - 8; l += 9) { g.beginPath(); g.moveTo(x + 6, l); g.lineTo(x + w - 6, l); g.stroke(); } g.fillStyle = o.frame || '#e6e2d8'; g.fillRect(x - 3, y, 6, h); if (o.ac && rnd() < .3) { g.fillStyle = '#ecebe6'; g.fillRect(x + 12, y + h - 30, w * .55, 26); g.fillStyle = '#8f908c'; g.beginPath(); g.arc(x + 12 + w * .2, y + h - 17, 9, 0, 7); g.fill(); } } g.fillStyle = 'rgba(0,0,0,.38)'; g.fillRect(0, y, W, 14); if (o.band) { g.fillStyle = o.band; g.fillRect(0, y + h, W, H * .2); } if (o.cols) for (let i = 0; i <= o.cols; i++) { g.fillStyle = o.wall; g.fillRect(i * W / o.cols - 13, 0, 26, H); g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(i * W / o.cols + 13, y, 6, h); } speckle(g, W, H, 1600, ['#000', '#fff'], .05, 4); const s = g.createLinearGradient(0, H * .7, 0, H); s.addColorStop(0, 'rgba(60,50,35,0)'); s.addColorStop(1, 'rgba(60,50,35,.16)'); g.fillStyle = s; g.fillRect(0, 0, W, H); }); const em = canvas(W, H, g => { g.fillStyle = '#000'; g.fillRect(0, 0, W, H); for (let i = 0; i < 8; i++) if (rnd() < .55) { g.fillStyle = '#ffe3a8'; g.fillRect(i * 64 + 6, H * .15, 52, H * .4); } }); const mat = new THREE.MeshStandardMaterial({ map: tex(map), emissiveMap: tex(em), emissive: 0xffffff, emissiveIntensity: 0, roughness: .85 }); facades.push(mat); M[key] = { mat, tile: [o.w || 11, 3.2], own: [o.w || 11, 3.2] }; };
  const rail2 = (key, col, hole, o = {}) => { painted(key, [3.6, o.h || 1.3], 256, 96, (g, W, H) => { g.fillStyle = col; g.fillRect(0, 0, W, H); if (hole) for (let i = 0; i < 2; i++) for (let k = 0; k < 2; k++) for (let j = 0; j < 2; j++) { const x = 40 + i * 128 + k * 22, y = 28 + j * 22; g.fillStyle = '#1d3340'; g.fillRect(x, y, 14, 14); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(x, y + 14, 14, 2); } if (o.line) { g.fillStyle = o.line; g.fillRect(0, 0, W, 12); g.fillRect(0, H - 12, W, 12); } g.fillStyle = 'rgba(0,0,0,.16)'; g.fillRect(0, H - 7, W, 7); g.fillStyle = 'rgba(255,255,255,.2)'; g.fillRect(0, 0, W, 5); speckle(g, W, H, 500, ['#000', '#fff'], .06, 3); }); };
  ribbon2('fQAnnex', { wall: '#3aa3dc', deep: '#38352f', door: '#c9a63e', frame: '#2b8fc9', n: 8 }); rail2('qRail', '#36a9e6', 1); ribbon2('fIAnnex', { wall: '#a1453f', deep: '#2e2422', door: '#7c3a30', frame: '#8f3a36' }); rail2('iRail', '#a8483f', 0, { line: '#f1ece4' }); ribbon2('fKAnnex', { wall: '#efe3bf', deep: '#3a3328', door: '#8a5a2c', frame: '#e0a630' }); rail2('kRail', '#e6ae35', 0, { line: '#f4ead0' }); ribbon2('fRAnnex', { wall: '#e9ede4', deep: '#2d332c', door: '#5d7a4a', frame: '#4fa348' }); rail2('rRail', '#55ad4a', 0, { line: '#f3f5ee' });
  ribbon2('fCas2', { wall: '#ddd2bb', deep: '#26292a', glass: '#454f52', frame: '#c9bea6', n: 6, ac: 1, wh: .46, cols: 2, w: 9 }); solid('taupe', 0xa89684); solid('casely', 0xddd2bb); solid('clinicG', 0x3f8f52); solid('skyb', 0x5fa9d6);
  painted('fHosp', [9, 3.2], 512, 192, (g, W, H) => { g.fillStyle = '#efece3'; g.fillRect(0, 0, W, H); g.fillStyle = '#3f8f52'; g.fillRect(0, H * .74, W, H * .26); for (let i = 0; i < 3; i++) { const x = 40 + i * 165; g.fillStyle = '#dcd8cc'; g.fillRect(x - 8, 34, 116, 78); g.fillStyle = '#2f3b40'; g.fillRect(x, 42, 100, 62); g.fillStyle = '#7f959c'; for (let k = 0; k < 3; k++) g.fillRect(x + 4 + k * 32, 46, 28, 54); if (i === 1) { g.fillStyle = '#f2f1ec'; g.fillRect(x + 108, 84, 38, 26); g.fillStyle = '#85878a'; g.beginPath(); g.arc(x + 122, 97, 9, 0, 7); g.fill(); } } g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(0, 0, W, 12); speckle(g, W, H, 900, ['#000', '#fff'], .05, 3); });
  painted('fOsei', [8, 3.2], 512, 205, (g, W, H) => { g.fillStyle = '#eceae2'; g.fillRect(0, 0, W, H); g.fillStyle = '#5fa9d6'; g.fillRect(0, 0, W * .38, H); for (const x of [40, 290, 410]) { g.fillStyle = '#dfe3e3'; g.fillRect(x - 6, 44, 92, 92); g.fillStyle = '#43565e'; g.fillRect(x, 50, 80, 80); g.fillStyle = '#90a7ae'; g.fillRect(x + 4, 54, 34, 72); g.fillRect(x + 42, 54, 34, 72); } g.fillStyle = '#f1f0ea'; g.fillRect(180, 110, 44, 34); g.fillStyle = '#7f8285'; g.beginPath(); g.arc(196, 127, 11, 0, 7); g.fill(); speckle(g, W, H, 900, ['#000', '#fff'], .05, 3); });
  M.fHosp.own = M.fHosp.tile; M.fOsei.own = M.fOsei.tile;
  facade('fUnityD', { wall: '#e9e5da', slab: '#d8d2c2', panel: '#c9c4b6', fin: '#f4f1ea', fins: 3 });
  painted('meshG', [1, 1], 64, 64, g => { g.clearRect(0, 0, 64, 64); g.strokeStyle = '#2f7a4f'; g.lineWidth = 2; for (let i = 0; i <= 64; i += 8) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 64); g.stroke(); } g.lineWidth = 3; for (const y of [2, 32, 62]) { g.beginPath(); g.moveTo(0, y); g.lineTo(64, y); g.stroke(); } }); M.meshG.mat.alphaTest = .3; M.meshG.mat.side = 2;

  // Inside surfaces glow very slightly so rooms are never pitch dark
  const inside = (k, tile, w, h, draw, g = .3) => { painted(k, tile, w, h, draw); const m = M[k].mat; m.emissiveMap = m.map; m.emissive.set(0xffffff); m.emissiveIntensity = g; }, plain = (k, c, g = .22) => { solid(k, c, { emissive: c, emissiveIntensity: g }); };
  tourMaterials(inside, plain);
  inside('inWin', [3, 3.2], 256, 256, (g, w, h) => { g.fillStyle = '#ece6d6'; g.fillRect(0, 0, w, h); g.fillStyle = '#d8cfb8'; g.fillRect(0, h * .72, w, h * .28); const s = g.createLinearGradient(0, h * .16, 0, h * .62); s.addColorStop(0, '#cfe6f5'); s.addColorStop(.6, '#e6f1ea'); s.addColorStop(1, '#8fae6a'); g.fillStyle = '#6b5a45'; g.fillRect(w * .16, h * .13, w * .68, h * .5); g.fillStyle = s; for (const x of [.19, .515]) g.fillRect(w * x, h * .16, w * .295, h * .44); g.strokeStyle = 'rgba(90,100,105,.55)'; g.lineWidth = 2; for (let y = h * .18; y < h * .6; y += 9) { g.beginPath(); g.moveTo(w * .19, y); g.lineTo(w * .81, y); g.stroke(); } }, .42);
  // speckled grey-beige terrazzo cast in large panels with thin dark joints, and pale tiles upstairs, both as in the visitor photos of the teaching blocks
  inside('terrazzo', [3.2, 3.2], 512, 512, (g, w, h) => { g.fillStyle = '#a99f8e'; g.fillRect(0, 0, w, h); speckle(g, w, h, 9000, ['#cdc4b2', '#e0d8c7', '#7d7466', '#645d52', '#938977'], .55, 3); speckle(g, w, h, 60, ['#8f8675', '#bdb3a0'], .1, 60); g.strokeStyle = 'rgba(58,52,45,.75)'; g.lineWidth = 2; g.strokeRect(0, 0, w, h); g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(w / 2, h); g.stroke(); }, .14); M.terrazzo.mat.roughness = .45;
  inside('floorSlab', [2.4, 2.4], 512, 512, (g, w, h) => { const q = w / 4; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.fillStyle = ['#cfc9bb', '#cac4b5', '#d3cdbf'][(i * 3 + j * 5) % 3]; g.fillRect(i * q, j * q, q, q); } speckle(g, w, h, 1500, ['#bdb6a6', '#ddd8cc'], .25, 5); g.strokeStyle = 'rgba(120,112,98,.8)'; g.lineWidth = 2; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * q, 0); g.lineTo(i * q, h); g.moveTo(0, i * q); g.lineTo(w, i * q); g.stroke(); } }, .16); M.floorSlab.mat.roughness = .4;
  inside('tileBrown', [2.4, 2.4], 256, 256, (g, w, h) => { for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { g.fillStyle = pick(['#7d5a45', '#86624c', '#76533f', '#8a6852']); g.fillRect(x * 64, y * 64, 63, 63); } }, .14);
  inside('woodFloor', [4, 2], 512, 128, (g, w, h) => { for (let y = 0; y < 8; y++) { let x = -rnd() * 120; while (x < w) { const l = rr(90, 190); g.fillStyle = pick(['#8a7150', '#7c6547', '#977d5a', '#836b4c']); g.fillRect(x, y * 16, l - 1, 15); x += l; } } }, .16);
  inside('woodCeil', [3, 3], 256, 256, (g, w, h) => { for (let i = 0; i < 16; i++) { g.fillStyle = pick(['#a4552a', '#8f4720', '#b56432', '#7d3d1b']); g.fillRect(0, i * 16, w, 15); } }, .3);
  inside('woodPanel', [2, 4], 256, 64, (g, w, h) => { for (let i = 0; i < 16; i++) { g.fillStyle = pick(['#5e2f1f', '#6c3825', '#542a1c']); g.fillRect(i * 16, 0, 12, h); g.fillStyle = '#2a140d'; g.fillRect(i * 16 + 12, 0, 4, h); } }, .16);
  inside('slats', [2, 3], 256, 64, (g, w, h) => { g.fillStyle = '#d9cfc2'; g.fillRect(0, 0, w, h); for (let i = 0; i < 14; i++) { g.fillStyle = '#5b3526'; g.fillRect(i * 18.3, 0, 11, h); } }, .1);
  inside('slatY', [2, 3], 256, 64, (g, w, h) => { g.fillStyle = '#5a6068'; g.fillRect(0, 0, w, h); for (let i = 0; i < 10; i++) { g.fillStyle = '#e8a62c'; g.fillRect(i * 25.6, 0, 17, h); } }, .1);
  inside('grille', [2, 3], 256, 64, (g, w, h) => { g.fillStyle = '#7d3a42'; g.fillRect(0, 0, w, h); for (let i = 0; i < 16; i++) { g.fillStyle = '#f4f2ee'; g.fillRect(i * 16, 0, 7, h); } }, .1);
  inside('breezeY', [2, 2], 256, 256, (g, w, h) => { g.fillStyle = '#e6a52e'; g.fillRect(0, 0, w, h); g.fillStyle = '#4d3413'; for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) g.fillRect(x * 32 + 9, y * 32 + 5, 14, 22); }, .1);
  inside('fQueensP', [4, 4], 256, 256, (g, w, h) => { g.fillStyle = '#e9eef0'; g.fillRect(0, 0, w, h); for (let i = 0; i < 16; i++) { g.fillStyle = '#2f7fb5'; g.fillRect(i * 16 + 3, 20, 9, 160); } }, .1);
  inside('books', [2, 2.1], 256, 256, (g, w, h) => { g.fillStyle = '#4b2f1d'; g.fillRect(0, 0, w, h); for (let r = 0; r < 5; r++) { let x = 6; while (x < w - 8) { const b = rr(5, 12), t = rr(30, 42); g.fillStyle = pick(['#8c2b2b', '#2b4c7e', '#3f6b3a', '#c79a3a', '#e6dfcf', '#5a3a6e', '#2d2f35']); g.fillRect(x, r * 51 + 47 - t, b - 1, t); x += b; } } }, .2);
  plain('inWall', 0xeae4d4, .3); plain('door', 0x7a4a2c); plain('woodT', 0xa9713f); plain('steelD', 0x4a4e55); plain('stair', 0xa79b89, .2); plain('board', 0x274a3a); plain('matA', 0x3f6ea8); plain('matB', 0x9c3d3d); plain('locker1', 0x8d959c); plain('leather', 0x26282d, .1); solid('sandL', 0xe2d3b2);
  ['#ff8c1a', '#1f4fbf', '#e23aa0', '#d8e02a', '#28a838', '#1a6fd6'].forEach((c, i) => plain('lk' + i, c, .25)); solid('tube', 0xffffff, { emissive: 0xfff6e0, emissiveIntensity: 1.5 }); solid('glassP', 0xcfe3ea, { transparent: true, opacity: .28, roughness: .1 });
}

// Ground surfaces and one wall seen straight on, drawn by our own tools at true scale (no photo in them)
const SURF = { lawn: [3.03, 3.11], asphalt: [2.79, 1.81], paver: [1.46, 1.71], paverGrey: [2.01, 1.52], track: [1.62, 1.58], woodFloor: [2.38, 1.62], terrDark: [1.51, .93], terrTan: [1.01, 1.12], concWalk: [1.61, 1.9], tin: [3.4, 1.4], sand: [2.4, 2.4], admin: [5.5, 3.2] };
function varied(m, amt) { // stops a small photo from looking like wallpaper over a wide area
  m.onBeforeCompile = s => { s.fragmentShader = 'float h3(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*45758.5);}\nfloat n3(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h3(i),h3(i+vec2(1,0)),f.x),mix(h3(i+vec2(0,1)),h3(i+1.),f.x),f.y);}\n' + s.fragmentShader.replace('#include <map_fragment>', `vec4 pa=texture2D(map,vMapUv),pb=texture2D(map,vMapUv.yx*.37+.31);float k3=n3(vMapUv*.83)*.6+n3(vMapUv*.21)*.4;diffuseColor*=mix(pa,pb,${amt > .5 ? 'smoothstep(.38,.62,k3)*.85' : '0.'});diffuseColor.rgb*=mix(${(1 - .22 * amt).toFixed(2)},${(1 + .16 * amt).toFixed(2)},n3(vMapUv*.13+5.));`); };
}
// Walls and signs, drawn by our own tools at true scale; only the kic ones come from the owner's own photos. [file, metres wide, metres high, separate ground-floor wall]
const REAL = {"kicGuide": ["kicGuide", 1, 1], "kicSalah": ["kicSalah", 1, 1], "kicBand": ["kicBand", 1, 1], "kicBrick": ["kicBrick", 1, 1], "kicCarpet": ["kicCarpet", 1, 1], "kicCband": ["kicCband", 1, 1], "kicCorner": ["kicCorner", 1, 1], "kicFin": ["kicFin", 1, 1], "kicLat": ["kicLat", 1, 1], "kicMedN": ["kicMedN", 1, 1], "kicMedS": ["kicMedS", 1, 1], "kicMihA": ["kicMihA", 1, 1], "kicMihB": ["kicMihB", 1, 1], "kicMihS": ["kicMihS", 1, 1], "kicScroll": ["kicScroll", 1, 1], "kicVerse": ["kicVerse", 1, 1], "tPharm": ["tPharm", 9.5, 8.25],"tChan": ["tChan", 4.05, 6.0],"tBrunei": ["tBrunei", 12.21, 13.5],"tScience": ["tScience", 10.05, 6.8],"tPetro": ["tPetro", 10.53, 7.2],"tArt": ["tArt", 7.0, 7.2], "fUnity": ["unity", 10.12, 25.6, "unityBase"], "unityRail": ["unityRail", 10.12, 1.9], "unityBase": ["unityBase", 9.08, 3.2], "unityGrey": ["unityGrey", 3, 10.7], "fAfrica": ["africa", 26.28, 25.6, "africaBase"], "africaRail": ["africaRail", 13.14, 1.3], "africaBase": ["africaBase", 3.94, 3.2], "mustard": ["mustard", 4, 14], "fLibrary": ["library", 54, 19.2], "fReading": ["reading", 66, 9.6], "greatN": ["greatN", 88, 8.1], "fAdmin": ["adminF", 14.8, 13.4], "fRepublic": ["repW", 6.6, 6.4], "fQueens": ["queW", 10, 6.4], "indScreen": ["indScreen", 13.2, 3.4], "queScreen": ["queScreen", 14.7, 3.4], "uniScreen": ["uniScreen", 4.2, 3.4], "signInd": ["signInd", 1, 1], "signQue": ["signQue", 1, 1], "signUni": ["signUni", 1, 1], "signRep": ["signRep", 1, 1], "repScreen": ["repScreen", 8, 5.1], "repFront": ["repFront", 12.3, 6.4], "fUnivG": ["kitchen", 30, 6.6]};
function applyReal(ph) {
  for (const [k, [f, w, h, base]] of Object.entries(REAL)) { const t = ph['r_' + f]; if (!t) continue; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const m = new THREE.MeshStandardMaterial({ map: t, bumpMap: t, bumpScale: 1.4, roughness: .92 }); m.userData.real = 1; if (w > 1) m.color.setScalar(1.45); if (f === 'unityGrey') m.color.setRGB(2.05, 2.15, 2.25); else if (f.startsWith('unity')) m.color.setRGB(1.55, 1.48, 1.36); M[k] = { mat: m, tile: [w, h], real: { w, h, base: base && ph['r_' + REAL[base]?.[0]] ? base : null } }; }
}
function applyPhotos(ph) {
  applyReal(ph);
  if (!ph.asphalt) M.forecourt = M.asphalt;
  const set = (key, file, o = {}) => { const t = ph[file]; if (!t || !M[key]) return; const m = M[key].mat; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; m.map = t; Array.isArray(o.tint) ? m.color.setRGB(...o.tint) : m.color.set(o.tint || 0xffffff); if (m.emissiveMap) m.emissiveMap = t; m.bumpMap = t; m.bumpScale = o.bump ?? 1.2; m.roughness = o.rough ?? .95; M[key].tile = SURF[file]; if (o.vary) varied(m, o.vary); m.needsUpdate = true; };
  set('lawn', 'lawn', { vary: 1, tint: [.68, .95, .5] }); M.forecourt = { mat: M.asphalt.mat.clone(), tile: [1, 1] }; set('forecourt', 'asphalt', { vary: 1, tint: [1.12, 1.24, 1.36] }); set('asphalt', 'asphalt', { vary: 1, bump: .5, tint: [.5, .72, .98] }); set('grass', 'lawn', { vary: 1, tint: [.68, .95, .5] }); set('paver', 'paver', { vary: .5, bump: 2.5, tint: [1.17, 1.04, .86] }); set('paverGrey', 'paverGrey', { vary: .5, bump: 2.5, tint: [1.5, 1.28, 1.02] }); set('slab', 'concWalk', { vary: 1, tint: [2, 1.98, 1.9] }); set('woodFloor', 'woodFloor', { rough: .5, bump: .4 }); M.terrDark = { mat: M.terrazzo.mat.clone(), tile: [1, 1] }; set('terrDark', 'terrDark', { rough: .35, bump: .2 }); set('roofRib', 'tin', { bump: 2 });
  if (ph.sand) { const im = ph.sand.image; M.concrete.mat.map = tex(canvas(512, 512, g => { const c = canvas(256, 256, q => q.drawImage(im, 0, 0, 215, 215, 0, 0, 256, 256)); for (const x of [0, 1]) for (const y of [0, 1]) { g.save(); g.translate(x ? 512 : 0, y ? 512 : 0); g.scale(x ? -1 : 1, y ? -1 : 1); g.drawImage(c, 0, 0); g.restore(); } })); M.concrete.tile = [4.8, 4.8]; M.concrete.mat.color.setRGB(.86, .95, 1.3); } // weathered grey, as in the photos
  if (ph.admin && !M.fAdmin.real) { const im = ph.admin.image, c = canvas(512, 512, g => { for (const x of [0, 1]) for (const y of [0, 1]) g.drawImage(im, 220, 191, 371, 243, x * 256, y * 256, 256, 256); }), e = canvas(512, 512, g => { g.drawImage(c, 0, 0); const d = g.getImageData(0, 0, 512, 512), p = d.data; for (let i = 0; i < p.length; i += 4) { const on = p[i] + p[i + 1] + p[i + 2] < 250 && h2x((i / 4 % 512) >> 6, i / 4 / 512 >> 7) > .4; p[i] = on ? 255 : 0; p[i + 1] = on ? 214 : 0; p[i + 2] = on ? 150 : 0; } g.putImageData(d, 0, 0); }); M.fAdmin.mat.map = tex(c); M.fAdmin.mat.emissiveMap = tex(e); }
  trackPhoto = ph.track;
}
let trackPhoto = null;
const h2x = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
function warmLight() { for (const m of Object.values(M)) if (m.mat.metalness < .3) m.mat.envMapIntensity = .35; }
function signTexture(text, bg, fg, w, h, sub) {
  const c = canvas(1024, Math.max(64, Math.round(1024 * h / w)), (g, W, H) => {
    g.fillStyle = bg; g.fillRect(0, 0, W, H); g.strokeStyle = fg; g.globalAlpha = .5; g.lineWidth = 6; g.strokeRect(12, 12, W - 24, H - 24); g.globalAlpha = 1;
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    let s = H * (sub ? .46 : .6); const f = () => g.font = `800 ${s}px Archivo, Arial, sans-serif`; f();
    while (g.measureText(text).width > W * .9 && s > 8) { s -= 2; f(); }
    g.fillText(text, W / 2, H * (sub ? .4 : .53));
    if (sub) { s = H * .2; g.font = `600 ${s}px Archivo, Arial, sans-serif`; g.fillText(sub, W / 2, H * .77, W * .92); }
  });
  const t = tex(c); return t;
}

// Leaf cards: clusters of leaves with transparent gaps
function leafTexture(cols, long) {
  return tex(canvas(256, 256, (g, w, h) => {
    for (let i = 0; i < 420; i++) {
      const a = rnd() * 6.283, r = Math.sqrt(rnd()) * 104; g.save(); g.translate(128 + Math.cos(a) * r, 128 + Math.sin(a) * r); g.rotate(rnd() * 6.283);
      g.fillStyle = pick(cols); g.beginPath(); g.ellipse(0, 0, long ? 19 : 10, long ? 4 : 5.5, 0, 0, 7); g.fill(); g.restore();
    }
  }));
}
function frondTexture() {
  return tex(canvas(256, 128, (g, w, h) => {
    g.strokeStyle = '#6f8a3a'; g.lineWidth = 5; g.beginPath(); g.moveTo(0, 64); g.lineTo(250, 64); g.stroke();
    for (let x = 6; x < 250; x += 5) { const l = 60 * Math.sin(Math.min(1, x / 60 + .3) * 1.57) * (1 - Math.pow(x / 262, 4)); g.strokeStyle = pick(['#4f7a2c', '#648f38', '#3f6824']); g.lineWidth = 4; g.beginPath(); g.moveTo(x, 64); g.lineTo(x + 20, 64 - l); g.moveTo(x, 64); g.lineTo(x + 20, 64 + l); g.stroke(); }
  }));
}
