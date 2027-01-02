/* Life on campus beside the students: people at work, classes in session, shuttles with a timetable, a guided tour with badges, and a few big days.
   lifeInit(c) gets what it needs from game.js. Sentences in LIFE.say are recorded, one voice for each person (vox.js). Names, jobs and lines are made up. */
const LIFE = {
  job: [], bus: [], cls: null, tour: null, day: null, t: 0,
  say: {
    porter: ['Good day. Sign the visitors’ book, please.', 'Lost your key again? Third time this month.', 'Quiet hours start at ten.', 'The water is back. Fill your bucket while it flows.', 'Somebody left a wet umbrella here. Is it yours?', 'Welcome home. Mind the step, I have just mopped.'],
    guard: ['Good day. Please keep to the side, cars are coming.', 'ID card, please. Thank you, go ahead.', 'Drive slowly. Students are crossing.', 'If you lose something, ask us first.', 'Everything is calm today. I like it that way.'],
    cleaner: ['Careful, the floor is wet.', 'Somebody ate groundnuts here. Somebody ate many groundnuts.', 'These leaves fall faster than I sweep.', 'Please use the bin. It is lonely.', 'Good day. The place looks good, no?'],
    lecturer: ['Good morning. Phones away, please.', 'For every action there is an equal and opposite reaction. Write it down.', 'Water boils at a lower temperature on a mountain, because the air pressure is lower.', 'Two things can move together, and one still may not cause the other. That is worth five marks.', 'If the price goes up and nothing else changes, people buy less. That is demand.', 'In a right angled triangle, the square of the longest side is the sum of the squares of the other two.', 'Any questions? No questions means there will be a quiz.', 'The assignment is due on Monday. Monday means Monday.', 'That is all for today. Read the next chapter before we meet.'],
    driver: ['Move to the back, please. There is space.', 'Hold tight, we are going.', 'No need to run. Another one is coming.', 'Good day. Sit down, please.'],
    guide: []
  },
  who: [ // id, job, 1 for a woman, name
    ['w0', 'porter', 0, 'Mr. Asante'], ['w1', 'porter', 1, 'Auntie Gifty'], ['w2', 'porter', 0, 'Mr. Yeboah'], ['w3', 'porter', 0, 'Mr. Tawiah'], ['w4', 'porter', 1, 'Auntie Comfort'], ['w5', 'porter', 0, 'Mr. Ofori'],
    ['g0', 'guard', 0, 'Sergeant Mensah'], ['g1', 'guard', 1, 'Officer Linda'], ['g2', 'guard', 0, 'Officer Baah'], ['g3', 'guard', 0, 'Officer Alhassan'],
    ['c0', 'cleaner', 1, 'Auntie Mercy'], ['c1', 'cleaner', 0, 'Uncle Kwame'], ['c2', 'cleaner', 1, 'Auntie Rose'], ['c3', 'cleaner', 0, 'Uncle Ato'],
    ['l0', 'lecturer', 0, 'Dr. Appiah'], ['l1', 'lecturer', 1, 'Dr. Nyarko'], ['l2', 'lecturer', 0, 'Professor Lartey'], ['l3', 'lecturer', 1, 'Professor Agyeman'],
    ['d0', 'driver', 0, 'Uncle Joe, driver'], ['d1', 'driver', 1, 'Sister Joyce, driver'], ['d2', 'driver', 0, 'Bra Yaw, driver'], ['d3', 'driver', 0, 'Uncle Ben, driver']],
  /* place, badge, what the guide says there */
  stops: [
    [5, 'First step', 'I am Maame Yaa, and I will show you round. This is the main entrance. Every taxi driver will ask you about it, so remember it.'],
    [50, 'Conti', 'This is Unity Hall. Everybody calls it Conti. The water is down there by the roundabout.'],
    [6, 'On parade', 'The Royal Parade Grounds. When there is a big day, people gather here, round the pavilion.'],
    [1, 'Paperwork', 'Main Administration. Fees, letters, transcripts. Come early, and bring your own pen.'],
    [3, 'Great Hall', 'The Great Hall. You come in here at matriculation, and you leave from here at graduation.'],
    [2, 'Bookworm', 'The library is named after Prempeh the Second, the king who gave land for this university. Bring your ID card, and whisper.'],
    [76, 'Lecture hunter', 'Lecture rooms, all around you. Check the room twice. The lecture may have moved.'],
    [7, 'Engineer', 'The College of Engineering. If you hear a loud noise, somebody is learning.'],
    [60, 'Sports hour', 'Paa Joe Stadium. Come in the evening, when the hall matches are on.'],
    [70, 'Peace', 'The Islamic Centre. Visitors are welcome. Shoes stay at the door. The churches are not far from here too.'],
    ['Commercial Area', 'Well fed', 'The Commercial Area. Food, printing, haircuts and phone credit. This is where your money goes.'],
    [4, 'Take care', 'The hospital. I hope you will not need it. Now you know the campus better than most. Go well, fresher!']],
  hawk: { efua: ['Waakye! Hot waakye!'], akos: ['Kenkey and fish! Come and eat!'], abena: ['Kelewele! Sweet kelewele!'], coconut: ['Fresh coconut! Cold and sweet!'], serwaa: ['Waakye is ready! Bring your own bowl!'], joe: ['Indomie, one minute, extra pepper!'] },
  lines: [['Red line', '#c8302a', ['KNUST Junction Bus Stop', 'Unity Bus Stop', 'Peace Junction Bus Stop A', 'Paa Joe Bus Stop', 'SRC Bus Stop', 'CCB Bus Stop', 'KNUST Stairs Bus Stop']], ['Yellow line', '#f2b705', ['Central Bus Stop', 'Peace Junction Bus Stop B', 'Unity Bus Stop', 'Indece Bus Stop', 'Otumfuo Opoku Ware II Hall Bus Stop', 'Brunei Bus Stop']]],
  dean: ['Vice Chancellor, lecturers, parents and dear students, you are welcome.', 'Today you become members of this university. Work hard, be honest, and look after one another.', 'Please stand. From today you are matriculated. Congratulations!', 'Today we celebrate the people who finished what they started.', 'Graduands, please stand.', 'You came here with questions. You leave with better ones. Congratulations, graduates!', 'You may throw your caps!', 'Hall week is open! Show us your hall spirit!', 'Drummers, are you ready?']
};
const stopName = s => s.replace(/ Bus Stop/, ''), nextLine = s => 'Next stop: ' + stopName(s) + '.';
function lifeLines() { // for the recording tools: who can say what
  const o = {}; for (const [id, job, f] of LIFE.who) o[id] = [f, [...LIFE.say[job], ...(job === 'driver' ? [...new Set(LIFE.lines.flatMap(l => l[2]))].map(nextLine) : [])]];
  o.guide = [1, LIFE.stops.map(s => s[2])]; o.dean = [0, LIFE.dean]; return o;
}
if (typeof module === 'object') module.exports = { LIFE, lifeLines };

