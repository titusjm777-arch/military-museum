import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { buildWorld, addProps, label, BASE, touch } from './world.js';
import { createFronts } from './fronts.js';

const $ = (s) => document.querySelector(s); if (touch) document.body.classList.add('touch');
const Q = { low: { dir: 'lite', dpr: touch ? 1.5 : 1, shadow: 0, near: 45, cap: 14, bloom: false, name: 'Графика: лёгкая' }, mid: { dir: 'models', dpr: 1.25, shadow: 1024, near: 75, cap: 34, bloom: false, name: 'Графика: средняя' }, high: { dir: 'models', dpr: 1.75, shadow: 2048, near: 110, cap: 60, bloom: true, name: 'Графика: высокая' } };
let quality = localStorage.getItem('quality') || (touch ? 'low' : 'mid');

const renderer = new THREE.WebGLRenderer({ canvas: $('#view'), antialias: true, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.AgXToneMapping; renderer.toneMappingExposure = 1.25; renderer.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x15171a); scene.fog = new THREE.Fog(0x9aa3ab, 90, 420);
const cam = new THREE.PerspectiveCamera(68, 1, 0.08, 520); cam.rotation.order = 'YXZ';
const hemi = new THREE.HemisphereLight(0xffffff, 0xa39c92, 1.7), sun = new THREE.DirectionalLight(0xfff1dc, 1.7);
sun.shadow.camera.left = sun.shadow.camera.bottom = -45; sun.shadow.camera.right = sun.shadow.camera.top = 45; sun.shadow.camera.far = 90; sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.05; scene.add(hemi, sun, sun.target);
const spots = Array.from({ length: touch ? 2 : 5 }, () => { const s = new THREE.SpotLight(0xffe3b8, 0, 40, 0.75, 0.7, 1.6); scene.add(s, s.target); return s; });

let composer = null, bloomPass = null;
function applyQuality() {
  const q = Q[quality]; localStorage.setItem('quality', quality); $('[data-act=quality]').textContent = q.name;
  renderer.setPixelRatio(Math.min(devicePixelRatio, q.dpr)); renderer.shadowMap.enabled = sun.castShadow = !!q.shadow;
  if (q.shadow) { sun.shadow.mapSize.set(q.shadow, q.shadow); sun.shadow.map?.dispose(); sun.shadow.map = null; }
  composer?.dispose(); composer = null; F.hdr = q.bloom;
  if (q.bloom) { composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 })); composer.addPass(new RenderPass(scene, cam)); composer.addPass((bloomPass = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.22, 0.6, 1.1))); composer.addPass(new OutputPass()); }
  scene.traverse((o) => { if (o.material) [].concat(o.material).forEach((m) => (m.needsUpdate = true)); }); resize();
}
function resize() { const w = innerWidth, h = innerHeight; cam.aspect = w / h; cam.updateProjectionMatrix(); renderer.setSize(w, h, false); composer?.setPixelRatio(renderer.getPixelRatio()); composer?.setSize(w, h); }
// пока открыта карточка, сдвигаем центр кадра на свободную часть экрана
function frameView() { const w = innerWidth, h = innerHeight, r = $('#info').getBoundingClientRect(); if ($('#info').hidden) cam.clearViewOffset(); else if (r.width < w * 0.95) cam.setViewOffset(w, h, r.width / 2, 0, w, h); else cam.setViewOffset(w, h, 0, r.height / 2, w, h); }
addEventListener('resize', () => { resize(); frameView(); });

