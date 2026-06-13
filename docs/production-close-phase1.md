# Production Close - Phase 1

## تم تنفيذ الإصلاحات الحرجة الأولى

### 1. حماية WebSocket الطلبات
- لم يعد مسار WebSocket يقبل اتصالاً مفتوحاً بدون توكن.
- يتم التحقق من JWT قبل قبول الاتصال.
- يتم رفض الاتصال إذا كان المستخدم غير نشط.
- يتم رفض الاتصال إذا كان المطعم غير موجود أو موقوف.
- يسمح الاتصال فقط لأدوار الطلبات داخل نفس المطعم.
- يسمح لأدمن المنصة بالوصول عند الحاجة التشغيلية.

### 2. ربط الواجهة بتوكن WebSocket
- تم إضافة `getAuthenticatedWebSocketUrl` في عميل API.
- تم استخدام `NEXT_PUBLIC_WS_BASE_URL` عند توفره.
- تم تحديث صفحات الطلبات ولوحة المطعم لتفتح WebSocket مع token.

### 3. إصلاح الصور الافتراضية
- تم تفعيل mount لمسار `/static` بجانب `/uploads`.
- صور `backend/static/default-menu` أصبحت قابلة للعرض عبر الواجهة.

### 4. تنظيف التسليم
- تم إضافة `.dockerignore` للجذر والباكند والفرونت.
- الهدف منع دخول ملفات الكاش والبيئة والبناء داخل صور Docker أو نسخة التسليم.

## ملفات تم تعديلها

- `backend/app/main.py`
- `backend/app/api/v1/routes/websocket.py`
- `frontend/src/services/api/client.ts`
- `frontend/src/app/orders/page.tsx`
- `frontend/src/app/restaurant/dashboard/page.tsx`
- `frontend/src/app/restaurant/orders/page.tsx`
- `.dockerignore`
- `backend/.dockerignore`
- `frontend/.dockerignore`

## ملاحظات المرحلة التالية

بعد هذه المرحلة يجب الانتقال إلى:

1. فرض الاشتراكات فعلياً على الاستخدام.
2. اعتماد QR token للطاولات.
3. مراجعة كل API لضمان فصل بيانات المطاعم.
4. تشغيل `npm install && npm run build` داخل الفرونت للتأكد من البناء النهائي.
