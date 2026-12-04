#!/usr/bin/env python3
"""Extra posts: currency cards (one per active currency), all-currencies card, WhatsApp group cards (ar/fr).
Usage: python3 extra.py YYYY-MM-DD '<rates json>' <fee>   (run after build.py for the same day: uses its screens)"""
import json, os, subprocess, sys, base64, io
HERE = os.path.dirname(os.path.abspath(__file__)); A = sys.argv[1:] if len(sys.argv) > 3 else ['', '{"XOF":1,"SLE":1}', '0.001']
day = A[0]; rates = json.loads(A[1]); fee = float(A[2])
sys.path.insert(0, HERE); from iphone import iphone, CSS as IPH_CSS
OUT = os.path.join(HERE, 'out', day); FEE = f"{fee*100:g}%"
fmt = lambda n: f"{round(n):,}".replace(',', ' ')
WA_LINK = 'https://chat.whatsapp.com/HQOzeycItBOAyeIMgzq89k'
XOF_C = [('🇸🇳', 'السنغال', 'Sénégal'), ('🇲🇱', 'مالي', 'Mali'), ('🇨🇮', 'ساحل العاج', 'Côte d’Ivoire'), ('🇧🇫', 'بوركينا فاسو', 'Burkina Faso'), ('🇳🇪', 'النيجر', 'Niger')]
LOGO = '<svg viewBox="0 0 512 512"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFE08A"/><stop offset=".55" stop-color="#F2BE1A"/><stop offset="1" stop-color="#B8860B"/></linearGradient></defs><rect width="512" height="512" fill="#111"/><path d="M138 370V150l118 128 118-128v206" fill="none" stroke="url(#g)" stroke-width="44" stroke-linecap="round" stroke-linejoin="round"/><circle cx="374" cy="392" r="24" fill="#F2BE1A"/></svg>'
WA_SVG = '<svg viewBox="0 0 32 32"><path fill="#fff" d="M16 3C8.8 3 3 8.7 3 15.8c0 2.5.7 4.8 2 6.8L3.3 29l6.6-1.7c1.9 1 4 1.6 6.1 1.6 7.2 0 13-5.7 13-12.8S23.2 3 16 3zm0 23.5c-1.9 0-3.8-.5-5.4-1.5l-.4-.2-3.9 1 1-3.8-.3-.4c-1.1-1.7-1.7-3.6-1.7-5.7C5.3 10 10.1 5.3 16 5.3S26.7 10 26.7 15.9 21.9 26.5 16 26.5zm5.9-7.9c-.3-.2-1.9-.9-2.2-1-.3-.1-.5-.2-.7.2-.2.3-.8 1-1 1.2-.2.2-.4.2-.7.1-.3-.2-1.4-.5-2.6-1.6-1-.9-1.6-1.9-1.8-2.2-.2-.3 0-.5.1-.7l.5-.6c.2-.2.2-.3.3-.6.1-.2 0-.4 0-.6l-1-2.4c-.3-.6-.5-.5-.7-.5h-.6c-.2 0-.6.1-.9.4-.3.3-1.2 1.1-1.2 2.8s1.2 3.2 1.4 3.5c.2.2 2.4 3.6 5.8 5 2.9 1.1 3.4.9 4 .8.6-.1 1.9-.8 2.2-1.5.3-.7.3-1.4.2-1.5-.1-.1-.3-.2-.6-.4z"/></svg>'
def qr_data():
    import qrcode
    q = qrcode.QRCode(border=2, box_size=20, error_correction=qrcode.constants.ERROR_CORRECT_M); q.add_data(WA_LINK); q.make(fit=True)
    b = io.BytesIO(); q.make_image(fill_color='#0b1410', back_color='white').save(b, format='PNG'); return 'data:image/png;base64,' + base64.b64encode(b.getvalue()).decode()
