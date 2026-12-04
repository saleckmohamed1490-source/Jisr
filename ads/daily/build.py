#!/usr/bin/env python3
"""Daily Minassa content generator: 2 videos + 3 images (4K) + plan.json.

Usage: python3 ads/daily/build.py YYYY-MM-DD '{"XOF":13.33,"SLE":0.535}' 0.001
Output: ads/daily/out/YYYY-MM-DD/  (gitignored; uploaded with deploy.py)
"""
import json, os, subprocess, sys, datetime, html
HERE = os.path.dirname(os.path.abspath(__file__))
day = sys.argv[1]; rates = json.loads(sys.argv[2]); fee = float(sys.argv[3]) if len(sys.argv) > 3 else 0.001
OUT = os.path.join(HERE, 'out', day); os.makedirs(OUT, exist_ok=True)
d = (datetime.date.fromisoformat(day) - datetime.date(2026, 12, 3)).days
FEE = f"{fee*100:g}%"
fmt = lambda n: f"{round(n):,}".replace(',', ' ')
LANGS4 = ['ar', 'fr', 'wo', 'ff']
pick = lambda seq, k=0: seq[(d + k) % len(seq)]

# ---------------- daily variation ----------------
AMTS = [5000, 8000, 10000, 15000, 20000, 25000, 30000]
NAMES = {'SN': ['Fatou', 'Amadou', 'Aïssatou', 'Moussa', 'Mariama', 'Cheikh', 'Awa'],
         'SL': ['Ibrahim', 'Fatmata', 'Mohamed', 'Aminata', 'Abu', 'Isatu', 'Sorie']}
NAMES_AR = {'Fatou': 'فاتو', 'Amadou': 'أمادو', 'Aïssatou': 'عيساتو', 'Moussa': 'موسى', 'Mariama': 'مريم', 'Cheikh': 'شيخ', 'Awa': 'عوا',
            'Ibrahim': 'إبراهيم', 'Fatmata': 'فاطمة', 'Mohamed': 'محمد', 'Aminata': 'أميناتا', 'Abu': 'أبو', 'Isatu': 'إيساتو', 'Sorie': 'سوري'}
CUR = {'SN': ('XOF', 'CFA'), 'SL': ('SLE', 'SLE')}
vid_lang = ['ar', 'fr'] if d % 2 == 0 else ['fr', 'ar']
vid_dest = ['SN', 'SL'] if d % 3 else ['SL', 'SN']

def shot(html_path, out_path):
    subprocess.run(['node', os.path.join(HERE, 'shot.js'), html_path, out_path], check=True)

