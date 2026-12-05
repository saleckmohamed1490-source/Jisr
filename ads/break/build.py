"""'La pause' Minassa ad: a worker on a Nouakchott building site sends money to his wife in Dakar during his break.
Usage: python3 build.py <ar|fr|wo|ff>
Writes ../skit/out/break_<lang>.html (shares fonts + app captures with the skit) and ../skit/out/break_mix_<lang>_a.wav.
Render: cd ../skit/out && DSF=2 node ../../daily/render_page.js break_<lang>.html break_<lang>.mp4 break_mix_<lang>_a.wav"""
import os, sys, json, subprocess
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'skit', 'out')
sys.path.insert(0, os.path.join(HERE, '..', 'daily'))
from iphone import iphone, CSS
LANG = sys.argv[1]; V = os.path.join(HERE, 'voice', LANG)
dur = lambda f: float(subprocess.check_output(['ffprobe', '-v', '0', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]))

FR = {'brk': '☕ La pause', 'dak': '📍 Dakar · quelques minutes après',
      'steps': ['① Le montant', '② Le bénéficiaire', '③ Le paiement', '④ C’est fait ✅'],
      'tag': 'Envoyez à votre famille en une minute, où que vous soyez'}
UI = {'ar': {'brk': '☕ استراحة', 'dak': '📍 داكار · بعد دقائق', 'steps': ['① المبلغ', '② المستفيد', '③ الدفع', '④ تمّ ✅'],
             'tag': 'أرسِل لأهلك في دقيقة، من أي مكان'}, 'fr': FR, 'wo': FR, 'ff': FR}[LANG]
NM = {'ar': ('العامل', 'زوجته في داكار'), 'fr': ("L'ouvrier", 'Son épouse, à Dakar'),
      'wo': ('👷', '👩🏾 Dakar'), 'ff': ('👷', '👩🏾 Dakar')}[LANG]
TX = {'ar': ('الحمد لله، استراحة... أُرسِل لأهلي الآن.', 'الحمد لله! وصل المال! ❤️'),
      'fr': ("Ah, la pause... J'envoie à la famille maintenant.", 'Alhamdoulillah ! L’argent est arrivé ! ❤️'),
      'wo': ('Alxamdulilaa, noflaay... Léegi laay yónnee sama njaboot.', 'Alxamdulilaa ! Xaalis bi agsi na ! ❤️'),
      'ff': ('Alhamdulillaahi, fooftaade... Jooni mi neldat banndiraaɓe am.', 'Alhamdulillaahi ! Kaalis ngal yettiima ! ❤️')}[LANG]
if LANG != 'ar': TX = tuple(s.replace(' !', ' !').replace(' ?', ' ?') for s in TX)

D = {k: dur(os.path.join(V, k + '.mp3')) for k in ('b1', 'b2', 'b3', 'b4')}
plan = {'b1': (1.6, 5.9), 'b2': (8.2, 7.2), 'b3': (22.4, 4.6), 'b4': (28.6, 5.6)}
st, tempo, eff = {}, {}, {}
for k, (s, w) in plan.items():
    tempo[k] = min(1.25, max(1.0, D[k] / w)); st[k] = s; eff[k] = D[k] / tempo[k]
end = lambda k: round(st[k] + eff[k], 2)
total = max(34.0, end('b4') + 1.2)
L = dict(UI, dur=total, T1=[st['b1'] + .05, end('b1') - .1], T3=[st['b3'] + .05, end('b3') - .1],
         caps=[[st['b1'], end('b1'), NM[0], TX[0]], [st['b3'], max(end('b3'), st['b3'] + 2.4), NM[1], TX[1]]])
print(LANG, {k: [st[k], round(eff[k], 2), round(tempo[k], 3)] for k in st}, 'dur', total)

html = open(os.path.join(HERE, 'tpl.html'), encoding='utf8').read()
html = html.replace('/*IPH_CSS*/', CSS.replace('<style>', '').replace('</style>', ''))
for i, n in enumerate(('amt3', 'benef', 'pay', 'done')):
    html = html.replace(f'<!--P{i}-->', iphone(f'cap/{n}.png', 0, 0, 580))
