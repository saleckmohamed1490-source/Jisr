"""30-day Minassa campaign content: 4 videos + 4 images per day, one of each per language (ar=Hassaniya, fr, wo, ff).
Everything is generated from phrase tables + the day's real rates, so no two posts in the month are identical.
Wolof / Pular / Hassaniya wording is machine-written and should be reviewed by native speakers."""
import datetime

LANGS = ['ar', 'fr', 'wo', 'ff']
CODE = 'LVWESG'
C = [  # code, flag, currency, names per lang
    ('SN', '🇸🇳', 'XOF', {'fr': 'Sénégal', 'ar': 'السنغال', 'wo': 'Senegaal', 'ff': 'Senegaal'}),
    ('ML', '🇲🇱', 'XOF', {'fr': 'Mali', 'ar': 'مالي', 'wo': 'Mali', 'ff': 'Maali'}),
    ('CI', '🇨🇮', 'XOF', {'fr': 'Côte d’Ivoire', 'ar': 'ساحل العاج', 'wo': 'Kodiwaar', 'ff': 'Kodduwaar'}),
    ('BF', '🇧🇫', 'XOF', {'fr': 'Burkina Faso', 'ar': 'بوركينا فاسو', 'wo': 'Burkina', 'ff': 'Burkina'}),
    ('NE', '🇳🇪', 'XOF', {'fr': 'Niger', 'ar': 'النيجر', 'wo': 'Niseer', 'ff': 'Nijeer'}),
    ('SL', '🇸🇱', 'SLE', {'fr': 'Sierra Leone', 'ar': 'سيراليون', 'wo': 'Siera Leon', 'ff': 'Siera Leon'}),
]
# which countries each language's audience is shown (weighted by repetition)
CPOOL = {'fr': [0, 1, 2, 3, 4, 5], 'ar': [0, 1, 0, 2, 1, 5], 'wo': [0, 0, 2, 0, 1, 0], 'ff': [0, 1, 0, 1, 3, 4]}
FLAGS = '🇲🇷 ➜ 🇸🇳 🇲🇱 🇨🇮 🇧🇫 🇳🇪 🇸🇱'
UNIT = {'XOF': {'fr': 'F CFA', 'ar': 'فرنك سيفا', 'wo': 'F CFA', 'ff': 'F CFA'},
        'SLE': {'fr': 'leones', 'ar': 'ليون', 'wo': 'leones', 'ff': 'leones'},
        'MRU': {'fr': 'MRU', 'ar': 'أوقية', 'wo': 'MRU', 'ff': 'MRU'}}
PALS = ['gold', 'green', 'sky', 'coral', 'violet']
AMTS = [[1000, 2000, 5000], [500, 3000, 10000], [1500, 2500, 7500], [2000, 4000, 8000], [250, 1000, 20000]]