const data = await (await fetch(BASE + 'museum.json')).json(), halls = new Map(data.halls.map((h) => [h.id, h]));
const { solids, M } = buildWorld(scene, data), E = data.exhibits;
const F = createFronts({ scene, data, M, camera: cam, renderer, exhibits: E, quality: () => Q[quality], fetchModel: (id) => fetchModel(id), free: (o) => free(o) });
const COUNTRY = new Set(E.map((e) => e.country).filter((c) => c !== 'Европа')).size;
$('#lead').textContent = `${E.length} машин в натуральную величину: ${data.halls.length - 1} залов и авиационный ангар, техника ${COUNTRY} ${COUNTRY % 10 === 1 && COUNTRY % 100 !== 11 ? 'страны' : 'стран'}. Корабли показаны моделями в масштабе 1:40. В галерее фронтов за каждыми воротами поле боя: ${data.fronts.length} войны от Амира Темура до наших дней.${E.every((e) => e.ready) ? '' : ` Музей ещё наполняется: стоит ${E.filter((e) => e.ready).length} из ${E.length}, на местах остальных пока каркасы.`}`;
$('#keys').innerHTML = touch ? 'Левый круг: ходьба. Проведите по экрану, чтобы осмотреться. Нажмите на карточку экспоната, чтобы рассмотреть его.' : 'W A S D: ходьба, Shift: бег, мышь: обзор, E: осмотреть экспонат, M: карта, B: фронты, C: каталог, F: полёт';
new HDRLoader().load(BASE + 'textures/hangar.hdr', (t) => { const p = new THREE.PMREMGenerator(renderer); scene.environment = p.fromEquirectangular(t).texture; scene.environmentIntensity = 0.55; t.dispose(); p.dispose(); });

// ---------- Экспонаты: подгружаются рядом с посетителем и выгружаются вдали ----------
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), live = new Map(); let busy = 0;
const ghostMat = new THREE.MeshBasicMaterial({ color: 0x9fb3c4, wireframe: true, transparent: true, opacity: 0.16 }), ghostGeo = new THREE.BoxGeometry(1, 1, 1, 6, 3, 4);
function ghost(e) { const m = new THREE.Mesh(ghostGeo, ghostMat); m.scale.set(e.l * 0.96, Math.max(0.4, e.h * 0.9), e.w * 0.92); m.position.set(e.x, e.baseY + m.scale.y / 2, e.z); return m; }
async function fetchModel(id, dir = Q[quality].dir) { const g = (await loader.loadAsync(`${BASE}${dir}/${id}.glb`)).scene; g.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; const m = o.material; if (m.map) m.map.anisotropy = 4; if (m.metalness > 0.9 && !m.metalnessMap) m.metalness = 0.5; } }); return g; }
function free(o) { scene.remove(o); o.traverse((c) => { if (!c.isMesh || c.geometry === ghostGeo) return; c.geometry.dispose(); for (const v of Object.values(c.material)) v?.isTexture && v.dispose(); c.material.dispose(); }); }
function stream() {
  const q = Q[quality], here = zone(), fr = F.stream(), away = fr || here.id === 'fspine';
  for (const o of scene.children) { const z = o.userData.zone; if (o.isLight || o.userData.front) continue; if (fr) { o.visible = z === 'fs' + fr.seg || z === 'fe' + fr.seg; continue; } if (!z) o.visible = true; else if (z.startsWith('f')) o.visible = z[1] === 's' && !halls.has(here.id); else { const h = halls.get(z); o.visible = z === here.id || (!halls.has(here.id) && Math.hypot(h.door.x - cam.position.x, h.door.z - cam.position.z) < 45); } }
  for (const e of E) e.d = Math.hypot(Math.max(0, Math.abs(cam.position.x - e.x) - e.l / 2), Math.max(0, Math.abs(cam.position.z - e.z) - e.w / 2));
  const want = away ? [] : E.filter((e) => e.d < q.near * Math.min(3, Math.max(1, e.l / 9)) && (here.id === e.hall || (!halls.has(here.id) && e.d < 60))).sort((a, b) => a.d - b.d).slice(0, q.cap), keep = new Set(want.map((e) => e.id));
  for (const [id, s] of live) if (!keep.has(id) && s.state !== 'loading') { s.obj && free(s.obj); live.delete(id); }
  for (const e of want) {
    if (live.has(e.id)) continue;
    if (!e.ready) { const o = ghost(e); scene.add(o); live.set(e.id, { obj: o, state: 'ghost' }); continue; }
    if (busy >= 3) break; busy++; const s = { obj: null, state: 'loading' }; live.set(e.id, s);
    fetchModel(e.same || e.id).then((g) => { g.scale.setScalar(e.scale); g.rotation.y = e.rot; g.position.set(e.x, e.baseY, e.z); scene.add(g); s.obj = g; s.state = 'ready'; }, (x) => { console.error('модель', e.id, x); s.state = 'ghost'; s.obj = ghost(e); scene.add(s.obj); }).finally(() => { busy--; });
  }
  if (away) for (const s of spots) s.intensity = 0;
  want.slice(0, spots.length).forEach((e, i) => { const s = spots[i], H = halls.get(e.hall).h; s.position.set(e.x + e.front * (e.l / 2 + 3), Math.min(H - 1, e.baseY + 9), e.z + 4); s.target.position.set(e.x, e.baseY + e.h * 0.4, e.z); s.intensity = e.hall === 'navy' ? 120 : 420; });
  tags(want.slice(0, 26)); near = fr ? F.near(facing) : want.find((e) => e.d < 5 && facing(e)) || null; card();
}
addProps(scene, data, solids, async (u) => (await loader.loadAsync(u)).scene).catch((x) => console.error('реквизит', x));
// таблички: пул из 26 экранов
const pool = new Map();
function tags(list) {
  const ids = new Set(list.map((e) => e.id));
  for (const [id, m] of pool) if (!ids.has(id)) { scene.remove(m); m.material.map.dispose(); m.material.dispose(); m.geometry.dispose(); pool.delete(id); }
  for (const e of list) { if (pool.has(e.id)) continue;
    const m = label(640, 400, (g, w, h) => { g.fillStyle = '#17191c'; g.fillRect(0, 0, w, h); g.fillStyle = '#e0a33e'; g.fillRect(0, 0, w, 8); g.fillStyle = '#f3efe6'; let f = 60; do g.font = `700 ${f--}px Segoe UI, sans-serif`; while (g.measureText(e.name).width > w - 64); g.fillText(e.name, 32, 88); g.fillStyle = '#b9b2a3'; g.font = '500 32px Segoe UI, sans-serif'; g.fillText(`${e.country}, ${e.year}`, 32, 138); g.fillStyle = '#f3efe6'; g.font = '400 30px Segoe UI, sans-serif'; let y = 196, line = ''; for (const word of e.fact.split(' ')) { if (g.measureText(line + word).width > w - 64) { g.fillText(line, 32, y); y += 40; line = ''; } line += word + ' '; } g.fillText(line, 32, y); }, 0.62);
    m.position.set(e.tag[0], 1.12, e.tag[1]); m.rotation.set(-0.7, (e.front * Math.PI) / 2, 0, 'YXZ'); scene.add(m); pool.set(e.id, m); }
}

