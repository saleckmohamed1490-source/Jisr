"""Minassa feed ads (1080x1350) inspired by the ad *styles* of big remittance brands (no copied logos/claims).
  A 'bold'   : flat bright colour, huge fee number, tilted phone          (bold flat style)
  B 'family' : black + yellow, polaroid family moments, emotional line    (classic yellow/black style)
  C 'promise': soft light, chat between son & mother, money-arrived card  (emotional story style)
  D 'calc'   : clean white, rate calculator card + 3 app screens          (clean product style)
Usage: python3 build.py -> ../skit/out/remit_<A..D>.html ; then node shot.js"""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, '..', 'skit', 'out')
sys.path.insert(0, os.path.join(HERE, '..', 'daily'))
from iphone import iphone, CSS
RATE = 13.33333333
amt = 5000; recv = int(amt * RATE)
fmt = lambda n: f'{n:,}'.replace(',', ' ')

LOGO = ('<svg viewBox="0 0 512 512"><defs><linearGradient id="lg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFE08A"/>'
        '<stop offset=".55" stop-color="#F2BE1A"/><stop offset="1" stop-color="#B8860B"/></linearGradient></defs><rect width="512" height="512" fill="#111"/>'
        '<path d="M138 370V150l118 128 118-128v206" fill="none" stroke="url(#lg)" stroke-width="44" stroke-linecap="round" stroke-linejoin="round"/>'
        '<circle cx="374" cy="392" r="24" fill="#F2BE1A"/></svg>')
def brand(dark=True, size=44, sa='#F2BE1A'):
    c = '#fff' if dark else '#111'
    return (f'<div class="brand" style="color:{c};font-size:{size}px">{LOGO.replace("<svg", f"<svg style=\'width:{size*1.5}px;height:{size*1.5}px\'")}'
            f'<b>Minas<span style="color:{sa}">sa</span></b></div>')
FLAGS = '🇲🇷 ➜ 🇸🇳 🇲🇱 🇨🇮 🇧🇫 🇳🇪 🇸🇱'
BASE = """<!doctype html><html lang="fr"><head><meta charset="utf-8"><link rel="stylesheet" href="assets/fonts/fonts.css">""" + CSS + """
<style>*{box-sizing:border-box;margin:0;padding:0}html,body{width:1080px;height:1350px;overflow:hidden}
body{font-family:Inter,"Noto Color Emoji",sans-serif;position:relative}.a{position:absolute}
.brand{display:flex;align-items:center;gap:16px;font-weight:800}.brand svg{border-radius:22%}
.pill{display:inline-block;border-radius:999px;font-weight:800}
</style></head><body>"""

def A():
    return BASE + f"""<div class="a" style="inset:0;background:#F2BE1A"></div>
<div class="a" style="width:900px;height:900px;border-radius:50%;background:#FFD54A;right:-330px;top:260px"></div>
<div class="a" style="width:260px;height:260px;border-radius:50%;background:#111;left:-90px;bottom:-90px"></div>
<div class="a" style="left:70px;top:70px">{brand(False, sa='#fff')}</div>
<div class="a" style="left:70px;top:210px;color:#111;font-weight:900;font-size:68px;line-height:1">Frais d’envoi</div>
<div class="a" style="left:58px;top:270px;color:#111;font-weight:900;font-size:300px;letter-spacing:-14px;line-height:1">0,1<span style="font-size:180px">%</span></div>
<div class="a" style="left:70px;top:590px;color:#111;font-weight:800;font-size:54px;line-height:1.2;width:520px">C’est tout.<br>Pas de frais cachés.</div>
<div class="a pill" style="left:70px;top:790px;background:#111;color:#F2BE1A;font-size:40px;padding:18px 34px">1 MRU = 13,33 F CFA</div>
<div class="a" style="left:70px;top:900px;color:#111;font-weight:700;font-size:38px;width:470px;line-height:1.3">De la Mauritanie vers le Sénégal, le Mali, la Côte d’Ivoire…</div>
{iphone('cap/amt3.png', 610, 300, 420, 8)}
<div class="a" style="left:70px;right:70px;bottom:60px;display:flex;justify-content:space-between;align-items:center">
 <div class="pill" style="background:#fff;color:#111;font-size:38px;padding:20px 40px">Télécharge Minassa ➜</div>
 <div style="font-size:44px">{FLAGS.split(' ➜ ')[1]}</div></div>
</body></html>"""

