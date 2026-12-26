// Здание музея: стены, полы, фермы, подиумы, ограждения, вывески. Всё из одного кубика через инстансинг.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const BASE = import.meta.env.BASE_URL; // на GitHub Pages сайт лежит в подпапке
const tl = new THREE.TextureLoader();
export const touch = matchMedia('(pointer:coarse)').matches; // телефон или планшет
export const TEX = `${BASE}textures/${(localStorage.getItem('quality') || (touch ? 'low' : 'mid')) === 'low' ? 'lite/' : ''}`; // лёгкая графика берёт материалы 512 px
const cube = new THREE.BoxGeometry(1, 1, 1);
const cyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 14);
const disc = new THREE.CylinderGeometry(0.5, 0.5, 1, 48);
export const tex = (n, srgb) => { const t = tl.load(`${TEX}${n}.webp`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };

// Материал с развёрткой по мировым координатам: текстура не тянется на кубиках любого размера
export function worldMat(name, tile = 3, opt = {}) {
  const arm = tex(name + '_a');
  const m = new THREE.MeshStandardMaterial({ map: tex(name + '_d', true), normalMap: tex(name + '_n'), roughnessMap: arm, aoMap: arm, metalness: 0, ...opt });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <uv_vertex>', `
      vec4 wp_ = vec4(position, 1.0); vec3 wn_ = normal;
      #ifdef USE_INSTANCING
        wp_ = instanceMatrix * wp_; wn_ = mat3(instanceMatrix) * wn_;
      #endif
      wp_ = modelMatrix * wp_; wn_ = abs(normalize(mat3(modelMatrix) * wn_));
      vec2 wuv_ = (wn_.y > 0.5 ? wp_.xz : (wn_.x > 0.5 ? wp_.zy : wp_.xy)) / ${tile.toFixed(2)};
      vMapUv = wuv_; vNormalMapUv = wuv_; vRoughnessMapUv = wuv_; vAoMapUv = wuv_;`);
  };
  m.customProgramCacheKey = () => 'world' + tile.toFixed(2);
  return m;
}

export class Batch { // копит кубики и цилиндры по материалам
  constructor() { this.map = new Map(); this.zone = ''; }
  add(mat, geo, x, y, z, sx, sy, sz, ry = 0, rz = 0) {
    const k = mat.uuid + geo.uuid + this.zone; if (!this.map.has(k)) this.map.set(k, { mat, geo, zone: this.zone, m: [] });
    this.map.get(k).m.push(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, rz)), new THREE.Vector3(sx, sy, sz)));
  }
  box(mat, x0, x1, y0, y1, z0, z1) { this.add(mat, cube, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0); }
  build(scene, shadow = true) {
    for (const { mat, geo, m, zone } of this.map.values()) {
      const im = new THREE.InstancedMesh(geo, mat, m.length); m.forEach((x, i) => im.setMatrixAt(i, x));
      im.receiveShadow = shadow; im.castShadow = !!mat.userData.cast; im.matrixAutoUpdate = false; im.userData.zone = zone; im.computeBoundingSphere(); scene.add(im);
    }
  }
}

export function label(w, h, draw, scale = 1) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return new THREE.Mesh(new THREE.PlaneGeometry(1, h / w).scale(scale, scale, 1), new THREE.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false }));
}

export function buildWorld(scene, data) {
  const M = {
    marble: worldMat('marble', 4, { roughness: 0.7 }), concrete: worldMat('concrete', 5), wall: worldMat('wall', 5, { color: new THREE.Color(1.5, 1.5, 1.5) }), plaster: worldMat('plaster', 4, { color: new THREE.Color(1.75, 1.88, 2.1) }), brick: worldMat('brick', 3),
    mud: worldMat('mud', 3), sand: worldMat('sand', 3), snow: worldMat('snow', 3), asphalt: worldMat('asphalt', 5), cobble: worldMat('cobble', 2.5), grass: worldMat('grass', 5), wood: worldMat('wood', 3),
    metal: worldMat('metal', 2.5, { metalness: 0.35, color: 0x9aa4ac }),
    ceil: new THREE.MeshStandardMaterial({ color: 0x565c62, roughness: 0.95 }),
    steel: new THREE.MeshStandardMaterial({ color: 0x3a4148, roughness: 0.55, metalness: 0.7 }),
    trim: new THREE.MeshStandardMaterial({ color: 0x1d2023, roughness: 0.5, metalness: 0.5 }),
    brass: new THREE.MeshStandardMaterial({ color: 0xb58d46, roughness: 0.3, metalness: 1 }),
    rope: new THREE.MeshStandardMaterial({ color: 0x6e1420, roughness: 0.9 }),
    girih: worldMat('girihfloor', 5, { roughness: 1.35, color: new THREE.Color(0.8, 0.79, 0.77) }), koshin: worldMat('koshin', 3), ganch: worldMat('ganch', 4), oyma: worldMat('oyma', 4),
    islimi: new THREE.MeshStandardMaterial({ map: tex('islimi_d', true), normalMap: tex('islimi_n'), roughness: 0.35 }),
    pillar: new THREE.MeshStandardMaterial({ map: tex('oyma_d', true), normalMap: tex('oyma_n'), roughness: 0.6 }),
    beam: new THREE.MeshStandardMaterial({ color: 0x5b381f, roughness: 0.7 }), lapis: new THREE.MeshStandardMaterial({ color: 0x0f2f72, roughness: 0.4 }), stone: new THREE.MeshStandardMaterial({ color: 0xcfc6b4, roughness: 0.6 }),
    sky: new THREE.MeshBasicMaterial({ color: new THREE.Color(2.1, 2.3, 2.6) }),
    lamp: new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 2.1, 1.6) }),
    led: new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.05, 0.5) }),
  };
  M.brass.userData.cast = M.pillar.userData.cast = true;
  const b = new Batch(), solids = [];
  const wall = (mat, x0, x1, z0, z1, h, door) => { // door: {a,b,h} проём вдоль длинной стороны
    const alongX = x1 - x0 > z1 - z0, put = (p, q, y0, y1, solid) => {
      if (q - p < 0.01) return; const r = alongX ? [p, q, z0, z1] : [x0, x1, p, q];
      b.box(mat, r[0], r[1], y0, y1, r[2], r[3]); if (solid) solids.push(r);
    };
    const s = alongX ? x0 : z0, e = alongX ? x1 : z1;
    const doors = (door ? [].concat(door) : []).sort((m, n) => m.a - n.a); let at = s;
    for (const d of doors) { put(at, d.a, 0, h, true); put(d.a, d.b, d.h, h, false); at = d.b; }
    put(at, e, 0, h, true);
  };
  const T = 0.6, DH = 7.5;
  const roof = (r, h, panel, ceil = M.ceil, steel = M.steel) => { // потолок, фермы, световые фонари
    b.box(ceil, r.side === 1 ? r.x0 + 0.3 : r.x0 - T, r.side === -1 ? r.x1 - 0.3 : r.x1 + T, h, h + 0.4, r.z0 - T, r === data.spine ? r.z1 - T : r.z1 + T);
    const W = r.x1 - r.x0, D = r.z1 - r.z0, alongX = W < D, span = alongX ? W : D, run = alongX ? D : W, n = Math.max(2, Math.round(run / 11)), drop = Math.min(2.2, h * 0.09);
    for (let i = 0; i <= n; i++) {
      const p = (alongX ? r.z0 : r.x0) + 0.4 + ((run - 0.8) * i) / n;
      for (const y of [h - 0.25, h - drop]) alongX ? b.box(steel, r.x0, r.x1, y - 0.12, y + 0.12, p - 0.12, p + 0.12) : b.box(steel, p - 0.12, p + 0.12, y - 0.12, y + 0.12, r.z0, r.z1);
      const k = Math.round(span / (drop * 1.6)), L = Math.hypot(span / k, drop - 0.25);
      for (let j = 0; j < k; j++) { const c = (alongX ? r.x0 : r.z0) + (span * (j + 0.5)) / k, a = Math.atan2(drop - 0.25, span / k) * (j % 2 ? -1 : 1); b.add(steel, cube, alongX ? c : p, h - (drop + 0.25) / 2, alongX ? p : c, L, 0.1, 0.1, alongX ? 0 : Math.PI / 2, a); }
      if (i < n) { const q = p + run / n / 2, rows = Math.max(1, Math.round(span / 22)); for (let j = 0; j < rows; j++) { const c = (alongX ? r.x0 : r.z0) + (span * (j + 0.5)) / rows, l = Math.min(6, (span / rows) * 0.32), w = 1.3; alongX ? b.box(panel, c - l, c + l, h - 0.06, h, q - w, q + w) : b.box(panel, q - w, q + w, h - 0.06, h, c - l, c + l); } }
    }
  };
  const sign = (text, sub, x, y, z, ry, size) => { const s = label(1024, 200, (g, w, h) => { g.textAlign = 'center'; g.fillStyle = '#f6efe0'; g.font = '700 82px Segoe UI, sans-serif'; const k = Math.min(1, 980 / g.measureText(text).width); g.font = `700 ${82 * k}px Segoe UI, sans-serif`; g.fillText(text, w / 2, 95); g.fillStyle = '#e0a33e'; g.font = '500 44px Segoe UI, sans-serif'; g.fillText(sub, w / 2, 165); }, size); s.position.set(x, y, z); s.rotation.y = ry; s.userData.zone = b.zone; scene.add(s); };

  // ---------- узбекский орнамент ----------
  let bands = []; // ленты ислими копятся и сливаются в одну сетку на помещение
  const band = (x, y, z, len, wid, ry, vert) => { const g = new THREE.PlaneGeometry(len, wid), uv = g.attributes.uv, n = Math.max(1, Math.round((len / wid) * 2) / 2); for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * n); if (vert) g.rotateZ(Math.PI / 2); g.rotateY(ry); g.translate(x, y, z); bands.push(g); };
  const flush = () => { if (!bands.length) return; const m = new THREE.Mesh(mergeGeometries(bands), M.islimi); m.receiveShadow = true; m.matrixAutoUpdate = false; m.userData.zone = b.zone; scene.add(m); bands = []; };
  const archPath = (p, w, spring, apex) => { const k = apex - spring; p.lineTo(-w / 2, spring); p.bezierCurveTo(-w / 2, spring + k * 0.6, -w * 0.26, apex - k * 0.2, 0, apex); p.bezierCurveTo(w * 0.26, apex - k * 0.2, w / 2, spring + k * 0.6, w / 2, spring); return p; };
  const geos = {}, D = 0.42;
  const portal = (x, z, ry, { w, spring, apex, W, H, bw, text, sub, y0, y1, size, post = true }) => { // пештак: плита со стрельчатой аркой, рамка ислими, панель с названием
    const c = Math.cos(ry), s = Math.sin(ry), at = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c], key = [w, spring, apex, W, H].join();
    const put = (mat, lx, y, lz, sx, sy, sz) => { const [px, pz] = at(lx, lz); b.add(mat, cube, px, y, pz, sx, sy, sz, ry); };
    if (!geos[key]) {
      const sh = new THREE.Shape(); sh.moveTo(-W / 2, 0); sh.lineTo(-w / 2, 0); archPath(sh, w, spring, apex); sh.lineTo(w / 2, 0); sh.lineTo(W / 2, 0); sh.lineTo(W / 2, H); sh.lineTo(-W / 2, H);
      const rim = new THREE.Path(); rim.moveTo(-w / 2 - 0.05, 0); archPath(rim, w + 0.1, spring, apex + 0.05); rim.lineTo(w / 2 + 0.05, 0);
      const pts = rim.getSpacedPoints(70).map((p) => new THREE.Vector3(p.x, p.y, D)); geos[key] = [new THREE.ExtrudeGeometry(sh, { depth: D, bevelEnabled: false, curveSegments: 14 }), new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 90, 0.085, 6)];
    }
    b.add(M.koshin, geos[key][0], x, 0, z, 1, 1, 1, ry); b.add(M.brass, geos[key][1], x, 0, z, 1, 1, 1, ry);
    for (const e of [-1, 1]) { const [bx, bz] = at(e * (W / 2 - bw / 2), D + 0.015); band(bx, H / 2, bz, H, bw, ry, true); put(M.brass, e * (W / 2 - bw), (H - bw) / 2, D, 0.07, H - bw, 0.08);
      if (post) { const [cx, cz] = at(e * (W / 2 + 0.32), 0.34); b.add(M.pillar, colGeo, cx, 0, cz, 0.4, H / COL, 0.4); } }
    const [tx, tz] = at(0, D + 0.02); band(tx, H - bw / 2, tz, W - bw * 2, bw, ry); put(M.brass, 0, H - bw, D, W - bw * 2, 0.07, 0.08); put(M.brass, 0, H + 0.08, D / 2, W + 0.2, 0.16, D + 0.16);
    put(M.brass, 0, (y0 + y1) / 2, D + 0.01, size + 0.7, y1 - y0 + 0.2, 0.06); put(M.lapis, 0, (y0 + y1) / 2, D + 0.03, size + 0.5, y1 - y0, 0.08);
    const [sx, sz] = at(0, D + 0.09); sign(text, sub, sx, (y0 + y1) / 2 - 0.02, sz, ry, size);
  };
  // резная колонна: каменная база, «кувшин», сужающийся ствол, капитель
  const COL = 21.8, colGeo = new THREE.LatheGeometry([[0, 0], [1.05, 0], [1.05, 0.5], [0.8, 0.62], [0.55, 0.8], [0.9, 1.3], [1.0, 1.9], [0.86, 2.5], [0.58, 3.0], [0.72, 3.15], [0.72, 3.4], [0.66, 3.6], [0.5, 17.6], [0.66, 17.75], [0.66, 18], [0.55, 18.15], [0.8, 19], [1.15, 19.9], [1.45, 20.6], [1.45, COL], [0, COL]].map(([r, y]) => new THREE.Vector2(r, y)), 20);
  { const p = colGeo.attributes.position, uv = colGeo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2, p.getY(i) / 2.1); }
  const segs = (s, e, doors, pad = 0) => { const out = []; let at = s; for (const d of [...doors].sort((m, n) => m[0] - n[0])) { if (d[0] - pad > at) out.push([at, d[0] - pad]); at = d[1] + pad; } if (e > at) out.push([at, e]); return out; };
  // панель изразцов понизу стены и лента над ней; face — координата поверхности, dir — куда смотрит
  const dado = (axis, face, dir, list, h, bw) => { const ry = axis === 'z' ? (dir > 0 ? Math.PI / 2 : -Math.PI / 2) : dir > 0 ? 0 : Math.PI, lo = Math.min(face, face + dir * 0.07), hi = Math.max(face, face + dir * 0.07);
    for (const [s, e] of list) { axis === 'z' ? b.box(M.koshin, lo, hi, 0, h, s, e) : b.box(M.koshin, s, e, 0, h, lo, hi); axis === 'z' ? b.box(M.brass, lo - 0.02, hi + 0.02, h, h + 0.06, s, e) : b.box(M.brass, s, e, h, h + 0.06, lo - 0.02, hi + 0.02);
      if (bw) { const p = face + dir * 0.02, y = h + 0.06 + bw / 2; axis === 'z' ? band(p, y, (s + e) / 2, e - s, bw, ry) : band((s + e) / 2, y, p, e - s, bw, ry); } } };
  const frieze = (r, y, wid, inset = {}) => { const { l = 0, rt = 0 } = inset, X = r.x1 - r.x0, Z = r.z1 - r.z0; band((r.x0 + r.x1) / 2, y, r.z0 + 0.02, X, wid, 0); band((r.x0 + r.x1) / 2, y, r.z1 - 0.02, X, wid, Math.PI); band(r.x0 + l + 0.02, y, (r.z0 + r.z1) / 2, Z, wid, Math.PI / 2); band(r.x1 - rt - 0.02, y, (r.z0 + r.z1) / 2, Z, wid, -Math.PI / 2); };

  // атриум
  const A = data.atrium, S = data.spine;
  b.box(M.girih, A.x0, A.x1, -0.2, 0, A.z0, A.z1); roof(A, A.h, M.sky, M.oyma, M.beam);
  wall(M.ganch, A.x0 - T, A.x1 + T, A.z0 - T, A.z0, A.h, { a: -7, b: 7, h: 9.5 });
  wall(M.ganch, A.x0 - T, A.x1 + T, A.z1, A.z1 + T, A.h, { a: -7, b: 7, h: 9.5 }); wall(M.ganch, A.x0 - T, A.x0, A.z0, A.z1, A.h); wall(M.ganch, A.x1, A.x1 + T, A.z0, A.z1, A.h);
  for (const sx of [-1, 1]) for (let i = 0; i < 5; i++) { const x = sx * (A.x1 - 9), z = A.z0 + 5 + i * 8.5; b.add(M.pillar, colGeo, x, 0, z, 1, A.h / COL, 1); b.box(M.stone, x - 1.2, x + 1.2, 0, 0.3, z - 1.2, z + 1.2); solids.push([x - 1.2, x + 1.2, z - 1.2, z + 1.2]); }
  dado('z', A.x0, 1, [[A.z0, A.z1]], 3, 1.4); dado('z', A.x1, -1, [[A.z0, A.z1]], 3, 1.4); dado('x', A.z0, 1, [[A.x0, -12], [12, A.x1]], 3, 1.4); dado('x', A.z1, -1, [[A.x0, -12], [12, A.x1]], 1.5, 0);
  frieze(A, 18.3, 2);
  { const win = new THREE.Shape(); win.moveTo(-3.4, 0); archPath(win, 6.8, 8, 12.5); win.lineTo(3.4, 0); const g = new THREE.ShapeGeometry(win, 14), pj = tl.load(`${TEX}panjara.webp`); pj.wrapS = pj.wrapT = THREE.RepeatWrapping; pj.repeat.set(1 / 3.4, 1 / 3.4); pj.anisotropy = 8;
    const lat = new THREE.MeshStandardMaterial({ color: 0x8a5a33, alphaMap: null, map: pj, alphaTest: 0.45, roughness: 0.7 }), rim = new THREE.Path(); rim.moveTo(-3.45, 0); archPath(rim, 6.9, 8, 12.6); rim.lineTo(3.45, 0); rim.lineTo(-3.45, 0); const tube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rim.getSpacedPoints(80).map((p) => new THREE.Vector3(p.x, p.y, 0))), 100, 0.16, 6);
    for (const x of [-20, 20]) { b.add(M.sky, g, x, 2.6, A.z1 - 0.04, 1, 1, 1, Math.PI); b.add(lat, g, x, 2.6, A.z1 - 0.16, 1, 1, 1, Math.PI); b.add(M.brass, tube, x, 2.6, A.z1 - 0.12, 1, 1, 1, Math.PI); } }
  portal(0, A.z0, 0, { w: 14, spring: 4.6, apex: 9.4, W: 24, H: 16.2, bw: 1.7, text: 'Музей военной техники', sub: 'от первых танков до пятого поколения', y0: 10.7, y1: 13.8, size: 17 });
  for (const e of [-1, 1]) solids.push(e < 0 ? [-12.8, -7, A.z0, A.z0 + D] : [7, 12.8, A.z0, A.z0 + D]);
  portal(0, A.z1, Math.PI, { w: 14, spring: 4.6, apex: 9.4, W: 24, H: 16.2, bw: 1.7, text: 'Галерея фронтов', sub: `${data.fronts.length} войны: пройдите по полю боя`, y0: 10.7, y1: 13.8, size: 17 });
  for (const e of [-1, 1]) solids.push(e < 0 ? [-12.8, -7, A.z1 - D, A.z1] : [7, 12.8, A.z1 - D, A.z1]);
  { const t = tl.load(`${TEX}shamsa.webp`); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const m = new THREE.Mesh(new THREE.CircleGeometry(12.5, 64).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.4, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); m.position.y = 0.006; m.receiveShadow = true; scene.add(m); }
  flush();
  // галерея
  b.box(M.girih, S.x0, S.x1, -0.2, 0, S.z0 - T, S.z1); roof(S, S.h, M.lamp, M.oyma, M.beam);
  for (const side of [-1, 1]) { const list = data.halls.filter((h) => h.side === side), face = side < 0 ? S.x0 : S.x1;
    wall(M.ganch, side < 0 ? S.x0 - 0.3 : S.x1, side < 0 ? S.x0 : S.x1 + 0.3, S.z0, S.z1 - T, S.h, list.map((h) => ({ a: h.door.z - h.door.w / 2, b: h.door.z + h.door.w / 2, h: DH })));
    dado('z', face, -side, segs(S.z0 + T, S.z1 - T, list.map((h) => [h.door.z - h.door.w / 2, h.door.z + h.door.w / 2]), 1.9), 1.5, 0.7);
    band(face - side * 0.02, 10.1, (S.z0 + S.z1) / 2, S.z1 - S.z0 - T * 2, 1.1, (-side * Math.PI) / 2); }
  flush();
  // галерея фронтов: отсек на каждую пару ворот, чтобы изнутри поля был виден только свой
  { const G = data.fspine, n = Math.max(...data.fronts.map((f) => f.seg)) + 1; for (let i = 0; i < n; i++) { const pair = data.fronts.filter((f) => f.seg === i), zc = pair[0].z, z0 = i ? zc - G.step / 2 : G.z0 + T, z1 = i === n - 1 ? G.z1 : zc + G.step / 2, r = { x0: G.x0, x1: G.x1, z0, z1 }; b.zone = 'fs' + i;
    b.box(M.girih, G.x0 - 0.7, G.x1 + 0.7, -0.2, 0, z0 - (i ? 0 : T), z1); roof({ ...r, z0: z0 + T, z1: z1 - T }, G.h, M.lamp, M.oyma, M.beam);
    for (const side of [-1, 1]) { const f = pair.find((p) => p.side === side), d = f ? [[zc - 6, zc + 6]] : [], face = side * G.x1, out = face + side * 0.3; wall(M.ganch, Math.min(face, out), Math.max(face, out), z0, z1, G.h + 0.4, d.map(([a, q]) => ({ a, b: q, h: DH }))); dado('z', face, -side, segs(z0, z1, d, 1.9), 1.5, 0.7); dado('z', out, side, segs(z0, z1, d, 1.9), 1.5, 0.7); band(face - side * 0.02, 11.4, (z0 + z1) / 2, z1 - z0, 0.8, (-side * Math.PI) / 2); band(out + side * 0.02, 11.4, (z0 + z1) / 2, z1 - z0, 0.8, (side * Math.PI) / 2); if (!f) continue;
      const P = { w: 12, spring: 3.2, apex: 7.3, W: 15.4, H: 10.8, bw: 0.95, y0: 7.75, y1: 9.55, size: 9.4 }; portal(face, zc, (-side * Math.PI) / 2, { ...P, text: f.title, sub: f.sub }); portal(out, zc, (side * Math.PI) / 2, { ...P, text: 'Музей военной техники', sub: 'выход в галерею фронтов' }); for (const e of [-1, 1]) solids.push([Math.min(face, face - side * 0.75), Math.max(face, face - side * 0.75), Math.min(zc + e * 6, zc + e * 8.4), Math.max(zc + e * 6, zc + e * 8.4)]); }
    if (i === n - 1) { b.box(M.ganch, G.x0 - 0.3, G.x1 + 0.3, 0, G.h + 0.4, z1, z1 + 0.4); band(0, 8.6, z1 - 0.02, 15.9, 1.2, Math.PI); b.box(M.koshin, G.x0, G.x1, 0, 1.5, z1 - 0.07, z1); b.box(M.lapis, -5.6, 5.6, 4.7, 6.9, z1 - 0.1, z1); sign('Памяти всех, кто не вернулся с войны', 'вечный огонь', 0, 5.8, z1 - 0.13, Math.PI, 10.6); b.add(M.stone, disc, 0, 0.12, z1 - 3.4, 4.2, 0.24, 4.2); b.add(M.trim, disc, 0, 0.3, z1 - 3.4, 2.4, 0.16, 2.4); b.add(M.brass, disc, 0, 0.4, z1 - 3.4, 1.1, 0.12, 1.1); solids.push([-2, 2, z1 - 5.4, z1]); }
    flush(); b.zone = 'fe' + i; for (const [p, q] of [[z0 - 0.02, z0 + 0.18], [z1 - 0.18, z1 + 0.02]]) b.box(M.ganch, G.x0 - 0.62, G.x1 + 0.62, -0.4, G.h + 0.4, p, q); b.box(M.ganch, G.x0 - 0.62, G.x1 + 0.62, -0.6, -0.21, z0, z1); }
    b.zone = ''; }
  // залы
  for (const h of data.halls) {
    const uz = h.id.startsWith('uz'), big = h.h >= 18; b.box(uz ? M.girih : M[h.floor], h.x0, h.x1, -0.2, 0, h.z0, h.z1); roof(h, h.h, h.id === 'ww1' || h.id === 'navy' ? M.lamp : M.sky, M.oyma, big ? M.steel : M.beam);
    const W = h.wall === 'brick' ? M.brick : M.ganch, d = h.door, gap = d.axis === 'z' ? { a: d.z - d.w / 2, b: d.z + d.w / 2, h: DH } : { a: d.x - d.w / 2, b: d.x + d.w / 2, h: 10 };
    const o = d.axis === 'z' ? 0.3 : 0;
    wall(W, h.side === 1 ? h.x0 + o : h.x0 - T, h.side === 1 ? h.x0 + o + 0.3 : h.x0, h.z0, h.z1, h.h, h.side === 1 ? gap : null);
    wall(W, h.side === -1 ? h.x1 - o - 0.3 : h.x1, h.side === -1 ? h.x1 - o : h.x1 + T, h.z0, h.z1, h.h, h.side === -1 ? gap : null);
    const e0 = h.side === 1 ? h.x0 + 0.3 : h.x0 - T, e1 = h.side === -1 ? h.x1 - 0.3 : h.x1 + T; // торцы не должны вылезать в галерею
    wall(W, e0, e1, h.z0 - T, h.z0, h.h); wall(W, e0, e1, h.z1, h.z1 + T, h.h, h.side === 0 ? gap : null);
        const sub = `${h.years} · ${h.count} экспонатов`, in0 = h.side === 1 ? T : 0, in1 = h.side === -1 ? T : 0;
    frieze(h, h.side ? (big ? 9 : 8.25) : 13, h.side ? (big ? 2.2 : 1.3) : 4, { l: in0, rt: in1 });
    { dado('x', h.z0, 1, [[h.x0, h.x1]], 1.5, 0.7); dado('x', h.z1, -1, h.side ? [[h.x0, h.x1]] : segs(h.x0, h.x1, [[-7, 7]], 1.5), 1.5, 0.7); const far = h.side === -1 ? [h.x0, 1] : [h.x1, -1], own = h.side === -1 ? [h.x1 - T, -1] : [h.x0 + T, 1]; dado('z', far[0], far[1], [[h.z0, h.z1]], 1.5, 0.7); if (h.side) dado('z', own[0], own[1], segs(h.z0, h.z1, [[d.z - d.w / 2, d.z + d.w / 2]], 1), 1.5, 0.7); else dado('z', h.x0, 1, [[h.z0, h.z1]], 1.5, 0.7); }
    if (h.side) { const f = d.x + h.side * (T + 0.02); for (const e of [-1, 1]) band(f, DH / 2, d.z + e * (d.w / 2 + 0.5), DH, 1, (h.side * Math.PI) / 2, true);
      portal(d.x, d.z, (-h.side * Math.PI) / 2, { w: 12, spring: 3.2, apex: 7.3, W: 15.4, H: 10.8, bw: 0.95, text: h.title, sub, y0: 7.75, y1: 9.55, size: 9.4 });
      const x0 = Math.min(d.x, d.x - h.side * 0.75), x1 = Math.max(d.x, d.x - h.side * 0.75); solids.push([x0, x1, d.z - 8.4, d.z - 6], [x0, x1, d.z + 6, d.z + 8.4]);
    } else { for (const e of [-1, 1]) band(d.x + e * (d.w / 2 + 0.75), 5, h.z1 - 0.02, 10, 1.5, Math.PI, true); portal(0, S.z0 + T, 0, { w: 14, spring: 4, apex: 8, W: 15.9, H: 10.8, bw: 0.9, text: h.title, sub, y0: 8.25, y1: 9.75, size: 7.6, post: false }); solids.push([-8, -7, S.z0, S.z0 + T + D], [7, 8, S.z0, S.z0 + T + D]); }
    flush();
  }
  // подиумы, ограждения, стойки табличек
  const rope = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([-0.5, -0.25, 0, 0.25, 0.5].map((t) => new THREE.Vector3(t, -0.22 * (1 - 4 * t * t), 0))), 10, 0.5, 5);
  { const p = rope.attributes.position, c = rope.parameters.path, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const q = c.getPointAt(Math.min(1, Math.floor(i / 6) / 10)); p.setXYZ(i, q.x, q.y + (v.y - q.y) * 0.05, (v.z - q.z) * 0.05); } rope.computeVertexNormals(); }
  for (const e of data.exhibits) {
    b.zone = e.hall;
    const h = data.halls.find((q) => q.id === e.hall), navy = e.hall === 'navy' || e.l < 2.8, front = Math.cos(e.rot) > 0 ? 1 : -1;
    const X = e.l / 2 + (navy ? 0.35 : 0.9), Z = e.w / 2 + (navy ? 0.35 : 0.7), y = navy ? 0.95 : 0.16; e.baseY = y; e.front = front;
    b.box(M.trim, e.x - X, e.x + X, 0, y - 0.03, e.z - Z, e.z + Z); b.box(M[h.base], e.x - X + 0.06, e.x + X - 0.06, y - 0.03, y, e.z - Z + 0.06, e.z + Z - 0.06);
    b.box(M.led, e.x - X - 0.01, e.x + X + 0.01, y - 0.07, y - 0.04, e.z - Z - 0.01, e.z + Z + 0.01);
    e.rect = [e.x - X, e.x + X, e.z - Z, e.z + Z]; solids.push(e.rect);
    if (!navy) { const c = [[-X, -Z], [X, -Z], [X, Z], [-X, Z]].map(([a, q]) => [e.x + a * 0.985, e.z + q * 0.97]);
      for (let i = 0; i < 4; i++) { const [ax, az] = c[i], [bx, bz] = c[(i + 1) % 4], L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(L / 3)), ry = -Math.atan2(bz - az, bx - ax);
        for (let j = 0; j < n; j++) { const px = ax + ((bx - ax) * j) / n, pz = az + ((bz - az) * j) / n; b.add(M.brass, cyl, px, y + 0.45, pz, 0.05, 0.9, 0.05); b.add(M.brass, cyl, px, y + 0.02, pz, 0.26, 0.04, 0.26); b.add(M.rope, rope, ax + ((bx - ax) * (j + 0.5)) / n, y + 0.84, az + ((bz - az) * (j + 0.5)) / n, L / n, 1, 1, ry); } } }
    e.tag = [e.x + front * (X + 0.5), e.z + Math.min(Z * 0.5, 2.2) * front];
    b.add(M.trim, cyl, e.tag[0], 0.5, e.tag[1], 0.07, 1, 0.07); b.add(M.trim, cyl, e.tag[0], 0.015, e.tag[1], 0.42, 0.03, 0.42);
  }
  b.zone = '';
  // центральный подиум атриума
  b.add(M.koshin, disc, 0, 0.25, 0, 14.4, 0.5, 14.4); b.add(M.brass, disc, 0, 0.47, 0, 14.52, 0.07, 14.52); b.add(M.marble, disc, 0, 0.265, 0, 14.2, 0.5, 14.2); solids.push([-6.4, 6.4, -6.4, 6.4]);
  b.build(scene);
  return { solids, M };
}

// Реквизит вдоль стен: ящики, канистры, барьеры. Каждая модель рисуется одним инстансом на материал.
export async function addProps(scene, data, solids, load) {
  const spots = {}; let zone = ''; const put = (n, x, z, ry = 0, y = 0) => (spots[n + '|' + zone] ??= []).push([x, y, z, ry]);
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const FRONT = new Set(['ru', 'ua', 'ww1', 'ww2t', 'uz', 'modern', 'cold', 'kp']);
  for (const h of data.halls) {
    if (h.id === 'navy') continue; zone = h.id; const step = h.id === 'jets' ? 30 : 15;
    for (let x = h.x0 + 8; x < h.x1 - 6; x += step) for (const side of [-1, 1]) {
      const z = side < 0 ? h.z0 + 0.9 : h.z1 - 0.9; if (h.side === 0 && side > 0 && Math.abs(x) < 14) continue;
      if (FRONT.has(h.id) && rnd() < 0.4) { put('concrete_road_barrier', x, z, 0); solids.push([x - 1.2, x + 1.2, z - 0.5, z + 0.5]); continue; }
      put('wooden_military_crate', x, z, side * 0.1); put('old_military_crate', x + 1.5, z, rnd() * 0.3); put('ammo_box', x + 1.5, z + side * 0.05, rnd() * 3, -1); put('metal_jerrycan_green', x - 1.1, z, rnd() * 2);
      solids.push([x - 1.3, x + 2.1, z - 0.6, z + 0.6]);
    }
  }
  zone = ''; for (const s of [-1, 1]) { put('cannon_01', s * 11.5, data.atrium.z0 + 4, Math.PI / 2 * -1); solids.push([s * 11.5 - 1.4, s * 11.5 + 1.4, data.atrium.z0 + 2, data.atrium.z0 + 6]); }
  const dims = await (await fetch(BASE + 'props/dims.json')).json();
  const files = {}; await Promise.all(Object.entries(spots).map(async ([key, list]) => {
    const [n, zone] = key.split('|'); if (!dims[n]) return; const g = await (files[n] ??= load(BASE + 'props/' + n + '.glb')); g.updateMatrixWorld(true); const M = new THREE.Matrix4(), Y = new THREE.Vector3(0, 1, 0);
    g.traverse((o) => { if (!o.isMesh) return; const im = new THREE.InstancedMesh(o.geometry, o.material, list.length);
      list.forEach(([x, y, z, r], i) => im.setMatrixAt(i, M.compose(new THREE.Vector3(x, y < 0 ? dims.old_military_crate.h : y, z), new THREE.Quaternion().setFromAxisAngle(Y, r), new THREE.Vector3(1, 1, 1)).multiply(o.matrixWorld)));
      im.castShadow = im.receiveShadow = true; im.userData.zone = zone; im.computeBoundingSphere(); scene.add(im); });
  }));
}