P = {
 'fr': dict(
  quiz_q='{a} MRU envoyés<br><span class="ac">{au}</span>…<br>ils reçoivent combien ?', quiz_s='Bonne réponse ✅ et 0 frais',
  pov=['Tu es à Nouakchott 🇲🇷', 'Ta maman <span class="ac">{au}</span><br>a besoin d’argent', 'Tu ouvres Minassa 📲', '2 minutes après :<br>reçu ✅'],
  vs_l='Avant', vs_r='Minassa', vs=[['Aller en agence', 'Depuis ton téléphone'], ['Faire la queue', '0 attente'], ['Payer des frais', '0 frais'], ['Attendre des heures', 'Quelques minutes']],
  myth_l='Vrai ou faux ?', m1='Envoyer de l’argent coûte cher', m1w='Avec Minassa : 0 frais 🙌🏾', m2='Il faut aller en agence', m2w='Tout se fait sur ton téléphone 📱', fake='FAUX',
  board_t='Taux du jour 💱',
  q='Tu envoies de l’argent<br><span class="ac">{au}</span> ?', q2='Voici le taux du jour 👇',
  arc_t='Depuis la <span class="ac">Mauritanie</span>…', arc_b='…jusqu’<span class="ac">{au}</span><br>en quelques minutes',
  chip='Taux Minassa du jour', sub='Sans frais d’envoi 🙌🏾', calc='Fais le calcul 🧮', calc_f='Ils reçoivent exactement ça ✅',
  cta='Télécharge Minassa 👇🏾', cta_s='Mauritanie ➜ 6 pays · 0 frais',
  w_t='Combien de temps<br>pour envoyer ?', w_s='Moins d’une minute ⚡',
  steps_t='Envoyer en 4 étapes', steps=['Le montant', 'Le bénéficiaire', 'Le paiement', 'C’est fait ✅'],
  chat_t='Quelques minutes plus tard…', me='Maman, je viens de t’envoyer l’argent 💛', you='Reçu ! Qu’Allah te bénisse 🤲🏾', now='maintenant', recv='reçus ✅',
  st=['Plus besoin d’aller en agence', 'Plus de files d’attente'], stamp='Terminé ✅',
  why='Pourquoi Minassa ?', why_i=[['💸', '0 frais d’envoi'], ['⚡', 'Arrivé en quelques minutes'], ['📱', 'Tout depuis ton téléphone'], ['🧾', 'Un reçu après chaque envoi']],
  h_speed=['Ta famille attend ?'], h_fam=['Fin du mois…', 'la famille compte sur toi'], h_zero=['0 frais.', 'Oui, zéro.'], h_simple=['C’est aussi simple', 'que ça 👇'],
  h_gift=['1 000 F CFA offerts'], h_spot=['Spécial <span class="ac">{c}</span>'],
  ref_t='Invite un ami 🤝', ref_me='Pour toi', ref_fr='Pour ton ami', ref_code='Code promo',
  ref_i=[['1️⃣', 'Partage Minassa avec un ami'], ['2️⃣', f'Il s’inscrit avec le code {CODE}'], ['3️⃣', 'Dès son inscription : 1 000 F CFA chacun 🎉']],
  us_t='Tu es aux <span class="ac">États-Unis</span>…', us_b='…ta famille en <span class="ac">Mauritanie</span> ?', us_unit='ouguiyas',
  # images
  board='Taux du jour', one='1 MRU =', ex='Exemple', from_mr='Mauritanie ➜ {c}', zero_t='Frais d’envoi', zero_s='Zéro frais.<br>Zéro surprise.',
  fam=['Pour ceux qui', 'comptent', 'le plus.'], pol=['La santé de maman', 'La fête en famille', 'L’école des enfants'], fam_s='Envoyez en quelques minutes',
  dl='Télécharge Minassa ➜',
 ),
 'ar': dict(
  q='اترسل لأهلك<br>في <span class="ac">{c}</span>؟', q2='شوف سعر اليوم 👇',
  arc_t='من <span class="ac">موريتانيا</span>…', arc_b='…حتى <span class="ac">{c}</span><br>فدقايق',
  chip='سعر Minassa اليوم', sub='وبلا حتى أوقية رسوم 🙌🏾', calc='شوف الحساب 🧮', calc_f='هذا اللي يوصلهم بالضبط ✅',
  cta='نزّل Minassa<br>ذَ الساعَ 👇🏾', cta_s='موريتانيا ← 6 دول · بلا رسوم',
  w_t='قدّاش ياخذ<br>الإرسال؟', w_s='أقل من دقيقة ⚡',
  steps_t='ترسل فـ4 خطوات', steps=['المبلغ', 'المستفيد', 'الدفع', 'سالي ✅'],
  chat_t='بعد دقايق…', me='يا أمي، رسلت لك الفلوس ذَ الساعَ 💛', you='وصلت! الله يبارك فيك يا وليدي 🤲🏾', now='ذَ الساعَ', recv='وصلو ✅',
  st=['ماه لازم تمشي للوكالة', 'ولا توگف فالصف'], stamp='سالي ✅',
  why='علاش Minassa؟', why_i=[['💸', 'بلا حتى أوقية رسوم'], ['⚡', 'يوصل فدقايق'], ['📱', 'كلشي من تلفونك'], ['🧾', 'وصل بعد كل إرسال']],
  h_speed=['أهلك يتسناو؟'], h_fam=['آخر الشهر…', 'وأهلك يستناوك'], h_zero=['0 رسوم.', 'إيه، صفر.'], h_simple=['ساهل', 'ذِي هي 👇'],
  h_gift=['1 000 فرنك هدية'], h_spot=['خاص بـ <span class="ac">{c}</span>'],
  ref_t='اعرض صاحبك 🤝', ref_me='لك', ref_fr='لصاحبك', ref_code='كود البرومو',
  ref_i=[['1️⃣', 'ارسل Minassa لصاحبك'], ['2️⃣', f'يسجّل بالكود {CODE}'], ['3️⃣', 'كيف يسجّل: 1 000 فرنك لكل واحد 🎉']],
  us_t='إنتَ <span class="ac">فأمريكا</span>…', us_b='وأهلك <span class="ac">فموريتانيا</span>؟', us_unit='أوقية',
  board='سعر اليوم', one='1 أوقية =', ex='مثال', from_mr='موريتانيا ← {c}', zero_t='رسوم الإرسال', zero_s='بلا رسوم.<br>بلا مفاجآت.',
  fam=['للي', 'يهمّوك', 'أكثر.'], pol=['صحة الوالدة', 'العيد مع الأهل', 'قراية الدراري'], fam_s='ارسل فدقايق',
  dl='نزّل Minassa ➜',
 ),
 'wo': dict(
  quiz_q='{a} MRU ci <span class="ac">{c}</span>…<br>ñaata lañuy jot ?', quiz_s='Tontu bu baax ✅ te amul frais',
  pov=['Yaa ngi Nouakchott 🇲🇷', 'Yaay ci <span class="ac">{c}</span><br>soxla na xaalis', 'Nga ubbi Minassa 📲', '2 minit ginnaaw :<br>agsi na ✅'],
  vs_l='Bu jëkk', vs_r='Minassa', vs=[['Dem ci agence', 'Ci sa téléphone'], ['Taxaw ci rang', 'Amul xaar'], ['Fey frais', '0 frais'], ['Xaar ay waxtu', 'Ay minit rekk']],
  myth_l='Dëgg walla fen ?', m1='Yónnee xaalis dafa cher', m1w='Ak Minassa : 0 frais 🙌🏾', m2='Fàww nga dem ci agence', m2w='Lépp ci sa téléphone 📱', fake='FEN',
  board_t='Taux bu tey 💱',
  q='Danga yónnee xaalis<br><span class="ac">{c}</span> ?', q2='Xoolal taux bu tey bi 👇',
  arc_t='Ci <span class="ac">Gànnaar</span>…', arc_b='…ba <span class="ac">{c}</span><br>ci ay minit',
  chip='Taux Minassa bu tey', sub='Amul frais 🙌🏾', calc='Xoolal lim bi 🧮', calc_f='Lii lañuy jot ✅',
  cta='Yebbil Minassa léegi 👇🏾', cta_s='Gànnaar ➜ 6 réew · amul frais',
  w_t='Ñaata waxtu<br>ngir yónnee ?', w_s='Mu matul benn minit ⚡',
  steps_t='Yónnee ci 4 tappe', steps=['Xaalis bi', 'Ki ngay yónnee', 'Fey', 'Jeex na ✅'],
  chat_t='Ay minit ginnaaw ba…', me='Yaay, yónnee naa la xaalis bi 💛', you='Agsi na ! Yàlla na la Yàlla barkeel 🤲🏾', now='léegi', recv='agsi na ✅',
  st=['Doo dem ci agence', 'Doo taxaw ci rang'], stamp='Jeex na ✅',
  why='Lu tax Minassa ?', why_i=[['💸', 'Amul frais'], ['⚡', 'Agsi ci ay minit'], ['📱', 'Lépp ci sa téléphone'], ['🧾', 'Reçu ci yónnee yu nekk']],
  h_speed=['Sa njaboot ñu ngi xaar ?'], h_fam=['Mujjantal weer bi…', 'sa njaboot ñu ngi lay xaar'], h_zero=['0 frais.', 'Waaw, dara.'], h_simple=['Yomb na', 'nii 👇'],
  h_gift=['1 000 F CFA cadeau'], h_spot=['Ngir <span class="ac">{c}</span>'],
  ref_t='Woo sa xarit 🤝', ref_me='Ngir yow', ref_fr='Ngir sa xarit', ref_code='Code promo',
  ref_i=[['1️⃣', 'Yónnee Minassa sa xarit'], ['2️⃣', f'Mu bindu ak code {CODE}'], ['3️⃣', 'Bu bindoo rekk : 1 000 F CFA ku nekk 🎉']],
  us_t='Yaa ngi <span class="ac">Amerig</span>…', us_b='…sa njaboot ci <span class="ac">Gànnaar</span> ?', us_unit='MRU',
  board='Taux bu tey', one='1 MRU =', ex='Misaal', from_mr='Gànnaar ➜ {c}', zero_t='Frais', zero_s='Amul frais.<br>Amul surpriz.',
  fam=['Ngir ñi', 'nga gëna', 'bëgg.'], pol=['Wér-gu-yaramu yaay', 'Màggal ak njaboot', 'Lekkool xale yi'], fam_s='Yónnee ci ay minit',
  dl='Yebbil Minassa ➜',
 ),
 'ff': dict(
  quiz_q='{a} MRU neldaa <span class="ac">{c}</span>…<br>ko ɓe heɓata ?', quiz_s='Jaabawol goonga ✅ alaa frais',
  pov=['Aɗa Nouakchott 🇲🇷', 'Inna e <span class="ac">{c}</span><br>ina haani kaalis', 'A uddita Minassa 📲', 'Hojomaaje 2 caggal :<br>yettiima ✅'],
  vs_l='Ko adii', vs_r='Minassa', vs=[['Yahde e agence', 'E telefon maa'], ['Darade e rang', 'Alaa fadde'], ['Yoɓde frais', '0 frais'], ['Fadde waktuuji', 'Hojomaaji seeɗa']],
  myth_l='Goonga walla fenaande ?', m1='Neldugol kaalis ina tiidi', m1w='E Minassa : 0 frais 🙌🏾', m2='Ina waɗɗii yahde e agence', m2w='Fof e telefon maa 📱', fake='FENAANDE',
  board_t='Taux hannde 💱',
  q='A neldata kaalis<br><span class="ac">{c}</span> ?', q2='Ndaar taux hannde oo 👇',
  arc_t='Gila <span class="ac">Muritani</span>…', arc_b='…haa <span class="ac">{c}</span><br>e hojomaaji seeɗa',
  chip='Taux Minassa hannde', sub='Alaa frais 🙌🏾', calc='Ndaar hiisa oo 🧮', calc_f='Ɗum woni ko ɓe heɓata ✅',
  cta='Aawu Minassa jooni 👇🏾', cta_s='Muritani ➜ leyɗe 6 · alaa frais',
  w_t='Hol ko neldugol<br>ɓamata ?', w_s='Ɓuri famɗude hojomaare ⚡',
  steps_t='Neldu e taƴe 4', steps=['Kaalis ngal', 'On mo neldataa', 'Yoɓugol', 'Gasii ✅'],
  chat_t='Caggal hojomaaji seeɗa…', me='Inna, mi neldii ma kaalis ngal 💛', you='Yettiima ! Alla barkiny ma 🤲🏾', now='jooni', recv='yettiima ✅',
  st=['A yahataa e agence', 'A darotaako e rang'], stamp='Gasii ✅',
  why='Ko waɗi Minassa ?', why_i=[['💸', 'Alaa frais'], ['⚡', 'Yettay e hojomaaji seeɗa'], ['📱', 'Fof e telefon maa'], ['🧾', 'Reçu e neldugol kala']],
  h_speed=['Banndiraaɓe maa ina ndaari ?'], h_fam=['Gasal lewru…', 'banndiraaɓe maa ina njortii ma'], h_zero=['0 frais.', 'Eey, hay huunde.'], h_simple=['Ina newi', 'ko noon 👇'],
  h_gift=['1 000 F CFA cadeau'], h_spot=['Ngam <span class="ac">{c}</span>'],
  ref_t='Noddu giɗo maa 🤝', ref_me='Ngam maa', ref_fr='Ngam giɗo maa', ref_code='Code promo',
  ref_i=[['1️⃣', 'Neldu Minassa giɗo maa'], ['2️⃣', f'O winndito e code {CODE}'], ['3️⃣', 'Ko o winnditii tan : 1 000 F CFA kala gooto 🎉']],
  us_t='Aɗa <span class="ac">Amerik</span>…', us_b='…banndiraaɓe maa e <span class="ac">Muritani</span> ?', us_unit='MRU',
  board='Taux hannde', one='1 MRU =', ex='Misal', from_mr='Muritani ➜ {c}', zero_t='Frais', zero_s='Alaa frais.<br>Alaa surpriz.',
  fam=['Ngam ɓeen', 'ɓe ɓuri', 'hitteede.'], pol=['Cellal inna', 'Juulde e banndiraaɓe', 'Janngugol sukaaɓe'], fam_s='Neldu e hojomaaji seeɗa',
  dl='Aawu Minassa ➜',
 ),
}
DIR = {'ar': 'rtl', 'fr': 'ltr', 'wo': 'ltr', 'ff': 'ltr'}