html = html.replace('const L=/*L10N*/{};', 'const L=' + json.dumps(L, ensure_ascii=False) + ';')
if LANG != 'ar': html = html.replace('<html lang="ar" dir="rtl">', f'<html lang="{LANG}" dir="ltr">')
open(os.path.join(OUT, f'break_{LANG}.html'), 'w', encoding='utf8').write(html)

# audio
ks = ['b1', 'b2', 'b3', 'b4']; T = total
a = ['ffmpeg', '-v', 'error', '-y']
for k in ks: a += ['-i', os.path.join(V, k + '.mp3')]
a += ['-f', 'lavfi', '-i', f'anoisesrc=c=brown:a=0.5:d={T}:r=44100',                                                     # 4 site ambience
      '-f', 'lavfi', '-i', "aevalsrc='0.5*sin(2*PI*(2900+250*sin(2*PI*28*t))*t)*lt(t,0.55)+0.5*sin(2*PI*(2900+250*sin(2*PI*28*t))*t)*gt(t,0.7)*lt(t,1.0)':d=1.1:s=44100",  # 5 whistle
      '-f', 'lavfi', '-i', "aevalsrc='0.7*sin(2*PI*900*t)*exp(-40*mod(t,1.9))*lt(mod(t,1.9),0.2)+0.4*sin(2*PI*1400*t)*exp(-50*mod(t+0.7,2.6))':d=8:s=44100",  # 6 clanks
      '-f', 'lavfi', '-i', "aevalsrc='0.5*sin(2*PI*2200*t)*exp(-90*t)':d=0.15:s=44100",                                         # 7 tap
      '-f', 'lavfi', '-i', "aevalsrc='0.6*(sin(2*PI*1320*t)+0.5*sin(2*PI*1980*t))*exp(-4*t)':d=1.5:s=44100",                   # 8 ding
      '-f', 'lavfi', '-i', "aevalsrc='0.5*(sin(2*PI*1046*t)*lt(t,0.12)+sin(2*PI*1568*t)*gt(t,0.12))*exp(-6*t)':d=0.8:s=44100",  # 9 notif
      '-f', 'lavfi', '-i', f"aevalsrc='0.11*(sin(2*PI*220*t)+sin(2*PI*277.18*t)+sin(2*PI*329.63*t)+0.6*sin(2*PI*110*t))*(0.8+0.2*sin(2*PI*0.25*t))':d={T-7.8}:s=44100"]  # 10 pad
fc = []
for i, k in enumerate(ks):
    ms = int(st[k] * 1000); tp = f'atempo={tempo[k]:.4f},' if tempo[k] > 1.001 else ''
    fc.append(f'[{i}]{tp}aresample=44100,aformat=channel_layouts=stereo,adelay={ms}|{ms}[v{i}]')
taps = [8.9, 9.6, 11.4, 12.2, 13.8, 14.6]
fc += ['[4]lowpass=f=900,volume=0.10,afade=t=out:st=7.4:d=0.8[amb]', '[5]volume=0.35,adelay=500|500[wh]',
       '[6]volume=0.18,afade=t=out:st=6.5:d=1.5[cl]',
       f'[7]asplit={len(taps)}' + ''.join(f'[t{j}]' for j in range(len(taps)))] + \
      [f'[t{j}]volume=0.5,adelay={int(x*1000)}|{int(x*1000)}[T{j}]' for j, x in enumerate(taps)] + \
      ['[8]volume=0.45,adelay=15600|15600[ding]', '[9]volume=0.5,adelay=21400|21400[nt]',
       '[10]afade=t=in:d=3,afade=t=out:st=%.1f:d=2,lowpass=f=2500,volume=0.55,adelay=7800|7800[pad]' % (T - 7.8 - 2.2),
       '[v0][v1][v2][v3]amix=inputs=4:normalize=0[vo]',
       '[vo][amb][wh][cl]' + ''.join(f'[T{j}]' for j in range(len(taps))) + f'[ding][nt][pad]amix=inputs={7 + len(taps)}:normalize=0,'
       f'atrim=0:{T},loudnorm=I=-14:TP=-1.5,atrim=start=0.2,asetpts=PTS-STARTPTS[out]']
a += ['-filter_complex', ';'.join(fc), '-map', '[out]', '-ar', '44100', '-ac', '2', os.path.join(OUT, f'break_mix_{LANG}_a.wav')]
subprocess.run(a, check=True)
print('ok')
