// node render_real.js <screensDir> <lang> <dest> out.mp4  -> 2160x3840 30fps H.264, silent
const {chromium}=require('playwright');const {spawn}=require('child_process');const path=require('path');const fs=require('fs');
(async()=>{const [dir,lang,dest,out]=process.argv.slice(2);const FPS=+process.env.FPS||30;
const meta=JSON.parse(fs.readFileSync(path.join(dir,'boxes.json'),'utf8'));
const q=new URLSearchParams({dir:'file://'+path.resolve(dir),lang,dest,steps:meta.steps,boxes:JSON.stringify(meta.boxes)});if(process.env.TM)q.set('tm',process.env.TM);
const b=await chromium.launch();const pg=await b.newPage({viewport:{width:1080,height:1920},deviceScaleFactor:+process.env.DSF||2});
pg.on('pageerror',e=>{console.error('ERR',e.message);process.exitCode=1});
await pg.goto('file://'+__dirname+'/real_video.html?'+q);await pg.evaluate(()=>document.fonts.ready);
await pg.evaluate(()=>Promise.all([...new Set(TL.map(x=>x[1]))].map(n=>new Promise(r=>{const i=new Image();i.onload=i.onerror=r;i.src=img(n)}))));
if(process.env.STILLS){for(const t of process.env.STILLS.split(',')){await pg.evaluate(t=>render(t),+t);await pg.waitForTimeout(150);await pg.screenshot({path:out.replace('.mp4',`_${t}.jpg`),type:'jpeg',quality:80})}await b.close();return}
const N=Math.round(await pg.evaluate(()=>DURATION)*FPS);
const ff=spawn('ffmpeg',['-y','-loglevel','error','-f','image2pipe','-framerate',String(FPS),'-c:v','mjpeg','-i','-',...(process.env.AUDIO?['-i',process.env.AUDIO]:[]),'-c:v','libx264','-preset','medium','-crf','17','-pix_fmt','yuv420p','-profile:v','high','-level','5.2','-movflags','+faststart',...(process.env.AUDIO?['-c:a','aac','-b:a','192k','-af','adelay=200|200,loudnorm=I=-14:TP=-1.5,apad','-shortest']:['-an']),out],{stdio:['pipe','ignore','inherit']});
for(let i=0;i<N;i++){await pg.evaluate(t=>render(t),i/FPS);await pg.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>r())));const buf=await pg.screenshot({type:'jpeg',quality:95});
 if(!ff.stdin.write(buf))await new Promise(r=>ff.stdin.once('drain',r));}
ff.stdin.end();await new Promise(r=>ff.on('close',r));await b.close()})();