// ---------- Атриум: памятник Амиру Темуру (скан ташкентского, в натуральную величину) ----------
document.documentElement.style.setProperty('--band', `url(${new URL(BASE + 'textures/islimi_ui.jpg', document.baseURI).href})`);
fetchModel('temur', 'models').then((g) => { g.position.y = 0.5; g.rotation.y = -Math.PI / 2; g.traverse((o) => { if (!o.isMesh) return; const map = o.material.map; o.material = new THREE.MeshStandardMaterial({ map, roughness: 0.6, color: new THREE.Color(1.6, 1.6, 1.6), emissive: 0xffffff, emissiveIntensity: 0.35, emissiveMap: map }); }); scene.add(g); }).catch((x) => console.error('памятник', x));

// ---------- Посетитель ----------
const me = { x: 0, y: 0, z: 17, yaw: 0, pitch: 0, vx: 0, vz: 0, bob: 0, fly: false }, keys = new Set(); let mode = 'start', near = null, orbit = null, look = null;
const joy = { x: 0, y: 0 };
function zone() { const { x, z } = cam.position, A = data.atrium; if (F.cur) return F.zoneOf(F.cur); if (z > A.z1 + 0.3) return { id: 'fspine', title: 'Галерея фронтов', years: '', h: 12 }; for (const h of data.halls) if (x > h.x0 && x < h.x1 && z > h.z0 && z < h.z1) return h; return z > A.z0 ? { id: 'atrium', title: 'Атриум', years: '', h: A.h } : { id: 'spine', title: 'Галерея', years: '', h: data.spine.h }; }
const facing = (e) => { const cx = THREE.MathUtils.clamp(me.x, e.rect[0], e.rect[1]) - me.x, cz = THREE.MathUtils.clamp(me.z, e.rect[2], e.rect[3]) - me.z, l = Math.hypot(cx, cz) || 1; return (-Math.sin(me.yaw) * cx - Math.cos(me.yaw) * cz) / l > 0.35; };
function blocked(x, z, R = 0.35) { if (F.blocked(x, z, R, me.fly && me.y > 5)) return true; if (F.cur) return false; if (me.fly && me.y > 3 && z < data.atrium.z1 - 1) return false; for (const s of solids) if (x > s[0] - R && x < s[1] + R && z > s[2] - R && z < s[3] + R) return true; return false; }
function walk(dt) {
  let f = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) - joy.y, r = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0) + joy.x;
  const l = Math.max(1, Math.hypot(f, r)), sp = (keys.has('ShiftLeft') ? 9 : touch ? 5 : 3.6) * (me.fly ? 2 : 1), s = Math.sin(me.yaw), c = Math.cos(me.yaw), tx = ((-s * f + c * r) / l) * sp, tz = ((-c * f - s * r) / l) * sp, k = 1 - Math.exp(-dt * 11);
  me.vx += (tx - me.vx) * k; me.vz += (tz - me.vz) * k;
  const gy = F.ground(me.x, me.z), rise = F.cur && !me.fly ? F.ground(me.x + me.vx * 0.12, me.z + me.vz * 0.12) - gy : 0; if (rise > 0.05) { const q = 1 / (1 + rise * 2.4); me.vx *= q; me.vz *= q; }
  const steps = Math.ceil((Math.hypot(me.vx, me.vz) * dt) / 0.25) || 1;
  for (let i = 0; i < steps; i++) { const nx = me.x + (me.vx * dt) / steps, nz = me.z + (me.vz * dt) / steps; if (!blocked(nx, me.z)) me.x = nx; else me.vx = 0; if (!blocked(me.x, nz)) me.z = nz; else me.vz = 0; F.where(me.x, me.z); }
  if (me.fly) me.y = THREE.MathUtils.clamp(me.y + ((keys.has('Space') ? 1 : 0) - (keys.has('ControlLeft') || keys.has('KeyQ') ? 1 : 0) + (f ? Math.sin(me.pitch) * f : 0)) * dt * 7, gy, zone().h - 4); else me.y += (F.ground(me.x, me.z) - me.y) * k;
  const v = Math.hypot(me.vx, me.vz), was = Math.sin(me.bob); me.bob += me.fly ? 0 : v * dt * 1.75; if (was > 0 !== Math.sin(me.bob) > 0 && v > 1) step(v);
  cam.position.set(me.x, 1.7 + me.y + Math.sin(me.bob * 2) * 0.018 * Math.min(1, v / 3), me.z); cam.rotation.set(me.pitch, me.yaw, 0);
}
let ac = null, noise = null;
function step(v) { if (!ac) return; const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), t = ac.currentTime; s.buffer = noise; s.playbackRate.value = 0.7 + Math.random() * 0.25; f.type = 'lowpass'; f.frequency.value = 620; g.gain.setValueAtTime(Math.min(0.16, 0.05 + v * 0.012), t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.13); s.connect(f).connect(g).connect(ac.destination); s.start(t, Math.random() * 0.5, 0.15); }
function sound() { if (ac) return; ac = new AudioContext(); noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); let b = 0; for (let i = 0; i < d.length; i++) d[i] = b = b * 0.6 + (Math.random() * 2 - 1) * 0.4; const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; s.loop = true; f.type = 'lowpass'; f.frequency.value = 140; g.gain.value = 0.035; s.connect(f).connect(g).connect(ac.destination); s.start(); F.audio(ac, noise); }