# ---------------- images: REAL app screens in a phone frame ----------------
LOGO = '<svg viewBox="0 0 512 512"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFE08A"/><stop offset=".55" stop-color="#F2BE1A"/><stop offset="1" stop-color="#B8860B"/></linearGradient></defs><rect width="512" height="512" fill="#111"/><path d="M138 370V150l118 128 118-128v206" fill="none" stroke="url(#g)" stroke-width="44" stroke-linecap="round" stroke-linejoin="round"/><circle cx="374" cy="392" r="24" fill="#F2BE1A"/></svg>'
CSS = """<style>
:root{--ink:#F4F5F7;--muted:#8A909A;--gold:#F2BE1A;--gold2:#FFE08A;--ok:#34D399}
*{box-sizing:border-box;margin:0;padding:0}html,body{width:1080px;height:1350px;overflow:hidden}
body{font-family:Cairo,Inter,"Noto Color Emoji",sans-serif;color:var(--ink);position:relative;background:radial-gradient(900px 800px at 50% 75%,#2a2208 0%,#0d0e10 55%,#07080A 100%)}
body.ltr{font-family:Inter,Cairo,"Noto Color Emoji",sans-serif}
.top{position:absolute;top:48px;left:60px;right:60px;display:flex;align-items:center;justify-content:space-between}
.brand{display:flex;align-items:center;gap:12px;font-family:Inter;font-weight:800;font-size:36px;direction:ltr}.brand svg{width:58px;height:58px;border-radius:14px}.brand span{color:var(--gold)}
.aud{font-size:24px;font-weight:700;color:var(--muted);border:2px solid #24282F;border-radius:40px;padding:6px 22px}
h1{position:absolute;top:128px;left:40px;right:40px;text-align:center;font-size:72px;font-weight:900;line-height:1.12;text-wrap:balance}h1 b{color:var(--gold)}
.sub{position:absolute;top:var(--subtop,318px);left:40px;right:40px;text-align:center;font-size:30px;color:var(--muted);font-weight:700}
.ph{position:absolute;width:var(--w);border-radius:calc(var(--w)*.11);background:#000;padding:calc(var(--w)*.019);box-shadow:0 0 0 3px #2b2d31,0 50px 140px rgba(0,0,0,.8),0 0 100px rgba(242,190,26,.14)}
.ph img{display:block;width:100%;border-radius:calc(var(--w)*.095)}
.fade{position:absolute;left:0;right:0;bottom:0;height:330px;background:linear-gradient(transparent,#07080A 70%)}
.cta{position:absolute;bottom:42px;left:50%;transform:translateX(-50%);height:96px;padding:0 60px;border-radius:48px;background:linear-gradient(135deg,var(--gold2),var(--gold) 55%,#B8860B);color:#151100;display:flex;align-items:center;gap:16px;font-size:40px;font-weight:900;white-space:nowrap;box-shadow:0 16px 60px rgba(242,190,26,.35)}
.cta small{font-family:Inter;font-size:24px;font-weight:700;opacity:.75}
.note{position:absolute;bottom:150px;left:0;right:0;text-align:center;font-size:20px;color:#7d828a}
.chip{position:absolute;background:rgba(20,22,26,.92);border:2px solid #3a3215;border-radius:28px;padding:16px 24px;font-size:28px;font-weight:800;box-shadow:0 20px 60px rgba(0,0,0,.6);white-space:nowrap}
.chip i{font-style:normal;color:var(--gold)}
</style>"""
def page(lang, h1, sub, cta, demo, body, subtop=None):
    rtl = lang == 'ar'
    st = f' style="--subtop:{subtop}px"' if subtop else ''
    return (f'<!doctype html><html dir="{"rtl" if rtl else "ltr"}"><head><meta charset="utf-8"><link rel="stylesheet" href="../../fonts/fonts.css">{CSS}{IPH_CSS}</head>'
            f'<body class="{"" if rtl else "ltr"}"{st}><div class="top"><div class="aud">{LANGNAME[lang]}</div><div class="brand">{LOGO}<div>Minas<span>sa</span></div></div></div>'
            f'<h1>{h1}</h1><div class="sub">{sub}</div>{body}<div class="fade"></div><div class="note">{demo}</div><div class="cta">⬇ {cta} <small>minassa-mr.vercel.app</small></div></body></html>')
from iphone import iphone as phone, CSS as IPH_CSS
LANGNAME = {'ar': 'العربية', 'fr': 'Français', 'wo': 'Wolof', 'ff': 'Pulaar'}
DEMO = {'ar': 'لقطة من تطبيق Minassa · مثال توضيحي · الأسعار قابلة للتغيير', 'fr': 'Capture de l’app Minassa · exemple illustratif · taux variables',
        'wo': 'Nataal bu jóge ci Minassa · misaal rekk', 'ff': 'Nataal iwde e Minassa · misal tan'}
CTA = {'ar': 'حمّل Minassa', 'fr': 'Téléchargez Minassa', 'wo': 'Jëlal Minassa', 'ff': 'Heɓ Minassa'}
ROUTE = {'ar': ('حوّل أموالك إلى أهلك <b>في دقائق</b>', 'من موريتانيا إلى 6 دول: 🇸🇳 🇲🇱 🇨🇮 🇧🇫 🇳🇪 🇸🇱'),
         'fr': ('Envoyez de l’argent à vos proches <b>en minutes</b>', 'De la Mauritanie vers 6 pays : 🇸🇳 🇲🇱 🇨🇮 🇧🇫 🇳🇪 🇸🇱'),
         'wo': ('Yónneel sa njaboot xaalis <b>ci ay simili</b>', 'Mauritani ba 6 réew: 🇸🇳 🇲🇱 🇨🇮 🇧🇫 🇳🇪 🇸🇱'),
         'ff': ('Neldu ceede e banndiraaɓe maa <b>e nder hojomaaji</b>', 'Muritani haa 6 leyɗe: 🇸🇳 🇲🇱 🇨🇮 🇧🇫 🇳🇪 🇸🇱')}
