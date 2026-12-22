const {chromium}=require('playwright');const fs=require('fs');const path=require('path');
(async()=>{const [,, ep, out, fps]=process.argv;fs.mkdirSync(out,{recursive:true});
const b=await chromium.launch();const p=await b.newPage({viewport:{width:1080,height:1920}});
p.on('pageerror',e=>{console.error('PAGEERR',e.message);process.exit(2)});
await p.goto('file://'+path.resolve('episodes.html'));const dur=await p.evaluate(n=>EP[n].dur,+ep);const n=Math.round(dur*fps);
for(let i=0;i<n;i++){const d=await p.evaluate(([e,t])=>{drawEp(e,t);return document.getElementById('c').toDataURL('image/jpeg',0.92)},[+ep,i/fps]);
fs.writeFileSync(path.join(out,String(i).padStart(4,'0')+'.jpg'),Buffer.from(d.split(',')[1],'base64'))}
await b.close();console.log('ok',ep,n)})()
