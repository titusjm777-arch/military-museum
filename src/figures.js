// Сборка фигур и мелочей фронта в одну сетку с цветом в вершинах: один вызов отрисовки на всё. Работает и в браузере, и в Node.
const hash = (x, y, z) => { let h = (x * 374761393 + y * 668265263 + z * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
export const noise3 = (x, y, z) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), s = (t) => t * t * (3 - 2 * t), u = s(x - i), v = s(y - j), w = s(z - k), L = (a, b, t) => a + (b - a) * t; return L(L(L(hash(i, j, k), hash(i + 1, j, k), u), L(hash(i, j + 1, k), hash(i + 1, j + 1, k), u), v), L(L(hash(i, j, k + 1), hash(i + 1, j, k + 1), u), L(hash(i, j + 1, k + 1), hash(i + 1, j + 1, k + 1), u), v), w); };
export const lin = (h) => [16, 8, 0].map((s) => { const v = ((h >> s) & 255) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); // 0xRRGGBB → линейный цвет
export const mul = (a, b) => { const o = new Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
export const place = (x, y, z, ry = 0, s = 1, rz = 0, rx = 0) => { const c = Math.cos(ry), n = Math.sin(ry), a = Math.cos(rz), b = Math.sin(rz), e = Math.cos(rx), f = Math.sin(rx), k = Array.isArray(s) ? s : [s, s, s]; // Ry·Rz·Rx
  const m = [c * a, b, -n * a, -c * b * e + n * f, a * e, n * b * e + c * f, c * b * f + n * e, -a * f, -n * b * f + c * e]; return [m[0] * k[0], m[1] * k[0], m[2] * k[0], 0, m[3] * k[1], m[4] * k[1], m[5] * k[1], 0, m[6] * k[2], m[7] * k[2], m[8] * k[2], 0, x, y, z, 1]; };

export class Pile { // растущая общая сетка
  constructor() { this.p = new Float32Array(30000); this.n = new Int8Array(30000); this.c = new Uint8Array(40000); this.i = new Uint32Array(60000); this.v = 0; this.t = 0; }
  room(v, t) { const up = (a, n) => { if (a.length >= n) return a; const b = new a.constructor(Math.max(n, Math.round(a.length * 1.7))); b.set(a); return b; }; this.p = up(this.p, (this.v + v) * 3); this.n = up(this.n, (this.v + v) * 3); this.c = up(this.c, (this.v + v) * 4); this.i = up(this.i, this.t + t); }
  // g: { position, normal, color, index }; col: линейный цвет; camo: [[цвет, доля], …]; glow: блеск металла 0…1
  add(g, m, col, { camo = null, scale = 5, dark = [0.03, 0.022, 0.016], shine = 0, dirt = 0 } = {}) {
    if (!g) return this; const n = g.position.length / 3; this.room(n, g.index.length); const { p, n: N, c, v: o } = this, P = g.position, Q = g.normal, C = g.color, det = m[0] * (m[5] * m[10] - m[9] * m[6]) - m[4] * (m[1] * m[10] - m[9] * m[2]) + m[8] * (m[1] * m[6] - m[5] * m[2]);
    for (let k = 0; k < n; k++) { const a = k * 3, x = P[a], y = P[a + 1], z = P[a + 2], b = (o + k) * 3, X = m[0] * x + m[4] * y + m[8] * z + m[12], Yy = m[1] * x + m[5] * y + m[9] * z + m[13], Z = m[2] * x + m[6] * y + m[10] * z + m[14]; p[b] = X; p[b + 1] = Yy; p[b + 2] = Z;
      const u = Q[a], v = Q[a + 1], w = Q[a + 2], nx = m[0] * u + m[4] * v + m[8] * w, ny = m[1] * u + m[5] * v + m[9] * w, nz = m[2] * u + m[6] * v + m[10] * w, l = 126 / (Math.hypot(nx, ny, nz) || 1); N[b] = nx * l; N[b + 1] = ny * l; N[b + 2] = nz * l;
      let q = col; if (camo) for (let s = 0; s < camo.length; s++) if (noise3(x * scale * 1.6 + s * 17 + m[12], y * scale + s * 5, z * scale * 1.6 + 3) * 0.7 + noise3(x * scale * 4 + s * 11, y * scale * 3, z * scale * 4) * 0.3 > 1 - camo[s][1]) q = camo[s][0];
      const ao = C ? C[a] : 1, d = C ? C[a + 1] : 1, low = dirt ? Math.max(0, 1 - y * 1.6) * dirt : 0, f = ao * (0.9 + 0.2 * noise3(X * 9, Yy * 9, Z * 9)), e = (o + k) * 4; for (let s = 0; s < 3; s++) { const w0 = (dark[s] + (q[s] - dark[s]) * d) * (1 - low) + [0.09, 0.065, 0.045][s] * low; c[e + s] = 255 * Math.sqrt(Math.min(1, Math.max(0, w0 * f))); } c[e + 3] = shine * 255; }
    const I = g.index, F = det < 0; for (let k = 0; k < I.length; k += 3) { this.i[this.t + k] = o + I[k]; this.i[this.t + k + 1] = o + I[k + (F ? 2 : 1)]; this.i[this.t + k + 2] = o + I[k + (F ? 1 : 2)]; } this.v += n; this.t += I.length; return this;
  }
  done() { return { position: this.p.slice(0, this.v * 3), normal: this.n.slice(0, this.v * 3), color: this.c.slice(0, this.v * 4), index: this.v < 65536 ? new Uint16Array(this.i.subarray(0, this.t)) : this.i.slice(0, this.t) }; } // цвет хранится корнем: тени без полос
}

const LEATHER = lin(0x3a2415), STEEL = lin(0x4a4d50), WOOD = lin(0x5d3a1e), GUN = lin(0x1d1e20), CLR = { wood: WOOD, metal: GUN, steel: STEEL, brass: lin(0xb08a3c), bronze: lin(0x8d6a34), leather: LEATHER, dark: lin(0x141414), stone: lin(0x8b8578), rope: lin(0x9a8560), white: lin(0xdedcd4), red: lin(0x8e1b1b), black: lin(0x171717), cloth: lin(0x8a8265), glass: lin(0x0e1418) }, SHINE = { metal: 0.6, steel: 0.75, brass: 0.8, bronze: 0.7, glass: 0.9 };
// предмет из библиотеки: все его слои сразу; tint перекрашивает слои по имени
export function item(pile, lib, name, m, tint = {}, o = {}) { const list = lib.items.get(name); if (!list) throw new Error('нет предмета ' + name); for (const [slot, g] of list) pile.add(g, m, tint[slot] ?? CLR[slot] ?? CLR.cloth, { shine: SHINE[slot] ?? 0, ...o, camo: slot === 'paint' || slot === 'cloth' ? o.camo : null }); }
// солдат: u форма, pose поза, m место; w: оружие вместо обычного
export function soldier(pile, lib, u, pose, m, w = u.weapon) {
  const L = lib.items.get(pose), g = (s) => L.get(s), fr = lib.frames[pose], P = (s, c, o) => { const q = g(s); if (q) pile.add(q, m, c, { dirt: u.dirt ?? 0, ...o }); }, camo = u.bodycamo ? null : u.camo, at = (f) => mul(m, fr[f]), skin = u.skin ?? lin(0xb98a6c), top = g(u.top ?? 'jacket') ? u.top ?? 'jacket' : 'jacket';
  P(top === 'lamellar' ? 'coat' : top, u.c, { camo, scale: u.scale ?? 5 }); if (top === 'lamellar') P('lamellar', u.armor ?? STEEL, { shine: 0.55 }); P('legs', u.legs ?? u.c, { camo: u.legcamo === false ? null : camo, scale: u.scale ?? 5 }); P(u.boot ?? 'boot', u.bootc ?? lin(0x1c1712), { shine: u.boot === 'shoe' ? 0 : 0.12 }); P('hand', u.glove ?? skin); P('neck', u.scarf ?? skin);
  for (const s of u.gear ?? []) { const [n, c, k] = [].concat(s); P(n, c ?? u.gearc ?? LEATHER, { camo: k ? camo : null }); }
  const H = at('head'); pile.add(lib.items.get('head' + (u.beard ?? 0)).get('skin'), H, skin, { dark: u.hair ?? [0.03, 0.02, 0.014] }); if (u.hat) item(pile, lib, u.hat, H, u.hatt ?? {}, { camo: u.hatcamo ? u.camo : null, scale: 7 });
  if (w) { const [n, f, t] = [].concat(w); item(pile, lib, n, at(f ?? 'weapon'), t ?? {}); } if (u.extra) item(pile, lib, u.extra, H, { cloth: u.c }); for (const [n, f, t] of u.also ?? []) item(pile, lib, n, at(f), t ?? {});
}
