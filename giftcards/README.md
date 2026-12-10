# متجر بطاقات الهدايا (Bitrefill)

الزبون يبحث عن بطاقة (Steam, Amazon…) ويدفع ويرفع الإيصال ← المسؤول يوافق ← الخادم ينشئ فاتورة في Bitrefill تُدفع من رصيدك (المشحون بـ USDT) ← يظهر الكود للزبون في التطبيق.

## التشغيل
```bash
pip install -r requirements.txt
export GC_ADMIN_PASSWORD='كلمة-قوية'        # لوحة الإدارة: /admin
export GC_SECRET="$(python3 -c 'import secrets;print(secrets.token_hex(32))')"
export BITREFILL_API_KEY=...                 # على الخادم فقط (Account → Developers)
python app.py
```
- تجربة بلا أي اتصال: `BITREFILL_MOCK=1 python app.py`
- تجربة حقيقية مجانية: `BITREFILL_TEST=1` (تُظهر منتجات `test-gift-card-code` التي لا تخصم رصيداً).
- اختياري: `GC_MAX_ORDER_USD` (100) · `GC_DAILY_CAP_USD` (500) · `GC_HTTPS=1` · `GC_DATA_DIR` · `BITREFILL_API_BASE`.

## قبل الإنتاج
1. اشحن رصيد Bitrefill بـ USDT (Account → Balance) — أبقِ مبلغاً محدوداً.
2. أضف IP الخادم في «Liste blanche IP» لمفتاح API.
3. جرّب أولاً بمنتج الاختبار، ثم ببطاقة صغيرة حقيقية.

## الحماية
- المفتاح من متغير بيئة فقط. الشراء بعد موافقة المسؤول فقط، والانتقال `pending→processing` ذرّي (لا فاتورة مزدوجة).
- معرّف الفاتورة يُحفظ فوراً؛ إن تأخر التسليم يصبح الطلب `review` ويُحدَّث بزر «تحديث الحالة» دون إنشاء فاتورة جديدة.
- القيمة تُؤخذ من Bitrefill وليس من العميل. سقف للطلب وسقف يومي.
- ملاحظة: سعر البيع = القيمة الاسمية × السعر بالأوقية؛ تكلفتك الفعلية عند Bitrefill قد تختلف قليلاً، فاترك هامشاً في السعر.
- الأكواد تُخزَّن نصاً في SQLite؛ للإنتاج استخدم قرصاً دائماً وتخزيناً مشفّراً.

اختبار: `python test_flow.py`
