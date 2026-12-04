"""Build a localized skit page + audio mix.
Usage: python3 build_lang.py <ar|fr|wo|ff>
Writes out/skit_<lang>.html and out/mix_<lang>_a.wav (pre-trimmed 0.2 s for render_page.js),
then render with:  cd out && DSF=2 node ../../daily/render_page.js skit_<lang>.html minassa_skit_<lang>.mp4 mix_<lang>_a.wav
Voice lines live in voice/<lang>/l01..l10 (+ l07a/l07b narration halves)."""
import os, sys, json, re, subprocess
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', 'daily'))
from iphone import iphone, CSS

LANG = sys.argv[1]
V = os.path.join(HERE, 'voice', LANG)

def dur(f):
    return float(subprocess.check_output(['ffprobe', '-v', '0', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]))

# ---------- on-screen text per language ----------
FR_UI = {
    'chipLoc': '📍 Nouakchott', 'cz1': '😓 Bondé', 'cz2': '🥵 Chaleur', 'cz3': '🤢 Odeur',
    'chipT': '⏳ +10 minutes', 'eT': "L'ANCIENNE MÉTHODE",
    'r1': 'Taxi refusé', 'r2': 'Bus bondé', 'r3': 'Longue file', 'r4': 'Attente +10 min',
    'tot': 'Tout ça vous a coûté', 'unit': 'ouguiyas',
    'home': '🏠 Depuis chez vous · en minutes', 'tag': 'Envoyez à vos proches, depuis chez vous',
}
UI = {
    'ar': {
        'chipLoc': '📍 نواكشوط', 'cz1': '😓 زحام', 'cz2': '🥵 حرّ', 'cz3': '🤢 رائحة',
        'chipT': '⏳ +10 دقائق', 'eT': 'الطريقة القديمة',
        'r1': 'سيارة أجرة رفضت', 'r2': 'حافلة مزدحمة', 'r3': 'طابور طويل', 'r4': 'انتظار +10 دقائق',
        'tot': 'كلّفك كل هذا', 'unit': 'أوقية',
        'home': '🏠 من بيتك · في دقائق', 'tag': 'حوِّل لأهلك من بيتك',
    },
    'fr': FR_UI, 'wo': FR_UI, 'ff': FR_UI,
}[LANG]

# captions: (line, speaker, text)   speaker keys: hero/drv/cash/home
NAMES = {
    'ar': {'hero': 'الشاب', 'drv': 'سائق الأجرة', 'cash': 'الصرّاف'},
    'fr': {'hero': 'Le jeune homme', 'drv': 'Le chauffeur', 'cash': 'Le caissier'},
    'wo': {'hero': '🧍', 'drv': '🚕', 'cash': '💵'},
    'ff': {'hero': '🧍', 'drv': '🚕', 'cash': '💵'},
}[LANG]
TXT = {
    'ar': ['كلينيك! كلينيك!', 'إلى كلينيك؟ مئتا أوقية.', 'ليس معي إلا مئة أوقية...', 'كم ثمن خمسة آلاف فرنك سيفا؟',
           'ثلاثة آلاف وثمانمئة أوقية.', 'حسنًا... هذا رقم ويف.', 'مِنَاسَّا حلّت لي مشاكل كثيرة! 😂',
           'أمّي، وصلكِ المال. اذهبي واشتري ما تحبّين... يا حبيبتي ❤️'],
    'fr': ['Clinique ! Clinique !', 'Clinique ? Deux cents ouguiyas.', "J'ai seulement cent ouguiyas...",
           "C'est combien, cinq mille francs CFA ?", 'Trois mille huit cents ouguiyas.', 'Bon... voici le numéro Wave.',
           'Minassa m\'a réglé plein de problèmes ! 😂',
           "Maman, l'argent est arrivé. Va t'acheter ce qui te fait plaisir... ma chère maman ❤️"],
    'wo': ['Clinique ! Clinique !', 'Clinique ? Ñaari téeméer ugiya.', 'Téeméer ugiya rekk laa am...',
           'Juróomi junni CFA, ñaata la ?', 'Ñetti junni ak juróom ñetti téeméer ugiya.', 'Baax na... kii mooy nimero Wave bi.',
           'Minassa dafa ma dindil jafe-jafe yu bari ! 😂',
           'Yaay, xaalis bi agsi na. Demal jënd li la neex... sama yaay bu baax ❤️'],
    'ff': ['Clinique ! Clinique !', 'Clinique ? Teemedde ɗiɗi ugiya.', 'Teemedde ugiya tan njogi-mi...',
           'Ujunaaje joy CFA, no foti ?', 'Ujunaaje tati e teemeɗɗe jeetati ugiya.', 'Moƴƴii... ɗoo ko nimero Wave.',
           'Minassa ittii kam caɗeele keewɗe ! 😂',
           'Neene, kaalis ngal yettiima. Yah soodu ko njiɗ-ɗaa... neene am korsuɗo ❤️'],
}[LANG]

