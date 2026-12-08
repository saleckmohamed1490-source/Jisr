"""Minassa referral ad (1080x1350): 1 000 F CFA for you + 1 000 F CFA for your friend, promo code LVWESG.
Usage: python3 build.py -> ../skit/out/refer_<fr|wo|ff>.html ; node ../remit/shot.js-like render (see shot.js)"""
import os
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, '..', 'skit', 'out')
CODE = 'LVWESG'
LOGO = ('<svg viewBox="0 0 512 512" style="width:66px;height:66px;border-radius:15px"><defs><linearGradient id="lg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFE08A"/>'
        '<stop offset=".55" stop-color="#F2BE1A"/><stop offset="1" stop-color="#B8860B"/></linearGradient></defs><rect width="512" height="512" fill="#111"/>'
        '<path d="M138 370V150l118 128 118-128v206" fill="none" stroke="url(#lg)" stroke-width="44" stroke-linecap="round" stroke-linejoin="round"/>'
        '<circle cx="374" cy="392" r="24" fill="#F2BE1A"/></svg>')
T = {
 'fr': dict(t1='Invite un ami,', t2='gagnez tous les deux', me='Pour toi', fr='Pour ton ami', code='Code promo',
            steps=['Partage Minassa avec un ami', f'Il s’inscrit avec le code <b>{CODE}</b>', 'Après son 1<sup>er</sup> transfert : 1 000 F CFA chacun 🎉']),
 'wo': dict(t1='Woo sa xarit,', t2='ñoo ñaar ñépp daan', me='Ngir yow', fr='Ngir sa xarit', code='Code promo',
            steps=['Yónnee Minassa sa xarit', f'Mu bindu ak code <b>{CODE}</b>', 'Bu yónnee xaalis bu njëkk : 1 000 F CFA ku nekk 🎉']),
 'ff': dict(t1='Noddu giɗo maa,', t2='on fof ɗiɗon dañan', me='Ngam maa', fr='Ngam giɗo maa', code='Code promo',
            steps=['Neldu Minassa giɗo maa', f'O winndito e code <b>{CODE}</b>', 'Caggal neldugol makko gadanol : 1 000 F CFA kala gooto 🎉']),
}
def page(L):
    card = lambda emo, lab, r, x: (f'<div class="a" style="left:{x}px;top:500px;width:400px;height:300px;transform:rotate({r}deg);background:#111;border-radius:36px;'
        f'box-shadow:0 30px 60px rgba(0,0,0,.35);display:flex;flex-direction:column;align-items:center;justify-content:center;color:#fff">'
        f'<div style="font-size:92px;line-height:1">{emo}</div><div style="font-size:34px;font-weight:700;color:#ccc;margin-top:10px">{lab}</div>'
        f'<div style="font-size:64px;font-weight:900;color:#F2BE1A;white-space:nowrap">1 000 <span style="font-size:40px">F CFA</span></div></div>')
    steps = ''.join(f'<div style="display:flex;align-items:center;gap:22px;margin:14px 0;font-size:34px;font-weight:700;color:#111">'
                    f'<span style="flex:none;width:64px;height:64px;border-radius:50%;background:#111;color:#F2BE1A;display:flex;align-items:center;justify-content:center;font-weight:900">{i}</span>'
                    f'<span>{s}</span></div>' for i, s in enumerate(L['steps'], 1))
    return f"""<!doctype html><html lang="{L['lang']}"><head><meta charset="utf-8"><link rel="stylesheet" href="assets/fonts/fonts.css">
<style>*{{box-sizing:border-box;margin:0;padding:0}}html,body{{width:1080px;height:1350px;overflow:hidden}}
body{{font-family:Inter,"Noto Color Emoji",sans-serif;position:relative;background:#F2BE1A}}.a{{position:absolute}}</style></head><body>
<div class="a" style="width:1000px;height:1000px;border-radius:50%;background:#FFD54A;left:40px;top:180px"></div>
<div class="a" style="left:70px;top:60px;display:flex;align-items:center;gap:16px;font-weight:800;font-size:44px;color:#111">{LOGO}<b>Minas<span style="color:#fff">sa</span></b></div>
<div class="a" style="left:70px;right:70px;top:170px;color:#111;font-weight:900;font-size:80px;line-height:1.2">{L['t1']} 🤝<br><span style="background:#fff;padding:0 16px;border-radius:14px;white-space:nowrap">{L['t2']}</span></div>
{card('🙋🏾‍♂️', L['me'], -5, 90)}{card('🙋🏾‍♀️', L['fr'], 5, 590)}
<div class="a" style="left:490px;top:600px;width:100px;height:100px;border-radius:50%;background:#fff;display:flex;align-items:center;justify-content:center;font-size:60px;font-weight:900;color:#111;box-shadow:0 10px 30px rgba(0,0,0,.25);z-index:2">+</div>
<div class="a" style="left:70px;right:70px;top:850px">{steps}</div>
<div class="a" style="left:70px;right:70px;bottom:60px;height:150px;background:#111;border-radius:40px;display:flex;align-items:center;justify-content:space-between;padding:0 44px">
 <div style="color:#bbb;font-size:34px;font-weight:700">{L['code']}</div>
 <div style="color:#F2BE1A;font-size:88px;font-weight:900;letter-spacing:10px;border:4px dashed #F2BE1A;border-radius:24px;padding:0 26px">{CODE}</div></div>
</body></html>"""
for lang, L in T.items():
    open(os.path.join(OUT, f'refer_{lang}.html'), 'w', encoding='utf8').write(page(dict(L, lang=lang)))
print('ok')
