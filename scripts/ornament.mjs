// Узбекский орнамент: рисуем бесшовные плитки векторами и печатаем в текстуры (цвет, рельеф, блеск).
// node scripts/ornament.mjs
import sharp from 'sharp';
const S = 1024, OUT = 'public/textures/';
const pt = (cx, cy, r, a) => [cx + r * Math.cos(a), cy + r * Math.sin(a)].map((v) => v.toFixed(2)).join(',');
const star = (cx, cy, R, n = 8, k = 0.7654, rot = 0) => Array.from({ length: n * 2 }, (_, i) => pt(cx, cy, i % 2 ? R * k : R, rot + (i * Math.PI) / n)).join(' ');
const poly = (p, fill, stroke = 'none', w = 0, x = '') => `<polygon points="${p}" fill="${fill}" stroke="${stroke}" stroke-width="${w}" stroke-linejoin="miter" ${x}/>`;
const grid = (n, f) => { const U = S / n; let s = ''; for (let i = -1; i <= n; i++) for (let j = -1; j <= n; j++) s += f((i + 0.5) * U, (j + 0.5) * U, U); return s; };
const svg = (bg, body) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}"><rect width="${S}" height="${S}" fill="${bg}"/>${body}</svg>`);

// Звезда и крест: звёзды касаются лучами, между ними сами собой получаются кресты
function khatam(c, n) {
  return grid(n, (x, y, U) => { // узор в крестах (углы ячейки)
    const X = x + U / 2, Y = y + U / 2; let s = '';
    for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2 + Math.PI / 4 * 0; s += poly([pt(X, Y, U * 0.11, a), pt(X, Y, U * 0.2, a - 0.3), pt(X, Y, U * 0.33, a), pt(X, Y, U * 0.2, a + 0.3)].join(' '), c.petal2, c.line, U * 0.008); }
    return s + poly(star(X, Y, U * 0.125), c.core2, c.line, U * 0.012) + poly(star(X, Y, U * 0.055), c.gold);
  }) + grid(n, (x, y, U) => {
    let s = poly(star(x, y, U * 0.5), c.star, c.line, U * 0.05) + poly(star(x, y, U * 0.5), 'none', c.gold, U * 0.016);
    for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; s += poly([pt(x, y, U * 0.19, a), pt(x, y, U * 0.29, a - 0.24), pt(x, y, U * 0.415, a), pt(x, y, U * 0.29, a + 0.24)].join(' '), c.petal, c.line, U * 0.012); }
    for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4 + Math.PI / 8; s += `<circle cx="${x + U * 0.285 * Math.cos(a)}" cy="${y + U * 0.285 * Math.sin(a)}" r="${U * 0.021}" fill="${c.gold}"/>`; }
    return s + poly(star(x, y, U * 0.2), c.core, c.line, U * 0.014) + poly(star(x, y, U * 0.115, 8, 0.7654, Math.PI / 8), c.petal, c.gold, U * 0.01) + `<circle cx="${x}" cy="${y}" r="${U * 0.03}" fill="${c.core}"/>`;
  });
}
// Фриз ислими: два встречных побега, в просветах розетки и пальметты, по краям каймы
function islimi(c) {
  const mid = S / 2, A = 205, W = 256, f = (x, s) => mid + s * A * Math.sin((x / S) * Math.PI * 4); let s = '';
  const stem = (sg, w, col) => `<polyline fill="none" stroke="${col}" stroke-width="${w}" points="${Array.from({ length: 321 }, (_, i) => { const x = -80 + i * 3.7; return x.toFixed(1) + ',' + f(x, sg).toFixed(1); }).join(' ')}"/>`;
  const leaf = (x, y, a, l, w, col) => `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${a.toFixed(1)})"><path d="M0 0C${l * 0.2} ${-w} ${l * 0.7} ${-w} ${l} ${-w * 0.25}C${l * 0.75} ${w * 0.35} ${l * 0.35} ${w * 0.75} 0 0Z" fill="${col}" stroke="${c.line}" stroke-width="4"/></g>`;
  for (const sg of [1, -1]) s += stem(sg, 20, c.line) + stem(sg, 10, sg > 0 ? c.star : c.petal2);
  for (const sg of [1, -1]) for (let i = -2; i < 34; i++) { const x = i * 32 + 16, t = (Math.atan2(f(x + 1, sg) - f(x - 1, sg), 2) * 180) / Math.PI; if (Math.abs(((x + 128) % 256 + 256) % 256 - 128) < 26) continue; s += leaf(x, f(x, sg), t + (i % 2 ? 48 : -48), 62, 20, i % 2 ? c.star : c.petal2); }
  const flower = (x, y, r) => { let q = ''; for (let i = 0; i < 8; i++) q += poly([pt(x, y, r * 0.3, (i * Math.PI) / 4), pt(x, y, r * 0.75, (i * Math.PI) / 4 - 0.33), pt(x, y, r * 1.12, (i * Math.PI) / 4), pt(x, y, r * 0.75, (i * Math.PI) / 4 + 0.33)].join(' '), i % 2 ? c.star : c.petal2, c.line, 4); return q + poly(star(x, y, r * 0.62), c.core, c.line, 5) + poly(star(x, y, r * 0.42, 8, 0.7654, Math.PI / 8), c.gold) + poly(star(x, y, r * 0.2), c.petal); };
  for (let k = -1; k < 5; k++) { s += flower((k + 0.5) * W, mid, 92); const x = k * W; s += poly(star(x, mid, 46), c.core, c.line, 5) + poly(star(x, mid, 28), c.gold);
    for (const d of [-1, 1]) { const y = mid + d * 178; for (const q of [-58, 0, 58]) s += leaf(x, y + d * 40, d * -90 * -1 + 180 + q, 104, q ? 26 : 32, q ? c.petal2 : c.star); s += `<circle cx="${x}" cy="${y + d * 42}" r="17" fill="${c.gold}" stroke="${c.line}" stroke-width="5"/>`; } }
  for (const [y, d] of [[0, 1], [S, -1]]) {
    s += `<rect x="0" y="${d > 0 ? 0 : S - 150}" width="${S}" height="150" fill="${c.star}"/><rect x="0" y="${d > 0 ? 138 : S - 152}" width="${S}" height="14" fill="${c.gold}"/><rect x="0" y="${d > 0 ? 0 : S - 16}" width="${S}" height="16" fill="${c.gold}"/>`;
    for (let i = 0; i <= 8; i++) { const x = i * 128; s += poly(star(x, y + d * 77, 50), c.line) + poly(star(x, y + d * 77, 30), c.petal); if (i < 8) s += poly([[x + 64, y + d * 45], [x + 80, y + d * 77], [x + 64, y + d * 109], [x + 48, y + d * 77]].map((q) => q.join(',')).join(' '), c.gold); }
  }
  return s;
}
// Шамса: большая круглая розетка на пол вокруг памятника
function shamsa(c) {
  const m = S / 2; let s = `<circle cx="${m}" cy="${m}" r="${m - 2}" fill="${c.petal}"/><circle cx="${m}" cy="${m}" r="${m - 10}" fill="none" stroke="${c.gold}" stroke-width="10"/>`;
  for (let i = 0; i < 32; i++) { const [x, y] = pt(m, m, m - 46, (i * Math.PI) / 16).split(',').map(Number); s += poly(star(x, y, 30), c.core) + poly(star(x, y, 17), c.star); }
  s += `<circle cx="${m}" cy="${m}" r="${m - 80}" fill="${c.star}" stroke="${c.line}" stroke-width="7"/>`;
  for (const [R, r0, col, w, off] of [[424, 250, c.petal, 0.115, 0], [410, 300, c.core, 0.055, 0.5], [330, 180, c.petal2, 0.13, 0.5]]) for (let i = 0; i < 16; i++) { const a = ((i + off) * Math.PI) / 8; s += poly([pt(m, m, r0, a), pt(m, m, (R + r0) / 2, a - w), pt(m, m, R, a), pt(m, m, (R + r0) / 2, a + w)].join(' '), col, c.line, 5); }
  return s + poly(star(m, m, 262, 16, 0.86), c.petal, c.line, 8) + poly(star(m, m, 200, 16, 0.86), c.core, c.gold, 8);
}
// Панджара: сквозная решётка для окон
const panjara = () => { const U = S / 2; let s = ''; const L = (p, w) => `<polygon points="${p}" fill="none" stroke="#fff" stroke-width="${w}"/>`;
  for (let i = -1; i <= 2; i++) for (let j = -1; j <= 2; j++) { const x = (i + 0.5) * U, y = (j + 0.5) * U; s += L(star(x, y, U * 0.5), 26) + L(star(x, y, U * 0.27), 18) + L(star(x + U / 2, y + U / 2, U * 0.13), 18); for (let k = 0; k < 8; k++) { const a = (k * Math.PI) / 4, [x0, y0] = pt(x, y, U * 0.27, a).split(','), [x1, y1] = pt(x, y, U * 0.5, a).split(','); s += `<line x1="${x0}" y1="${y0}" x2="${x1}" y2="${y1}" stroke="#fff" stroke-width="18"/>`; } for (let k = 0; k < 4; k++) { const a = (k * Math.PI) / 2, [x0, y0] = pt(x + U / 2, y + U / 2, U * 0.13, a).split(','), [x1, y1] = pt(x + U / 2, y + U / 2, U * 0.5, a).split(','); s += `<line x1="${x0}" y1="${y0}" x2="${x1}" y2="${y1}" stroke="#fff" stroke-width="18"/>`; } }
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}">${s}</svg>`); };
const TILE = { star: '#1c9aa6', petal: '#143f94', petal2: '#49c3c4', core: '#f4eddc', core2: '#f4eddc', line: '#f4eddc', gold: '#d79c33' };
const FLOOR = { star: '#d9cdb8', petal: '#6f8f98', petal2: '#c0a47e', core: '#efe7d8', core2: '#e9dfcd', line: '#8d7f6a', gold: '#b5895a' };
const CREAM = { star: '#ece2cf', petal: '#e2d5bd', petal2: '#e2d5bd', core: '#f3ebdb', core2: '#f3ebdb', line: '#f6f0e3', gold: '#d8c39a' };
const WOOD = { star: '#7d4d2b', petal: '#5f371d', petal2: '#6b4124', core: '#8c5a34', core2: '#8c5a34', line: '#94623b', gold: '#a87443' };
// карта высот: линии выше фона
const H = { star: '#777', petal: '#4a4a4a', petal2: '#505050', core: '#a0a0a0', core2: '#a0a0a0', line: '#fff', gold: '#d8d8d8' };