def fmt(n, dec=0):
    s = f'{n:,.{dec}f}'.replace(',', ' ').replace('.', ',')
    return s

def ctx(lang, ci, rates):
    code, flag, cur, names = C[ci]
    r = rates[cur]
    au = names[lang]
    if lang == 'fr': au = ('en ' if code in ('CI', 'SL') else 'au ') + names[lang]
    return dict(code=code, flag=flag, cur=cur, name=names[lang], au=au, unit=UNIT[cur][lang], rate=r, dec=2)

def calc_rows(lang, x, amts):
    mru = UNIT['MRU'][lang]
    return [[f'{fmt(a)} {mru}' if lang != 'ar' else f'{fmt(a)} أوقية', a * x['rate'], x['unit']] for a in amts]

def rate_scene(T, lang, x):
    return dict(t='rate', chip=T['chip'], left=f'1 {UNIT["MRU"][lang]}', value=x['rate'], dec=2, unit=x['unit'], sub=T['sub'])

def cta(T):
    return dict(t='cta', line=T['cta'], flags=FLAGS, sub=T['cta_s'])

def chat(T, x, amt):
    return dict(t='chat', title=T['chat_t'], msgs=[dict(me=True, text=T['me'], time='18:02 ✓✓'), dict(me=False, text=T['you'], time='18:04')],
                notif=dict(when=T['now'], text=f'+{fmt(amt * x["rate"])} {x["unit"]} {T["recv"]}'), notifAt=.85)

