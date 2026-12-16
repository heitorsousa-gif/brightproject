const {chromium}=require('playwright');(async()=>{
const b=await chromium.launch();const p=await b.newPage({viewport:{width:1410,height:2250}});
await p.goto('file://'+__dirname+'/g6-livro.html');await p.waitForLoadState('networkidle');await p.evaluate(()=>document.fonts.ready);
const r=await p.evaluate(()=>[...document.querySelectorAll('.page')].map((pg,i)=>{const bd=pg.querySelector('.body');if(!bd)return null;const o=bd.scrollHeight-bd.clientHeight;
let slack=null;const kids=[...bd.children];const last=kids[kids.length-1];return o>0?`p${i+1} OVERFLOW ${o}`:null}).filter(Boolean));
console.log(r.join('\n')||'no overflow');
const shots=(process.argv[2]||'').split(',').filter(Boolean).map(Number);
const pages=await p.$$('.page');for(const n of shots){await pages[n-1].screenshot({path:`/tmp/claude-0/s/986687334189/scratchpad/shot${n}.png`,scale:'css'});}
if(process.argv[3]=='pdf'){await p.pdf({path:__dirname+'/../out/g6-livro-2027.pdf',width:'1410px',height:'2250px',printBackground:true});console.log('pdf ok');}
await b.close();})();
