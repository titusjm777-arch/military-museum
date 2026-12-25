// Страница авторов: public/authors.html. Запускать после layout.mjs.
import fs from 'fs';
const J = (f) => JSON.parse(fs.readFileSync(f, 'utf8')), M = J('public/museum.json'), X = J('catalog/extra.json'), esc = (s) => String(s).replace(/[&<>"]/g, (c) => '&#' + c.charCodeAt(0) + ';');
const URLS = { 'CC Attribution': ['CC BY 4.0', 'by/4.0'], 'CC Attribution-ShareAlike': ['CC BY-SA 4.0', 'by-sa/4.0'], 'CC Attribution-NonCommercial': ['CC BY-NC 4.0', 'by-nc/4.0'], 'CC Attribution-NonCommercial-ShareAlike': ['CC BY-NC-SA 4.0', 'by-nc-sa/4.0'], 'CC0 Public Domain': ['CC0', null] };
const lic = (l) => { const u = URLS[l]; if (!u) throw new Error('неизвестная лицензия ' + l); return `<a href="https://creativecommons.org/${u[1] ? 'licenses/' + u[1] : 'publicdomain/zero/1.0'}/">${u[0]}</a>`; };
const row = (n, s) => `<tr><td>${esc(n)}</td><td><a href="${esc(s.url)}">${esc(s.title)}</a></td><td>${esc(s.author)}</td><td>${lic(s.license)}</td></tr>`;
const seen = new Set(), rows = [...X.map((e) => row(e.name, e.src))]; for (const e of M.exhibits) if (e.ready && !seen.has(e.src.uid)) { seen.add(e.src.uid); rows.push(row(e.name, e.src)); }
fs.writeFileSync('public/authors.html', `<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Авторы моделей</title>
<style>body{margin:0;background:#081430;color:#f3efe6;font:16px/1.5 "Segoe UI",system-ui,sans-serif}body::before{content:"";display:block;height:56px;background:url(textures/islimi_ui.jpg) 0 0/auto 100% repeat-x}main{max-width:1000px;margin:auto;padding:28px 20px 60px}a{color:#7fd0d2}table{border-collapse:collapse;width:100%;font-size:14px}td,th{padding:7px 10px 7px 0;text-align:left;border-bottom:1px solid #ffffff22;vertical-align:top;overflow-wrap:anywhere}.w{overflow-x:auto}</style>
<main><p><a href="./">← В музей</a></p><h1>Авторы моделей</h1><p>Модели взяты со Sketchfab и изменены: сетка упрощена, текстуры уменьшены, размер приведён к реальному, у некоторых заменена окраска или убраны лишние части. Модели с пометкой SA в изменённом виде распространяются на тех же условиях. Из-за лицензий NC музей некоммерческий.</p>
<p>Материалы, освещение и реквизит: <a href="https://polyhaven.com">Poly Haven</a>, CC0. Движок: <a href="https://threejs.org">Three.js</a>, MIT. Орнамент нарисован для этого музея.</p>
<div class="w"><table><tr><th>В музее</th><th>Модель</th><th>Автор</th><th>Лицензия</th></tr>${rows.join('\n')}</table></div></main></html>`);
console.log('строк', rows.length);