CSS = """<style>:root{--ink:#F4F5F7;--muted:#8A909A;--gold:#F2BE1A;--gold2:#FFE08A;--wa:#25D366}
*{box-sizing:border-box;margin:0;padding:0}html,body{width:1080px;height:1350px;overflow:hidden}
body{font-family:Cairo,Inter,"Noto Color Emoji",sans-serif;color:var(--ink);position:relative;background:radial-gradient(900px 800px at 50% 75%,#2a2208 0%,#0d0e10 55%,#07080A 100%)}
body.ltr{font-family:Inter,Cairo,"Noto Color Emoji",sans-serif}body.wa{background:radial-gradient(900px 800px at 50% 60%,#0c3a24 0%,#0a120e 60%,#060908 100%)}
.top{position:absolute;top:48px;left:60px;right:60px;display:flex;align-items:center;justify-content:space-between}
.brand{display:flex;align-items:center;gap:12px;font-family:Inter;font-weight:800;font-size:36px;direction:ltr}.brand svg{width:58px;height:58px;border-radius:14px}.brand span{color:var(--gold)}
.aud{font-size:24px;font-weight:700;color:var(--muted);border:2px solid #24282F;border-radius:40px;padding:6px 22px}
h1{position:absolute;top:128px;left:40px;right:40px;text-align:center;font-size:72px;font-weight:900;line-height:1.12;text-wrap:balance}h1 b{color:var(--gold)}.wa h1 b{color:var(--wa)}
.sub{position:absolute;top:var(--st,318px);left:40px;right:40px;text-align:center;font-size:30px;color:var(--muted);font-weight:700}
.ph{position:absolute;width:var(--w);border-radius:calc(var(--w)*.11);background:#000;padding:calc(var(--w)*.019);box-shadow:0 0 0 3px #2b2d31,0 50px 140px rgba(0,0,0,.8),0 0 100px rgba(242,190,26,.14)}
.ph img{display:block;width:100%;border-radius:calc(var(--w)*.095)}
.fade{position:absolute;left:0;right:0;bottom:0;height:330px;background:linear-gradient(transparent,#07080A 70%)}.wa .fade{background:linear-gradient(transparent,#060908 70%)}
.cta{position:absolute;bottom:42px;left:50%;transform:translateX(-50%);height:96px;padding:0 60px;border-radius:48px;background:linear-gradient(135deg,var(--gold2),var(--gold) 55%,#B8860B);color:#151100;display:flex;align-items:center;gap:16px;font-size:40px;font-weight:900;white-space:nowrap;box-shadow:0 16px 60px rgba(242,190,26,.35)}
.cta small{font-family:Inter;font-size:24px;font-weight:700;opacity:.75}.cta.g{background:var(--wa);color:#fff;box-shadow:0 16px 60px rgba(37,211,102,.35)}.cta svg{width:52px;height:52px}
.note{position:absolute;bottom:150px;left:0;right:0;text-align:center;font-size:20px;color:#7d828a}
.card{position:absolute;background:rgba(20,22,26,.94);border:2px solid #3a3215;border-radius:34px;padding:26px 30px;box-shadow:0 30px 80px rgba(0,0,0,.6)}
.card .k{font-size:26px;color:var(--muted);font-weight:700}.card .v{white-space:nowrap;font-family:Inter;font-size:44px;font-weight:900;direction:ltr}.card .v i{font-style:normal;color:var(--gold)}
.card .fl{font-size:40px;letter-spacing:4px}.card .c{font-size:28px;font-weight:800;margin-top:6px}
.qr{position:absolute;background:#fff;border-radius:40px;padding:22px;box-shadow:0 0 0 10px rgba(37,211,102,.25),0 40px 120px rgba(0,0,0,.7)}.qr img{display:block;width:100%}
.list{position:absolute;font-size:31px;font-weight:800;line-height:1.9}.list i{font-style:normal;color:var(--wa);margin-inline-end:12px}
.link{position:absolute;left:0;right:0;text-align:center;font-family:Inter;font-size:30px;font-weight:700;color:#bff5d3;direction:ltr}
</style>"""
NAME = {'ar': 'العربية', 'fr': 'Français'}; CTA = {'ar': 'حمّل Minassa', 'fr': 'Téléchargez Minassa'}
DEMO = {'ar': 'لقطة من تطبيق Minassa · السعر قابل للتغيير · السعر النهائي يظهر قبل التأكيد', 'fr': 'Capture de l’app Minassa · taux variable · taux final affiché avant confirmation'}
def page(lang, cls, h1, sub, body, st=None, cta=None, note=True):
    rtl = lang == 'ar'; cta = cta or f'<div class="cta">⬇ {CTA[lang]} <small>minassa-mr.vercel.app</small></div>'
    return (f'<!doctype html><html dir="{"rtl" if rtl else "ltr"}"><head><meta charset="utf-8"><link rel="stylesheet" href="../../fonts/fonts.css">{CSS}{IPH_CSS}</head>'
            f'<body class="{"" if rtl else "ltr"} {cls}" style="--st:{st or 318}px"><div class="top"><div class="aud">{NAME[lang]}</div><div class="brand">{LOGO}<div>Minas<span>sa</span></div></div></div>'
            f'<h1>{h1}</h1><div class="sub">{sub}</div>{body}<div class="fade"></div>{f"<div class=note>{DEMO[lang]}</div>" if note else ""}{cta}</body></html>')