VNAMES = ['rate', 'quiz', 'pov', 'speed', 'versus', 'family', 'board', 'zero', 'myth', 'steps', 'referral', 'noqueue', 'why', 'spot']
def video(lang, day, rates, off=None):
    """returns (script_name, x, spec) for language `lang` on day index `day` (0..29)"""
    T = P[lang]; f = lambda s: s.format(c=x['name'], au=x['au'])
    off = LANGS.index(lang) if off is None else off
    name = VNAMES[(day * 3 + off * 5) % len(VNAMES)]
    x = ctx(lang, CPOOL[lang][(day * 5 + off) % 6], rates)
    amts = AMTS[(day + off) % len(AMTS)]
    arc = dict(t='arc', top=f(T['arc_t']), bottom=f(T['arc_b']), **{'from': '🇲🇷', 'to': x['flag']})
    calc = dict(t='calc', title=T['calc'], rows=calc_rows(lang, x, amts), foot=T['calc_f'])
    a = amts[1]; ok = a * x['rate']; opts = [ok * .9, ok, ok * .95] if day % 2 else [ok * .93, ok * .97, ok]
    S = {
        'rate': lambda: [dict(t='hook', emoji=x['flag'], lines=[f(T['q']), T['q2']], size=100), arc, rate_scene(T, lang, x), calc, cta(T)],
        'speed': lambda: [dict(t='hook', emoji='⏳', lines=T['h_speed']), dict(t='watch', title=T['w_t'], secs=47, sub=T['w_s']), chat(T, x, amts[1]), cta(T)],
        'family': lambda: [dict(t='hook', emoji='💰', lines=T['h_fam']), chat(T, x, amts[2]), dict(t='stamp', lines=T['st'], stamp=T['stamp']), cta(T)],
        'zero': lambda: [dict(t='hook', emoji='🤯', lines=T['h_zero'], size=150), rate_scene(T, lang, x), dict(t='list', title=T['why'], items=T['why_i']), cta(T)],
        'steps': lambda: [dict(t='hook', emoji='📲', lines=T['h_simple']), dict(t='phone', title=T['steps_t'], screens=['amt3', 'benef', 'pay', 'done'], steps=T['steps']), cta(T)],
        'referral': lambda: [dict(t='hook', emoji='🎁', lines=T['h_gift'], size=120), dict(t='code', title=T['ref_t'], me=T['ref_me'], friend=T['ref_fr'], amount='1 000 F CFA',
                             codeLabel=T['ref_code'], code=CODE), dict(t='list', title=T['ref_t'], items=T['ref_i']), cta(T)],
        'noqueue': lambda: [dict(t='stamp', lines=T['st'], stamp=T['stamp']), arc, calc, cta(T)],
        'why': lambda: [dict(t='list', title=T['why'], items=T['why_i']), rate_scene(T, lang, x), cta(T)],
        'spot': lambda: [dict(t='hook', emoji=x['flag'], lines=[f(T['h_spot'][0])], size=120), rate_scene(T, lang, x), calc, cta(T)],
        'quiz': lambda: [dict(t='quiz', q=T['quiz_q'].format(a=fmt(a), c=x['name'], au=x['au']), opts=[f'{fmt(v)} {x["unit"]}' for v in opts], ok=opts.index(ok), sub=T['quiz_s']), cta(T)],
        'pov': lambda: [dict(t='pov', label='POV :', lines=[f(l) for l in T['pov']]), chat(T, x, amts[0]), cta(T)],
        'versus': lambda: [dict(t='versus', l=T['vs_l'], r=T['vs_r'], rows=T['vs']), cta(T)],
        'board': lambda: [dict(t='board', title=T['board_t'], rows=[[c[1], c[3][lang], rates[c[2]], UNIT[c[2]][lang]] for c in C], sub='1 MRU · ' + T['sub']), cta(T)],
        'myth': lambda: [dict(t='myth', label=T['myth_l'], claim=T['m1'], verdict=T['fake'] + ' ❌', why=T['m1w']),
                         dict(t='myth', label=T['myth_l'], claim=T['m2'], verdict=T['fake'] + ' ❌', why=T['m2w']), cta(T)],
    }
    return name, x, dict(lang=lang, dir=DIR[lang], pal=PALS[(day + off) % len(PALS)], scenes=S[name]())