// ---------- Режимы и интерфейс ----------
function card() { const c = $('#card'), on = mode === 'walk' && near; c.classList.toggle('on', !!on); if (on && c.dataset.id !== near.id) { c.dataset.id = near.id; c.children[0].textContent = near.name; c.children[1].textContent = `${near.country}, ${near.year}`; c.children[2].textContent = !near.ready ? 'Модель скоро появится' : touch ? 'Нажмите, чтобы рассмотреть' : 'E: рассмотреть со всех сторон'; } }
const lock = () => { if (!touch) $('#view').requestPointerLock?.()?.catch?.(() => {}); };
function go(e) { // встать перед экспонатом
  F.enter(null);  const gap = 2.4; me.x = e.front > 0 ? e.rect[1] + gap : e.rect[0] - gap; me.z = e.z; me.y = 0; me.yaw = (e.front * Math.PI) / 2; me.pitch = 0.02; me.vx = me.vz = 0;
}
function inspect(e) {
  if (!e) return; mode = 'inspect'; document.exitPointerLock?.(); card();
  const c = new THREE.Vector3(e.x, e.baseY + e.h * 0.45, e.z), r = Math.max(e.l * 0.85, e.w, e.h * 1.6, 1.2) * (innerWidth < innerHeight ? 1.7 : 1), H = e.field ? F.zoneOf(F.cur) : halls.get(e.hall);
  look = { from: cam.position.clone(), to: new THREE.Vector3(e.x + e.front * r * 0.85, Math.min(H.h - 1.5, c.y + r * 0.38), e.z + r * 0.62), c, t: 0 };
  look.to.x = THREE.MathUtils.clamp(look.to.x, H.x0 + 1, H.x1 - 1); look.to.z = THREE.MathUtils.clamp(look.to.z, H.z0 + 1, H.z1 - 1);
  if (e.field) look.to.y = Math.max(look.to.y, F.ground(look.to.x, look.to.z) + 1.3);
  orbit = new OrbitControls(cam, renderer.domElement); orbit.target.copy(c); orbit.enableDamping = true; orbit.minDistance = Math.max(0.6, e.l * 0.25); orbit.maxDistance = r * 1.5; orbit.maxPolarAngle = 1.56; orbit.enablePan = false; orbit.enabled = false;
  const n = (v) => v.toLocaleString('ru-RU'), I = $('#info'); I.querySelector('h2').textContent = e.name; I.querySelector('.fact').textContent = e.fact + (e.note ? ' ' + e.note : '');
  I.querySelector('dl').innerHTML = [['Страна', e.country], ['Год', e.year], [e.hall === 'navy' ? 'Длина корабля' : 'Наибольший размер', n(e.size) + ' м'], [e.hall === 'navy' ? 'Водоизмещение' : 'Масса', !e.mass ? '' : e.mass < 1 ? n(Math.round(e.mass * 1000)) + ' кг' : n(e.mass) + ' т'], ['Зал', H.title]].filter((r) => r[1]).map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('');
  const s = I.querySelector('.src'); if (!e.ready) s.textContent = 'Модель скоро появится. Каркас показывает настоящий размер машины.'; else { s.textContent = 'Модель: '; const a = document.createElement('a'); a.href = e.src.url; a.target = '_blank'; a.rel = 'noopener'; a.textContent = e.src.title; s.append(a, e.src.license === 'own' ? ', сделана для этого музея.' : `, автор ${e.src.author}, лицензия ${e.src.license}. Модель облегчена для браузера.`); } I.hidden = false; $('#cross').hidden = true; frameView();
}
function leave() { orbit?.dispose(); orbit = look = null; $('#info').hidden = true; frameView(); $('#panel').hidden = true; $('#cross').hidden = false; mode = 'walk'; lock(); }
function panel(kind) {
  if (mode === 'inspect') leave(); mode = 'panel'; document.exitPointerLock?.(); card(); const B = $('#body'), P = $('#panel'); P.hidden = false; $('#find').hidden = kind !== 'list'; P.querySelector('h2').textContent = kind === 'map' ? 'Карта: нажмите, куда перейти' : 'Каталог';
  if (kind === 'map') {
    const wars = data.fronts.map((f) => ({ ...f, x0: f.side > 0 ? 9 : -59, x1: f.side > 0 ? 59 : -9, z0: f.z - 15, z1: f.z + 15 })), all = [...data.halls, ...wars, data.atrium, data.spine, data.fspine], x0 = Math.min(...all.map((r) => r.x0)) - 26, x1 = Math.max(...all.map((r) => r.x1)) + 26, z0 = Math.min(...all.map((r) => r.z0)) - 4, z1 = Math.max(...all.map((r) => r.z1)) + 4;
    // карта лежит на боку: север слева, так длинное здание лучше заполняет экран
    const R = (r, cls, extra = '') => `<rect class="${cls}" x="${r.z0}" y="${-r.x1}" width="${r.z1 - r.z0}" height="${r.x1 - r.x0}" ${extra}/>`;
    const order = [...data.halls].sort((a, b) => b.door.z - a.door.z);
    B.innerHTML = `<div class="legend"><button type="button" data-go="atrium">Атриум</button>${order.map((h, i) => `<button type="button" data-go="${h.id}"><b>${i + 1}</b>${h.title}</button>`).join('')}<button type="button" data-go="fspine">Галерея фронтов</button></div><svg viewBox="${z0} ${-x1} ${z1 - z0} ${x1 - x0}">${R(data.spine, 'room', 'data-go="spine"')}${R(data.atrium, 'room', 'data-go="atrium"')}${R(data.fspine, 'room', 'data-go="fspine"')}${wars.map((h) => R(h, 'room war', `data-go="${h.id}"`).replace('/>', `><title>${h.title}. ${h.sub}</title></rect>`)).join('')}${data.halls.map((h) => R(h, 'room', `data-go="${h.id}"`)).join('')}${E.map((e) => `<rect class="ex${e.ready ? '' : ' soon'}" data-ex="${e.id}" x="${e.z - e.w / 2}" y="${-e.x - e.l / 2}" width="${e.w}" height="${e.l}" rx=".6"><title>${e.name}</title></rect>`).join('')}${order.map((h, i) => `<text x="${(h.z0 + h.z1) / 2}" y="${h.side > 0 ? -h.x1 - 5 : h.side < 0 ? -h.x0 + 20 : -h.x1 - 5}">${i + 1}</text>`).join('')}${wars.map((h) => `<text class="yr" x="${h.z}" y="${h.side > 0 ? -30 : 38}">${h.sub.match(/\d{4}/g)[0]}</text>`).join('')}<circle class="me" cx="${me.z}" cy="${-me.x}" r="4"/></svg>`;
  } else if (kind === 'wars') { P.querySelector('h2').textContent = 'Галерея фронтов: выберите войну'; B.innerHTML = `<div class="wars">${data.fronts.map((f) => `<button type="button" data-go="${f.id}" style="background-image:linear-gradient(0deg,#081430f0 8%,#08143055 60%),url(${BASE}fronts/thumb/${f.id}.webp)"><b>${f.title}</b><small>${f.sub}</small></button>`).join('')}</div>`; } else rows('');
}
function rows(q) { q = q.trim().toLowerCase(); $('#body').innerHTML = data.halls.map((h) => { const l = E.filter((e) => e.hall === h.id && (e.name + ' ' + e.country).toLowerCase().includes(q)).sort((a, b) => a.year - b.year); return l.length ? `<div class="group"><h3>${h.title}</h3><div class="rows">${l.map((e) => `<button type="button"${e.ready ? '' : ' class="soon"'} data-ex="${e.id}">${e.name}<small>${e.country}, ${e.year}${e.ready ? '' : ', скоро'}</small></button>`).join('')}</div></div>` : ''; }).join('') || '<p>Ничего не нашлось. Попробуйте другое название или страну.</p>'; }
$('#find').oninput = (e) => rows(e.target.value);
$('#body').onclick = (ev) => { const x = ev.target.closest('[data-ex]'), g = ev.target.closest('[data-go]'); if (x) go(E.find((e) => e.id === x.dataset.ex)); else if (g) { const h = halls.get(g.dataset.go), war = data.fronts.find((f) => f.id === g.dataset.go); F.enter(null); me.y = 0; me.pitch = 0; me.vx = me.vz = 0; if (war) { [me.x, me.z] = F.enter(war); me.yaw = (-war.side * Math.PI) / 2; } else if (g.dataset.go === 'fspine') { me.x = 0; me.z = data.fspine.z0 + 6; me.yaw = Math.PI; } else if (!h) { me.x = 0; me.z = g.dataset.go === 'atrium' ? 17 : data.spine.z1 - 4; me.yaw = 0; } else if (h.side) { me.x = h.door.x + h.side * 2; me.z = h.door.z; me.yaw = (-h.side * Math.PI) / 2; } else { me.x = 0; me.z = h.z1 - 3; me.yaw = 0; } } else return; leave(); };
const act = { map: () => (mode === 'panel' ? leave() : panel('map')), list: () => (mode === 'panel' ? leave() : panel('list')), wars: () => (mode === 'panel' ? leave() : panel('wars')), close: leave, leave, fly: () => { me.fly = !me.fly; $('[data-act=fly]').style.color = me.fly ? 'var(--hot)' : ''; }, quality: () => { const k = Object.keys(Q); const was = Q[quality].dir; quality = k[(k.indexOf(quality) + 1) % 3]; if (was !== Q[quality].dir) for (const [id, s] of live) if (s.state === 'ready') { free(s.obj); live.delete(id); } if (was !== Q[quality].dir) F.reset(); applyQuality(); } };
document.addEventListener('click', (e) => { const a = e.target.closest('[data-act]'); if (a) { act[a.dataset.act](); a.blur(); } });
$('#card').onclick = () => near && inspect(near);
$('#enter').onclick = () => { sound(); if (touch) document.documentElement.requestFullscreen?.({ navigationUI: 'hide' })?.catch?.(() => {}); $('#start').classList.add('gone'); setTimeout(() => ($('#start').hidden = true), 500); $('#hud').hidden = false; mode = 'walk'; lock(); };
addEventListener('keydown', (e) => { if (e.target.tagName === 'INPUT') { if (e.code === 'Escape') leave(); return; } keys.add(e.code); if (e.repeat || mode === 'start') return; if (e.code === 'KeyE') mode === 'inspect' ? leave() : inspect(near); if (e.code === 'KeyM') act.map(); if (e.code === 'KeyC') { act.list(); e.preventDefault(); } if (e.code === 'KeyF') act.fly(); if (e.code === 'KeyB') act.wars(); if (e.code === 'Escape' && mode !== 'walk') leave(); if (e.code === 'Space') e.preventDefault(); });
addEventListener('keyup', (e) => keys.delete(e.code)); addEventListener('blur', () => keys.clear());
const turnBy = (dx, dy, k) => { me.yaw -= dx * k; me.pitch = THREE.MathUtils.clamp(me.pitch - dy * k, -1.45, 1.45); };
let drag = null; const view = $('#view');
view.addEventListener('pointerdown', (e) => { if (mode !== 'walk') return; if (!touch) lock(); drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; });
addEventListener('pointermove', (e) => { if (mode !== 'walk') return; if (document.pointerLockElement) turnBy(e.movementX, e.movementY, 0.0021); else if (drag?.id === e.pointerId) { turnBy(e.clientX - drag.x, e.clientY - drag.y, 0.0045); drag.x = e.clientX; drag.y = e.clientY; } });
addEventListener('pointerup', (e) => { if (drag?.id === e.pointerId) drag = null; });
{ const s = $('#stick'), k = s.firstElementChild; let id = null; const mv = (e) => { const r = s.getBoundingClientRect(); let x = (e.clientX - r.left - 60) / 50, y = (e.clientY - r.top - 60) / 50; const l = Math.max(1, Math.hypot(x, y)); joy.x = x / l; joy.y = y / l; k.style.transform = `translate(${joy.x * 38}px,${joy.y * 38}px)`; }; s.onpointerdown = (e) => { id = e.pointerId; s.setPointerCapture(id); mv(e); }; s.onpointermove = (e) => e.pointerId === id && mv(e); s.onpointerup = s.onpointercancel = () => { id = null; joy.x = joy.y = 0; k.style.transform = ''; }; }

