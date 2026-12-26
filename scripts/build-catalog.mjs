import fs from 'fs';
const J=f=>JSON.parse(fs.readFileSync(f)),L={1:J('catalog/candidates.json'),2:J('catalog/candidates2.json'),3:J('catalog/candidates3.json')};
const MOVE={ru:'t90 t14 bmpt msta tos1 pantsir tor s400 iskander tigr shahed',gb:'challenger2 warrior',eu:'leo2 pzh2000 puma boxer leclerc caesar ariete patria',cn:'ztz99'};
const mv={};for(const[h,s]of Object.entries(MOVE))s.split(' ').forEach(i=>mv[i]=h);
const EDIT={isu152:{name:'ИСУ-152БМ',size:12.05,fact:'Опытная самоходка 1944 года с длинной 152-мм пушкой повышенной мощности. В серию пошёл вариант с коротким стволом.'},tos1:{size:7.2},shahed:{name:'«Герань-2» (Shahed-136)',fact:'Ударный дрон иранской разработки. В России выпускается под именем «Герань-2».'}};
const out=[],bad=[];
// замены и отказы: модели, вытащенные из игр, не берём (см. scripts/vet.mjs)
const C4=J('catalog/candidates4.json'),REP=new Map(fs.readFileSync('catalog/replace.txt','utf8').split('\n').filter(l=>l&&l[0]!=='#').map(l=>{const[id,r,...x]=l.split('|');return[id,[r,x.length?JSON.parse(x.join('|')):{}]]})),DROP=new Set(fs.readFileSync('catalog/drop.txt','utf8').trim().split(/\s+/));
const ALT=fs.existsSync('catalog/alt.json')?J('catalog/alt.json'):{};const pick=(id,r,e)=>r==='alt'?{...ALT[id],flag:false}:r[0]==='@'?e.c[r.slice(1)-1]:r.includes('#')?C4.find(x=>x.name===r.split('#')[0])?.c[r.split('#')[1]-1]:C4.find(x=>x.name===id)?.c[r-1];
for(const f of ['catalog/exhibits.txt','catalog/exhibits3.txt'])for(const l of fs.readFileSync(f,'utf8').split('\n')){if(!l||l[0]==='#')continue;const p=l.split('|'),m=p[0].match(/^(1b?|2|3):(.+?)#(\d)(?:@(\w+))?$/);
 if(DROP.has(p[1]))continue;const e=L[m[1]==='1b'?2:m[1]].find(x=>x.name===m[2]),rep=REP.get(p[1]),c=rep&&rep[0][0]!=='='?pick(p[1],rep[0],e):e?.c[m[3]-1];if(!c){bad.push(p[0]);continue}
 out.push({id:p[1],hall:m[4]||mv[p[1]]||e.hall,name:p[2],country:p[3],year:+p[4],size:+p[5],mass:+p[6],fact:p[7],...EDIT[p[1]],...(/^uz/.test(m[4]||'')?{note:'Этот тип состоит на вооружении Узбекистана, но окраска модели не узбекская.'}:{}),...(rep?rep[1]:{}),...(rep&&rep[0][0]==='='?{same:rep[0].slice(1)}:{}),src:{uid:c.uid,title:c.name,author:c.user,license:c.lic,url:c.url,mb:c.mb,faces:c.faces,flag:c.flag}});}
for(const e of out)if(e.same){const s=out.find(x=>x.id===e.same);if(!s)bad.push(e.id+'='+e.same);else e.src=s.src}
fs.writeFileSync('catalog/exhibits.json',JSON.stringify(out,null,1));
const n={};out.forEach(e=>n[e.hall]=(n[e.hall]||0)+1);console.log('exhibits',out.length,JSON.stringify(n),'GB',(out.reduce((s,e)=>s+e.src.mb,0)/1e3).toFixed(2));
const dup=k=>{const v=out.map(k);return out.filter((e,i)=>v.indexOf(v[i])!==i&&!e.same).map(e=>e.id)};console.log('unresolved',bad,'dup ids',dup(e=>e.id),'dup models',dup(e=>e.src.uid));
console.log('проверить на игры:',out.filter(e=>e.src.flag).map(e=>e.id+' <'+e.src.title+' / '+e.src.author+'>').join('; '));
// Страховка: авторы, у которых нашлись модели из игр, в каталог не попадают
const RIPPERS = /^(42manako|MMD_SonicNewYear|Jeyhun1985|OUTPISTON|VTX|Hamster6465|Mr_Chiko|unhappy_nation|Muhamad Mirza Arrafi|Scout|scout\.|STALKER|STALKER72|SB-129|Quasar|mansoorsajidp|Rhine_Lab_Muelsyse|Ford mondeo|tnikita|Ege|EgeLanso_Dev|Hita|L_elo|KojfDiscord|Johnan1|mistermanbruh|LM3D|lm9241221|BFJFFK|FlashPoint|FlashPoin|610member|barking_dogo)$/i;
const ripped = JSON.parse(fs.readFileSync('catalog/exhibits.json', 'utf8')).filter((e) => RIPPERS.test(e.src.author));
if (ripped.length) { console.error("ЗАМЕНИТЬ:", ripped.map((e) => e.id + ' / ' + e.src.author).join(', ')); process.exitCode = 1; }
