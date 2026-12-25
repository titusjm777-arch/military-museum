// Проверка происхождения: модели, вытащенные из игр, в музей не берём, даже если на них стоит CC.
// Читает описание выбранной модели; если она плохая, перебирает остальные варианты. Итог: catalog/vet.json {uid: причина | ''}
import fs from 'fs';
const J = (f) => JSON.parse(fs.readFileSync(f, 'utf8')), V = fs.existsSync('catalog/vet.json') ? J('catalog/vet.json') : {}, L = { 1: J('catalog/candidates.json'), 2: J('catalog/candidates2.json'), 3: J('catalog/candidates3.json') };
if (fs.existsSync('catalog/candidates4.json')) L[4] = J('catalog/candidates4.json');
const BAD = /\bripp(ed|ing|er)\b|\brip (from|of)\b|\bfor the rip\b|extracted from|datamin|imported from the game|(model|asset|mesh|port(ed)?|taken|converted) from (the )?(game|war ?thunder|world of tanks|wot|squad|arma|call to arms|wargame|combat mission|battlefield|cod|call of duty|armored warfare|men of war|steel division|warno|gta|roblox)|из (игры|world of tanks|war ?thunder)|not my (original )?(model|work)|not mine|i (did not|didn'?t) (make|create)|do not assign authorship|\bgmod\b|все права|credits? to the (creator|owner)/i;
const USERS = /^(42manako|MMD_SonicNewYear|Jeyhun1985|OUTPISTON|VTX|Hamster6465|Mr_Chiko|unhappy_nation|Muhamad Mirza Arrafi|Scout|scout\.|STALKER|STALKER72|SB-129|Quasar|mansoorsajidp|Rhine_Lab_Muelsyse|Ford mondeo|tnikita|Ege|EgeLanso_Dev|Hita|L_elo|KojfDiscord|Johnan1|mistermanbruh|LM3D|lm9241221|BFJFFK|FlashPoint|FlashPoin|610member|barking_dogo)$/i, nap = (t) => new Promise((r) => setTimeout(r, t)); let n = 0;
async function vet(c) {
  if (c.uid in V) return V[c.uid]; if (USERS.test(c.user)) return (V[c.uid] = 'автор выкладывает модели из игр');
  for (let k = 0; k < 8; k++) { const r = await fetch('https://api.sketchfab.com/v3/models/' + c.uid, { signal: AbortSignal.timeout(15000) }).catch(() => null); n++;
    if (!r || r.status === 429) { await nap(20000); continue; } if (!r.ok) return (V[c.uid] = 'недоступна ' + r.status);
    const j = await r.json(), t = (j.name + ' ¦ ' + (j.description || '') + ' ¦ ' + (j.tags || []).map((q) => q.name).join(', ')).replace(/\s+/g, ' '), m = t.match(BAD); await nap(700); if (!j.isDownloadable) return (V[c.uid] = 'не скачивается');
    return (V[c.uid] = m ? t.slice(Math.max(0, m.index - 30), m.index + 60) : ''); }
  return null;
}
const lines = ['catalog/exhibits.txt', 'catalog/exhibits3.txt', 'catalog/exhibits4.txt'].filter((f) => fs.existsSync(f)).flatMap((f) => fs.readFileSync(f, 'utf8').split('\n')).filter((l) => l && l[0] !== '#');
const used = new Set(), res = {};
for (const l of lines) { const p = l.split('|'), m = p[0].match(/^(1b?|2|3|4):(.+?)#(\d)/), e = L[m[1] === '1b' ? 2 : m[1]].find((x) => x.name === m[2]), i0 = m[3] - 1; if (!e) continue;
  const order = [e.c[i0], ...e.c.filter((_, i) => i !== i0)].filter(Boolean); let ok = null;
  for (const c of order) { if (used.has(c.uid)) continue; if ((await vet(c)) === '') { ok = c; break; } } if (ok) used.add(ok.uid);
  res[p[1]] = !ok ? 'НЕТ ЗАМЕНЫ' : ok === order[0] ? 'ок' : 'замена #' + (e.c.indexOf(ok) + 1); fs.writeFileSync('catalog/vet.json', JSON.stringify(V, null, 1)); }
fs.writeFileSync('raw/vet-result.json', JSON.stringify(res)); const by = {}; for (const k in res) (by[res[k][0] === 'з' ? 'замена' : res[k]] ??= []).push(k + (res[k][0] === 'з' ? res[k].slice(6) : '')); for (const k in by) console.log(k, by[k].length, k === 'ок' ? '' : by[k].join(' ')); console.log('запросов', n);