def route_poster(lang, sc):
    h, s = ROUTE[lang]
    return page(lang, h, s, CTA[lang], DEMO[lang], phone(sc + '/amt_last.png', 260, 380, 560))
# feature -> which real screen shows it
FEATURES = [
 ('home', {'ar': ('السعر أمامك', 'قبل أن تؤكد', 'ترى السعر والرسوم كاملة قبل كل حوالة'), 'fr': ('Le taux sous vos yeux', 'avant de confirmer', 'Taux et frais affichés avant chaque envoi')}),
 ('track', {'ar': ('تابع حوالتك', 'لحظة بلحظة', 'تحديث مباشر حتى تصل إلى أهلك'), 'fr': ('Suivez votre envoi', 'en temps réel', 'Mise à jour en direct jusqu’à la livraison')}),
 ('pay', {'ar': ('ادفع بطريقتك', 'Bankily · Sedad · Masrvi', 'ادفع من محفظتك المعتادة في موريتانيا'), 'fr': ('Payez comme vous voulez', 'Bankily · Sedad · Masrvi', 'Avec votre portefeuille habituel en Mauritanie')}),
 ('done', {'ar': ('أرسل مجدداً', 'بضغطة واحدة', 'زر «إعادة الإرسال» يحفظ لك بيانات المستفيد'), 'fr': ('Renvoyez', 'en un geste', 'Le bouton « Renvoyer » garde les infos du bénéficiaire')}),
 ('hist', {'ar': ('كل حوالاتك', 'في مكان واحد', 'سجلّ واضح لكل ما أرسلته وحالته'), 'fr': ('Tous vos envois', 'au même endroit', 'Un historique clair, avec le statut de chaque envoi')}),
 ('benef', {'ar': ('أهلك في 6 دول', 'يستلمون بسهولة', 'يستلمون مباشرة على محافظهم'), 'fr': ('Vos proches reçoivent', 'sur Wave · Orange Money', 'Directement sur leur portefeuille mobile')}),
]
def feature_card(lang, k, sc):
    scr, t = FEATURES[k]; a, b, c = t[lang]
    if scr == 'home': scr = 'home_' + CUR[vid_dest[1]][0]
    return page(lang, f'{a} <b>{b}</b>', c, CTA[lang], DEMO[lang], phone(f'{sc}/{scr}.png', 260, 390, 560), subtop=312)
MONTHS_AR = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر']
MONTHS_FR = ['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre']
def rate_card(lang, sc):
    dt = datetime.date.fromisoformat(day)
    date = f'{dt.day} {MONTHS_AR[dt.month-1]} {dt.year}' if lang == 'ar' else f'{dt.day} {MONTHS_FR[dt.month-1]} {dt.year}'
    h = 'سعر اليوم <b>في Minassa</b>' if lang == 'ar' else 'Le taux du jour <b>sur Minassa</b>'
    sub = f'{date} · ' + (f'الرسوم {FEE} · السعر قابل للتغيير' if lang == 'ar' else f'frais {FEE} · taux susceptible de changer')
    body = phone(f'{sc}/home_XOF.png', 70, 400, 470, -4) + phone(f'{sc}/home_SLE.png', 540, 430, 470, 4)
    body += f'<div class="chip" style="left:90px;top:1080px">🇸🇳 1 000 MRU = <i>{fmt(1000*rates["XOF"])} CFA</i></div><div class="chip" style="right:90px;top:1080px">🇸🇱 1 000 MRU = <i>{fmt(1000*rates["SLE"])} SLE</i></div>'
    return page(lang, h, sub, CTA[lang], DEMO[lang], body)

