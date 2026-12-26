// Раскладывает экспонаты по залам и считает размеры здания.
// Вход: catalog/exhibits.json, public/models/dims.json (реальные габариты после обработки).
// Выход: public/museum.json, который читает музей в браузере.
import fs from 'fs';

const exhibits = JSON.parse(fs.readFileSync('catalog/exhibits.json', 'utf8'));
const dims = fs.existsSync('public/models/dims.json') ? JSON.parse(fs.readFileSync('public/models/dims.json', 'utf8')) : {};
for (const id of Object.keys(dims)) if (!fs.existsSync(`public/models/${id}.glb`)) delete dims[id]; // модель убрали или меняем: пока каркас
const SHIP_SCALE = 1 / 40;

// zlen: сколько зал занимает вдоль галереи; глубина считается по содержимому
const HALLS = [
  { id: 'ww1', side: -1, zlen: 34, h: 11, title: 'Первая мировая', years: '1914–1918', floor: 'wood', wall: 'brick', base: 'mud', tint: '#ffd9a8' },
  { id: 'ww2t', side: -1, zlen: 62, h: 16.5, title: 'Вторая мировая: бронетехника', years: '1939–1945', floor: 'concrete', wall: 'brick', base: 'cobble', tint: '#ffe2bd' },
  { id: 'ww2a', side: -1, zlen: 104, h: 20, title: 'Вторая мировая: авиация', years: '1939–1945', floor: 'concrete', wall: 'metal', base: 'grass', tint: '#fff0d6' },
  { id: 'ru', side: -1, zlen: 64, h: 15, title: 'Армия России', years: 'техника войны с 2022 года', floor: 'concrete', wall: 'wall', base: 'mud', tint: '#eef2f6' },
  { id: 'eu', side: -1, zlen: 52, h: 14, title: 'Армии Европы', years: 'наши дни', floor: 'marble', wall: 'plaster', base: 'cobble', tint: '#ffffff' },
  { id: 'gb', side: -1, zlen: 50, h: 14, title: 'Армия Великобритании', years: 'наши дни', floor: 'wood', wall: 'brick', base: 'grass', tint: '#fff3e0' },
  { id: 'uz', side: 1, zlen: 58, h: 14, title: 'Сухопутные войска Узбекистана', years: 'наши дни', floor: 'marble', wall: 'plaster', base: 'sand', tint: '#fff4dc' },
  { id: 'uzair', side: 1, zlen: 116, h: 19, title: 'ВВС и ПВО Узбекистана', years: 'наши дни', floor: 'marble', wall: 'plaster', base: 'asphalt', tint: '#fff4dc' },
  { id: 'navy', side: 1, zlen: 36, h: 11, title: 'Флот. Модели 1:40', years: 'XVIII–XXI века', floor: 'wood', wall: 'plaster', base: 'metal', tint: '#b8dcff' },
  { id: 'cold', side: 1, zlen: 56, h: 13, title: 'Холодная война', years: '1946–1991', floor: 'concrete', wall: 'wall', base: 'snow', tint: '#dfeaff' },
  { id: 'ua', side: 1, zlen: 72, h: 15, title: 'Армия Украины', years: 'техника войны с 2022 года', floor: 'concrete', wall: 'wall', base: 'mud', tint: '#eef2f6' },
  { id: 'modern', side: 1, zlen: 48, h: 14, title: 'США, Азия, Ближний Восток, Африка', years: 'с 1980-х годов', floor: 'marble', wall: 'wall', base: 'sand', tint: '#ffffff' },
  { id: 'cn', side: 1, zlen: 46, h: 14, title: 'Армия Китая', years: 'наши дни', floor: 'marble', wall: 'plaster', base: 'asphalt', tint: '#fff2ea' },
  { id: 'kp', side: 1, zlen: 50, h: 14, title: 'Армия КНДР', years: 'наши дни', floor: 'concrete', wall: 'wall', base: 'asphalt', tint: '#f2f2ee' },
  { id: 'heli', side: -1, zlen: 66, h: 18, title: 'Вертолёты и беспилотники', years: '1959 – наши дни', floor: 'asphalt', wall: 'metal', base: 'asphalt', tint: '#f3f7ff' },
  { id: 'jets', side: 0, h: 34, title: 'Авиационный ангар', years: 'реактивная эра', floor: 'concrete', wall: 'metal', base: 'asphalt', tint: '#ffffff' },
];

