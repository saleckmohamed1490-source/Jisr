// node shot.js <html_dir> <out_dir> <scale> A B C D  -> refer_<k>.jpg
const {chromium}=require('playwright');(async()=>{const [dir,out,scale,...ks]=process.argv.slice(2);const b=await chromium.launch();
for(const k of ks){const p=await b.newPage({viewport:{width:1080,height:1350},deviceScaleFactor:+scale});
await p.goto('file://'+dir+'/refer_'+k+'.html');await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(300);
await p.screenshot({path:out+'/refer_'+k+'.jpg',type:'jpeg',quality:92});await p.close()}await b.close()})();
