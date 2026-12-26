// Лепка плавных форм: поля расстояний → сетка (surface nets) → упрощение. Метры, x вперёд, y вверх, z вправо.
import { MeshoptSimplifier } from 'meshoptimizer';
await MeshoptSimplifier.ready;
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = (a) => Math.hypot(...a), nrm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
// суставчатый конус со скруглением
export const cone = (a, b, r0, r1 = r0) => { const d = sub(b, a), L = dot(d, d) || 1e-9; return (p) => { const q = [p[0] - a[0], p[1] - a[1], p[2] - a[2]], t = cl((q[0] * d[0] + q[1] * d[1] + q[2] * d[2]) / L); return Math.hypot(q[0] - d[0] * t, q[1] - d[1] * t, q[2] - d[2] * t) - (r0 + (r1 - r0) * t); }; };
// эллипсоид; axes: три орта (по умолчанию мировые)
export const ell = (c, r, ax = null) => (p) => { let q = [p[0] - c[0], p[1] - c[1], p[2] - c[2]]; if (ax) q = [dot(q, ax[0]), dot(q, ax[1]), dot(q, ax[2])]; const a = Math.hypot(q[0] / r[0], q[1] / r[1], q[2] / r[2]), b = Math.hypot(q[0] / (r[0] * r[0]), q[1] / (r[1] * r[1]), q[2] / (r[2] * r[2])); return b < 1e-9 ? -Math.min(...r) : (a * (a - 1)) / b; };
export const box = (c, h, r = 0.01, ax = null) => (p) => { let q = [p[0] - c[0], p[1] - c[1], p[2] - c[2]]; if (ax) q = [dot(q, ax[0]), dot(q, ax[1]), dot(q, ax[2])]; const x = Math.abs(q[0]) - h[0] + r, y = Math.abs(q[1]) - h[1] + r, z = Math.abs(q[2]) - h[2] + r; return Math.hypot(Math.max(x, 0), Math.max(y, 0), Math.max(z, 0)) + Math.min(0, Math.max(x, y, z)) - r; };
export const plane = (n, d) => (p) => dot(p, n) - d;
export const uni = (...f) => (p) => { let m = 1e9; for (const g of f) { const d = g(p); if (d < m) m = d; } return m; };
export const smooth = (k, ...f) => (p) => { let m = f[0](p); for (let i = 1; i < f.length; i++) { const d = f[i](p), h = cl(0.5 + (0.5 * (d - m)) / k); m = d * (1 - h) + m * h - k * h * (1 - h); } return m; };
export const cut = (a, b, k = 0.004) => (p) => { const x = a(p), y = -b(p), h = cl(0.5 - (0.5 * (y - x)) / k); return y * (1 - h) + x * h + k * h * (1 - h); }; // a без b
export const both = (a, b) => (p) => Math.max(a(p), b(p));
export const grow = (f, r) => (p) => f(p) - r;
// объёмный шум для складок ткани
const hash = (x, y, z) => { let h = (x * 374761393 + y * 668265263 + z * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
export const noise = (x, y, z) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), s = (t) => t * t * (3 - 2 * t), u = s(x - i), v = s(y - j), w = s(z - k), L = (a, b, t) => a + (b - a) * t; return L(L(L(hash(i, j, k), hash(i + 1, j, k), u), L(hash(i, j + 1, k), hash(i + 1, j + 1, k), u), v), L(L(hash(i, j, k + 1), hash(i + 1, j, k + 1), u), L(hash(i, j + 1, k + 1), hash(i + 1, j + 1, k + 1), u), v), w); };
export const cloth = (f, amp = 0.007, s = 17, seed = 0) => (p) => { const d = f(p); if (Math.abs(d) > 0.05) return d; const n = noise(p[0] * s + seed, p[1] * s * 0.55 + seed, p[2] * s) * 0.65 + noise(p[0] * s * 2.1, p[1] * s * 1.3 + 9, p[2] * s * 2.1) * 0.35; return d - (n - 0.5) * 2 * amp; };

