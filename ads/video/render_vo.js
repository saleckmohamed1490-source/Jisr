const {chromium}=require('playwright');const {spawn}=require('child_process');
// output time -> scene time, aligned to voiceover sentences
const K=[[0,0],[3.9,3.0],[8.0,6.35],[11.0,9.75],[13.7,13.3],[18,17]];
const map=t=>{for(let i=1;i<K.length;i++){const [a,sa]=K[i-1],[b,sb]=K[i];if(t<=b)return sa+(t-a)/(b-a)*(sb-sa)}return 17};
(async()=>{const FPS=30,D=18,N=D*FPS;
const b=await chromium.launch();const pg=await b.newPage({viewport:{width:1080,height:1920},deviceScaleFactor:2});
await pg.goto('file://'+__dirname+'/workers.html');await pg.evaluate(()=>document.fonts.ready);
const ff=spawn('ffmpeg',['-y','-f','image2pipe','-framerate','30','-c:v','mjpeg','-i','-','-itsoffset','0.2','-i','vo.mp3',
 '-filter_complex','[1:a]apad=whole_dur=18,afade=t=out:st=17.3:d=0.7,loudnorm=I=-14:TP=-1.5:LRA=11[a]','-map','0:v','-map','[a]',
 '-c:v','libx264','-preset','slow','-crf','16','-pix_fmt','yuv420p','-profile:v','high','-level','5.2','-c:a','aac','-b:a','192k','-ar','48000','-t','18','-movflags','+faststart','Minassa_societes_travailleurs_4K_voix.mp4'],{stdio:['pipe','ignore','inherit']});
for(let i=0;i<N;i++){await pg.evaluate(t=>render(t),map(i/FPS));const buf=await pg.screenshot({type:'jpeg',quality:96});
 if(!ff.stdin.write(buf))await new Promise(r=>ff.stdin.once('drain',r));}
ff.stdin.end();await new Promise(r=>ff.on('close',r));await b.close();console.error('done')})();
