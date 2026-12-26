// raw/fronts/shots/<фронт>.jpg (снимки экрана с поля) → public/fronts/thumb/<фронт>.webp для панели «Фронты»
import fs from 'fs'; import sharp from 'sharp';
fs.mkdirSync('public/fronts/thumb', { recursive: true }); let kb = 0;
for (const f of fs.readdirSync('raw/fronts/shots')) { const im = sharp('raw/fronts/shots/' + f), { width: w, height: h } = await im.metadata(), H = Math.round((w * 10) / 16 * 0.9); kb += (await im.extract({ left: 0, top: Math.round((h - H) * 0.55), width: w, height: H }).resize(480, 270).sharpen({ sigma: 0.6 }).webp({ quality: 74 }).toFile('public/fronts/thumb/' + f.replace('.jpg', '.webp'))).size / 1024; }
const need = JSON.parse(fs.readFileSync('catalog/fronts.json')).map((f) => f.id).filter((id) => !fs.existsSync(`public/fronts/thumb/${id}.webp`)); console.log('снимков', fs.readdirSync('public/fronts/thumb').length, Math.round(kb), 'КБ; не хватает:', need.join(' ') || 'ничего');
