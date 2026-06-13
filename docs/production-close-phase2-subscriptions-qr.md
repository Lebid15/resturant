# Production Close - Phase 2

## تم تنفيذ إغلاق أولي للاشتراكات و QR الطاولات

### 1. فرض الاشتراك على الطلبات العامة
- إذا كان اشتراك المطعم منتهياً أو موقوفاً أو ملغياً يتم منع إنشاء طلبات عامة جديدة.
- يتم إرجاع HTTP 402 عند إيقاف الطلبات بسبب الاشتراك.
- يتم تحديث حالة المطعم إلى `expired` عند اكتشاف اشتراك منتهي حسب تاريخ النهاية.

### 2. فرض حدود الباقة
- عند إضافة صنف جديد يتم التحقق من حد `max_products` في الباقة الحالية.
- عند إضافة موظف جديد يتم التحقق من حد `max_staff` في الباقة الحالية.
- إذا تم تجاوز الحد يتم إرجاع HTTP 403 برسالة واضحة.

### 3. مركزية منطق الاشتراكات
- تم إنشاء خدمة مركزية: `backend/app/services/subscriptions.py`.
- هذه الخدمة تجمع منطق: آخر اشتراك، الحالة، الأيام المتبقية، انتهاء الاشتراك، وحدود الباقة.

### 4. QR آمن للطاولات
- تم إضافة دعم `table_token` في الطلب العام.
- إذا وصل الطلب مع `table_token` يتم تحديد رقم الطاولة من الباكند وليس من الواجهة.
- تم إضافة Endpoint عام لحل توكن الطاولة:
  - `GET /api/v1/public/restaurants/{slug}/tables/resolve?token=...`
- واجهة المنيو تقرأ الرابط بالشكل:
  - `/menu/{slug}?t={qr_token}`
- عند وجود توكن صحيح يتم قفل حقل رقم الطاولة في واجهة الزبون.

### 5. لوحة QR والطاولات
- أصبحت تعرض رابط QR منفصل لكل طاولة.
- رابط الطاولة يستخدم `qr_token` بدلاً من رقم الطاولة.
- تمت إضافة نسخ رابط الطاولة وتجديد QR من الجدول.

## ملفات تم تعديلها

- `backend/app/services/subscriptions.py`
- `backend/app/schemas/order.py`
- `backend/app/api/v1/routes/public.py`
- `backend/app/api/v1/routes/restaurant_menu.py`
- `backend/app/api/v1/routes/employees.py`
- `backend/app/api/v1/routes/restaurant_profile.py`
- `frontend/src/services/public.ts`
- `frontend/src/app/menu/[slug]/page.tsx`
- `frontend/src/app/restaurant/qr/page.tsx`
- `frontend/src/i18n/dictionaries/ar.ts`
- `frontend/src/i18n/dictionaries/en.ts`

## ما بقي للمرحلة التالية

1. مراجعة كل API للتأكد من فصل بيانات المطاعم 100%.
2. إضافة Rate Limit لتسجيل الدخول وحالة الطلب العامة.
3. تشغيل Build للفرونت بعد تثبيت dependencies.
4. تنظيف UI النهائي وتوحيد المكونات.
