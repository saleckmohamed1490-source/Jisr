const {chromium}=require('playwright');const {spawn}=require('child_process');
(async()=>{const lang=process.argv[2];const FPS=30;
const b=await chromium.launch();const pg=await b.newPage({viewport:{width:1080,height:1920},deviceScaleFactor:2});
await pg.goto('file://'+__dirname+'/scene.html?lang='+lang);await pg.evaluate(()=>document.fonts.ready);
const D=await pg.evaluate(()=>DURATION);const N=D*FPS;
const ff=spawn('ffmpeg',['-y','-f','image2pipe','-framerate',String(FPS),'-c:v','mjpeg','-i','-','-c:v','libx264','-preset','slow','-crf','16','-pix_fmt','yuv420p','-profile:v','high','-level','5.2','-movflags','+faststart','-an',`Minassa_${lang}_4K.mp4`],{stdio:['pipe','ignore','inherit']});
for(let i=0;i<N;i++){await pg.evaluate(t=>render(t),i/FPS);const buf=await pg.screenshot({type:'jpeg',quality:96});
 if(!ff.stdin.write(buf))await new Promise(r=>ff.stdin.once('drain',r)); if(i%60==0)console.error(lang,i,'/',N);}
ff.stdin.end();await new Promise(r=>ff.on('close',r));await b.close();console.error('done',lang)})();