// Сетка поля f в коробке [lo, hi] с шагом h, упрощённая до tri треугольников. ao: поле всей фигуры для мягких теней, mask(p) → 0…1 (0 = тёмный: волосы, глаза)
export function mesh(f, lo, hi, h, { tri = 900, err = 0.02, ao = f, mask = null } = {}) {
  const n = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i]) / h) + 1), [nx, ny, nz] = n, V = new Float32Array(nx * ny * nz), at = (i, j, k) => (k * ny + j) * nx + i;
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) V[at(i, j, k)] = f([lo[0] + i * h, lo[1] + j * h, lo[2] + k * h]);
  const id = new Int32Array(nx * ny * nz).fill(-1), P = [], I = [];
  for (let k = 0; k + 1 < nz; k++) for (let j = 0; j + 1 < ny; j++) for (let i = 0; i + 1 < nx; i++) { let s = 0, c = [0, 0, 0], m = 0; const v = [0, 1, 2, 3, 4, 5, 6, 7].map((q) => V[at(i + (q & 1), j + ((q >> 1) & 1), k + (q >> 2))]); for (const x of v) if (x < 0) m++; if (m === 0 || m === 8) continue;
    for (const [a, b] of [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]]) if (v[a] < 0 !== v[b] < 0) { const t = v[a] / (v[a] - v[b]); for (let q = 0; q < 3; q++) c[q] += ((a >> q) & 1) + (((b >> q) & 1) - ((a >> q) & 1)) * t; s++; }
    id[at(i, j, k)] = P.length / 3; P.push(lo[0] + (i + c[0] / s) * h, lo[1] + (j + c[1] / s) * h, lo[2] + (k + c[2] / s) * h); }
  const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; flip ? I.push(a, c, b, a, d, c) : I.push(a, b, c, a, c, d); };
  for (let k = 1; k + 1 < nz; k++) for (let j = 1; j + 1 < ny; j++) for (let i = 1; i + 1 < nx; i++) { const v = V[at(i, j, k)] < 0;
    if (v !== V[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], !v);
    if (v !== V[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], !v);
    if (v !== V[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], !v); }
  if (!I.length) return null;
  let pos = new Float32Array(P), ix = new Uint32Array(I); if (ix.length / 3 > tri) [ix] = MeshoptSimplifier.simplify(ix, pos, 3, tri * 3, err, []);
  const map = new Int32Array(pos.length / 3).fill(-1), Q = [], J = new Uint32Array(ix.length); for (let i = 0; i < ix.length; i++) { const v = ix[i]; if (map[v] < 0) { map[v] = Q.length / 3; Q.push(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]); } J[i] = map[v]; }
  const N = new Float32Array(Q.length), C = new Float32Array(Q.length), e = h * 0.7;
  for (let i = 0; i < Q.length; i += 3) { const p = [Q[i], Q[i + 1], Q[i + 2]], g = nrm([0, 1, 2].map((a) => { const u = [...p], w = [...p]; u[a] += e; w[a] -= e; return f(u) - f(w); })); N.set(g, i);
    let o = 0, w = 0; for (const s of [0.02, 0.05, 0.1, 0.18]) { const d = ao(add(p, g, s)); o += Math.max(0, s - d) / s / (1 + s * 6); w += 1 / (1 + s * 6); } C[i] = 1 - 0.8 * cl(o / w); C[i + 1] = mask ? mask(p) : 1; C[i + 2] = 1; }
  return { position: new Float32Array(Q), normal: N, color: C, index: J };
}
// два звена от a до c, изгиб в сторону pole; возвращает средний сустав и конец
export function bend(a, c, l1, l2, pole) { let d = sub(c, a), L = len(d); const m = (l1 + l2) * 0.998; if (L > m) { c = add(a, nrm(d), m); d = sub(c, a); L = m; } const u = nrm(d), x = (L * L + l1 * l1 - l2 * l2) / (2 * L), y = Math.sqrt(Math.max(0, l1 * l1 - x * x)), v = nrm(sub(pole, [u[0] * dot(pole, u), u[1] * dot(pole, u), u[2] * dot(pole, u)])); return [add(add(a, u, x), v, y), c]; }
