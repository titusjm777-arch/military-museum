// Облегчает скачанную модель: запекает позу, ставит на пол, приводит к реальному размеру,
// упрощает сетку, жмёт текстуры в WebP и геометрию в meshopt.
// node scripts/process.mjs id1 id2 ...   (без аргументов: все новые из raw/sketchfab)
import fs from 'fs';
import path from 'path';
import { NodeIO, getBounds } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { compactPrimitive, dedup, prune, weld, simplify, flatten, join, textureCompress, meshopt, unpartition, transformMesh, cloneDocument, metalRough } from '@gltf-transform/functions';
import { MeshoptSimplifier, MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
import sharp from 'sharp';

await Promise.all([MeshoptSimplifier.ready, MeshoptEncoder.ready, MeshoptDecoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const exhibits = new Map([...JSON.parse(fs.readFileSync('catalog/exhibits.json', 'utf8')), ...JSON.parse(fs.readFileSync('catalog/extra.json', 'utf8'))].map((e) => [e.id, e])); // extra: памятники и украшения
const fixes = fs.existsSync('catalog/fixes.json') ? JSON.parse(fs.readFileSync('catalog/fixes.json', 'utf8')) : {};
const TRIS0 = process.argv.includes('--props') ? 1800 : 60000, TEX0 = process.argv.includes('--props') ? 512 : 1024;

const mul = (a, b) => { const o = new Array(16).fill(0); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
const inv = (m) => { // обратная для аффинной матрицы
  const [a, b, c, , d, e, f, , g, h, i, , x, y, z] = m; const A = e * i - f * h, B = f * g - d * i, C = d * h - e * g, det = a * A + b * B + c * C || 1e-12, s = 1 / det;
  const r = [A * s, (c * h - b * i) * s, (b * f - c * e) * s, 0, B * s, (a * i - c * g) * s, (c * d - a * f) * s, 0, C * s, (b * g - a * h) * s, (a * e - b * d) * s, 0];
  return [...r, -(r[0] * x + r[4] * y + r[8] * z), -(r[1] * x + r[5] * y + r[9] * z), -(r[2] * x + r[6] * y + r[10] * z), 1];
};

// Скелетные модели: считаем вершины в текущей позе и выбрасываем скелет
function bakeSkins(doc) {
  for (const node of doc.getRoot().listNodes()) {
    const skin = node.getSkin(), mesh = node.getMesh();
    if (!skin || !mesh) continue;
    const ibm = skin.getInverseBindMatrices(), toLocal = inv(node.getWorldMatrix());
    const jm = skin.listJoints().map((j, i) => mul(toLocal, mul(j.getWorldMatrix(), ibm ? ibm.getElement(i, []) : [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1])));
    const copy = mesh.clone(); node.setMesh(copy);
    for (const old of copy.listPrimitives()) {
      const prim = old.clone(); copy.removePrimitive(old).addPrimitive(prim);
      const J = prim.getAttribute('JOINTS_0'), W = prim.getAttribute('WEIGHTS_0'); if (!J || !W) continue;
      for (const [sem, w1] of [['POSITION', 1], ['NORMAL', 0]]) {
        const src = prim.getAttribute(sem); if (!src) continue;
        const n = src.getCount(), out = new Float32Array(n * 3), p = [], j = [], w = [];
        for (let i = 0; i < n; i++) {
          src.getElement(i, p); J.getElement(i, j); W.getElement(i, w); let x = 0, y = 0, z = 0;
          for (let k = 0; k < 4; k++) { if (!w[k]) continue; const m = jm[j[k]]; if (!m) continue;
            x += w[k] * (m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12] * w1); y += w[k] * (m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13] * w1); z += w[k] * (m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14] * w1); }
          if (!w1) { const q = Math.hypot(x, y, z) || 1; x /= q; y /= q; z /= q; }
          out[i * 3] = x; out[i * 3 + 1] = y; out[i * 3 + 2] = z;
        }
        prim.setAttribute(sem, doc.createAccessor().setType('VEC3').setArray(out).setBuffer(doc.getRoot().listBuffers()[0]));
      }
    }
    node.setSkin(null);
  }
  for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) for (const s of p.listSemantics()) if (/^(JOINTS|WEIGHTS)_/.test(s)) p.setAttribute(s, null);
  for (const s of doc.getRoot().listSkins()) s.dispose();
}

