// Материалы для браузера: raw/textures/*.jpg → public/textures/*.webp (компьютер) и public/textures/lite/*.webp (телефон, 512).
// Карта освещения: raw/textures/hangar.hdr → 256×128. Исходники кладут сюда polyhaven.mjs и ornament.mjs.
import fs from 'fs'; import sharp from 'sharp'; import { HDRLoader } from 'three/addons/loaders/HDRLoader.js'; import { FloatType } from 'three';
const S = 'raw/textures/', D = 'public/textures/', L = D + 'lite/'; fs.mkdirSync(L, { recursive: true }); let a = 0, b = 0;
const list = fs.readdirSync(S).filter((f) => /\.(jpg|webp)$/.test(f));
await Promise.all([0, 1, 2, 3].map(async (k) => { for (let i = k; i < list.length; i += 4) { const f = list[i], n = f.replace(/\.\w+$/, '.webp'), q = /_n\./.test(f) ? 82 : 76;
  const x = (await sharp(S + f).resize({ width: 1024, withoutEnlargement: true }).webp({ quality: q }).toFile(D + n)).size, y = (await sharp(S + f).resize({ width: /shamsa/.test(f) ? 768 : 512, withoutEnlargement: true }).webp({ quality: q - 8 }).toFile(L + n)).size; a += x; b += y; } }));
if (fs.existsSync(S + 'hangar.hdr')) { const h = fs.readFileSync(S + 'hangar.hdr'), t = new HDRLoader().setDataType(FloatType).parse(h.buffer.slice(h.byteOffset, h.byteOffset + h.length)), W = 256, H = 128, sx = t.width / W, sy = t.height / H, o = Buffer.alloc(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const c = [0, 0, 0]; let n = 0; for (let j = Math.floor(y * sy); j < (y + 1) * sy; j++) for (let i = Math.floor(x * sx); i < (x + 1) * sx; i++) { const p = (j * t.width + i) * 4; c[0] += t.data[p]; c[1] += t.data[p + 1]; c[2] += t.data[p + 2]; n++; }
    const v = c.map((q) => q / n), m = Math.max(...v), e = m > 1e-32 ? Math.floor(Math.log2(m)) + 1 : 0, s = m > 1e-32 ? 256 / 2 ** e : 0; o.set([...v.map((q) => Math.min(255, Math.floor(q * s))), m > 1e-32 ? e + 128 : 0], (y * W + x) * 4); }
  fs.writeFileSync(D + 'hangar.hdr', Buffer.concat([Buffer.from(`#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y ${H} +X ${W}\n`), o])); }
console.log('файлов', list.length, '| компьютер', (a / 1e6).toFixed(1), 'МБ | телефон', (b / 1e6).toFixed(1), 'МБ');
