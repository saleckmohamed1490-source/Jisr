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