# ---------- timing ----------
D = {k: dur(os.path.join(V, k + '.mp3')) for k in ['l01', 'l02', 'l03', 'l04', 'l05', 'l06', 'l07a', 'l07b', 'l08', 'l09', 'l10']}
# (start, max window) ; lines longer than their window are sped up (atempo <= 1.25)
plan = {'l01': (0.9, 3.3), 'l02': (4.4, 2.5), 'l03': (7.0, 3.2), 'l04': (24.0, 2.7)}
st = {}; tempo = {}; eff = {}
def place(k, start, win):
    tp = min(1.25, max(1.0, D[k] / win)); st[k] = start; tempo[k] = tp; eff[k] = D[k] / tp
for k, (s, w) in plan.items(): place(k, s, w)
place('l05', max(26.8, st['l04'] + eff['l04'] + 0.15), 3.0)
place('l06', max(30.0, st['l05'] + eff['l05'] + 0.3), 33.9 - max(30.0, st['l05'] + eff['l05'] + 0.3))
place('l07a', 38.4, 7.9)
place('l07b', 47.0, 7.5)
place('l08', 55.2, 5.2)
place('l09', 61.2, 5.5)
place('l10', 67.2, 4.6)
print(json.dumps({k: [round(st[k], 2), round(eff[k], 2), round(tempo[k], 3)] for k in st}))

def end(k): return round(st[k] + eff[k], 2)
caps = [[st['l01'], end('l01'), NAMES['hero'], TXT[0]], [st['l02'], end('l02'), NAMES['drv'], TXT[1]],
        [st['l03'], end('l03'), NAMES['hero'], TXT[2]], [st['l04'], end('l04'), NAMES['hero'], TXT[3]],
        [st['l05'], end('l05'), NAMES['cash'], TXT[4]], [st['l06'], end('l06'), NAMES['hero'], TXT[5]],
        [st['l08'], max(end('l08'), st['l08'] + 2.2), '', TXT[6]], [st['l09'], end('l09'), '', TXT[7]]]
talk = {'hero': [[st[k] + .05, end(k) - .1] for k in ('l01', 'l03', 'l04', 'l06')],
        'drv': [[st['l02'] + .1, end('l02') - .1]], 'cash': [[st['l05'] + .1, end('l05') - .1]],
        'home': [[st['l08'] + .05, end('l08') - .8]], 'close': [[st['l09'] + .05, end('l09') - .05]]}

# ---------- html ----------
tpl = open(os.path.join(HERE, 'skit_tpl.html'), encoding='utf8').read()
html = (tpl.replace('/*IPH_CSS*/', CSS.replace('<style>', '').replace('</style>', ''))
           .replace('<!--PHONE_AMT-->', iphone('cap/amt3.png', 0, 0, 440))
           .replace('<!--PHONE_DONE-->', iphone('cap/done.png', 0, 0, 470)))
if LANG != 'ar':
    html = html.replace('<html lang="ar" dir="rtl">', f'<html lang="{LANG}" dir="ltr">').replace('transform-origin:right', 'transform-origin:left')
ar = UI_AR = {
    'chipLoc': '📍 نواكشوط', 'cz1': '😓 زحمة', 'cz2': '🥵 حرّ', 'cz3': '🤢 ريحة', 'chipT': '⏳ +10 دقائق',
    'eT': 'الطريقة القديمة', 'r1': 'تاكسي رفض', 'r2': 'باص مزحوم', 'r3': 'طابور طويل', 'r4': 'انتظار +10 دقائق',
    'tot': 'كلّفك كل هذا', 'home': '🏠 من دارك · في دقائق', 'tag': 'حوّل لأهلك من دارك'}
for k, old in ar.items():
    if k in ('r1', 'r2', 'r3', 'r4'):
        html = re.sub(rf'(id="{k}"[^>]*><i>[^<]*</i>){re.escape(old)}<', lambda m: m.group(1) + UI[k] + '<', html)
    else:
        assert old in html, k
        html = html.replace('>' + old + '<', '>' + UI[k] + '<')