# ---------------- captions ----------------
LINK = 'https://minassa-mr.vercel.app/'
CAP = {
 'route': {'ar': 'حوّل أموالك إلى أهلك في دقائق 💸\nمن موريتانيا إلى السنغال ومالي وساحل العاج وبوركينا فاسو والنيجر وسيراليون، بسعر معلن قبل الإرسال وتتبّع مباشر.\n\nحمّل Minassa 👇\n' + LINK + '\n\n#Minassa #موريتانيا #السنغال #سيراليون',
           'fr': 'Envoyez de l’argent à vos proches en quelques minutes 💸\nDe la Mauritanie vers le Sénégal, le Mali, la Côte d’Ivoire, le Burkina Faso, le Niger et la Sierra Leone, taux affiché et suivi en direct.\n\nTéléchargez Minassa 👇\n' + LINK + '\n\n#Minassa #Mauritanie #Sénégal #SierraLeone',
           'wo': 'Yónneel sa njaboot xaalis ci ay simili 💸\nMauritani ba Senegaal, Mali, Kodiwaar, Burkina, Niseer ak Sierra Leone.\n\nJëlal Minassa 👇\n' + LINK + '\n\n#Minassa #Senegaal #Mauritani',
           'ff': 'Neldu ceede e banndiraaɓe maa e nder hojomaaji 💸\nMuritani haa Senegaal, Mali, Kodiwaar, Burkina, Niseer e Sierra Leone.\n\nHeɓ Minassa 👇\n' + LINK + '\n\n#Minassa #Pulaar #Senegaal #Muritani'},
 'feature': {'ar': '{a} {b} ✅\n{c}.\nمن موريتانيا إلى السنغال ومالي وساحل العاج وبوركينا فاسو والنيجر وسيراليون.\n\nحمّل Minassa 👇\n' + LINK + '\n\n#Minassa #تحويل_الأموال',
             'fr': '{a} {b} ✅\n{c}.\nDe la Mauritanie vers le Sénégal, le Mali, la Côte d’Ivoire, le Burkina Faso, le Niger et la Sierra Leone.\n\nTéléchargez Minassa 👇\n' + LINK + '\n\n#Minassa #TransfertDArgent'},
 'rate': {'ar': 'سعر اليوم من Minassa 📊\n🇸🇳 1 000 MRU = {xof} CFA\n🇸🇱 1 000 MRU = {sle} SLE\nالرسوم: {fee} · السعر قابل للتغيير، والسعر النهائي يظهر في التطبيق قبل التأكيد.\n\n' + LINK + '\n\n#Minassa #سعر_اليوم',
          'fr': 'Le taux du jour chez Minassa 📊\n🇸🇳 1 000 MRU = {xof} CFA\n🇸🇱 1 000 MRU = {sle} SLE\nFrais : {fee} · taux susceptible de changer, le taux final s’affiche dans l’app avant confirmation.\n\n' + LINK + '\n\n#Minassa #TauxDuJour'},
 'video': {'ar': 'أرسل أموالك من موريتانيا إلى {d} في دقائق 📲\nالسعر واضح قبل الإرسال، وتتبّع حوالتك لحظة بلحظة.\n\nحمّل Minassa 👇\n' + LINK + '\n\n#Minassa #موريتانيا',
           'fr': 'Envoyez de l’argent de la Mauritanie vers {d} en quelques minutes 📲\nTaux clair avant l’envoi, suivi en temps réel.\n\nTéléchargez Minassa 👇\n' + LINK + '\n\n#Minassa #Mauritanie'},
}
DNAME = {'ar': {'SN': 'السنغال', 'SL': 'سيراليون'}, 'fr': {'SN': 'le Sénégal', 'SL': 'la Sierra Leone'}}

