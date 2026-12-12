# حارس الكاميرا (Camera Guard)

كاميرا + حاسوب صغير + صفارة. بدون وسوم أو قارئات.

## كيف يعمل
1. الكاميرا تتتبّع كل شخص (YOLOv8 pose).
2. **أخذ**: يده تبقى عند منطقة الرف ≥ 0.8 ثانية ثم تغادرها.
3. **دفع**: يقف في منطقة الكاشير ≥ 3 ثوانٍ فتُصفَّر مشترياته.
4. **خروج**: إن عبر خط الباب إلى الخارج وعليه "أخذ" بلا "دفع" → صفارة + حفظ صورة في `alerts/`.

## التشغيل
    pip install -r requirements.txt
    python camera_guard.py --source rtsp://user:pass@IP/stream --setup   # مرة واحدة: ارسم الرفوف والكاشير والباب
    python camera_guard.py --source rtsp://user:pass@IP/stream --show

- `AUTO_SIREN=0` لتسجيل الصور فقط بلا صوت (للتجربة).
- `SIREN_URL=http://...` لتشغيل صفارة/ريليه ذكي عبر الشبكة عند الإنذار.
- اختبار المنطق: `python test_logic.py`

## أكثر من كاميرا
شغّل نسخة لكل كاميرا بملف مناطق مستقل:

    python camera_guard.py --source rtsp://IP1/stream --zones zones-door1.json --setup
    python camera_guard.py --source rtsp://IP1/stream --zones zones-door1.json
    python camera_guard.py --source rtsp://IP2/stream --zones zones-door2.json

الحاسوب العادي يكفي لكاميرا أو اثنتين؛ لأكثر من ذلك يُفضَّل كرت رسوميات (GPU).

## حدود يجب معرفتها
- الكاميرا ترى **حركة اليد لا الغرض**: من تفحّص سلعة ثم أعادها قد يُعدّ "أخذ". اضبط `min_pickups` و`pick_seconds` في `logic.py` حسب موقعك.
- التتبع قد يخطئ مع الازدحام أو الزوايا المحجوبة؛ ضع الكاميرا عالية وتشمل الرف والباب في المشهد (أو استخدم كاميرا لكل منطقة).
- جرّب أسبوعًا بـ `AUTO_SIREN=0` وراجع صور `alerts/` لقياس الإنذارات الخاطئة قبل تفعيل الصفارة.
- ضع لافتة "المكان تحت المراقبة" والتزم بأنظمة الخصوصية في بلدك.
