// node render_page.js page.html out.mp4 [audio]  -> 2160x3840 30fps; page defines render(t) + DURATION
const {chromium}=require('playwright');const {spawn}=require('child_process');const path=require('path');
(async()=>{const [src,out,audio]=process.argv.slice(2);const FPS=30;const b=await chromium.launch();
const pg=await b.newPage({viewport:{width:1080,height:1920},deviceScaleFactor:+process.env.DSF||2});pg.on('pageerror',e=>{console.error('ERR',e.message);process.exitCode=1});
await pg.goto('file://'+path.resolve(src));await pg.evaluate(()=>document.fonts.ready);
if(process.env.STILLS){for(const t of process.env.STILLS.split(',')){await pg.evaluate(t=>render(t),+t);await pg.screenshot({path:out.replace('.mp4',`_${t}.jpg`),type:'jpeg',quality:80})}await b.close();return}
const N=Math.round(await pg.evaluate(()=>DURATION)*FPS);
const ff=spawn('ffmpeg',['-y','-loglevel','error','-f','image2pipe','-framerate',String(FPS),'-c:v','mjpeg','-i','-',...(audio?['-i',audio]:[]),'-c:v','libx264','-preset','medium','-crf','17','-pix_fmt','yuv420p','-profile:v','high','-level','5.2','-movflags','+faststart',...(audio?['-c:a','aac','-b:a','192k','-af','adelay=200|200,loudnorm=I=-14:TP=-1.5,apad','-shortest']:['-an']),out],{stdio:['pipe','ignore','inherit']});
for(let i=0;i<N;i++){await pg.evaluate(t=>render(t),i/FPS);const buf=await pg.screenshot({type:'jpeg',quality:95});if(!ff.stdin.write(buf))await new Promise(r=>ff.stdin.once('drain',r))}
ff.stdin.end();await new Promise(r=>ff.on('close',r));await b.close()})();
