// Исходники для крыла «Фронты» с Poly Haven (CC0): панорамы неба и горизонта, материалы земли.
// node scripts/fronts-assets.mjs   кладёт в raw/panoramas, raw/textures; дальше panorama.mjs и textures.mjs
import fs from 'fs'; import path from 'path';
export const PANO = { ankara: 'drakensberg_solitary_mountain', borodino: 'hausdorf_meadow', gettysburg: 'approaching_storm', cambrai: 'farmland_overcast', winter: 'snowy_forest_path_01', stalingrad: 'snow_field', normandy: 'fish_hoek_beach', saipan: 'ivy_beach_sunrise', berlin: 'abandoned_hopper_terminal_03', chosin: 'snowy_hillside_02', vietnam: 'lush_dirt_path', sinai: 'ivy_beach_dunes', afghan: 'goegap', iraniraq: 'dry_field', gulf: 'aarfontein_pan', grozny: 'rural_winter_roadside', fallujah: 'derelict_highway_noon', aleppo: 'abandoned_parking', karabakh: 'autumn_hill_view', ukraine: 'abandoned_waterworks', sevastopol: 'dalkey_view', mukden: 'autumn_hilly_field', civil: 'autumn_field', khalkhin: 'dry_hay_field' };
const TEX = { rubble: 'concrete_debris', forest: 'forrest_ground_01', dry: 'withered_grass', rocky: 'dry_ground_rocks', soil: 'excavated_soil_wall' };
if (process.argv[1].endsWith('fronts-assets.mjs')) {
  const H = { headers: { 'User-Agent': 'museum-builder/1.0' } }, j = async (u) => { for (let k = 0; ; k++) try { const r = await fetch(u, { ...H, signal: AbortSignal.timeout(20000) }); if (!r.ok) throw new Error(r.status + ' ' + u); return await r.json(); } catch (e) { if (k > 2) throw e; } };
  const files = (n) => j('https://api.polyhaven.com/files/' + n), jobs = [], add = (u, f) => fs.existsSync(f) || jobs.push([u, f]);
  await Promise.all([...Object.entries(PANO).map(async ([k, n]) => add((await files(n)).tonemapped.url, `raw/panoramas/${k}.jpg`)),
    ...Object.entries(TEX).map(async ([k, n]) => { const f = await files(n); add((f.Diffuse || f.diffuse)['1k'].jpg.url, `raw/textures/${k}_d.jpg`); add(f.nor_gl['1k'].jpg.url, `raw/textures/${k}_n.jpg`); add(f.arm['1k'].jpg.url, `raw/textures/${k}_a.jpg`); })]);
  let i = 0, mb = 0; const fail = []; await Promise.all(Array.from({ length: 4 }, async () => { while (i < jobs.length) { const [u, f] = jobs[i++]; try { const r = await fetch(u, { ...H, signal: AbortSignal.timeout(240000) }); if (!r.ok) throw new Error(r.status); const b = Buffer.from(await r.arrayBuffer()); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, b); mb += b.length / 1e6; } catch (e) { fail.push(f + ' ' + e.message); } } }));
  console.log('файлов', jobs.length, '|', mb.toFixed(0), 'МБ | не скачалось', fail);
}
