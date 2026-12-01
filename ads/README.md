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