def B():
    pol = lambda emo, cap, x, y, r, bg: (f'<div class="a" style="left:{x}px;top:{y}px;transform:rotate({r}deg);background:#fff;padding:20px 20px 0;'
        f'box-shadow:0 30px 60px rgba(0,0,0,.6);width:300px"><div style="height:300px;background:{bg};display:flex;align-items:center;justify-content:center;font-size:170px">{emo}</div>'
        f'<div style="font-family:Inter;font-weight:700;color:#222;font-size:24px;white-space:nowrap;padding:18px 0 22px;text-align:center">{cap}</div></div>')
    return BASE + f"""<div class="a" style="inset:0;background:#0b0b0b"></div>
<div class="a" style="left:0;right:0;top:0;height:16px;background:#F2BE1A"></div>
<div class="a" style="left:70px;top:70px">{brand()}</div>
<div class="a" style="left:70px;right:70px;top:200px;color:#fff;font-weight:900;font-size:96px;line-height:1.05">Pour ceux qui<br><span style="background:#F2BE1A;color:#111;padding:0 18px">comptent</span> le plus.</div>
{pol('👵🏾', 'La santé de maman', 70, 600, -6, 'linear-gradient(160deg,#ffd9a0,#f2a65a)')}
{pol('🐑', 'La fête en famille', 390, 560, 2, 'linear-gradient(160deg,#c8f0b0,#5bb85a)')}
{pol('🧒🏾', 'La rentrée des enfants', 700, 610, 5, 'linear-gradient(160deg,#a8e0ff,#4f9be0)')}
<div class="a" style="left:70px;right:70px;top:1030px;color:#ddd;font-size:40px;font-weight:600;text-align:center">Votre argent arrive là où il compte. 💛</div>
<div class="a" style="left:0;right:0;bottom:0;height:170px;background:#F2BE1A;display:flex;align-items:center;justify-content:space-between;padding:0 70px">
 <div style="color:#111;font-weight:900;font-size:42px;line-height:1.2">Envoyez en quelques minutes<br><span style="font-weight:700;font-size:32px">Frais 0,1 % · {FLAGS}</span></div>
 <div class="pill" style="background:#111;color:#F2BE1A;font-size:34px;padding:18px 30px;white-space:nowrap">Envoyer ➜</div></div>
</body></html>"""

def C():
    bub = lambda txt, me, y, t: (f'<div class="a" style="{"right" if me else "left"}:70px;top:{y}px;max-width:640px;background:{"#F2BE1A" if me else "#fff"};color:#111;'
        f'font-size:40px;font-weight:600;line-height:1.3;padding:26px 34px;border-radius:40px;border-{"bottom-right" if me else "bottom-left"}-radius:10px;'
        f'box-shadow:0 12px 30px rgba(60,40,0,.12)">{txt}<div style="font-size:24px;color:#6b5a2a;margin-top:8px;text-align:right">{t}</div></div>')
    return BASE + f"""<div class="a" style="inset:0;background:linear-gradient(180deg,#FFF6DF,#FCE7B8)"></div>
<div class="a" style="left:70px;top:70px">{brand(False)}</div>
<div class="a" style="left:70px;right:70px;top:190px;color:#1b1407;font-weight:900;font-size:82px;line-height:1.08">Il a promis d’envoyer<br>avant ce soir.</div>
<div class="a" style="left:70px;top:390px;color:#7a6630;font-weight:700;font-size:34px">📍 Nouakchott → Dakar</div>
{bub('Maman, je viens de t’envoyer pour les courses 💛', True, 480, '18:02 ✓✓')}
<div class="a" style="left:120px;right:120px;top:700px;background:#111;color:#fff;border-radius:36px;padding:30px 36px;display:flex;gap:26px;align-items:center;box-shadow:0 30px 60px rgba(0,0,0,.25)">
 <div style="flex:none;width:96px;height:96px">{LOGO.replace('<svg', '<svg style="width:96px;height:96px;border-radius:22px"')}</div>
 <div><div style="font-size:30px;color:#bbb;font-weight:600">Minassa · maintenant</div>
 <div style="font-size:46px;font-weight:800;margin-top:4px">+{fmt(recv)} F CFA reçus ✅</div></div></div>
{bub('Reçu ! Qu’Allah te bénisse, mon fils 🤲🏾', False, 930, '18:04')}
<div class="a" style="left:0;right:0;bottom:0;height:190px;background:#111;display:flex;align-items:center;justify-content:space-between;padding:0 70px">
 <div style="color:#fff;font-weight:800;font-size:44px;line-height:1.2">Une promesse tenue,<br><span style="color:#F2BE1A">en quelques minutes.</span></div>
 <div class="pill" style="background:#F2BE1A;color:#111;font-size:38px;padding:20px 34px">Envoyer ➜</div></div>
</body></html>"""

