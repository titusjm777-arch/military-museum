// Та же проверка происхождения, но через поиск: описание приходит вместе с выдачей. Пишет catalog/vet.json
import fs from 'fs';
const src = fs.readFileSync('scripts/vet.mjs', 'utf8'), BAD = eval(src.match(/const BAD = (\/.+\/i);/)[1]), USERS = eval(src.match(/const USERS = (\/.+?\/i)/)[1]);
const V = fs.existsSync('catalog/vet.json') ? JSON.parse(fs.readFileSync('catalog/vet.json')) : {}, E = JSON.parse(fs.readFileSync('catalog/exhibits.json')).filter((e) => !(e.src.uid in V)); let i = 0; const lost = [], t0 = Date.now();
for (const e of E) if (USERS.test(e.src.author)) V[e.src.uid] = 'автор выкладывает модели из игр';
const Q = E.filter((e) => !(e.src.uid in V));
await Promise.all([0, 1, 2].map(async () => { while (i < Q.length) { const e = Q[i++]; let hit = null;
  for (const q of [e.src.title.replace(/[^\p{L}\p{N}\s-]/gu, ' ').replace(/\s+/g, ' ').trim(), e.src.title.split(/[\s(|]+/).slice(0, 3).join(' ') + ' ' + e.src.author]) { for (let k = 0; k < 6; k++) { const r = await fetch('https://api.sketchfab.com/v3/search?' + new URLSearchParams({ type: 'models', q, downloadable: 'true', count: '24' }), { signal: AbortSignal.timeout(15000) }).catch(() => null); if (r?.ok) { hit = (await r.json()).results.find((x) => x.uid === e.src.uid); break; } await new Promise((s) => setTimeout(s, 5000)); } if (hit) break; }
  if (!hit) { lost.push(e.id); continue; } const t = (hit.name + ' ¦ ' + (hit.description || '') + ' ¦ ' + (hit.tags || []).map((q) => q.name).join(', ')).replace(/\s+/g, ' '), m = t.match(BAD); V[e.src.uid] = m ? hit.user.username + ': ' + t.slice(Math.max(0, m.index - 40), m.index + 70) : ''; fs.writeFileSync('catalog/vet.json', JSON.stringify(V, null, 1)); } }));
fs.writeFileSync('catalog/vet.json', JSON.stringify(V, null, 1)); console.log('проверено', Object.keys(V).length, 'не нашёл', lost.length, lost.join(' '), 'осталось', Q.length - i, Math.round((Date.now() - t0) / 1000) + 'с');
for (const e of E) if (V[e.src.uid] && !USERS.test(e.src.author)) console.log(e.id, '|', V[e.src.uid]);
