const {chromium}=require('playwright');const fs=require('fs');const path=require('path');
(async()=>{const [,, ep, out, fps, timing]=process.argv;fs.mkdirSync(out,{recursive:true});
const T=JSON.parse(fs.readFileSync(timing));
const b=await chromium.launch();const p=await b.newPage({viewport:{width:1080,height:1920}});
p.on('pageerror',e=>{console.error('PAGEERR',e.message);process.exit(2)});
await p.goto('file://'+path.resolve('episodes.html'));
await p.evaluate(s=>{window.SUBS=s},T.subs);
const od=await p.evaluate(n=>EP[n].dur,+ep);const n=Math.round(T.dur*fps);
for(let i=0;i<n;i++){const t=i/fps;const d=await p.evaluate(([e,t,k])=>{window.TREAL=t;drawEp(e,t*k);return document.getElementById('c').toDataURL('image/jpeg',0.9)},[+ep,t,od/T.dur]);
fs.writeFileSync(path.join(out,String(i).padStart(5,'0')+'.jpg'),Buffer.from(d.split(',')[1],'base64'))}
await b.close();console.log('ok',ep,n)})()