// Жёсткое упрощение: разрешает схлопывать швы и выбрасывать мелкие детали
function squash(doc, target, err = 0.04) { // err: допустимая ошибка, доля размера (меньше — целее тонкие стволы)
  const k = target / tris(doc);
  for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) {
    const I = p.getIndices(), P = p.getAttribute('POSITION'); if (!I || !P || I.getCount() < 300) continue;
    const [idx] = MeshoptSimplifier.simplify(new Uint32Array(I.getArray()), new Float32Array(P.getArray()), 3, Math.max(60, Math.floor((I.getCount() * k) / 3) * 3), err, ['Prune', 'Permissive']);
    if (idx.length < 3) continue; p.setIndices(doc.createAccessor().setType('SCALAR').setArray(idx).setBuffer(doc.getRoot().listBuffers()[0])); compactPrimitive(p);
  }
}
// Обрезка в исходных координатах: круг (x, z, r), границы по высоте y…y1 или рамка x0…x1, z0…z1
function crop(doc, { x = 0, z = 0, r = 1e9, y = -1e9, y1 = 1e9, x0 = -1e9, x1 = 1e9, z0 = -1e9, z1 = 1e9, sx = 0, sz = 0 }) { // sx, sz: наклон нижней границы, если земля под сканом не ровная
  for (const n of doc.getRoot().listNodes()) { let m = n.getMesh(); if (!m) continue; const W = n.getWorldMatrix();
    const src0 = m; m = src0.clone(); n.setMesh(m); for (const old of m.listPrimitives()) m.removePrimitive(old).addPrimitive(old.clone()); // сетка может быть общей у двух узлов
    for (const p of m.listPrimitives()) { const P = p.getAttribute('POSITION'), I = p.getIndices(), N = P.getCount(), ok = new Uint8Array(N), v = [];
      for (let i = 0; i < N; i++) { P.getElement(i, v); const q = [0, 1, 2].map((k) => W[k] * v[0] + W[4 + k] * v[1] + W[8 + k] * v[2] + W[12 + k]); ok[i] = q[1] >= y + sx * q[0] + sz * q[2] && q[1] <= y1 && q[0] >= x0 && q[0] <= x1 && q[2] >= z0 && q[2] <= z1 && Math.hypot(q[0] - x, q[2] - z) <= r; }
      const src = I ? I.getArray() : Uint32Array.from({ length: N }, (_, i) => i), out = []; for (let i = 0; i < src.length; i += 3) if (ok[src[i]] && ok[src[i + 1]] && ok[src[i + 2]]) out.push(src[i], src[i + 1], src[i + 2]);
      p.setIndices(doc.createAccessor().setType('SCALAR').setArray(new Uint32Array(out)).setBuffer(doc.getRoot().listBuffers()[0])); if (out.length) compactPrimitive(p); else m.removePrimitive(p); } }
}
// Убирает оторванные куски сканов: острова, где треугольников меньше доли min
function islands(doc, min) {
  const id = new Map(), up = [], find = (a) => { while (up[a] !== a) a = up[a] = up[up[a]]; return a; }, all = [];
  for (const n of doc.getRoot().listNodes()) { const m = n.getMesh(); if (!m) continue; const W = n.getWorldMatrix(), v = [];
    for (const p of m.listPrimitives()) { const P = p.getAttribute('POSITION'), I = p.getIndices(), N = P.getCount(), key = new Int32Array(N);
      for (let i = 0; i < N; i++) { P.getElement(i, v); const k = [0, 1, 2].map((k) => Math.round((W[k] * v[0] + W[4 + k] * v[1] + W[8 + k] * v[2] + W[12 + k]) * 1e4)).join(); if (!id.has(k)) { id.set(k, up.length); up.push(up.length); } key[i] = id.get(k); }
      const src = I ? I.getArray() : Uint32Array.from({ length: N }, (_, i) => i); all.push({ m, p, key, src });
      for (let i = 0; i < src.length; i += 3) { const a = find(key[src[i]]); up[find(key[src[i + 1]])] = a; up[find(key[src[i + 2]])] = a; } } }
  const cnt = new Map(); let T = 0; for (const { key, src } of all) for (let i = 0; i < src.length; i += 3) { const a = find(key[src[i]]); cnt.set(a, (cnt.get(a) || 0) + 1); T++; }
  for (const { m, p, key, src } of all) { const out = []; for (let i = 0; i < src.length; i += 3) if (cnt.get(find(key[src[i]])) >= T * min) out.push(src[i], src[i + 1], src[i + 2]);
    p.setIndices(doc.createAccessor().setType('SCALAR').setArray(new Uint32Array(out)).setBuffer(doc.getRoot().listBuffers()[0])); if (out.length) compactPrimitive(p); else m.removePrimitive(p); }
}
// Площадь по осям: угол главной оси в плане и габариты без антенн и прутьев (0,4% площади с каждого края)
function shape(doc) {
  const pts = [], w = []; let A = 0, mx = 0, mz = 0;
  for (const n of doc.getRoot().listNodes()) { const m = n.getMesh(); if (!m) continue; const W = n.getWorldMatrix(); const g = (P, i, v) => { P.getElement(i, v); return [0, 1, 2].map((k) => W[k] * v[0] + W[4 + k] * v[1] + W[8 + k] * v[2] + W[12 + k]); }, v = [];
    for (const p of m.listPrimitives()) { const P = p.getAttribute('POSITION'), I = p.getIndices(); if (!P || p.getMode() !== 4) continue; const N = (I ? I.getCount() : P.getCount()) / 3, step = Math.max(1, Math.floor(N / 40000));
      for (let t = 0; t < N; t += step) { const [a, b, c] = [0, 1, 2].map((k) => g(P, I ? I.getScalar(t * 3 + k) : t * 3 + k, v)), u = b.map((x, k) => x - a[k]), q = c.map((x, k) => x - a[k]), s = (Math.hypot(u[1] * q[2] - u[2] * q[1], u[2] * q[0] - u[0] * q[2], u[0] * q[1] - u[1] * q[0]) / 2) * step; if (!(s > 0)) continue; const o = a.map((x, k) => (x + b[k] + c[k]) / 3); pts.push(o); w.push(s); A += s; mx += o[0] * s; mz += o[2] * s; } } }
  mx /= A; mz /= A; let xx = 0, zz = 0, xz = 0; pts.forEach((o, i) => { const x = o[0] - mx, z = o[2] - mz; xx += w[i] * x * x; zz += w[i] * z * z; xz += w[i] * x * z; });
  const span = (f) => { const l = pts.map((o, i) => [f(o), w[i]]).sort((a, b) => a[0] - b[0]); let c = 0, lo, hi; for (const [x, a] of l) { c += a; if (lo === undefined && c > A * 0.004) lo = x; if (c < A * 0.996) hi = x; } return hi - lo; };
  return { ang: Math.atan2(2 * xz, xx - zz) / 2, span, sx: span((o) => o[0]), sy: span((o) => o[1]), sz: span((o) => o[2]) };
}
// Силуэт: размах по высоте и ширине в 64 ломтях вдоль машины. Если после упрощения ломоть усох вдвое, порвался ствол, мачта или балка
function outline(doc, [x0, x1]) {
  const n = 64, h = (x1 - x0) / n, S = Array.from({ length: n }, () => [1e9, -1e9, 1e9, -1e9]), v = [], put = (x, y, z) => { const q = S[Math.max(0, Math.min(n - 1, Math.floor((x - x0) / h)))]; if (y < q[0]) q[0] = y; if (y > q[1]) q[1] = y; if (z < q[2]) q[2] = z; if (z > q[3]) q[3] = z; };
  for (const nd of doc.getRoot().listNodes()) { const m = nd.getMesh(); if (!m) continue; const W = nd.getWorldMatrix(), g = (P, i) => { P.getElement(i, v); return [0, 1, 2].map((k) => W[k] * v[0] + W[4 + k] * v[1] + W[8 + k] * v[2] + W[12 + k]); };
    for (const p of m.listPrimitives()) { const P = p.getAttribute('POSITION'), I = p.getIndices(); if (!P || p.getMode() !== 4) continue; const N = I ? I.getCount() : P.getCount(); for (let i = 0; i < N; i += 3) { const t = [0, 1, 2].map((k) => g(P, I ? I.getScalar(i + k) : i + k)); for (let e = 0; e < 3; e++) { const a = t[e], b = t[(e + 1) % 3], c = Math.min(200, Math.ceil(Math.abs(b[0] - a[0]) / (h * 0.45))) || 1; for (let j = 0; j <= c; j++) put(a[0] + ((b[0] - a[0]) * j) / c, a[1] + ((b[1] - a[1]) * j) / c, a[2] + ((b[2] - a[2]) * j) / c); } } } }
  return S.map(([a, b, c, d]) => (b < a ? [0, 0] : [b - a, d - c]));
}
const torn = (A, B) => A.some(([h, w], i) => h > 0.02 && B[i][0] < h * 0.5 && B[i][1] < w * 0.5);
const tris = (doc) => doc.getRoot().listMeshes().flatMap((m) => m.listPrimitives()).reduce((s, p) => s + (p.getIndices()?.getCount() ?? p.getAttribute('POSITION')?.getCount() ?? 0) / 3, 0);

