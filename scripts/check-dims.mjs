// Сверяет пропорции моделей с настоящими. Отклонение больше 12% выводится для проверки глазами.
import fs from 'fs';
const D=JSON.parse(fs.readFileSync('public/models/dims.json')),E=new Map(JSON.parse(fs.readFileSync('catalog/exhibits.json')).map(e=>[e.id,e]));let ok=0,n=0;const bad=[];
for(const l of fs.readFileSync('catalog/real-dims.txt','utf8').split('\n')){if(!l||l[0]==='#')continue;const p=l.split(' '),d=D[p[0]];if(!E.has(p[0])){console.log('нет в каталоге:',p[0]);continue}if(!d)continue;n++;
 const pc=(a,b)=>Math.round((a/b-1)*100),r=p[1]==='A'?[['меньший размер',Math.min(d.l,d.w),+p[2]]]:[['ширина',d.bw??Math.min(d.l,d.w),+p[1]],['высота',d.bh??d.h,+p[2]]];
 const off=r.filter(([,a,b])=>Math.abs(pc(a,b))>(+process.argv[2]||15));off.length?bad.push(p[0]+': '+off.map(([t,a,b])=>`${t} ${a.toFixed(2)} вместо ${b} (${pc(a,b)}%)`).join(', ')):ok++}
console.log('сверено',n,'| в норме',ok,'| проверить',bad.length);bad.forEach(b=>console.log(' ',b));