// ---------- Кадр ----------
// Если кадров мало, понемногу снижаем чёткость, если запас есть, возвращаем
let res = 1, checked = 0;
function adapt(now) { if (now - checked < 2500 || mode === 'start') return; checked = now; const was = res; if (fps < 27) res = Math.max(0.55, res - 0.15); else if (fps > 52) res = Math.min(1, res + 0.1); if (was !== res) { renderer.setPixelRatio(Math.min(devicePixelRatio, Q[quality].dpr) * res); resize(); frameView(); } }
document.addEventListener('visibilitychange', () => { if (document.hidden) ac?.suspend(); else ac?.resume(); fps = 60; checked = performance.now(); });
// свет: в здании ровный, на поле боя своё солнце, небо и дымка
const INDOOR = new THREE.Vector3(14, 46, 20), sunAt = new THREE.Vector3(); let lit = null;
function daylight(d) { const f = scene.fog; if (d) { sun.color.copy(d.color); sun.intensity = d.sun; hemi.color.copy(d.skyColor); hemi.groundColor.copy(d.gndColor); hemi.intensity = d.hemi; f.color.copy(d.fogColor); [f.near, f.far] = d.fog; scene.background.copy(d.fogColor); scene.environmentIntensity = 0.3; } else { sun.color.set(0xfff1dc); sun.intensity = 1.7; hemi.color.set(0xffffff); hemi.groundColor.set(0xa39c92); hemi.intensity = 1.7; f.color.set(0x9aa3ab); f.near = 90; f.far = 420; scene.background.set(0x15171a); scene.environmentIntensity = 0.55; } }
const tint = new THREE.Color(1, 1, 1); let last = performance.now(), acc = 1, place = '', fps = 60;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); fps += ((1000 / Math.max(1, now - last)) - fps) * 0.05; last = now;
  if (mode === 'walk') walk(dt); else if (mode === 'start') { cam.position.set(Math.sin(now * 0.00007) * 15, 4.2, 18); cam.lookAt(0, 3.4, 0); }
  else if (mode === 'inspect' && orbit) { if (look.t < 1) { look.t = Math.min(1, look.t + dt * 1.1); const k = 1 - Math.pow(1 - look.t, 3); cam.position.lerpVectors(look.from, look.to, k); cam.lookAt(look.c); if (look.t === 1) orbit.enabled = true; } else orbit.update(); }
  adapt(now); if ((acc += dt) > 0.25) { acc = 0; stream(); const z = zone(); if (z.id !== place) { place = z.id; $('#place').textContent = z.title; if (z.years) { const s = document.createElement('small'); s.textContent = z.years; $('#place').append(s); } } }
  F.update(dt, now / 1000, mode === 'walk'); const h = zone(), day = F.light(); if (day !== lit) daylight((lit = day)); if (!day) hemi.color.lerp(tint.set(h.tint || '#ffffff'), dt * 2);
  sun.target.position.set(Math.round(cam.position.x), 0, Math.round(cam.position.z)); sun.position.copy(sun.target.position).add(day ? sunAt.copy(day.dir).multiplyScalar(52) : INDOOR);
  if (bloomPass) bloomPass.threshold = F.cur ? 2.3 : 1.1; // небо панорамы не должно светиться
  composer ? composer.render(dt) : renderer.render(scene, cam);
}
applyQuality(); cam.position.set(0, 4, 18); stream(); renderer.setAnimationLoop(frame);
THREE.DefaultLoadingManager.onLoad = () => { const b = $('#enter'); b.disabled = false; b.textContent = 'Войти в музей'; };
window.museum = { F, front: (id) => { const f = data.fronts.find((q) => q.id === id); [me.x, me.z] = F.enter(f); me.yaw = (-f.side * Math.PI) / 2; me.y = 0; }, E, me, go, inspect, leave, live, renderer, scene, cam, enter: () => $('#enter').click(), stats: () => ({ fps: Math.round(fps), calls: renderer.info.render.calls, tris: renderer.info.render.triangles, tex: renderer.info.memory.textures, loaded: [...live.values()].filter((s) => s.state === 'ready').length, ghosts: [...live.values()].filter((s) => s.state === 'ghost').length, zone: zone().id, countries: COUNTRY }) };