const AIR = new Set(['ww2a', 'jets', 'heli', 'uzair']);
function footprint(e) {
  const d = dims[e.same || e.id];
  if (e.hall === 'navy') {
    const L = e.size * SHIP_SCALE;
    return d ? { l: L, w: d.w * SHIP_SCALE, h: d.h * SHIP_SCALE } : { l: L, w: L * 0.18, h: L * 0.25 };
  }
  if (d) return { l: d.l, w: d.w, h: d.h };
  if (e.size < 3) return { l: e.size, w: e.size * 0.8, h: e.size * 0.35 };
  return AIR.has(e.hall) || (e.size > 13.9 && !['hwasong17', 's400', 'koksan'].includes(e.id)) ? { l: e.size, w: e.size * 0.85, h: e.size * 0.28 } : { l: e.size, w: Math.min(3.6, e.size * 0.45), h: 2.8 };
}

// Полочная укладка: ряды стоят вдоль глубины зала, в каждом ряду машины идут поперёк.
// Длинная сторона машины смотрит вдоль x (вглубь зала).
function pack(items, span, aisle, gap) {
  const cols = []; // колонка = полоса вдоль z, шириной по самой длинной машине
  const sorted = [...items].sort((a, b) => b.f.l - a.f.l);
  for (const it of sorted) {
    const need = it.f.w + gap;
    let c = cols.find((c) => c.used + need <= span && c.l <= it.f.l * 2.2);
    if (!c) { c = { used: 0, l: it.f.l, items: [] }; cols.push(c); }
    c.items.push(it); c.used += need;
  }
  return { cols, depth: cols.reduce((s, c) => s + c.l + aisle, aisle) };
}

const SPINE = 16, GAP = 3, ATR = { w: 64, d: 44, h: 22 };
const out = { spine: null, atrium: null, halls: [], exhibits: [] };
const cursor = { [-1]: -ATR.d / 2 - 6, 1: -ATR.d / 2 - 6 };

function place(hall, items, x0, dir, zc, span) {
  const navy = hall.id === 'navy';
  const aisle = navy ? 3.2 : AIR.has(hall.id) ? 6 : 5, gap = navy ? 2.6 : AIR.has(hall.id) ? 4 : 3.4;
  const { cols, depth } = pack(items, span - 8, aisle, gap);
  if (dir) cols.reverse(); // небольшие машины ближе ко входу, гиганты в глубине
  let x = aisle;
  for (const c of cols) {
    const free = span - 8 - c.used, extra = free / (c.items.length + 1);
    let z = -(span - 8) / 2 + extra;
    // хронология внутри колонки
    c.items.sort((a, b) => a.e.year - b.e.year);
    for (const it of c.items) {
      z += (it.f.w + gap) / 2;
      const px = dir ? x0 + dir * (x + c.l / 2) : x0 + x + c.l / 2;
      out.exhibits.push({ ...it.e, x: +px.toFixed(2), z: +(zc + z).toFixed(2), rot: dir === 1 ? Math.PI : 0,
        l: +it.f.l.toFixed(3), w: +it.f.w.toFixed(3), h: +it.f.h.toFixed(3), scale: navy ? SHIP_SCALE : 1, ready: !!dims[it.e.same || it.e.id] });
      z += (it.f.w + gap) / 2 + extra;
    }
    x += c.l + aisle;
  }
  return depth;
}