const PROPS = process.argv.includes('--props'); // предметы Poly Haven: уже в метрах, не масштабируем
async function run(id, err) {
  const e = PROPS ? { size: 0 } : exhibits.get(id), dir = `raw/${PROPS ? 'polyhaven' : 'sketchfab'}/${id}`, fix = { ...fixes[id], ...(err ? { err } : {}) }, TRIS = fix.tris || TRIS0, TEX = fix.tex || TEX0; if (!e) throw new Error('нет в каталоге');
  const file = fs.readdirSync(dir, { recursive: true }).find((f) => /\.(gltf|glb)$/i.test(f)); if (!file) throw new Error('нет gltf');
  const doc = await io.read(path.join(dir, file)), root = doc.getRoot(); doc.setLogger({ debug() {}, info() {}, warn() {}, error: console.error });
  const before = tris(doc);
  if (fix.pose === 'end') for (const a of root.listAnimations()) for (const c of a.listChannels()) { const n = c.getTargetNode(), o = c.getSampler().getOutput(), v = o.getElement(o.getCount() - 1, []), p = c.getTargetPath(); if (n) p === 'translation' ? n.setTranslation(v) : p === 'rotation' ? n.setRotation(v) : p === 'scale' && n.setScale(v); }
  for (const a of root.listAnimations()) a.dispose();
  bakeSkins(doc);
  const scene = root.getDefaultScene() || root.listScenes()[0];
  for (const s of root.listScenes()) if (s !== scene) s.dispose();
  for (const n of root.listNodes()) { // линии и точки не нужны, лишние куски (земля, подставки) убираем по списку
    n.setCamera(null); const m = n.getMesh();
    if (m && fix.drop?.some((r) => new RegExp(r, 'i').test(n.getName() + '|' + m.getName() + '|' + m.listPrimitives().map((p) => p.getMaterial()?.getName()).join('|')))) n.setMesh(null);
  }
  for (const m of root.listMeshes()) for (const p of m.listPrimitives()) {
    if (p.getMode() < 4) { m.removePrimitive(p); continue; }
    for (const t of p.listTargets()) p.removeTarget(t);
    for (const s of p.listSemantics()) if (/^(TANGENT|TEXCOORD_[2-9]|COLOR_[1-9])/.test(s)) p.setAttribute(s, null);
  }
  await doc.transform(metalRough(), flatten(), dedup(), prune());
  // поворот, посадка на пол, масштаб
  if (fix.crop) crop(doc, fix.crop);
  if (fix.islands) islands(doc, fix.islands);
  const deg = Math.PI / 180, [rx, ry, rz] = (fix.rot || [0, 0, 0]).map((v) => v * deg);
  const R = (a, t) => { const c = Math.cos(t), s = Math.sin(t); return a === 'x' ? [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1] : a === 'y' ? [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1] : [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; };
  let M = mul(R('y', ry), mul(R('x', rx), R('z', rz)));
  const apply = (mat) => { const seen = new Set(); for (const n of scene.listChildren()) n.setMatrix(mul(mat, n.getMatrix())); };
  apply(M);
  let turned = 0;
  if (!PROPS && id !== 'v2' && !fix.tall && !fix.noturn) { // машина стоит наискосок: выравниваем по главной оси
    const f = shape(doc), a = f.ang, c = Math.cos(a), q = Math.sin(a), k = Math.abs((a / deg) % 90), l = f.span((o) => o[0] * c + o[2] * q), t = f.span((o) => o[2] * c - o[0] * q);
    if (fix.axis || k > 2 && k < 88 && (l * t < f.sx * f.sz * 0.93 || l > Math.max(f.sx, f.sz) * 1.05)) { apply(R('y', a)); turned = Math.round(a / deg); }
  }
  let b = getBounds(scene), d = [0, 1, 2].map((i) => b.max[i] - b.min[i]);
  if (id !== 'v2' && !fix.tall && d[2] > d[0]) { apply(R('y', Math.PI / 2)); b = getBounds(scene); d = [0, 1, 2].map((i) => b.max[i] - b.min[i]); }
  if (fix.yaw) { apply(R('y', fix.yaw * deg)); b = getBounds(scene); d = [0, 1, 2].map((i) => b.max[i] - b.min[i]); }
  const s = PROPS || fix.real ? 1 : (fix.size || e.size) / (id === 'v2' || fix.tall ? d[1] : Math.max(d[0], d[2]));
  apply([s, 0, 0, 0, 0, s, 0, 0, 0, 0, s, 0, (-s * (b.min[0] + b.max[0])) / 2, -s * b.min[1], (-s * (b.min[2] + b.max[2])) / 2, 1]);
  let K = null; if (fix.wide || fix.high || fix.span) { const f = shape(doc), kz = fix.span ? fix.span / (s * (b.max[2] - b.min[2])) : fix.wide ? fix.wide / f.sz : 1, ky = fix.high ? fix.high / f.sy : 1; K = [1, 0, 0, 0, 0, ky, 0, 0, 0, 0, kz, 0, 0, 0, 0, 1]; } // (в узел неравный масштаб не записать, идёт сразу в вершины) модель сделана не в пропорции: тянем до настоящих ширины и высоты
  for (const n of root.listNodes()) { const m = n.getMesh(); if (!m) continue; const mm = m.listParents().filter((p) => p.propertyType === 'Node').length > 1 ? m.clone() : m; n.setMesh(mm); transformMesh(mm, K ? mul(K, n.getMatrix()) : n.getMatrix()); n.setMatrix([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); }
  for (const m of root.listMaterials()) { // тяжёлые эффекты материалов не нужны
    for (const x of m.listExtensions()) if (!/unlit/i.test(x.extensionName)) m.setExtension(x.extensionName, null);
    if (fix.tint) m.setBaseColorFactor([...fix.tint, 1]); // подкрасить, сохранив текстуру
    if (fix.paint && (!fix.paintRe || new RegExp(fix.paintRe).test(m.getName()))) m.setBaseColorTexture(null).setEmissiveTexture(null).setEmissiveFactor([0, 0, 0]).setBaseColorFactor([...fix.paint, 1]).setMetallicFactor(0.15).setRoughnessFactor(0.72).setMetallicRoughnessTexture(null).setAlphaMode('OPAQUE');
  }
  const full = getBounds(scene), X = [full.min[0], full.max[0]], shape0 = outline(doc, X);
  await doc.transform(join({ keepNamed: false }), weld());
  const mid = tris(doc);
  if (mid > TRIS) await doc.transform(simplify({ simplifier: MeshoptSimplifier, ratio: TRIS / mid, error: 0.002, lockBorder: false }));
  if (tris(doc) > TRIS * 1.6) await doc.transform(simplify({ simplifier: MeshoptSimplifier, ratio: (TRIS * 1.3) / tris(doc), error: fix.err || 0.02 }));
  if (tris(doc) > TRIS * 1.35) squash(doc, TRIS * 1.2, fix.err);
  await doc.transform(prune(), textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [TEX, TEX], quality: 82 }), unpartition());
  const after = tris(doc), box = getBounds(scene), body = shape(doc);
  const lost = [0, 2].some((k) => box.max[k] - box.min[k] < (full.max[k] - full.min[k]) * 0.97) || torn(shape0, outline(doc, X)); // упрощение съело ствол или крыло: повторяем бережнее
  if (lost && !(err <= 0.0012)) return run(id, err ? err / 2.5 : 0.006);
  let liteTris = 0; if (!PROPS) { // лёгкая версия для телефона
    const LT = fix.lite || 15000; let lite; for (const e of [fix.liteErr, 0.006, 0.0025, 0.001]) { // бережнее, пока не уцелеют ствол и крылья
      lite = cloneDocument(doc); lite.setLogger(doc.getLogger()); const er = e ?? fix.err;
      if (after > LT) await lite.transform(simplify({ simplifier: MeshoptSimplifier, ratio: LT / after, error: er || 0.01 }));
      if (tris(lite) > LT * 1.34) squash(lite, LT * 1.14, er);
      const q = getBounds(lite.getRoot().getDefaultScene() || lite.getRoot().listScenes()[0]); if (![0, 2].some((k) => q.max[k] - q.min[k] < (box.max[k] - box.min[k]) * 0.97) && !torn(shape0, outline(lite, X))) break;
    }
    await lite.transform(prune(), textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [512, 512], quality: 78 }), unpartition(), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
    liteTris = Math.round(tris(lite)); fs.mkdirSync('public/lite', { recursive: true }); await io.write(`public/lite/${id}.glb`, lite);
  }
  await doc.transform(meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  const out = `public/${PROPS ? 'props' : 'models'}/${id}.glb`; await io.write(out, doc);
  if (process.env.LITE) console.log(id, 'для телефона', liteTris, 'тр.');
  return { ...(err ? { err } : {}), l: box.max[0] - box.min[0], h: box.max[1] - box.min[1], w: box.max[2] - box.min[2], bl: body.sx, bh: body.sy, bw: body.sz, turned, tris: Math.round(after), from: Math.round(before), draws: root.listMeshes().reduce((s, m) => s + m.listPrimitives().length, 0), kb: Math.round(fs.statSync(out).size / 1024) };
}

