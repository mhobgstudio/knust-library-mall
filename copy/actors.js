// People and vehicles
const PARTS = {}, rigs = [];
const SKIN = [0x5a3a28, 0x6b4630, 0x4a2f20, 0x7a5138, 0x3d261a];

/* ---------- vehicles: side profile extruded, then coloured by vertex ---------- */
const CARS = {
  sedan: { L: 4.4, W: 1.78, wb: 2.6, wr: .33, max: 27, acc: 8, body: [[-2.2, .35], [-2.2, .86], [-1.95, .98], [-1.45, 1.0], [1.05, .98], [2.0, .82], [2.2, .66], [2.2, .35]], cab: [[-1.6, .98], [-1.05, 1.45], [.2, 1.47], [1.1, .96]], name: 'saloon car' },
  suv: { L: 4.6, W: 1.9, wb: 2.75, wr: .38, max: 25, acc: 7.5, body: [[-2.3, .42], [-2.3, 1.08], [-2.15, 1.14], [1.05, 1.14], [2.1, 1.02], [2.3, .8], [2.3, .42]], cab: [[-2.2, 1.12], [-1.95, 1.72], [.3, 1.74], [1.15, 1.12]], name: 'SUV' },
  bus: { L: 7, W: 2.15, wb: 4.2, wr: .42, max: 19, acc: 5, body: [[-3.5, .42], [-3.5, 1.35], [2.95, 1.35], [3.45, 1.15], [3.5, .42]], cab: [[-3.45, 1.3], [-3.4, 2.05], [2.35, 2.05], [2.98, 1.3]], roof: [[-3.45, 2.0], [-3.38, 2.45], [2.05, 2.45], [2.42, 2.0]], name: 'campus shuttle' }
};
let carGeo = {}; const glassMat = new THREE.MeshStandardMaterial({ color: 0x1c262c, roughness: .08, metalness: .6 });
const wheelMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .7 });
function paintGeo(g, c) { g = g.index ? g.toNonIndexed() : g; const n = g.attributes.position.count, a = new Float32Array(n * 3), k = new THREE.Color(c); for (let i = 0; i < n; i++) a.set([k.r, k.g, k.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; }
function joinC(list) { const o = mergeRaw(list); let n = 0; for (const g of list) n += g.attributes.color.array.length; const A = new Float32Array(n); let i = 0; for (const g of list) { A.set(g.attributes.color.array, i); i += g.attributes.color.array.length; } o.setAttribute('color', new THREE.BufferAttribute(A, 3)); return o; }
function profile(p, w, b = .07) { const s = new THREE.Shape(); p.forEach((q, i) => i ? s.lineTo(q[0], q[1]) : s.moveTo(q[0], q[1])); const g = new THREE.ExtrudeGeometry(s, { depth: w - b * 2, bevelEnabled: true, bevelThickness: b, bevelSize: b * .6, bevelSegments: 2 }); g.translate(0, 0, -w / 2 + b); g.rotateY(-Math.PI / 2); return g; } // +x of the profile becomes +z (forward)
function makeCar(type, color, trim) {
  const t = CARS[type], id = type + color + trim;
  if (!carGeo[id]) {
    const bx = (w, h, d, x, y, z, c) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return paintGeo(g, c); }, L = t.L / 2, W = t.W / 2, l = [paintGeo(profile(t.body, t.W), color)];
    const ry = type === 'bus' ? 2.42 : type === 'suv' ? 1.72 : 1.45, by = type === 'suv' ? .75 : .62;
    if (t.roof) l.push(paintGeo(profile(t.roof, t.W - .06), color)); else l.push(bx(t.W - .42, .05, 1.3, 0, ry + .03, -.45, color));
    if (type === 'bus') for (let z = -3.2; z < 2.4; z += 1.1) for (const s of [-1, 1]) l.push(bx(.06, .8, .1, s * (W - .02), 1.68, z, color)); else for (const s of [-1, 1]) for (const z of [-.5, .28]) l.push(bx(.05, .48, .07, s * (W - .1), ry - .24, z - (z > 0 ? 0 : .1), color));
    for (const s of [-1, 1]) { l.push(bx(.36, .15, .06, s * (W - .32), by + .02, L + .03, 0xfdf6dc), bx(.3, .15, .06, s * (W - .27), by + .12, -L - .03, 0xb3161c), bx(.2, .12, .1, s * (W + .09), ry - .42, type === 'bus' ? 2.7 : .75, trim)); if (type !== 'bus') l.push(bx(.02, .03, .16, s * (W + .005), .84, -.55, 0xd6d6d6), bx(.02, .03, .16, s * (W + .005), .84, .35, 0xd6d6d6)); }
    l.push(bx(t.W - .5, .16, .05, 0, by - .16, L + .045, 0x16181b), bx(.52, .12, .03, 0, .46, L + .075, 0xf2efe2), bx(.52, .12, .03, 0, .5, -L - .05, 0xf2d21a), bx(t.W - .1, .12, t.L - .1, 0, .34, 0, 0x1a1b1e));
    if (trim !== 0x1a1b1e) { if (type === 'bus') for (const s of [-1, 1]) l.push(bx(.03, .2, t.L - .3, s * (W + .012), .95, 0, trim), bx(.03, .08, t.L - .3, s * (W + .012), .74, 0, 0xf3c11b)); else { for (const s of [-1, 1]) for (const z of [-1, 1]) l.push(bx(.05, .5, 1, s * (W + .005), .66, z * t.wb / 2, trim)); l.push(bx(.5, .16, .2, 0, ry + .13, -.4, 0xf6d64a)); } }
    for (const s of [-1, 1]) for (const z of [-1, 1]) { const g = new THREE.CylinderGeometry(t.wr + .06, t.wr + .06, .1, 18); g.rotateZ(Math.PI / 2); g.translate(s * (W - .035), t.wr, z * t.wb / 2); l.push(paintGeo(g, 0x141517)); }
    carGeo[id] = { b: joinC(l), g: profile(t.cab, t.W - .2, .1) };
  }
  if (!carGeo['w' + type]) { const w = new THREE.CylinderGeometry(t.wr, t.wr, .22, 18), h = new THREE.CylinderGeometry(t.wr * .6, t.wr * .6, .235, 7); w.rotateZ(Math.PI / 2); h.rotateZ(Math.PI / 2); carGeo['w' + type] = joinC([paintGeo(w, 0x17181a), paintGeo(h, 0xb8bcc0)]); }
  const G0 = new THREE.Group(), B = new THREE.Mesh(carGeo[id].b, makeCar.mat ||= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .28, metalness: .25 })), Q = new THREE.Mesh(carGeo[id].g, glassMat); B.castShadow = true; G0.add(B, Q); const wh = [];
  for (const z of [1, -1]) for (const s of [1, -1]) { const p = new THREE.Group(), m = new THREE.Mesh(carGeo['w' + type], wheelMat); p.position.set(s * (t.W / 2 - .12), t.wr, z * t.wb / 2); p.add(m); G0.add(p); wh.push(p); }
  return { g: G0, t, type, wh, x: 0, z: 0, yaw: 0, v: 0, st: 0, roll: 0, name: t.name };
}