async function normal(height, strength, file) {
  const { data } = await sharp(height).greyscale().blur(1.6).raw().toBuffer({ resolveWithObject: true }), o = Buffer.alloc(S * S * 3), at = (x, y) => data[((y + S) % S) * S + ((x + S) % S)] / 255;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const dx = (at(x - 1, y) - at(x + 1, y)) * strength, dy = (at(x, y + 1) - at(x, y - 1)) * strength, l = Math.hypot(dx, dy, 1), i = (y * S + x) * 3; o[i] = (dx / l * 0.5 + 0.5) * 255; o[i + 1] = (-dy / l * 0.5 + 0.5) * 255; o[i + 2] = (1 / l * 0.5 + 0.5) * 255; }
  await sharp(o, { raw: { width: S, height: S, channels: 3 } }).jpeg({ quality: 88 }).toFile(file);
}
async function make(name, bg, body, hbody, rough, strength, grain = 10) {
  const noise = Buffer.alloc(S * S * 3); let q = 12345; for (let i = 0; i < S * S; i++) { q = (q * 1103515245 + 12345) & 0x7fffffff; const v = 128 + (((q >> 8) % 256) - 128) * (grain / 128); noise[i * 3] = noise[i * 3 + 1] = noise[i * 3 + 2] = v; }
  const n = await sharp(noise, { raw: { width: S, height: S, channels: 3 } }).blur(1.2).png().toBuffer();
  await sharp(svg(bg, body)).composite([{ input: n, blend: 'soft-light' }]).removeAlpha().jpeg({ quality: 86 }).toFile(`${OUT}${name}_d.jpg`);
  await normal(svg('#2c2c2c', hbody), strength, `${OUT}${name}_n.jpg`);
  await sharp({ create: { width: 64, height: 64, channels: 3, background: { r: 255, g: Math.round(rough * 255), b: 0 } } }).jpeg({ quality: 95 }).toFile(`${OUT}${name}_a.jpg`);
}
await Promise.all([
  make('koshin', '#123a86', khatam(TILE, 2), khatam(H, 2), 0.28, 2.2),
  make('girihfloor', '#c9bba3', khatam(FLOOR, 2), khatam({ ...H, line: '#888', gold: '#888' }, 2), 0.35, 0.5),
  make('islimi', '#123a86', islimi(TILE), islimi(H), 0.3, 2.2),
  make('ganch', '#d9ccb2', khatam(CREAM, 2), khatam(H, 2), 0.85, 5),
  make('oyma', '#4a2914', khatam(WOOD, 2), khatam(H, 2), 0.6, 5, 26),
]);
await sharp(panjara()).resize(512).webp({ quality: 85 }).toFile(`${OUT}panjara.webp`);
await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}">${shamsa({ ...FLOOR, petal: '#2f6f8c', star: '#d9cdb8', petal2: '#4fa3a8' })}</svg>`)).webp({ quality: 88 }).toFile(`${OUT}shamsa.webp`);
await sharp(await Promise.all(['koshin_d.jpg', 'islimi_d.jpg', 'girihfloor_d.jpg', 'shamsa.webp', 'panjara.webp'].map((n) => sharp(`${OUT}${n}`).flatten({ background: '#333' }).resize(400).toBuffer())).then(async (b) => sharp({ create: { width: 2000, height: 400, channels: 3, background: '#000' } }).composite(b.map((input, i) => ({ input, left: i * 400, top: 0 }))).jpeg().toBuffer())).toFile('raw/ornament.jpg');
await sharp(`${OUT}islimi_d.jpg`).resize(256).jpeg({ quality: 80 }).toFile('public/textures/islimi_ui.jpg');
console.log('орнамент готов');