/* ---------- people at work ---------- */
function* lifeInit(c) {
  LIFE.c = c; const SK = c.SKIN, G1 = c.G, spot = (S, a, b) => { const [x, z] = S.w(a, b), o = { x, z }; c.resolve(o, .45); return o; }, look = (f, i, o) => ({ fem: !!f, sk: !!f && i % 2 === 0, hs: f ? i % 4 : 0, face: !f && i % 2, cut: i % 3, skin: SK[(i * 2 + 1) % SK.length], shoe: 0x1a1a1c, hair: i % 3 ? 0x17120f : 0x5a5856, bag: 0, hasBag: false, h: f ? .94 : 1, ...o });
  const dress1 = { porter: { shirt: 0x2f6fb0, legs: 0x2a2e36 }, guard: { shirt: 0x1f2c4a, legs: 0x151a26, shoe: 0x101010 }, cleaner: { shirt: 0xe27a2c, legs: 0x2f5a3f }, lecturer: { shirt: 0xf4f1ea, legs: 0x20242e }, driver: { shirt: 0xf2e3b0, legs: 0x3a3a3a } };
  const halls = ['queens', 'indece', 'univ', 'republic', 'unity', 'africa'], n = { porter: 0, guard: 0, cleaner: 0, lecturer: 0, driver: 0 };
  LIFE.who.forEach(([id, job, f, name], k) => {
    const i = c.HM.job + k, m = n[job]++, w = { id, job, f, name, i, h: f ? .94 : 1, ph: k, talk: 0, said: 0, x: 0, z: 0, yaw: 0, y: 0 }; c.dress(i, look(f, k, dress1[job]));
    if (job === 'porter') { const [s, a, b] = c.SPAWN[halls[m]], S = G1[s], p = spot(S, a - 3.4, b - 5); Object.assign(w, p, { yaw: S.rot }); }
    if (job === 'guard') { const [S, a, b, r] = [[G1.gate, 5.5, 14, 0], [G1.library, 5, 15, 0], [G1.admin, -8, 15, 0], [G1.great, 7, 20, 0]][m], p = spot(S, a, b); Object.assign(w, p, { yaw: S.rot + r }); }
    if (job === 'cleaner') { const [S, a, b] = [[G1.great, -9, 24], [G1.library, -8, 20], [G1.admin, 10, 19], [G1.market, 2, 32]][m]; w.path = [spot(S, a, b), spot(S, a + 9, b + 1)]; Object.assign(w, w.path[0]); const T3 = THREE, g = new T3.Group(), st = new T3.Mesh(new T3.CylinderGeometry(.014, .014, 1.25, 6).translate(0, .75, 0), new T3.MeshStandardMaterial({ color: 0x9a7444 })), br = new T3.Mesh(new T3.CylinderGeometry(.03, .13, .3, 9).translate(0, .15, 0), new T3.MeshStandardMaterial({ color: 0xc7a45a, roughness: 1 })); g.add(st, br); g.visible = false; c.scene.add(g); w.broom = g; }
    LIFE.job.push(w);
  });
  yield* shuttles(c);
}
const jobAt = (w, x, z) => Math.hypot(w.x - x, w.z - z);
function jobTick(c, dt) {
  const P = c.P, h = c.hour(), T = c.T();
  for (const w of LIFE.job) {
    if (w.job === 'lecturer' || w.job === 'driver') continue; const d = jobAt(w, P.x, P.z), on = w.job === 'guard' || (w.job === 'cleaner' ? h > 5.5 && h < 17 && c.wx.rain < .4 : h > 5 && h < 23); if (d > 90 || !on) { c.hideRig(w.i); if (w.broom) w.broom.visible = false; continue; }
    let v = 0; if (w.talk > 0) { w.talk -= dt; w.yaw += c.angd(w.yaw, Math.atan2(P.x - w.x, P.z - w.z)) * Math.min(1, dt * 5); }
    else if (w.path) { const p = w.path[w.to ||= 0], e = Math.hypot(p.x - w.x, p.z - w.z); if (e < .3) w.to = 1 - w.to; else { v = .45; w.x += (p.x - w.x) / e * v * dt; w.z += (p.z - w.z) / e * v * dt; w.yaw += c.angd(w.yaw, Math.atan2(p.x - w.x, p.z - w.z)) * Math.min(1, dt * 4); } }
    w.ph += v * dt * c.strideRate(v); w.y = c.floorAt(w.x, w.z, .6); const R = c.rigs[w.i]; c.poseRig(R, w.x, w.y, w.z, w.yaw, w.ph, v);
    if (w.talk > 0) { R.uaR.rotation.x = -.6 + Math.sin(T * 3) * .25; R.faR.rotation.x = -1; }
    else if (w.broom) { const s = Math.sin(T * 3.2 + w.ph); R.uaR.rotation.set(-.75, 0, -.15 + s * .3); R.faR.rotation.set(-.9, 0, 0); R.uaL.rotation.set(-1.05, 0, .3 + s * .25); R.faL.rotation.set(-1.1, 0, 0); R.torso.rotation.x = .16; const a = w.yaw, u = s * .35; w.broom.position.set(w.x + Math.sin(a) * .55 + Math.cos(a) * u, w.y + c.hillH(w.x, w.z), w.z + Math.cos(a) * .55 - Math.sin(a) * u); w.broom.rotation.set(-.35, a, u * .7, 'YXZ'); }
    else if (w.job === 'guard' && d < 9 && d > 2.5) { R.uaR.rotation.set(-2.2, 0, -.55); R.faR.rotation.set(-1.75, 0, 0); } // a salute as you pass
    if (w.broom) w.broom.visible = true; c.commitRig(w.i);
    if (d < 4.5 && !(w.talk > 0) && T > (w.hi || 0) && !P.car && !c.dlg()) { w.hi = T + 75; jobSay(c, w); }
  }
}
function jobSay(c, w, t) { const l = LIFE.say[w.job], x = t || l[(w.said++ + w.i) % l.length]; w.talk = 2.5 + x.length * .06; c.say(w, x, w.id, w.f); return x; }
/* ---------- a class in session, when you walk into a lecture room during lectures ---------- */
function classTick(c, dt) {
  const b = c.inB(), P = c.P, h = c.hour(), on = b && !P.car && ((h > 7.5 && h < 12) || (h > 13.5 && h < 16)) && !b?.o?.kids && !b?.E?.mcp && !/islamic|mosque|masjid|church|hall$|preschool|library|hospital|museum|canteen|mall/i.test(b.o?.name || ''), S = LIFE.cls;
  if (S && (!on || S.b !== b || Math.abs(S.y - P.y) > 2 || Math.hypot(S.x - P.x, S.z - P.z) > 40)) { for (const s of S.l) c.hideRig(s.i); c.hideRig(S.w.i); LIFE.cls = null; return; }
  if (on && !S && (LIFE.clsT = (LIFE.clsT || 0) - dt) < 0) {
    LIFE.clsT = 1.5; const lift = b.S.lift || 0, near = (b.E?.ch || []).filter(q => { const [x, z] = b.S.w(q[0], q[2]); return Math.abs(q[1] + lift - P.y) < 1.2 && Math.hypot(x - P.x, z - P.z) < 16; }), by = new Map(); for (const q of near) { const k = Math.round(((q[3] % 6.283) + 6.283) % 6.283 / .4); by.set(k, [...(by.get(k) || []), q]); }
    // one room only: seats that are close together with no wall between them
    const walls = (b.E?.sol || []).filter(s => s[4] + lift < P.y + 1.1 && s[5] + lift > P.y + 1.5), cut = (p, q) => walls.some(s => { let lo = 0, hi = 1; for (const [a, d, m, n] of [[p[0], q[0] - p[0], s[0], s[1]], [p[1], q[1] - p[1], s[2], s[3]]]) { if (Math.abs(d) < 1e-6) { if (a < m || a > n) return false; continue; } const u = (m - a) / d, v = (n - a) / d; lo = Math.max(lo, Math.min(u, v)); hi = Math.min(hi, Math.max(u, v)); } return lo < hi; });
    const rooms = []; for (const g of by.values()) { const left = new Set(g); while (left.size) { const r = [left.values().next().value]; left.delete(r[0]); for (let i = 0; i < r.length; i++) for (const q of left) if (Math.hypot(q[0] - r[i][0], q[2] - r[i][2]) < 2.9 && !cut([q[0], q[2]], [r[i][0], r[i][2]])) { r.push(q); left.delete(q); } if (r.length >= 10) rooms.push(r); } }
    const far = r => Math.min(...r.map(q => { const [x, z] = b.S.w(q[0], q[2]); return Math.hypot(x - P.x, z - P.z); }));
    const l = rooms.sort((p, q) => far(p) - far(q))[0]; if (!l) return; const a = l[0][3], fx = Math.sin(a), fz = Math.cos(a), mid = l.reduce((m, q) => [m[0] + q[0] / l.length, m[1] + q[2] / l.length], [0, 0]), front = Math.max(...l.map(q => (q[0] - mid[0]) * fx + (q[2] - mid[1]) * fz)), sees = p => l.filter(q => !cut(p, [q[0], q[2]])).length > l.length * .8, ok = p => { const [x, z] = b.S.w(...p), o = { x, z }; c.resolve(o, .3, P.y); return Math.hypot(o.x - x, o.z - z) < .06; }; let place = null, amp = .8;
    const at = (e, s) => [mid[0] + fx * (front + e) + fz * s, mid[1] + fz * (front + e) - fx * s]; find: for (const m of [.8, .4, 0]) for (const e of [1.9, 1.5, 2.4, 1.2, 1]) for (const s of [0, 1.4, -1.4, 2.2, -2.2, .8, -.8]) { if (ok(at(e, s)) && (!m || (ok(at(e, s - m)) && ok(at(e, s + m)))) && sees(at(e, s))) { const [x, z] = b.S.w(...at(e, s)); place = { x, z }; amp = m; break find; } } if (!place) return; // in front of the first row, inside the same room
    const w = LIFE.job.filter(q => q.job === 'lecturer')[Math.floor((b.S.x * 7 + h) % 4 + 4) % 4], y = l[0][1] + lift, seats = l.slice().sort((p, q) => c.h2(p[0] * 9, p[2] * 7) - c.h2(q[0] * 9, q[2] * 7)).slice(0, Math.min(c.HM.jobEnd - c.HM.cls, Math.floor(l.length * .7)));
    LIFE.cls = { b, amp, sees: l.map(q => !cut((([x, z]) => { const dx = x - b.S.x, dz = z - b.S.z, k = Math.cos(b.S.rot), j = Math.sin(b.S.rot); return [dx * k - dz * j, dx * j + dz * k]; })([place.x, place.z]), [q[0], q[2]])).filter(Boolean).length / l.length, y, x: place.x, z: place.z, w, n: 0, t: 2.5, l: seats.map((q, k) => { const [x, z] = b.S.w(q[0], q[2]), i = c.HM.cls + k; c.dress(i, c.randomDress()); return { i, x, z, y: q[1] + lift, yaw: b.S.rot + q[3], top: q[1] + lift + .485 }; }) }; Object.assign(w, { x: place.x, z: place.z, y, yaw: b.S.rot + a + Math.PI }); c.toast('A lecture is going on', w.name + ' is teaching. Sit down and listen if you like.', 4); return;
  }
  if (!S) return; const T = c.T(), w = S.w; for (const s of S.l) { if (P.seat && Math.hypot(P.x - s.x, P.z - s.z) < .45) { c.hideRig(s.i); continue; } c.poseRig(c.rigs[s.i], s.x, s.top - .41, s.z, s.yaw, 0, 0, 9); const R = c.rigs[s.i]; if (s.i % 3 === 0) { R.head.rotation.x = .35; R.uaR.rotation.x = -.7 + Math.sin(T * 5 + s.i) * .04; } c.commitRig(s.i); }
  const walk = Math.sin(T * .35) * S.amp, a = w.yaw + Math.PI / 2; c.poseRig(c.rigs[w.i], w.x + Math.sin(a) * walk, w.y, w.z + Math.cos(a) * walk, w.yaw, T * 2, Math.abs(Math.cos(T * .35)) * .3); const R = c.rigs[w.i]; R.uaR.rotation.x = -1 + Math.sin(T * 1.7) * .4; R.faR.rotation.x = -.7; c.commitRig(w.i);
  if ((S.t -= dt) < 0) { const l = LIFE.say.lecturer, t = l[S.n < l.length ? S.n : 1 + S.n % (l.length - 2)]; S.n++; S.t = 5 + t.length * .1; c.say(w, t, w.id, w.f); }
}
/* ---------- shuttles: two lines, two buses each, with a timetable at every stop ---------- */
function* shuttles(c) {
  const drivers = LIFE.job.filter(w => w.job === 'driver'); for (const [n, [name, col, names]] of LIFE.lines.entries()) {
    const st = names.map(q => c.stops.find(s => s.name === q)).filter(Boolean); if (st.length < 3) continue; let pts = []; const order = [...st, ...st.slice(1, -1).reverse()];
    let lost = 0; for (let i = 0; i < order.length; i++) { yield; const a = order[i], b = order[(i + 1) % order.length], R = c.route(a, b); if (!R) { console.warn('no shuttle road', a.name, b.name); lost = 1; break; } pts.push(...R.pts.slice(0, -1)); } if (lost) continue;
    pts = pts.filter((p, i) => !i || Math.hypot(p.x - pts[i - 1].x, p.z - pts[i - 1].z) > .5); const fine = []; pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length], l = Math.hypot(q.x - p.x, q.z - p.z), k = Math.max(1, Math.ceil(l / 4)); for (let j = 0; j < k; j++) fine.push({ x: p.x + (q.x - p.x) * j / k, z: p.z + (q.z - p.z) * j / k }); });
    let f = fine; for (let k = 0; k < 4; k++) f = f.map((p, i, a) => { const n = a[(i + 1) % a.length], o = a[(i + a.length - 1) % a.length]; return { x: (p.x * 2 + n.x + o.x) / 4, z: (p.z * 2 + n.z + o.z) / 4 }; }); let s = 0; f.forEach((p, i, a) => { p.s = s; const n = a[(i + 1) % a.length]; s += Math.hypot(n.x - p.x, n.z - p.z); }); const L = { pts: f, len: s }, at = []; let from = 0;
    for (const q of order) { let b = 1e9, w = 0; for (const p of f) if (p.s >= from) { const d = Math.hypot(p.x - q.x, p.z - q.z); if (d < b - .01) { b = d; w = p.s; } if (b < 14 && p.s > w + 60) break; } at.push({ s: w, name: q.name, x: q.x, z: q.z }); from = w + 5; }
    const line = { name, col, L, at, stops: st, bus: [] }; for (let k = 0; k < 2; k++) { const b = c.addCar('bus', 0xf4f2ea, new THREE.Color(col).getHex(), 0, 0, 0); b.ai = { L, s: L.len * k / 2, v: 11, shuttle: line, next: 0 }; b.name = name + ' shuttle'; b.shuttle = line; b.driver = drivers[n * 2 + k]; line.bus.push(b); nextStop1(b); } LIFE.bus.push(line);
  }
}
function nextStop1(b) { const a = b.ai, l = b.shuttle.at, i = l.findIndex(q => q.s > (a.s % b.shuttle.L.len) + 1); a.next = i < 0 ? 0 : i; }
const busGap = (b, i) => { const L = b.shuttle.L.len, l = b.shuttle.at; let d = ((l[i].s - b.ai.s) % L + L) % L, n = 0; for (let k = b.ai.next; k !== i && n < 40; k = (k + 1) % l.length) n++; return d / 8.2 + n * 9 + (b.ai.halt > 0 ? b.ai.halt : 0); }; // seconds until this bus is at stop i
function shuttleDrive(c, b, x, z, dt) { // called by the driving code: true while the bus waits at its stop
  const a = b.ai, s = b.shuttle.at[a.next], c1 = c.P.car === b; if (a.halt > 0) return; let gap = s.s - (a.s % b.shuttle.L.len); if (gap < -b.shuttle.L.len / 2) gap += b.shuttle.L.len; if (gap < 26 && gap > -4) { const v = Math.max(1.2, Math.sqrt(Math.max(0, gap) * 3)); if (gap < 1.2) { a.halt = 9; a.open = 1; b.door('slide', 1); a.at = a.next; a.next = (a.next + 1) % b.shuttle.at.length; if (c1) c.toast(stopName(s.name), 'Press F to get out here. ' + nextLine(b.shuttle.at[a.next].name), 6); return 0; } return v; }
  if (gap < -4) nextStop1(b); return undefined;
}
function shuttleTick(c) {
  for (const l of LIFE.bus) for (const b of l.bus) { if (!b.ai) { c.hideRig(b.driver.i); if (c.P.car !== b && Math.hypot(b.x - c.P.x, b.z - c.P.z) > 45 && b.ai0) { b.ai = b.ai0; b.dead = 0; } continue; } const w = b.driver, d = Math.hypot(b.x - c.P.x, b.z - c.P.z), t = b.t; if (d > 70 || (c.P.car === b && !c.P.ride)) { c.hideRig(w.i); continue; } w.x = b.x + Math.cos(b.yaw) * t.seat[0] + Math.sin(b.yaw) * t.seat[1]; w.z = b.z - Math.sin(b.yaw) * t.seat[0] + Math.cos(b.yaw) * t.seat[1]; c.poseRig(c.rigs[w.i], w.x, t.seat[2] + (b.ly || 0) - .02, w.z, b.yaw, 0, 0, 1); leanRig(c.rigs[w.i], b); c.commitRig(w.i);
    if (c.P.car === b && b.ai.halt > 0 && b.ai.halt < 1.4 && !b.told) { b.told = 1; c.say(w, nextLine(b.shuttle.at[b.ai.next].name), w.id, w.f); } if (b.ai.halt <= 0) b.told = 0; }
}
function shuttleActs(c, acts) {
  const P = c.P; for (const l of LIFE.bus) for (const b of l.bus) if (b.ai?.halt > 1.5 && Math.hypot(b.x - P.x, b.z - P.z) < b.t.L / 2 + 2.6) { acts.push(['E', 'Ride the ' + l.name, () => c.board(b)]); return; }
  const s = c.stops.find(s => Math.hypot(s.x - P.x, s.z - P.z) < 11); if (s && LIFE.bus.some(l => l.stops.includes(s))) acts.push(['E', 'Shuttle times', () => shuttleTimes(c, s)]);
}
function shuttleTimes(c, s) {
  const out = []; for (const l of LIFE.bus) if (l.stops.includes(s)) { const t = l.bus.filter(b => b.ai).flatMap(b => l.at.map((q, i) => q.name === s.name ? [busGap(b, i), l.at[(i + 1) % l.at.length].name] : null).filter(Boolean)).sort((a, b) => a[0] - b[0]).slice(0, 3); out.push(l.name + ', every ' + Math.max(1, Math.round(l.L.len / 8.2 / 2 / 60 + l.at.length * 9 / 120)) + ' minutes: ' + t.map(([g, to]) => (g < 40 ? 'now' : 'in ' + Math.round(g / 60 + .2) + ' min') + ' towards ' + stopName(to)).join(', ') + '.'); }
  c.talk(stopName(s.name), out.join(' '), [['Okay', null]]);
}
/* ---------- the tour ---------- */
function tourStart(c) { const s = c.save, l = s.tour ||= []; let i = LIFE.stops.findIndex((_, k) => !l.includes(k)); if (i < 0) { s.tour = []; i = 0; } LIFE.tour = { i }; c.close(); tourGo(c); }
function tourGo(c) { const t = LIFE.tour, q = LIFE.stops[t.i], p = c.placeOf(q[0]); if (!p) { t.i++; return t.i < LIFE.stops.length ? tourGo(c) : 0; } t.p = p; c.guideTo({ t: p.name, x: p.tx, z: p.tz, land: { x: p.tx, z: p.tz, sx: p.x, sz: p.z, tx: p.tx, tz: p.tz } }); c.toast('Freshers’ tour, stop ' + (t.i + 1) + ' of ' + LIFE.stops.length, p.name + '. Follow the directions, or take a shuttle.', 6); }
function tourTick(c) { const t = LIFE.tour; if (!t || c.P.car || c.dlg() || !t.p || Math.hypot(t.p.x - c.P.x, t.p.z - c.P.z) > 16) return; const k = t.i, [, badge, say] = LIFE.stops[k]; if (!c.save.tour.includes(k)) c.save.tour.push(k); c.save.cash += 5; c.store(); c.stopNav(); c.chime(); const left = LIFE.stops.findIndex((_, j) => !c.save.tour.includes(j)); t.p = null; c.say(null, say, 'guide', 1); c.talk('Maame Yaa, your guide', say + ' You have the badge “' + badge + '”.', left < 0 ? [['Thank you!', () => { LIFE.tour = null; c.toast('Tour complete', 'All ' + LIFE.stops.length + ' badges are yours. They are in the Menu.', 7); }]] : [['Next stop', () => { t.i = left; tourGo(c); }], ['That is enough for now', () => { LIFE.tour = null; }]]); }
/* ---------- big days ---------- */
const DAYS = { mat: ['Matriculation', 'New students in gowns are welcomed in front of the Great Hall.', [0, 1, 2], 0x7a1f26], grad: ['Graduation', 'Graduates in gowns, speeches, and caps in the air.', [3, 4, 5, 6], 0x17181b], week: ['Hall week jama', 'Drums and dancing at the parade grounds.', [7, 8], 0] };
function dayStart(c, k) {
  if (LIFE.day) dayEnd(c); c.close(); const [name, about, say, robe] = DAYS[k], S = k === 'week' ? c.G.parade : c.G.great, n = c.HM.ev - c.HM.jobEnd, at = (a, b) => S.w(a, b), base = k === 'week' ? [6, 26] : [0, 30], hall = [0x2f7fb5, 0xa03a45, 0xe0a52a, 0x2f8a4c, 0xc3b6a2, 0xdfa53a], l = [];
  for (let j = 0; j < n; j++) { const f = (j * 7) % 13 < 6, i = c.HM.jobEnd + j; let p; if (k === 'week') { const a = j / n * 6.283, r = 4.5 + j % 2 * 1.5; p = at(base[0] + Math.sin(a) * r, base[1] + Math.cos(a) * r); } else { const r = j % 9; p = at(base[0] + (r - 4) * 1.15, base[1] + Math.floor(j / 9) * 1.35); }
    const d = c.randomDress(+f); c.dress(i, k === 'week' ? { ...d, shirt: hall[j % 6] } : { ...d, robe: f ? 'gown' : 'thobe', robeC: robe, scarfC: 0x17181b, sk: f, hasBag: false, shirt: robe, legs: 0x1a1a1c }); l.push({ i, x: p[0], z: p[1], ph: j, yaw: S.rot + Math.PI }); }
  const q = at(base[0], base[1] - 6.5), dn = LIFE.dean1 ||= { i: c.HM.ev, h: 1, f: 0 }; c.dress(dn.i, { fem: false, face: 1, cut: 1, skin: c.SKIN[2], shirt: 0x7a1f26, legs: 0x17181b, shoe: 0x101010, hair: 0x8a8886, bag: 0, hasBag: false, h: 1, robe: 'thobe', robeC: 0x7a1f26, scarfC: 0x17181b }); Object.assign(dn, { x: q[0], z: q[1], yaw: S.rot });
  const cap = k === 'week' ? null : new THREE.InstancedMesh(new THREE.BoxGeometry(.3, .02, .3).rotateY(.78), new THREE.MeshStandardMaterial({ color: 0x17181b, roughness: .9 }), n * 2); if (cap) { cap.frustumCulled = false; c.scene.add(cap); }
  LIFE.day = { k, l, dn, cap, say: say.map(j => LIFE.dean[j]), n: 0, t: 5, T: 0, end: 0, S, base, x: q[0], z: q[1] }; const me = at(base[0], base[1] + (k === 'week' ? 9 : 8.5)); c.warp(me[0], me[1], S.rot + Math.PI); if (k !== 'week') c.gown(robe); c.toast(name, about + ' Leave whenever you like.', 6);
}
function dayEnd(c) { const D = LIFE.day; if (!D) return; for (const p of D.l) c.hideRig(p.i); c.hideRig(D.dn.i); if (D.cap) { c.scene.remove(D.cap); D.cap.geometry.dispose(); D.cap.material.dispose(); } LIFE.day = null; if (D.k !== 'week') c.gown(0); }
const dayO = typeof THREE === 'object' ? new THREE.Object3D() : null;
function dayTick(c, dt) {
  const D = LIFE.day; if (!D) return; D.T += dt; const T = D.T, y = (x, z) => c.floorAt(x, z, .6); if (Math.hypot(c.P.x - D.x, c.P.z - D.z) > 70 || (D.end && T > D.end)) return dayEnd(c); const dance = D.k === 'week', toss = D.toss ? T - D.toss : -1;
  D.l.forEach((p, j) => { const R = c.rigs[p.i], [bx, bz] = D.S.w(D.base[0], D.base[1]); let v = 0; if (dance) { const a = Math.atan2(p.x - bx, p.z - bz) + dt * .22, r = Math.hypot(p.x - bx, p.z - bz); p.x = bx + Math.sin(a) * r; p.z = bz + Math.cos(a) * r; p.yaw = a + Math.PI / 2; v = 1.1; p.ph += dt * 7; } p.y = y(p.x, p.z) + (dance ? Math.abs(Math.sin(T * 6.5 + j)) * .06 : 0); c.poseRig(R, p.x, p.y, p.z, p.yaw, p.ph, v);
    if (dance) { R.uaL.rotation.set(-2.2 + Math.sin(T * 6.5 + j) * .5, 0, .3); R.uaR.rotation.set(-2.2 - Math.sin(T * 6.5 + j) * .5, 0, -.3); R.torso.rotation.z = Math.sin(T * 6.5 + j) * .14; } else if (D.clap > T) { const q = Math.sin(T * 14 + j); R.uaL.rotation.set(-.75, 0, -.32 - q * .1); R.uaR.rotation.set(-.75, 0, .32 + q * .1); R.faL.rotation.set(-1.25, 0, -.2); R.faR.rotation.set(-1.25, 0, .2); } else if (toss >= 0 && toss < 1) { R.uaR.rotation.set(-2.9, 0, 0); }
    c.commitRig(p.i); if (D.cap) { const u = toss >= 0 ? Math.max(0, toss * (6.5 + j % 5) - 4.9 * toss * toss) : 0, gone = toss > .3 && u === 0; dayO.position.set(p.x + (u ? Math.sin(j) * toss * .6 : 0), p.y + c.hillH(p.x, p.z) + (gone ? .02 : 1.72 * (R.d?.h || 1) + u), p.z + (u ? Math.cos(j) * toss * .6 : 0)); dayO.rotation.set(u ? toss * 5 : 0, p.yaw + u, u ? toss * 3 : 0); dayO.scale.setScalar(1); dayO.updateMatrix(); D.cap.setMatrixAt(j, dayO.matrix); dayO.position.y -= .06; dayO.scale.set(.72, 3.4, .72); dayO.updateMatrix(); D.cap.setMatrixAt(D.l.length + j, dayO.matrix); } });
  if (D.cap) D.cap.instanceMatrix.needsUpdate = true; const n = D.dn; n.y = y(n.x, n.z); c.poseRig(c.rigs[n.i], n.x, n.y, n.z, n.yaw, 0, 0); c.rigs[n.i].uaR.rotation.x = -.8 + Math.sin(T * 1.8) * .3; c.rigs[n.i].faR.rotation.x = -.8; c.commitRig(n.i);
  if ((D.t -= dt) < 0) { if (D.n < D.say.length) { const t = D.say[D.n++]; c.say(n, t, 'dean', 0); D.t = 3.5 + t.length * .075; D.clap = 0; if (D.n > 1 || D.k === 'week') { D.clapAt = T + D.t - 2.6; } } else if (!D.end) { D.end = T + (dance ? 60 : 16); if (D.k === 'grad') D.toss = T; D.clap = T + 7; c.cheer(1); } else D.t = 3; if (D.end) D.t = 4; }
  if (D.clapAt && T > D.clapAt) { D.clap = T + 2.4; D.clapAt = 0; c.cheer(.5); } if (dance && D.n > 1 && (D.beat = (D.beat || 0) - dt) < 0) { const k = D.bn = (D.bn || 0) + 1; D.beat = [.3, .15, .15, .3, .3][k % 5]; c.drum(k % 5); }
}
function lifeTick(c, dt) { if (!c.playing()) return; jobTick(c, dt); classTick(c, dt); shuttleTick(c); tourTick(c); dayTick(c, dt); }