IMG_T = ['board', 'country', 'zero', 'chat', 'refer', 'steps', 'why', 'family']
def image(lang, day, rates, date, off=None):
    T = P[lang]; off = LANGS.index(lang) if off is None else off
    k = IMG_T[(day + off * 2) % len(IMG_T)]
    x = ctx(lang, CPOOL[lang][(day * 5 + off + 3) % 6], rates)
    amt = AMTS[(day + off + 2) % len(AMTS)][1]
    mru = UNIT['MRU'][lang]
    d = datetime.date.fromisoformat(date)
    months = {'fr': 'janv. févr. mars avr. mai juin juil. août sept. oct. nov. déc.'.split(),
              'ar': 'يناير فبراير مارس أبريل مايو يونيو يوليو أغسطس سبتمبر أكتوبر نوفمبر ديسمبر'.split()}
    ds = f'{d.day} {months["ar" if lang == "ar" else "fr"][d.month - 1]} {d.year}'
    spec = dict(lang=lang, dir=DIR[lang], pal=PALS[(day + off + 2) % len(PALS)], t=k, T=T, date=ds, flags=FLAGS, code=CODE,
                board=[[c[1], c[3][lang], fmt(rates[c[2]], 2), UNIT[c[2]][lang]] for c in C],
                x=dict(flag=x['flag'], name=x['name'], rate=fmt(x['rate'], 2), unit=x['unit']),
                ex=[f'{fmt(amt)} {mru}', f'{fmt(amt * x["rate"])} {x["unit"]}'], mru=mru,
                notif=f'+{fmt(amt * x["rate"])} {x["unit"]} {T["recv"]}')
    spec['from'] = T['from_mr'].format(c=x['name'])
    return k, x, spec

