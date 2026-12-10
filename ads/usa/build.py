"""Hassaniya motion-graphics ad for the Mauritanian diaspora in the USA (USD -> MRU platform rate 42.3).
Usage: python3 build.py -> ../skit/out/usa_ar.html + usa_music_a.wav
Render: cd ../skit/out && DSF=2 node ../../daily/render_page.js usa_ar.html usa_ar.mp4 usa_music_a.wav"""
import os, shutil, subprocess
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, '..', 'skit', 'out')
shutil.copy(os.path.join(HERE, 'tpl.html'), os.path.join(OUT, 'usa_ar.html'))
D = 26
# 100 bpm afro-ish groove: kick, offbeat shaker, plucked minor chords, bass; dings on reveals
beat = ("aevalsrc='0.9*sin(2*PI*(50+80*exp(-28*mod(t,0.6)))*mod(t,0.6))*exp(-8*mod(t,0.6))"
        "+0.10*(random(0)-0.5)*exp(-35*mod(t+0.3,0.3))"
        "+0.09*(sin(2*PI*293.7*t)+sin(2*PI*349.2*t)+sin(2*PI*440*t))*exp(-3*mod(t,1.2))*lt(mod(t,4.8),2.4)"
        "+0.09*(sin(2*PI*261.6*t)+sin(2*PI*329.6*t)+sin(2*PI*392*t))*exp(-3*mod(t,1.2))*gte(mod(t,4.8),2.4)"
        "+0.20*sin(2*PI*(73.4*lt(mod(t,4.8),2.4)+65.4*gte(mod(t,4.8),2.4))*t)*exp(-4*mod(t,0.6))'"
        f":d={D}:s=44100")
ding = "aevalsrc='0.6*(sin(2*PI*1320*t)+0.5*sin(2*PI*1980*t))*exp(-5*t)':d=1.2:s=44100"
whoosh = "anoisesrc=c=pink:a=0.6:d=0.6:r=44100"
pops = [0.6, 2.2, 6.6, 9.3, 10.1, 15.6, 16.7, 17.8, 21.6, 23.0]
sw = [4.25, 8.45, 14.45, 20.65]
mus = os.path.join(OUT, 'usa_music_a.wav')
fc = (f'[1]asplit={len(pops)}' + ''.join(f'[d{i}]' for i in range(len(pops))) + ';' +
      ';'.join(f'[d{i}]volume=0.35,adelay={int(p*1000)}|{int(p*1000)}[D{i}]' for i, p in enumerate(pops)) + ';' +
      f'[2]highpass=f=800,afade=t=in:d=0.3,afade=t=out:st=0.3:d=0.3,asplit={len(sw)}' + ''.join(f'[w{i}]' for i in range(len(sw))) + ';' +
      ';'.join(f'[w{i}]volume=0.25,adelay={int((s-.3)*1000)}|{int((s-.3)*1000)}[W{i}]' for i, s in enumerate(sw)) + ';' +
      f'[0]volume=0.8,afade=t=in:d=0.3,afade=t=out:st={D-2.5}:d=2.5[m];[m]' + ''.join(f'[D{i}]' for i in range(len(pops))) +
      ''.join(f'[W{i}]' for i in range(len(sw))) +
      f'amix=inputs={len(pops)+len(sw)+1}:normalize=0,loudnorm=I=-14:TP=-1.5,atrim=start=0.2,asetpts=PTS-STARTPTS[o]')
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'lavfi', '-i', beat, '-f', 'lavfi', '-i', ding, '-f', 'lavfi', '-i', whoosh,
                '-filter_complex', fc, '-map', '[o]', '-ar', '44100', '-ac', '2', mus], check=True)
print('ok')

# --- iPhone version: the whole ad plays inside an iPhone screen floating on a branded background ---
import re, sys
sys.path.insert(0, os.path.join(HERE, '..', 'daily'))
from iphone import CSS as IPH_CSS, SB
src = open(os.path.join(HERE, 'tpl.html'), encoding='utf8').read()
head, body = src.split('<body>', 1)
body, script = body.split('<script>', 1)
SH = 2338                                   # 1080 x 2338 = iPhone 390x844 screen ratio
head = head.replace('html,body{width:1080px;height:1920px;overflow:hidden;background:#0A0B0D;',
                    'html,body{width:1080px;height:1920px;overflow:hidden;background:#07080A;')
W = 860                                     # phone outer width on the 1080x1920 canvas
scr_w = W * (1 - 2 * .011 - 2 * .024)
scale = scr_w / 1080
phone_h = scr_w * 844 / 390 + W * 2 * (.011 + .024)
top = (1920 - phone_h) / 2
page = head.replace('</style>', IPH_CSS.replace('<style>', '').replace('</style>', '') + """
#bgx{position:absolute;inset:0;background:radial-gradient(900px 900px at 50% 30%,#3a2d05,transparent 70%),radial-gradient(700px 700px at 50% 95%,#2a2004,transparent 70%),#07080A}
#stage{position:absolute;left:0;top:0;width:1080px;height:__SH__px;overflow:hidden;transform-origin:0 0;transform:scale(__SC__);background:#0A0B0D}
.iph .scr{background:#0A0B0D}.iph .sb{z-index:80}
#shadow{position:absolute;left:50%;width:700px;height:70px;margin-left:-350px;border-radius:50%;background:rgba(0,0,0,.7);filter:blur(30px)}
</style>""".replace('__SH__', str(SH)).replace('__SC__', f'{scale:.5f}')) + f"""<body>
<div id="bgx"></div><div id="shadow" style="top:{top + phone_h - 10:.0f}px"></div>
<div class="iph" id="phone" style="--w:{W}px;left:{(1080 - W) / 2:.0f}px;top:{top:.0f}px">
<i class="btn" style="left:calc(var(--w)*-.009);top:calc(var(--w)*.34);height:calc(var(--w)*.06)"></i><i class="btn" style="left:calc(var(--w)*-.009);top:calc(var(--w)*.47);height:calc(var(--w)*.11)"></i><i class="btn" style="left:calc(var(--w)*-.009);top:calc(var(--w)*.61);height:calc(var(--w)*.11)"></i><i class="btn" style="right:calc(var(--w)*-.009);top:calc(var(--w)*.52);height:calc(var(--w)*.17)"></i>
<div class="bz"><div class="scr">{SB}<div id="stage">{body}</div><div class="gl"></div></div></div></div>
<script>{script.replace('function render(t){', "function render(t){$('phone').style.transform=`translateY(${Math.sin(t*1.1)*10}px) rotate(${Math.sin(t*.7)*1.2}deg)`;$('shadow').style.opacity=.8-.15*Math.sin(t*1.1);", 1)}"""
page = page.replace('top:44%;width:2800px', 'top:40%;width:2800px')
open(os.path.join(OUT, 'usa_ar_phone.html'), 'w', encoding='utf8').write(page)
print('phone ok', round(scale, 3), round(top), round(phone_h))
