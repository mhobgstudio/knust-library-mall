/* ---------- picture files, and the whole game as one zip ----------
   fileUrl() finds a picture or sound. In the light double-click copy (tools/pack.py) each one is wrapped in a
   small script under data/, because a page opened from a folder may not hand picture files to the 3D card. */
const PACKED = !!window.KNUST_OFFLINE, packWait = {};
window.KNUST_DATA = (u, d) => { const w = packWait[u]; delete packWait[u]; w?.(d); };
const packedFile = u => new Promise((ok, no) => { const s = document.createElement('script'), had = packWait[u]; packWait[u] = d => { had?.(d); ok(d); s.remove(); }; s.onerror = () => { s.remove(); no(new Error(u)); }; s.src = 'data/' + u + '.js'; document.head.append(s); });
const fileUrl = u => PACKED ? packedFile(u) : Promise.resolve(u);

const crcT = new Uint32Array(256).map((_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ n >>> 1 : n >>> 1; return n; });
function crc32(b) { let c = -1; for (let i = 0; i < b.length; i++) c = crcT[(c ^ b[i]) & 255] ^ c >>> 8; return (c ^ -1) >>> 0; }
async function squeeze(b) { return new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer()); }
class Zip {
  parts = []; dir = []; at = 0; n = 0;
  async add(name, bytes, squeezeIt) {
    const nm = new TextEncoder().encode(name), crc = crc32(bytes), packed = squeezeIt && window.CompressionStream ? await squeeze(bytes) : bytes, how = packed === bytes ? 0 : 8, h = new DataView(new ArrayBuffer(30)), d = new DataView(new ArrayBuffer(46)), t = new Date();
    const time = t.getHours() << 11 | t.getMinutes() << 5 | t.getSeconds() >> 1, day = t.getFullYear() - 1980 << 9 | t.getMonth() + 1 << 5 | t.getDate();
    const body = (v, o) => { v.setUint16(o, 20, true); v.setUint16(o + 2, 0x800, true); v.setUint16(o + 4, how, true); v.setUint16(o + 6, time, true); v.setUint16(o + 8, day, true); v.setUint32(o + 10, crc, true); v.setUint32(o + 14, packed.length, true); v.setUint32(o + 18, bytes.length, true); v.setUint16(o + 22, nm.length, true); };
    h.setUint32(0, 0x04034b50, true); body(h, 4); d.setUint32(0, 0x02014b50, true); d.setUint16(4, 20, true); body(d, 6); d.setUint32(42, this.at, true);
    this.parts.push(new Blob([h, nm, packed])); this.dir.push(d, nm); this.at += 30 + nm.length + packed.length; this.n++;
  }
  done() { const size = this.dir.reduce((s, x) => s + x.byteLength, 0), e = new DataView(new ArrayBuffer(22)); e.setUint32(0, 0x06054b50, true); e.setUint16(8, this.n, true); e.setUint16(10, this.n, true); e.setUint32(12, size, true); e.setUint32(16, this.at, true); return new Blob([...this.parts, ...this.dir, e], { type: 'application/zip' }); }
}
/* Opening the game's link with #download on the end shows one button that saves the whole game as a zip. */
const GAME_PAGE = !PACKED && location.hash === '#download', PHOTO_PAGE = GAME_PAGE; // opens with a double click
const getFile = async u => { for (let i = 0; ; i++) try { const r = await fetch(u); if (!r.ok) throw new Error(r.status + ' ' + u); return new Uint8Array(await r.arrayBuffer()); } catch (e) { if (i > 2) throw e; await new Promise(r => setTimeout(r, 800 * (i + 1))); } };
async function packGame(say) {
  const Z = new Zip(), top = 'KNUST Open World/', enc = new TextEncoder(), page = new TextDecoder().decode(await getFile('offline.txt')), code = [...page.matchAll(/<script src="([^"]+)"/g)].map(m => m[1]), mime = { json: 'application/json', jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp', mp3: 'audio/mpeg' };
  const voices = JSON.parse(new TextDecoder().decode(await getFile('snd/voices/at.json')));
  const list = ['snd/voices/at.json', ...Object.keys(SURF).map(k => 'tex/s_' + k + '.jpg'), ...[...new Set(Object.values(REAL).map(r => r[0]))].map(k => 'tex/r_' + k + '.jpg'), ...['palm', 'shade', 'big', 'mast'].map(k => 'tex/t_' + k + '.webp'), ...['imam_flags', 'away_logo', 'away_flyer'].map(k => 'tex/' + k + '.webp'), ...Array.from({ length: 12 }, (_, i) => 'snd/khutbah/k' + (i + 1) + '.mp3'), ...['radio/radio1', 'radio/radio2', 'radio/radio3', 'radio/radio4', 'radio/radio5', ...Object.keys(voices).map(v => 'voices/' + v), ...RECITED.flatMap(n => ['ar', 'en'].map(l => 'quran/' + l + '/' + String(n).padStart(3, '0')))].map(k => 'snd/' + k + '.mp3'), ...Array.from({ length: 20 }, (_, i) => 'books/guide/' + String(i + 1).padStart(2, '0') + '.webp'), ...exFiles()];
  const b64 = b => new Promise((ok, no) => { const f = new FileReader(); f.onload = () => ok(f.result.slice(f.result.indexOf(',') + 1)); f.onerror = no; f.readAsDataURL(new Blob([b])); }), all = code.length + 4 + list.length; let n = 0; const tick = () => say(`Packing file ${++n} of ${all}`);
  await Z.add(top + 'index.html', enc.encode(page), 1); await Z.add(top + 'README.txt', enc.encode('Unzip the whole folder, then double-click index.html. No internet is needed, except for the real views. Use Chrome or Edge for the best result.\r\nStreets around campus: (c) OpenStreetMap contributors.\r\n'), 1);
  for (const u of [...code, 'quran-text.js', 'vendor/archivo.woff2', 'vendor/amiri-quran.woff2', 'tex/thumbs.jpg']) { await Z.add(top + u, await getFile(u), 1); tick(); }
  for (const u of list) { await Z.add(top + 'data/' + u + '.js', enc.encode(`KNUST_DATA(${JSON.stringify(u)},"data:${mime[u.split('.').pop()]};base64,${await b64(await getFile(u))}")`), 1); tick(); }
  return Z.done();
}
function photoPage() {
  const t = document.querySelector('#title'), d = document.createElement('div'), h = document.createElement('h1'), p = document.createElement('p'), b = document.createElement('button'), s = document.createElement('p'); let zip = null, busyZip = false;
  h.textContent = 'Download KNUST Open World'; p.textContent = 'The full game with every building, in one zip. Unzip it, then double-click index.html. No internet is needed to play, except for the real views.'; b.id = 'packBtn'; b.textContent = 'Download the full game (zip)'; b.style.justifySelf = 'start'; s.setAttribute('role', 'status'); d.append(h, p, b, s); t.replaceChildren(d); t.style.background = '#0a3221';
  b.onclick = async () => { if (busyZip) return; busyZip = true; b.disabled = true; try {
    zip ||= await packGame(x => s.textContent = x); const mb = Math.round(zip.size / 1048576), dl = await window.claude?.use?.('downloads'); b.textContent = 'Save the zip';
    if (!dl) { s.textContent = 'This view cannot save files. Open this link in a browser on your computer, signed in.'; return; }
    s.textContent = `Ready, ${mb} MB.`; await dl.save({ filename: 'KNUST Open World full.zip', data: zip }); s.textContent = `Saved to your downloads, ${mb} MB.`;
  } catch (e) { s.textContent = e?.code === 'declined' ? 'Not saved. Press the button to try again.' : 'That did not work: ' + (e?.message || e) + '. Press the button to try again.'; } finally { busyZip = false; b.disabled = false; } };
}
