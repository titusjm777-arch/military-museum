// Забирает архивы Sketchfab из «Загрузок»: узнаёт модель по license.txt, распаковывает в raw/sketchfab/<id>, архив убирает.
// Чужие архивы (не из каталога) не трогает.
import fs from 'fs'; import path from 'path'; import os from 'os'; import { execFileSync } from 'child_process';
const DL=path.join(os.homedir(),'Downloads'),byUid=new Map([...JSON.parse(fs.readFileSync('catalog/exhibits.json')).filter(e=>!e.same),...JSON.parse(fs.readFileSync('catalog/extra.json'))].map(e=>[e.src.uid,e.id]));
const T='C:/Windows/System32/tar.exe',got=[],bad=[]; fs.mkdirSync('raw/sketchfab',{recursive:true});
const find=src=>[...byUid].find(([u])=>src.endsWith(u))?.[1];
for(const f of fs.readdirSync(DL)){ const q=path.join(DL,f);
 if(/\.glb$/i.test(f)&&Date.now()-fs.statSync(q).mtimeMs<864e5){ // GLB: источник записан в asset.extras
  try{const h=fs.openSync(q,'r'),b=Buffer.alloc(20);fs.readSync(h,b,0,20,0);if(b.toString('latin1',0,4)!=='glTF'||b.readUInt32LE(8)!==fs.statSync(q).size){fs.closeSync(h);continue}const j=Buffer.alloc(b.readUInt32LE(12));fs.readSync(h,j,0,j.length,20);fs.closeSync(h);const id=find(JSON.parse(j).asset?.extras?.source||'');if(!id)continue;
   const d='raw/sketchfab/'+id;fs.rmSync(d,{recursive:true,force:true});fs.mkdirSync(d);fs.copyFileSync(q,d+'/scene.glb');fs.unlinkSync(q);got.push(id)}catch(e){bad.push(f+': '+e.message.slice(0,60))} continue}
 if(!/\.zip$/i.test(f))continue; const p=path.join(DL,f); if(Date.now()-fs.statSync(p).mtimeMs>864e5)continue; let lic;
 try{lic=execFileSync(T,['-xOf',p,'license.txt'],{stdio:['ignore','pipe','ignore'],maxBuffer:1e6}).toString()}catch{continue}
 const src=lic.match(/source:\s*(\S+)/)?.[1]||'',id=find(src); if(!id)continue;
 const names=execFileSync(T,['-tf',p],{maxBuffer:4e6}).toString().split(/\r?\n/).filter(Boolean); if(names.some(n=>/^([\\/]|[a-z]:)|(^|[\\/])\.\.([\\/]|$)/i.test(n))){bad.push(id+': подозрительные пути');continue}
 const d='raw/sketchfab/'+id; try{fs.rmSync(d,{recursive:true,force:true});fs.mkdirSync(d);execFileSync(T,['-xf',p,'-C',d],{stdio:'ignore'});if(!fs.existsSync(d+'/scene.gltf'))throw new Error('нет scene.gltf');fs.unlinkSync(p);got.push(id)}catch(e){fs.rmSync(d,{recursive:true,force:true});bad.push(id+': '+e.message.slice(0,60))}}
const have=new Set(fs.readdirSync('raw/sketchfab')),miss=[...byUid].filter(([,i])=>!have.has(i)&&!fs.existsSync(`public/models/${i}.glb`));
console.log('принято',got.length,'| всего',byUid.size-miss.length,'из',byUid.size,bad.length?'| плохие: '+bad.join('; '):'');
if(process.argv.includes('--missing'))console.log(miss.map(m=>m[0]).join(' '));
