# حملة Minassa على فيسبوك وإنستغرام

| الإعداد | القيمة |
|---|---|
| الحساب الإعلاني | Minassa Exchange |
| الحالة | Paused (الحملة + مجموعتا الإعلانات + الإعلانان) |
| الهدف | Traffic (زيارات الموقع) |
| الميزانية | 5$ يومياً على مستوى الحملة (Advantage campaign budget) |
| الدولة | موريتانيا (MR) |
| اللغات | مجموعة إعلانات للعربية + مجموعة للفرنسية |
| المنصات | Facebook + Instagram (Feed, Stories, Reels, Explore) |
| الرابط | https://minassa-mr.vercel.app/ |
| الزر | Install (`INSTALL_MOBILE_APP`)، وإن رفضه Meta يُستخدم `DOWNLOAD` تلقائياً |

## الإعلان العربي
- النص: حوّل أموالك إلى السنغال في دقائق، وبسعر واضح من دون مفاجآت. حمّل Minassa الآن.
- العنوان: حوالات سريعة نحو السنغال
- الوصف: سعر معلن، وتتبع لحظي لحوالتك

## Annonce française
- Texte : Envoyez de l'argent de la Mauritanie vers le Sénégal en quelques minutes, avec un taux clair et affiché.
- Titre : Transferts rapides vers le Sénégal
- Description : Suivez votre envoi en temps réel

## التشغيل
```bash
pip install requests
export META_ACCESS_TOKEN="..."   # صلاحيات ads_management و pages_read_engagement
python3 ads/minassa_campaign.py --image creative.jpg --dry-run   # معاينة بدون إنشاء
python3 ads/minassa_campaign.py --image creative.jpg [--page-id ID] [--ig-user-id ID]
```
السكربت يبحث عن الحساب الإعلاني بالاسم "Minassa Exchange" وعن صفحة فيسبوك تحتوي على "Minassa"، أو يمكنك تمريرهما يدوياً (`--ad-account-id act_...`، `--page-id`).

## إعلان "راسلونا على واتساب" (الشركات التي توظّف عمالاً أجانب)
الفيديو: `ads/video/Minassa_societes_WhatsApp_4K.mp4` (4K عمودي، 18 ثانية، صوت عربي فصيح).

الإعداد في Ads Manager:
1. Create ← الهدف **Engagement** (أو Sales) ← Conversion location: **Messaging apps** ← **WhatsApp**.
2. الميزانية: 5$ يومياً. الدولة: موريتانيا. الاهتمامات: Construction، Mining، Manufacturing، Business owners.
3. الإعلان: ارفع الفيديو، الزر **Send WhatsApp message**، والرسالة الترحيبية:
   «السلام عليكم، نريد معرفة كيف نحوّل رواتب عمالنا إلى ذويهم عبر Minassa.»
4. النص الأساسي: «إلى شركات المقاولات والتعدين والمصانع: حوّلوا رواتب عمالكم الأجانب إلى ذويهم في السنغال وسيراليون، بسعر معلن وإثبات تسليم لكل تحويل. راسلونا على واتساب.»
