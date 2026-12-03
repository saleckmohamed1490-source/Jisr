// node shot.js page.html out.jpg  -> 3072x3840 JPEG (4:5)
const {chromium}=require('playwright');
(async()=>{const [src,out]=process.argv.slice(2);const b=await chromium.launch();
const p=await b.newPage({viewport:{width:1080,height:1350},deviceScaleFactor:3072/1080});
p.on('pageerror',e=>{console.error('ERR',e.message);process.exitCode=1});
await p.goto('file://'+require('path').resolve(src));await p.evaluate(()=>document.fonts.ready);
await p.screenshot({path:out,type:'jpeg',quality:93});await b.close()})();