ph = iphone
xof, sle = fmt(1000 * rates['XOF']), fmt(1000 * rates['SLE'])
def all_cur(lang):
    h = 'عملاتنا المتاحة <b>في Minassa</b>' if lang == 'ar' else 'Nos devises <b>sur Minassa</b>'
    s = ('6 دول · عملتان · الرسوم ' + FEE) if lang == 'ar' else ('6 pays · 2 devises · frais ' + FEE)
    xc = ' · '.join(c[1 if lang == 'ar' else 2] for c in XOF_C); fl = ''.join(c[0] for c in XOF_C)
    a = f'<div class="card" style="left:50px;width:480px;top:410px"><div class="fl">{fl}</div><div class="k">{"فرنك CFA" if lang=="ar" else "Franc CFA"} · XOF</div><div class="v">1 000 MRU = <i>{xof}</i></div><div class="c" style="font-size:22px;color:#c9ccd1">{xc}</div></div>'
    b = f'<div class="card" style="left:50px;width:480px;top:790px"><div class="fl">🇸🇱</div><div class="k">{"ليون سيراليون" if lang=="ar" else "Leone"} · SLE</div><div class="v">1 000 MRU = <i>{sle}</i></div><div class="c" style="font-size:22px;color:#c9ccd1">{"سيراليون" if lang=="ar" else "Sierra Leone"}</div></div>'
    return page(lang, '', h, s, ph('pick.png', 570, 380, 460, 0) + a + b)
def cur_card(lang, code):
    if code == 'XOF':
        h = ('فرنك CFA <b>(XOF)</b>' if lang == 'ar' else 'Franc CFA <b>(XOF)</b>')
        s = ' · '.join(c[1 if lang == 'ar' else 2] for c in XOF_C); fl = ''.join(c[0] for c in XOF_C); v = f'1 000 MRU = <i>{xof} CFA</i>'; scr = 'screens1/home_XOF.png'
    else:
        h = ('ليون سيراليون <b>(SLE)</b>' if lang == 'ar' else 'Leone <b>(SLE)</b>')
        s = ('إلى سيراليون عبر Orange Money' if lang == 'ar' else 'Vers la Sierra Leone via Orange Money'); fl = '🇸🇱'; v = f'1 000 MRU = <i>{sle} SLE</i>'; scr = 'screens1/home_SLE.png'
    k = ('سعر اليوم · الرسوم ' + FEE) if lang == 'ar' else ('Taux du jour · frais ' + FEE)
    card = f'<div class="card" style="left:50%;transform:translateX(-50%);top:850px;text-align:center;white-space:nowrap"><div class="fl">🇲🇷 ➜ {fl}</div><div class="k">{k}</div><div class="v">{v}</div></div>'
    return page(lang, '', h, s, ph(scr, 260, 380, 560) + card)
def wa_card(lang, qr):
    h = 'انضمّ إلى مجموعتنا <b>على واتساب</b>' if lang == 'ar' else 'Rejoignez notre groupe <b>WhatsApp</b>'
    s = 'مجتمع Minassa · مجاناً' if lang == 'ar' else 'La communauté Minassa · gratuit'
    items = (['📊 سعر اليوم كل صباح', '📰 آخر الأخبار والتحديثات', '💬 إجابات عن أسئلتكم'] if lang == 'ar'
             else ['📊 Le taux du jour chaque matin', '📰 Les dernières nouvelles', '💬 Des réponses à vos questions'])
    side = 'right' if lang == 'ar' else 'left'
    body = (f'<div class="qr" style="{ "left" if lang=="ar" else "right"}:80px;top:430px;width:370px"><img src="{qr}"></div>'
            f'<div class="list" style="{side}:80px;top:450px">' + ''.join(f'<div>{x}</div>' for x in items) + '</div>'
            f'<div class="list" style="{side}:80px;top:720px;font-size:28px;color:var(--muted);line-height:1.4">{"امسح الرمز أو اضغط الرابط" if lang=="ar" else "Scannez le code ou cliquez le lien"}</div>'
            f'<div class="link" style="top:940px">chat.whatsapp.com/HQOzeycItBOAyeIMgzq89k</div>')
    cta = f'<div class="cta g">{WA_SVG}{"انضم الآن" if lang=="ar" else "Rejoindre"}</div>'
    return page(lang, 'wa', h, s, body, cta=cta, note=False)
if __name__ == '__main__':
    qr = qr_data(); open(os.path.join(OUT, 'qr.txt'), 'w').write(qr)
    jobs = {'all_ar': all_cur('ar'), 'all_fr': all_cur('fr'), 'cur_xof': cur_card('fr', 'XOF'), 'cur_sle': cur_card('ar', 'SLE'), 'wa_ar': wa_card('ar', qr), 'wa_fr': wa_card('fr', qr)}
    for n, h in jobs.items():
        hp = os.path.join(OUT, n + '.html'); open(hp, 'w', encoding='utf-8').write(h)
        subprocess.run(['node', os.path.join(HERE, 'shot.js'), hp, os.path.join(OUT, n + '.jpg')], check=True)
    print('ok', list(jobs))
