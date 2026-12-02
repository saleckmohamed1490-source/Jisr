const {chromium}=require('playwright');(async()=>{const [dir,scale,...ls]=process.argv.slice(2);const b=await chromium.launch();
for(const l of ls){const p=await b.newPage({viewport:{width:1080,height:1350},deviceScaleFactor:+scale});
await p.goto('file://'+dir+'/ind_'+l+'.html');await p.evaluate(()=>document.fonts.ready);
await p.screenshot({path:dir+'/ind_'+l+(scale<1?'_prev.png':'.jpg'),...(scale<1?{}:{type:'jpeg',quality:95})});await p.close()}await b.close()})();