for (const hall of HALLS.filter((h) => h.side)) {
  const items = exhibits.filter((e) => e.hall === hall.id).map((e) => ({ e, f: footprint(e) }));
  const zTop = cursor[hall.side], zc = zTop - hall.zlen / 2, x0 = (hall.side * SPINE) / 2;
  const depth = place(hall, items, x0, hall.side, zc, hall.zlen);
  const xa = x0, xb = x0 + hall.side * depth;
  out.halls.push({ ...hall, x0: Math.min(xa, xb), x1: Math.max(xa, xb), z0: zTop - hall.zlen, z1: zTop, door: { x: x0, z: zc, w: 12, axis: 'z' }, count: items.length });
  cursor[hall.side] = zTop - hall.zlen - GAP;
}

const spineEnd = Math.min(cursor[-1], cursor[1]);
out.atrium = { x0: -ATR.w / 2, x1: ATR.w / 2, z0: -ATR.d / 2, z1: ATR.d / 2, h: ATR.h };
out.spine = { x0: -SPINE / 2, x1: SPINE / 2, z0: spineEnd, z1: -ATR.d / 2, h: 12 };

{ // ангар поперёк торца галереи
  const hall = HALLS.find((h) => h.id === 'jets'), span = 170;
  const items = exhibits.filter((e) => e.hall === 'jets').map((e) => ({ e, f: footprint(e) }));
  const zc = spineEnd - span / 2, before = out.exhibits.length;
  const depth = place(hall, items, 0, 0, zc, span);
  for (let i = before; i < out.exhibits.length; i++) out.exhibits[i].x = +(out.exhibits[i].x - depth / 2).toFixed(2);
  out.halls.push({ ...hall, x0: -depth / 2, x1: depth / 2, z0: spineEnd - span, z1: spineEnd, door: { x: 0, z: spineEnd, w: 14, axis: 'x' }, count: items.length });
}

{ // крыло «Фронты»: галерея на юг от атриума, ворота попарно друг против друга, хронология слева направо
  const F = JSON.parse(fs.readFileSync('catalog/fronts.json', 'utf8')), z0 = ATR.d / 2, first = z0 + 30, step = 32;
  out.fronts = F.map((f, i) => ({ ...f, side: i % 2 ? -1 : 1, seg: i >> 1, z: first + (i >> 1) * step, near: (i >> 1) < 3 }));
  out.fspine = { x0: -SPINE / 2, x1: SPINE / 2, z0, z1: first + (Math.ceil(F.length / 2) - 1) * step + step / 2 + 6, h: 12, step };
}

// Проверка: никто не пересекается и не торчит из зала
const errs = [];
for (const a of out.exhibits) {
  const h = out.halls.find((h) => h.id === a.hall);
  if (a.x - a.l / 2 < h.x0 || a.x + a.l / 2 > h.x1 || a.z - a.w / 2 < h.z0 || a.z + a.w / 2 > h.z1) errs.push(`${a.id} торчит из ${h.id}`);
  if (a.h + 1 > h.h) errs.push(`${a.id} выше потолка (${a.h.toFixed(1)} м при ${h.h})`);
  for (const b of out.exhibits) if (a.id < b.id && a.hall === b.hall && Math.abs(a.x - b.x) < (a.l + b.l) / 2 + 1 && Math.abs(a.z - b.z) < (a.w + b.w) / 2 + 1) errs.push(`${a.id} задевает ${b.id}`);
}
fs.writeFileSync('public/museum.json', JSON.stringify(out));
for (const h of out.halls) console.log(h.id.padEnd(7), h.count, 'шт.', Math.round(h.x1 - h.x0) + '×' + Math.round(h.z1 - h.z0), 'м, h', h.h);
console.log('всего', out.exhibits.length, 'готовых моделей', out.exhibits.filter((e) => e.ready).length, 'ошибок', errs.length, errs.slice(0, 15));
