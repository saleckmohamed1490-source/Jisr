// node capture.js '<json opts>' outDir
// Captures REAL Minassa app screens (served locally from realapp/, demo data via mock_sb.js).
// opts: {dest:"XOF"|"SLE", amt:25000, name:"Fatou Diop", phone:"77 000 00 00", rates:{...}}
const {chromium}=require('playwright');const fs=require('fs');const path=require('path');const http=require('http');
const ROOT=path.join(__dirname,'realapp');
const MIME={'.html':'text/html','.js':'text/javascript','.svg':'image/svg+xml','.png':'image/png','.webmanifest':'application/manifest+json'};
(async()=>{
 const o=JSON.parse(process.argv[2]);const out=process.argv[3];fs.mkdirSync(out,{recursive:true});
 const srv=http.createServer((q,r)=>{let f=path.join(ROOT,decodeURIComponent(q.url.split('?')[0]));if(f.endsWith('/'))f+='index.html';
  fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':MIME[path.extname(f)]||'application/octet-stream'});r.end(d)})}).listen(0);
 const port=srv.address().port;
 const METHOD=o.dest==='SLE'?'Orange money':'Wave';const CC=o.dest==='SLE'?'+232 ':'+221 ';
 const rate=o.rates[o.dest];const got=Math.round(o.amt*rate*(1-0.001));
 const iso=m=>new Date(Date.now()-m*60000).toISOString();
 const txBase={id:'t1',dest:o.dest,method:METHOD,wallet:METHOD,name:o.name,phone:CC+o.phone,amt:o.amt,rate,got,user_id:'demo-user'};
 const hist=[{id:'t2',created_at:iso(60*26),dest:'XOF',method:'Wave',wallet:'Wave',name:'Fatou Diop',phone:'+221 77 000 00 00',amt:10000,rate:o.rates.XOF,got:Math.round(10000*o.rates.XOF*.999),status:'recu',user_id:'demo-user'},
             {id:'t3',created_at:iso(60*24*3),dest:'SLE',method:'Orange money',wallet:'Orange money',name:'Abu Conteh',phone:'+232 76 000 000',amt:8000,rate:o.rates.SLE,got:Math.round(8000*o.rates.SLE*.999),status:'recu',user_id:'demo-user'}];
 const b=await chromium.launch();const boxes={};
 async function shot(name,hash,tx,act,boxSel){
  const p=await b.newPage({viewport:{width:390,height:790},deviceScaleFactor:4});
  await p.addInitScript(()=>{for(const k of ['mz-intro','mz-gate-guide','mz-gate'])sessionStorage.setItem(k,'1');try{Object.defineProperty(window,'Notification',{value:{permission:'denied',requestPermission:async()=>'denied'}})}catch(e){}});
  await p.route('**/*',r=>{const u=r.request().url();if(u.includes('supabase-js'))return r.fulfill({contentType:'text/javascript',body:fs.readFileSync(path.join(__dirname,'mock_sb.js'),'utf8')});
   if(u.startsWith('http://localhost'))return r.continue();return r.abort()});
  p.on('pageerror',e=>console.error('ERR',name,e.message));
  const q=new URLSearchParams({rates:JSON.stringify(o.rates),me:o.me||'Ahmed',tx:JSON.stringify(tx||hist)});
  await p.goto(`http://localhost:${port}/?${q}#${hash}`);await p.waitForTimeout(1600);
  if(act){await p.evaluate(act);await p.waitForTimeout(900)}
  if(boxSel){const bb=await p.evaluate(s=>{const e=[...document.querySelectorAll(s)].pop();if(!e)return null;const r=e.getBoundingClientRect();return [r.x,r.y,r.width,r.height]},boxSel);boxes[name]=bb}
  await p.screenshot({path:path.join(out,name+'.png')});await p.close()}
 const D=`state.sel=${JSON.stringify(o.dest)};`;
 for(const k of ['XOF','SLE'])await shot('home_'+k,'accueil',null,'state.sel="'+k+'";render.force()');
 const steps=[0,...String(o.amt).split('').map((_,i,a)=>+a.slice(0,i+1).join(''))];
 for(const [i,a] of steps.entries())await shot('amt'+i,'envoyer',null,D+`state.draft=newDraft({dest:${JSON.stringify(o.dest)},method:${JSON.stringify(METHOD)},amt:${a||'""'}});render.force()`,'button.cta');
 await shot('benef','envoyer',null,D+`state.draft=newDraft({dest:${JSON.stringify(o.dest)},method:${JSON.stringify(METHOD)},amt:${o.amt},step:2,name:${JSON.stringify(o.name)},phone:${JSON.stringify(o.phone)}});render.force()`,'button.cta');
 await shot('pay','envoyer',null,D+`state.draft=newDraft({dest:${JSON.stringify(o.dest)},method:${JSON.stringify(METHOD)},amt:${o.amt},step:3,name:${JSON.stringify(o.name)},phone:${JSON.stringify(o.phone)}});render.force()`);
 const open='document.querySelector(".list > *").click()';
 await shot('track','historique',[{...txBase,created_at:iso(4),status:'diffuse'},...hist],open);
 await shot('done','historique',[{...txBase,created_at:iso(9),status:'recu',paid_at:iso(1)},...hist],open);
 await shot('hist','historique',[{...txBase,created_at:iso(9),status:'recu',paid_at:iso(1)},...hist]);
 fs.writeFileSync(path.join(out,'boxes.json'),JSON.stringify({steps:steps.length,boxes}));
 await b.close();srv.close();
})();
