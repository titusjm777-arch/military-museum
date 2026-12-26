// raw/fronts/*.json → public/fronts/lib.bin и lite/lib.bin (телефон: вдвое меньше треугольников)
// Файл: 4 байта длины, JSON с оглавлением, потом куски: положение int16, нормаль int8, цвет uint8, индексы uint16 — всё сжато meshopt
import fs from 'fs'; import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
await MeshoptEncoder.ready; await MeshoptSimplifier.ready;
const dec = (b, T) => { const q = Buffer.from(b, 'base64'); return new T(q.buffer.slice(q.byteOffset, q.byteOffset + q.byteLength)); }, meshes = [], frames = {};
for (const f of fs.readdirSync('raw/fronts').filter((f) => /^(people|gear)-.*json$/.test(f)).sort()) { const j = JSON.parse(fs.readFileSync('raw/fronts/' + f)); Object.assign(frames, j.frames ?? {}); for (const m of j.meshes) meshes.push({ name: m.name, p: dec(m.position, Float32Array), n: dec(m.normal, Float32Array), c: dec(m.color, Float32Array), i: dec(m.index, Uint32Array) }); }
for (const k of Object.keys(frames)) for (const q of Object.keys(frames[k])) frames[k][q] = frames[k][q].map((v) => Math.round(v * 1e4) / 1e4);
for (const lite of [false, true]) {
  const parts = [], toc = []; let off = 0, tri = 0; const push = (u8) => { const o = off, pad = (4 - (u8.length % 4)) % 4; parts.push(Buffer.from(u8), Buffer.alloc(pad)); off += u8.length + pad; return [o, u8.length]; };
  for (const m of meshes) { let ix = m.i; if (lite && ix.length > 240) [ix] = MeshoptSimplifier.simplify(ix, m.p, 3, Math.floor(ix.length / 3 * 0.45) * 3, 0.06, []);
    const map = new Int32Array(m.p.length / 3).fill(-1), order = [], I = new Uint32Array(ix.length); for (let k = 0; k < ix.length; k++) { const v = ix[k]; if (map[v] < 0) { map[v] = order.length; order.push(v); } I[k] = map[v]; }
    const n = order.length, lo = [0, 1, 2].map((a) => Math.min(...order.map((v) => m.p[v * 3 + a]))), hi = [0, 1, 2].map((a) => Math.max(...order.map((v) => m.p[v * 3 + a]))), s = Math.max(1e-6, ...[0, 1, 2].map((a) => hi[a] - lo[a])) / 65535, V = new Uint8Array(n * 16), D = new DataView(V.buffer);
    order.forEach((v, k) => { for (let a = 0; a < 3; a++) { D.setUint16(k * 16 + a * 2, Math.round((m.p[v * 3 + a] - lo[a]) / s), true); D.setInt8(k * 16 + 8 + a, Math.round(m.n[v * 3 + a] * 127)); } D.setUint8(k * 16 + 12, Math.round(m.c[v * 3] * 255)); D.setUint8(k * 16 + 13, Math.round(m.c[v * 3 + 1] * 255)); });
    const vb = push(MeshoptEncoder.encodeVertexBuffer(V, n, 16)), ib = push(MeshoptEncoder.encodeIndexBuffer(new Uint8Array(I.buffer), I.length, 4)); toc.push([m.name, n, I.length, ...lo.map((v) => +v.toFixed(5)), s, ...vb, ...ib]); tri += I.length / 3; }
  const head = Buffer.from(JSON.stringify({ frames, toc })), len = Buffer.alloc(4), pad = Buffer.alloc((4 - (head.length % 4)) % 4, 32); len.writeUInt32LE(head.length + pad.length); const out = Buffer.concat([len, head, pad, ...parts]), dir = 'public/fronts/' + (lite ? 'lite/' : ''); fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(dir + 'lib.bin', out); console.log(lite ? 'телефон' : 'компьютер', meshes.length, 'сеток', tri, 'тр.', (out.length / 1e6).toFixed(2), 'МБ');
}
