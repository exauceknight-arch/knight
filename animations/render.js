const {chromium}=require('playwright');const fs=require('fs');const path=require('path');
(async()=>{const [,, html, out, secs, fps]=process.argv;fs.mkdirSync(out,{recursive:true});
const b=await chromium.launch();const p=await b.newPage({viewport:{width:1080,height:1920}});
await p.goto('file://'+path.resolve(html));const n=secs*fps;
for(let i=0;i<n;i++){const d=await p.evaluate(t=>{draw(t);return document.getElementById('c').toDataURL('image/jpeg',0.92)},i/fps);
fs.writeFileSync(path.join(out,String(i).padStart(4,'0')+'.jpg'),Buffer.from(d.split(',')[1],'base64'))}
await b.close()})()
