// Повторный поиск честных моделей: без выдранных из игр. node scripts/research.mjs → catalog/candidates4.json
import fs from 'fs';
const src = fs.readFileSync('scripts/vet.mjs', 'utf8'), BAD = eval(src.match(/const BAD = (\/.+\/i);/)[1]), USERS = eval(src.match(/const USERS = (\/.+?\/i)/)[1]);
const junk = /toy|lego|chibi|cockpit|crash|wreck|destroyed|turret only|roblox|minecraft|star wars|\bpack\b|collection|printable|\bstl\b|engine|cartoon|interior|papercraft|voxel|plush|warhammer|40k/i;
const L = fs.readFileSync('scripts/list4.txt', 'utf8').trim().split('\n').map((l) => { const p = l.split('|'); return { name: p[0], q: p[1], re: new RegExp(p.slice(2).join('|'), 'i') }; }); let i = 0;
const get = async (p) => { for (let k = 0; k < 12; k++) { const r = await fetch('https://api.sketchfab.com/v3/search?' + new URLSearchParams(p), { signal: AbortSignal.timeout(20000) }).catch(() => null); if (r?.ok) return (await r.json()).results; await new Promise((s) => setTimeout(s, 6000)); } throw new Error('нет ответа'); };
await Promise.all([0, 1, 2].map(async () => { while (i < L.length) { const e = L[i++]; try {
  const b = { type: 'models', q: e.q, downloadable: 'true', count: '24' }, m = new Map(); for (const p of [b, { ...b, sort_by: '-likeCount' }]) for (const x of await get(p)) m.set(x.uid, x);
  const all = [...m.values()].filter((x) => e.re.test(x.name) && /^CC/.test(x.license?.label || '') && !/NoDeriv/.test(x.license.label) && x.archives?.gltf?.size < 1.1e8 && x.faceCount > 1500 && x.faceCount < 1.5e6), tx = (x) => x.name + ' ' + (x.description || '') + ' ' + (x.tags || []).map((t) => t.name).join(' ');
  e.dirty = all.filter((x) => BAD.test(tx(x)) || USERS.test(x.user?.username) || USERS.test(x.user?.displayName)).length;
  e.c = all.filter((x) => !BAD.test(tx(x)) && !USERS.test(x.user?.username) && !USERS.test(x.user?.displayName) && !junk.test(x.name)).map((x) => ({ uid: x.uid, name: x.name, user: x.user?.displayName, lic: x.license.label, faces: x.faceCount, mb: +(x.archives.gltf.size / 1e6).toFixed(1), likes: x.likeCount, url: x.viewerUrl, thumb: x.thumbnails?.images?.sort((p, q) => p.width - q.width).find((t) => t.width >= 250)?.url })).sort((p, q) => q.likes - p.likes).slice(0, 6);
} catch (x) { e.c = []; e.err = x.message; } } }));
fs.writeFileSync('catalog/candidates4.json', JSON.stringify(L.map(({ re, ...e }) => e), null, 1));
console.log('всего', L.length, 'пусто:', L.filter((e) => !e.c.length).map((e) => e.name + '(' + (e.err || e.dirty) + ')').join(' ')); console.log('вариантов', L.reduce((s, e) => s + e.c.length, 0));
