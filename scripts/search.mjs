import fs from 'fs';
// hall | country | exhibit | query | regex the title must match
const L=fs.readFileSync(process.argv[3],'utf8').trim().split('\n').map(l=>{const p=l.split('|');return{hall:p[0],country:p[1],name:p[2],q:p[3],re:new RegExp(p.slice(4).join('|'),'i')}});
const bad=/low ?poly|toy|lego|chibi|cockpit|crash|wreck|destroyed|turret only|world of tanks|wot\b|blitz|armored warfare|war thunder|call of duty|battlefield|roblox|minecraft|star wars|pack|collection|printable|stl|sci-?fi|engine|cartoon|gmod|interior/i;
const res=[]; let i=0;
async function get(u,t=0){const r=await fetch(u,{signal:AbortSignal.timeout(15000)}); if(r.status===429&&t<4){await new Promise(s=>setTimeout(s,1500*(t+1)));return get(u,t+1)} if(!r.ok)throw new Error('HTTP '+r.status); return r.json()}
async function worker(){while(i<L.length){const e=L[i++];try{
  const base={type:'models',q:e.q,downloadable:'true',count:'24'};
  const [a,b]=await Promise.all([get('https://api.sketchfab.com/v3/search?'+new URLSearchParams(base)),get('https://api.sketchfab.com/v3/search?'+new URLSearchParams({...base,sort_by:'-likeCount'}))]);
  const m=new Map();for(const x of [...a.results,...b.results])m.set(x.uid,x);
  e.c=[...m.values()].filter(x=>e.re.test(x.name)&&/^CC/.test(x.license?.label||'')&&!/NoDeriv/.test(x.license.label)&&x.archives?.gltf?.size<9e7&&x.faceCount>3000&&x.faceCount<9e5)
   .map(x=>({uid:x.uid,name:x.name,user:x.user?.displayName,lic:x.license.label,faces:x.faceCount,mb:+(x.archives.gltf.size/1e6).toFixed(1),likes:x.likeCount,url:x.viewerUrl,thumb:x.thumbnails?.images?.sort((p,q)=>p.width-q.width).find(t=>t.width>=250)?.url,flag:bad.test(x.name+' '+(x.description||'').slice(0,400)+' '+(x.tags||[]).map(t=>t.name).join(' '))}))
   .sort((p,q)=>(p.flag-q.flag)||(q.likes-p.likes)).slice(0,6);
 }catch(x){e.err=x.message;e.c=[]} res.push(e)}}
const t=Date.now(); await Promise.all(Array.from({length:6},worker));
fs.writeFileSync(process.argv[2],JSON.stringify(L.map(({re,...e})=>e),null,1));
let miss=[],err=[];for(const e of L){if(e.err)err.push(e.name+':'+e.err);else if(!e.c.length)miss.push(e.name);const c=e.c[0];if(c)console.log(e.hall,'|',e.name,'|',e.c.length,'|',c.flag?'FLAG':'ok','|',c.name.slice(0,48),'|',c.lic.replace('CC ','').replace('Attribution','BY').replace('NonCommercial','NC').replace('ShareAlike','SA'),'|',c.faces,'|',c.mb+'MB |',c.likes)}
console.log('MISSING:',miss.join(', '));console.log('ERRORS:',err.join(', '));console.log('sum MB of first picks',Math.round(L.reduce((s,e)=>s+(e.c[0]?.mb||0),0)),'time',Math.round((Date.now()-t)/1000)+'s');
