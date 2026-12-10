# GIFTO — غلاف التطبيق (Capacitor)
يحتاج: Node 18+، وAndroid Studio لأندرويد، وMac + Xcode لآيفون. والخادم (`../app.py`) يجب أن يعمل على رابط https.

```bash
cd giftcards/mobile
npm install
GIFTO_API=https://رابط-خادمك npm run build:web
npx cap add android      # مرة واحدة
npx cap add ios          # مرة واحدة (على Mac)
npx cap sync
npx cap open android     # ثم Build → Generate Signed Bundle
npx cap open ios         # ثم Product → Archive
```
- غيّر `appId` في `capacitor.config.json` إلى معرّف شركتك (مثل `com.شركتك.gifto`) قبل أول نشر؛ لا يمكن تغييره لاحقاً في المتجر.
- اضبط `GC_SECRET` ثابتاً على الخادم، وإلا تبطل توكنات الدخول عند كل إعادة تشغيل.
- الأيقونة وشاشة البداية جاهزة في `assets/`. بعد `npx cap add`، شغّل: `npx @capacitor/assets generate --iconBackgroundColor '#000000' --splashBackgroundColor '#000000'`
- تذكير: سياسات آبل/جوجل لبيع الأكواد الرقمية بدفع خارجي قد تؤدي إلى الرفض.
