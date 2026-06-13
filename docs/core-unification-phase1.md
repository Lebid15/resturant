# Core Unification Phase 1

## الهدف
توحيد الهوية والمركزية في كل الواجهات الخاصة بالمطعم قبل إغلاق باقي صفحات المشروع.

## ما تم تنفيذه

### 1. هوية المطعم في كل واجهات المطعم
- تم استبدال اسم `Smart Menu` داخل واجهات المطعم باسم المطعم الفعلي.
- تم إظهار لوغو المطعم في السايدبار لكل واجهات المطعم وشاشات التشغيل.
- التوب بار يعرض اسم المطعم تحت عنوان الصفحة.
- لوحة المنصة تبقى باسم المنصة، أما أي واجهة تخص المطعم فتستخدم بيانات المطعم.

### 2. ثيم وألوان المطعم مركزياً
- أضيف ملف مركزي:
  - `frontend/src/lib/restaurantBrand.ts`
- يتم تطبيق اللون الأساسي للمطعم على متغيرات CSS المركزية:
  - `--color-primary`
  - `--brand-secondary`
  - `--glow-primary`
- أي مكون يستخدم `text-primary` أو `bg-primary` أو ألوان النظام يستفيد من لون المطعم تلقائياً.

### 3. الاشتراك والباقات داخل إعدادات المطعم
- أضيف endpoint جديد:
  - `GET /api/v1/restaurant/subscription`
- أضيف endpoint طلب اشتراك:
  - `POST /api/v1/restaurant/subscription/request`
- صفحة الإعدادات أصبحت تحتوي تبويب جديد:
  - الاشتراك والباقات
- يعرض التبويب:
  - الباقة الحالية
  - حالة الاشتراك
  - تاريخ البداية والنهاية
  - الأيام المتبقية
  - حد الأصناف
  - حد الموظفين
  - سعر الباقة
  - طلب ترقية
  - طلب تجديد

### 4. إزالة endpoint عام غير آمن
تم حذف endpoint:

```txt
GET /api/v1/public/orders/{order_number}
```

والاعتماد فقط على endpoint الآمن المرتبط بالمطعم:

```txt
GET /api/v1/public/restaurants/{slug}/orders/status?order_number=...
```

السبب: رقم الطلب وحده لا يكفي لعزل بيانات المطاعم. يجب دائماً ربط الطلب بـ slug المطعم.

## الملفات المعدلة

```txt
frontend/src/components/layouts/AppShell.tsx
frontend/src/lib/restaurantBrand.ts
frontend/src/app/restaurant/settings/page.tsx
frontend/src/services/restaurant.ts
frontend/src/types/entities.ts
frontend/src/i18n/dictionaries/ar.ts
frontend/src/i18n/dictionaries/en.ts
backend/app/api/v1/routes/restaurant_profile.py
backend/app/api/v1/routes/public.py
backend/app/schemas/subscription.py
docs/core-unification-phase1.md
```

## ملاحظات مهمة
- طلب الترقية أو التجديد حالياً يسجل Audit Log للمتابعة من لوحة المنصة.
- المرحلة التالية يجب أن تكمل إغلاق لوحة المنصة حتى تعرض طلبات الاشتراك وتسمح بالموافقة عليها.
- لا تزال هناك حاجة لاحقاً لإضافة Alembic migrations قبل الإنتاج.