posts = []
def cap_screens(dest, amt, name, phone_no, outdir):
    o = dict(dest=CUR[dest][0], amt=amt, name=name, phone=phone_no, rates=rates)
    subprocess.run(['node', os.path.join(HERE, 'capture.js'), json.dumps(o), outdir], check=True)
    n = json.load(open(os.path.join(outdir, 'boxes.json')))['steps']
    import shutil; shutil.copy(os.path.join(outdir, f'amt{n-1}.png'), os.path.join(outdir, 'amt_last.png'))
PHONE = {'SN': '77 000 00 00', 'SL': '76 000 000'}
FULLN = {'Fatou': 'Fatou Diop', 'Amadou': 'Amadou Sow', 'Aïssatou': 'Aïssatou Ba', 'Moussa': 'Moussa Ndiaye', 'Mariama': 'Mariama Fall', 'Cheikh': 'Cheikh Gueye', 'Awa': 'Awa Sarr',
         'Ibrahim': 'Ibrahim Kamara', 'Fatmata': 'Fatmata Sesay', 'Mohamed': 'Mohamed Bangura', 'Aminata': 'Aminata Koroma', 'Abu': 'Abu Conteh', 'Isatu': 'Isatu Kanu', 'Sorie': 'Sorie Turay'}
# two screen sets per day (one per video destination); images reuse set 1
sets = []
for i in range(2):
    dest = vid_dest[i]; amt = pick(AMTS, 3 + i * 2); nm = FULLN[pick(NAMES[dest], i)]
    sd = os.path.join(OUT, f'screens{i+1}'); cap_screens(dest, amt, nm, PHONE[dest], sd); sets.append((dest, sd))
img1_lang = pick(LANGS4)
f_lang, r_lang = (('ar', 'fr') if d % 2 else ('fr', 'ar'))
fk = d % len(FEATURES)
S1 = 'screens1'
jobs = [('img1', 'route', img1_lang, route_poster(img1_lang, S1)),
        ('img2', 'feature', f_lang, feature_card(f_lang, fk, 'screens2')),
        ('img3', 'rate', r_lang, rate_card(r_lang, S1))]
for name, kind, lang, h in jobs:
    hp = os.path.join(OUT, name + '.html'); open(hp, 'w', encoding='utf-8').write(h.replace('../../fonts', '../../fonts'))
    shot(hp, os.path.join(OUT, name + '.jpg'))
    if kind == 'feature':
        a, b, c = FEATURES[fk][1][lang]; cap = CAP['feature'][lang].format(a=a, b=b, c=c)
    elif kind == 'rate':
        cap = CAP['rate'][lang].format(xof=fmt(1000*rates['XOF']), sle=fmt(1000*rates['SLE']), fee=FEE)
    else:
        cap = CAP['route'][lang]
    posts.append(dict(file=name + '.jpg', type='photo', kind=kind, lang=lang, caption=cap))
for i in ([] if os.environ.get("SKIP_VIDEO") else range(2)):
    lang = vid_lang[i]; dest, sd = sets[i]; fn = f'vid{i+1}.mp4'
    VO = {'ar': '[[0,0],[3.75,2.6],[7.5,6.3],[8.85,8.7],[12.25,11.3],[15.2,13.5],[16.35,15.3],[19.6,17.5]]',
          'fr': '[[0,0],[2.7,2.6],[6.55,6.3],[8.15,8.7],[10.9,11.3],[13.05,13.5],[14.4,15.3],[17.8,17.5]]'}
    env = dict(os.environ, TM=VO[lang], AUDIO=os.path.join(HERE, 'voice', f'vo_{lang}.mp3'))  # voiceover synced to scenes
    subprocess.run(['node', os.path.join(HERE, 'render_real.js'), sd, lang, CUR[dest][0], os.path.join(OUT, fn)], check=True, env=env)
    posts.append(dict(file=fn, type='reel' if i == 0 else 'video', kind='video', lang=lang, caption=CAP['video'][lang].format(d=DNAME[lang][dest])))
json.dump(dict(day=day, rates=rates, fee=fee, posts=posts), open(os.path.join(OUT, 'plan.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print(json.dumps([(p['file'], p['kind'], p['lang']) for p in posts]))