const DIMS = PROPS ? 'public/props/dims.json' : 'public/models/dims.json', part = process.argv.includes('--part') ? process.argv[process.argv.indexOf('--part') + 1] : null;
let ids = process.argv.slice(2).filter((a, i, all) => a !== '--props' && a !== '--part' && all[i - 1] !== '--part');
if (!ids.length) ids = fs.readdirSync('raw/sketchfab').filter((d) => exhibits.has(d) && !exhibits.get(d).hero && !fs.existsSync(`public/models/${d}.glb`) && Date.now() - fs.statSync(`raw/sketchfab/${d}`).mtimeMs > 15000);
const res = {};
for (const id of ids) {
  try { res[id] = await run(id); const r = res[id]; console.log(id.padEnd(12), `${r.l.toFixed(1)}×${r.w.toFixed(1)}×${r.h.toFixed(1)} м`, `${r.from}→${r.tris} тр.`, r.draws, 'матер.', r.kb, 'КБ', r.turned ? `повернул на ${r.turned}°` : '', r.err ? `бережно ${r.err}` : ''); }
  catch (e) { console.log(id.padEnd(12), 'ОШИБКА', e.message.slice(0, 160)); }
}
const target = part ? `raw/dims-${part}.json` : DIMS;
const old = !part && fs.existsSync(DIMS) ? JSON.parse(fs.readFileSync(DIMS, 'utf8')) : {};
fs.writeFileSync(target, JSON.stringify({ ...old, ...res }));