def D():
    row = lambda l, v, big=False: (f'<div style="display:flex;justify-content:space-between;align-items:center;padding:22px 0;border-bottom:2px solid #eef0f3">'
        f'<span style="color:#6b7280;font-size:28px;font-weight:600;white-space:nowrap">{l}</span><span style="white-space:nowrap;font-size:{56 if big else 32}px;font-weight:{900 if big else 700};color:#111">{v}</span></div>')
    return BASE + f"""<div class="a" style="inset:0;background:#fff"></div>
<div class="a" style="left:0;right:0;top:0;height:560px;background:linear-gradient(180deg,#FFF3CC,#fff)"></div>
<div class="a" style="left:70px;top:70px">{brand(False)}</div>
<div class="a" style="left:70px;right:70px;top:190px;color:#111;font-weight:900;font-size:80px;line-height:1.05">Vous savez <span style="color:#C9970A">exactement</span><br>ce qu’ils reçoivent.</div>
<div class="a" style="left:60px;width:620px;top:420px;background:#fff;border-radius:40px;padding:20px 44px 30px;box-shadow:0 30px 80px rgba(0,0,0,.12);border:2px solid #f1f2f4">
 {row('Vous envoyez', f'{fmt(amt)} MRU')}
 {row('Taux du jour', '1 MRU = 13,33 F CFA')}
 {row('Frais', '0,1 %')}
 <div style="display:flex;justify-content:space-between;align-items:center;padding:26px 0 4px"><span style="color:#6b7280;font-size:32px;font-weight:600">Ils reçoivent</span></div>
 <div style="font-size:78px;font-weight:900;color:#111;letter-spacing:-2px">≈ {fmt(recv)} <span style="font-size:44px">F CFA</span></div></div>
{iphone('cap/done.png', 720, 420, 300, 4)}
<div class="a" style="left:70px;right:70px;top:1100px;display:flex;gap:18px">
 {''.join(f'<div style="flex:1;background:#f6f7f9;border-radius:28px;padding:20px 18px;font-size:28px;font-weight:700;color:#111;white-space:nowrap;display:flex;align-items:center"><span style="flex:none;display:inline-flex;width:48px;height:48px;border-radius:50%;background:#F2BE1A;align-items:center;justify-content:center;font-weight:900;margin-right:12px">{i}</span>{t}</div>' for i, t in ((1, 'Montant'), (2, 'Bénéficiaire'), (3, 'Envoyé ✅')))}</div>
<div class="a" style="left:70px;right:70px;bottom:70px;display:flex;justify-content:space-between;align-items:center">
 <div style="font-size:36px;white-space:nowrap">{FLAGS}</div>
 <div class="pill" style="background:#111;color:#F2BE1A;font-size:32px;padding:18px 30px;white-space:nowrap">minassa-mr.vercel.app</div></div>
<div class="a" style="left:70px;bottom:20px;font-size:20px;color:#9ca3af">Exemple indicatif au taux du jour ; le montant exact est affiché dans l’application avant l’envoi.</div>
</body></html>"""

for k, f in dict(A=A, B=B, C=C, D=D).items():
    open(os.path.join(OUT, f'remit_{k}.html'), 'w', encoding='utf8').write(f())
print('ok', recv)
