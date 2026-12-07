"""Minassa contest video (4 winners x 2 500 F CFA), text + music, in fr / wo / ff.
Usage: python3 build.py <fr|wo|ff>  -> ../skit/out/contest_<lang>.html (+ contest_music_a.wav once)
Render: cd ../skit/out && DSF=2 node ../../daily/render_page.js contest_<lang>.html contest_<lang>.mp4 contest_music_a.wav"""
import os, sys, json, subprocess
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, '..', 'skit', 'out')
sys.path.insert(0, os.path.join(HERE, '..', 'daily'))
from iphone import iphone, CSS
LANG = sys.argv[1]
T = {
 'fr': {'a': 'CONCOURS', 'b': '4 GAGNANTS', 'bs': '2 500 F CFA chacun',
        'c': 'Les <span class="gold">4 premiers</span> qui téléchargent l’application gagnent&nbsp;!',
        'd': 'Comment participer ?', 'steps': ['Télécharge Minassa', 'Crée ton compte', 'Écris « MINASSA » en commentaire'],
        'e': 'Vite&nbsp;! Seulement<br><span class="gold">4 places</span> 🏃'},
 'wo': {'a': 'CONCOURS', 'b': '4 ÑU DAAN', 'bs': '2 500 F CFA ku nekk',
        'c': '<span class="gold">Ñeenti nit ñi njëkk</span> a yebbi application bi dañuy daan&nbsp;!',
        'd': 'Naka lañuy bokk ?', 'steps': ['Yebbil Minassa', 'Ubbil sa compte', 'Bindal « MINASSA » ci commentaire yi'],
        'e': 'Gaawal&nbsp;! <span class="gold">4 palaas</span><br>rekk 🏃'},
 'ff': {'a': 'CONCOURS', 'b': '4 DAÑƁE', 'bs': '2 500 F CFA kala gooto',
        'c': '<span class="gold">Yimɓe nay adiiɓe</span> aawde application nde dañan&nbsp;!',
        'd': 'No naatirta ?', 'steps': ['Aawu Minassa', 'Uddit konte maa', 'Winndu « MINASSA » e commentaire'],
        'e': 'Yaawnu&nbsp;! Nokkuuji<br><span class="gold">4 tan</span> 🏃'},
}[LANG]
html = open(os.path.join(HERE, 'tpl.html'), encoding='utf8').read()
html = (html.replace('/*IPH_CSS*/', CSS.replace('<style>', '').replace('</style>', ''))
            .replace('<!--PH-->', iphone('cap/home_XOF.png', 0, 0, 420))
            .replace('const L=/*L10N*/{};', 'const L=' + json.dumps(T, ensure_ascii=False) + ';')
            .replace('<html lang="fr">', f'<html lang="{LANG}">'))
open(os.path.join(OUT, f'contest_{LANG}.html'), 'w', encoding='utf8').write(html)

mus = os.path.join(OUT, 'contest_music_a.wav')
if not os.path.exists(mus):
    D = 26
    beat = ("aevalsrc='0.9*sin(2*PI*(55+90*exp(-30*mod(t,0.5)))*mod(t,0.5))*exp(-9*mod(t,0.5))"
            "+0.12*(random(0)-0.5)*exp(-40*mod(t+0.25,0.5))"
            "+0.10*(sin(2*PI*261.6*t)+sin(2*PI*329.6*t)+sin(2*PI*392*t))*lt(mod(t,4),2)"
            "+0.10*(sin(2*PI*220*t)+sin(2*PI*261.6*t)+sin(2*PI*329.6*t))*gte(mod(t,4),2)"
            "+0.18*sin(2*PI*(65.4*lt(mod(t,4),2)+55*gte(mod(t,4),2))*t)*(0.6+0.4*sin(2*PI*2*t))'"
            f":d={D}:s=44100")
    ding = "aevalsrc='0.6*(sin(2*PI*1320*t)+0.5*sin(2*PI*1980*t))*exp(-5*t)':d=1.2:s=44100"
    pops = [0.4, 4.6, 5.4, 5.95, 6.5, 7.05, 8.0, 10.2, 14.6, 16.5, 18.4, 21.1]
    a = ['ffmpeg', '-v', 'error', '-y', '-f', 'lavfi', '-i', beat, '-f', 'lavfi', '-i', ding, '-filter_complex',
         f'[1]asplit={len(pops)}' + ''.join(f'[d{i}]' for i in range(len(pops))) + ';' +
         ';'.join(f'[d{i}]volume=0.35,adelay={int(p*1000)}|{int(p*1000)}[D{i}]' for i, p in enumerate(pops)) + ';' +
         f'[0]volume=0.8,afade=t=in:d=0.3,afade=t=out:st={D-2.5}:d=2.5[m];[m]' + ''.join(f'[D{i}]' for i in range(len(pops))) +
         f'amix=inputs={len(pops)+1}:normalize=0,loudnorm=I=-14:TP=-1.5,atrim=start=0.2,asetpts=PTS-STARTPTS[o]',
         '-map', '[o]', '-ar', '44100', '-ac', '2', mus]
    subprocess.run(a, check=True)
print('ok', LANG)
