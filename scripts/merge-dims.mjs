// Сливает габариты из параллельных запусков process.mjs --part N в public/models/dims.json
import fs from 'fs'; const P = 'public/models/dims.json', d = JSON.parse(fs.readFileSync(P)); let n = 0;
for (const f of fs.readdirSync('raw').filter((f) => /^dims-.+\.json$/.test(f))) { const x = JSON.parse(fs.readFileSync('raw/' + f)); Object.assign(d, x); n += Object.keys(x).length; fs.unlinkSync('raw/' + f); }
fs.writeFileSync(P, JSON.stringify(d)); console.log('добавлено', n, 'всего', Object.keys(d).length);
