/* ---------- building details, set out on one face at a time ----------
   faceOf(S, w, d, 'f') gives a face of the block S. On a face: u runs left to right as you look at it from outside (0 = middle),
   v is the height above the ground, and `out` is how far a part stands off the wall. Sides: f front, b back, r right end, l left end
   (right and left as seen by somebody looking at the front). All sizes are metres. */
function flat3(key, color, o = {}) { if (!M[key]) M[key] = { mat: new THREE.MeshStandardMaterial({ color, roughness: .82, ...o }), tile: null }; return key; }
function faceOf(S, w, d, side = 'f') {
  const t = { f: 0, r: Math.PI / 2, b: Math.PI, l: -Math.PI / 2 }[side], W = side === 'f' || side === 'b' ? w : d, D = (side === 'f' || side === 'b' ? d : w) / 2, c = Math.cos(t), s = Math.sin(t);
  const at = (u, o) => [u * c + (D + o) * s, -u * s + (D + o) * c];
  const F = {
    W, side,
    // a box on the wall: middle u, foot at v, width, height, how deep it is, and the gap between it and the wall
    box(key, u, v, a, h, depth = .1, out = 0, solid = false) { const [x, z] = at(u, out + depth / 2); S.box(key, a, h, depth, x, v, z, t, solid); return F; },
    // a window: middle u, sill at v. cols/rows of panes, optional louvres, burglar bars, sill, hood
    window(o) {
      const { u, v, w: a, h, cols = 2, rows = 1, frame = 'white', glass = flat3('ptGlass', 0x2b3a44, { roughness: .18, metalness: .35 }), bar = .06, louvre = 0, bars = 0, sill = 0, hood = 0, sillKey = 'cream' } = o;
      F.box(glass, u, v, a, h, .03, .01);
      for (const e of [0, 1]) { F.box(frame, u, v + e * (h - bar), a, bar, .09, .01); F.box(frame, u + (e - .5) * (a - bar), v, bar, h, .09, .01); }
      for (let i = 1; i < cols; i++) F.box(frame, u - a / 2 + a * i / cols, v, bar * .8, h, .07, .01);
      for (let i = 1; i < rows; i++) F.box(frame, u, v + h * i / rows - bar * .4, a, bar * .8, .07, .01);
      for (let i = 1; i < louvre; i++) F.box(frame, u, v + h * i / louvre, a - bar, .018, .05, .01);
      for (let i = 1; i < bars; i++) F.box(flat3('ptIron', 0x2a2a2a), u - a / 2 + a * i / bars, v, .022, h, .022, .1);
      if (sill) F.box(sillKey, u, v - .1, a + .2, .1, sill); if (hood) F.box(sillKey, u, v + h + .05, a + .3, .1, hood); return F;
    },
    // the same part repeated: list of middles for n bays between a and b
    bays(n, a = -W / 2, b = W / 2) { return Array.from({ length: n }, (_, i) => a + (b - a) * (i + .5) / n); },
    windows(us, vs, o) { for (const v of vs) for (const u of us) F.window({ ...o, u, v }); return F; },
    column(key, u, v, a, h, out = .3, solid = true) { return F.box(key, u, v, a, h, a, out, solid); },
    band(key, v, h, depth = .12, a = W, u = 0) { return F.box(key, u, v, a, h, depth); },
    balcony(u, v, a, depth, o = {}) { F.box(o.slab || 'cream', u, v - .2, a, .2, depth); const r = o.rail || flat3('ptIron', 0x2a2a2a), H = o.h || 1; if (o.wall) { F.box(o.wall, u, v, a, H, .12, depth - .12); return F; } F.box(r, u, v + H - .05, a, .05, .05, depth - .06); const n = Math.max(2, Math.round(a / (o.gap || .14))); for (let i = 0; i <= n; i++) F.box(r, u - a / 2 + .02 + (a - .04) * i / n, v, .02, H, .02, depth - .05); return F; },
    ac(u, v) { F.box(flat3('ptAc', 0xe4e4de), u, v, .85, .6, .32, .06); F.box(flat3('ptAcD', 0x4a4d4d), u - .12, v + .07, .46, .46, .01, .385); return F; },
    pipe(u, v, h, key = 'white') { return F.box(key, u, v, .11, h, .11, .02); },
    sign(text, bg, ink, u, v, a, h, out = .14) { const [x, z] = at(u, out); S.sign(text, bg, ink, a, h, x, v + h / 2, z, t); return F; },
    // steps going up to the door: n treads of `go` metres, each `rise` high, the top one against the wall
    steps(key, u, a, n, rise = .16, go = .3, landing = 1.2) { for (let i = 0; i < n; i++) F.box(key, u, 0, a, rise * (n - i), landing + go * i); return F; }
  };
  return F;
}