html = html.replace('<span style="font-size:70px">أوقية</span>', f'<span style="font-size:70px">{UI["unit"]}</span>')
html = html.replace('<span style="font-size:62px">أوقية</span>', f'<span style="font-size:62px">{UI["unit"]}</span>')
if LANG != 'ar':
    html = html.replace('font-size:56px">🏠', 'font-size:50px">🏠').replace('font-size:66px;font-weight:800;margin-top:10px">',
                        'font-size:62px;font-weight:800;margin-top:10px;padding:0 70px;line-height:1.25">')
# fix: keep the price block clear of the tilted phone
html = html.replace('id="mPh" style="left:330px;top:270px;width:420px"', 'id="mPh" style="left:320px;top:265px;width:440px"')
html = html.replace('id="mBig" style="top:1330px', 'id="mBig" style="top:1370px')
if LANG in ('fr','wo','ff'):
    for c in caps: c[3] = c[3].replace(' ?', '\u00a0?').replace(' !', '\u00a0!')
html = re.sub(r'const CAPS=\[.*?\]\];', 'const CAPS=' + json.dumps(caps, ensure_ascii=False) + ';', html, flags=re.S)
html = re.sub(r'const TALK=\{.*?\};', 'const TALK=' + json.dumps(talk) + ';', html)
open(os.path.join(HERE, 'out', f'skit_{LANG}.html'), 'w', encoding='utf8').write(html)

# ---------- audio ----------
order = ['l01', 'l02', 'l03', 'l04', 'l05', 'l06', 'l07a', 'l07b', 'l08', 'l09', 'l10']
args = ['ffmpeg', '-v', 'error', '-y']
for k in order: args += ['-i', os.path.join(V, k + '.mp3')]
args += ['-f', 'lavfi', '-i', 'anoisesrc=c=brown:a=0.5:d=72:r=44100',
         '-f', 'lavfi', '-i', 'sine=f=48:d=8:r=44100',
         '-f', 'lavfi', '-i', "aevalsrc='0.5*(sin(2*PI*415*t)+0.6*sin(2*PI*520*t))*lt(mod(t,0.5),0.22)':d=0.9:s=44100",
         '-f', 'lavfi', '-i', "aevalsrc='0.8*sin(2*PI*1800*t)*exp(-60*mod(t,0.5))':d=3:s=44100",
         '-f', 'lavfi', '-i', "aevalsrc='0.6*(sin(2*PI*1320*t)+0.5*sin(2*PI*1980*t))*exp(-4*t)':d=1.5:s=44100",
         '-f', 'lavfi', '-i', "aevalsrc='0.12*(sin(2*PI*220*t)+sin(2*PI*277.18*t)+sin(2*PI*329.63*t)+0.6*sin(2*PI*110*t))*(0.8+0.2*sin(2*PI*0.25*t))':d=26:s=44100"]
n = len(order); fc = []
for i, k in enumerate(order):
    ms = int(st[k] * 1000)
    tp = f'atempo={tempo[k]:.4f},' if tempo[k] > 1.001 else ''
    fc.append(f'[{i}]{tp}aresample=44100,aformat=channel_layouts=stereo,adelay={ms}|{ms}[a{i}]')
fc += [f'[{n}]lowpass=f=700,volume=0.10,afade=t=out:st=37:d=1.5[amb]',
       f'[{n+1}]volume=0.5,afade=t=in:d=1,afade=t=out:st=7:d=1,adelay=12000|12000[rum]',
       f'[{n+2}]asplit[h1][h2]', '[h1]volume=0.25,adelay=3200|3200[hA]', '[h2]volume=0.2,adelay=10600|10600[hB]',
       f'[{n+3}]volume=0.25,adelay=33600|33600[tick]',
       f'[{n+4}]asplit[d1][d2]', '[d1]volume=0.35,adelay=37000|37000[dA]', '[d2]volume=0.4,adelay=46600|46600[dB]',
       f'[{n+5}]afade=t=in:d=2,afade=t=out:st=23:d=3,lowpass=f=2500,volume=0.5,adelay=46600|46600[pad]',
       ''.join(f'[a{i}]' for i in range(n)) + f'amix=inputs={n}:normalize=0[vo]',
       '[vo][amb][rum][hA][hB][tick][dA][dB][pad]amix=inputs=9:normalize=0,atrim=0:72,loudnorm=I=-14:TP=-1.5,atrim=start=0.2,asetpts=PTS-STARTPTS[out]']
args += ['-filter_complex', ';'.join(fc), '-map', '[out]', '-ar', '44100', '-ac', '2', os.path.join(HERE, 'out', f'mix_{LANG}_a.wav')]
subprocess.run(args, check=True)
print('ok', LANG)