HASH = {'fr': '#Minassa #Mauritanie #TransfertDArgent', 'ar': '#Minassa #موريتانيا #تحويل_الأموال', 'wo': '#Minassa #Senegaal #Wolof', 'ff': '#Minassa #Pulaar #Fulfulde'}
def caption(lang, kind, name, x):
    T = P[lang]; strip = lambda s: s.replace('<br>', ' ').replace('<span class="ac">', '').replace('</span>', '')
    head = {'rate': strip(T['q']).format(c=x['name'], au=x['au']) + ' ' + T['q2'], 'speed': T['h_speed'][0] + ' ' + T['w_s'], 'family': ' '.join(T['h_fam']),
            'zero': ' '.join(T['h_zero']), 'steps': T['steps_t'] + ' 📲', 'referral': T['ref_t'] + ' ' + T['h_gift'][0] + ' 🎁',
            'noqueue': ' · '.join(T['st']) + ' ✅', 'why': T['why'], 'usa': strip(T['us_t'] + ' ' + T['us_b']), 'spot': strip(T['h_spot'][0]).format(c=x['name']),
            'board': f"{T['board']} 📊", 'country': strip(T['from_mr']).format(c=x['name']), 'chat': T['chat_t'], 'refer': T['ref_t'] + ' 🎁',
            'family': ' '.join(T['fam']), 'quiz': strip(T['quiz_q']).format(a=fmt(1000), c=x['name'], au=x['au']) + ' 🤔',
            'pov': 'POV : ' + strip(' '.join(T['pov'][:2])).format(c=x['name'], au=x['au']), 'versus': f"{T['vs_l']} ❌ / {T['vs_r']} ✅", 'myth': T['myth_l'] + ' « ' + T['m1'] + ' »', }.get(name, '')
    lines = [head, '']
    if name not in ('usa', 'board'):
        lines.append(f"{T['one'] if lang != 'ar' else '1 أوقية ='} {fmt(x['rate'], 2)} {x['unit']} · {T['sub']}")
    lines += [f"🎁 {T['ref_code']} : {CODE}", '', T['cta'].replace('<br>', ' ') if kind == 'video' else T['dl'], '📲 minassa-mr.vercel.app', '', HASH[lang]]
    return '\n'.join(lines)

# Audience = West Africans (SN, ML, CI, BF, NE, SL) living in Mauritania: no Arabic. Videos only (user request 2026-12-13).
# 4th field = variant offset so the two French slots never get the same script.
SLOTS = [('09:30', 'video', 'fr', 0), ('13:00', 'video', 'wo', 2), ('18:00', 'video', 'fr', 1), ('21:00', 'video', 'ff', 3)]
