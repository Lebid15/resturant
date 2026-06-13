# Dashboard Close Phase 8 — Professional Closure

## الهدف
مرحلة إغلاق احترافية بعد Phase 7، ركزت على تنظيف النقاط التي ظهرت في تقرير المراجعة الشاملة:

- مركزية صفحة المنيو العام.
- مركزية قالب الفاتورة والطباعة.
- تقوية صلاحيات الباكند للأوامر والتقارير والشكاوى.
- تنظيف النصوص المباشرة في الصفحات الأكثر حساسية.
- رفع أمان رفع الصور بإيقاف SVG.

## ما تم تنفيذه

### 1) المنيو العام
تم ربط صفحة المنيو العام بملفات اللغة المركزية بدل النصوص المباشرة.

الصفحة المعدلة:

```txt
frontend/src/app/menu/[slug]/page.tsx
```

أصبح المنيو يدعم اللغة من القاموس المركزي:

```txt
frontend/src/i18n/dictionaries/ar.ts
frontend/src/i18n/dictionaries/en.ts
```

وشمل ذلك:

- حالة فتح/إغلاق المطعم.
- عناوين الأقسام.
- رسائل السلة.
- رسائل الإضافات.
- رسائل نجاح الطلب.
- رسائل الخطأ.
- أزرار الإرسال والطباعة.

### 2) قالب الفاتورة
تم نقل بناء HTML الخاص بالفاتورة من صفحة المنيو إلى ملف مركزي:

```txt
frontend/src/lib/invoiceTemplates.ts
```

الفائدة:

- لا يبقى قالب الفاتورة داخل صفحة المنيو.
- يمكن إعادة استخدام القالب لاحقاً في لوحة الطلبات أو الكاشير.
- يدعم العربية والإنجليزية عبر القاموس المركزي.
- يحافظ على الأرقام الأجنبية عبر formatNumber / formatMoney / formatDate / formatTime.

### 3) تقوية صلاحيات الباكند
تمت إضافة دوال صلاحيات أدق:

```txt
require_order_access
require_reports_access
require_feedback_access
```

الملفات المعدلة:

```txt
backend/app/core/permissions.py
backend/app/api/deps.py
backend/app/api/v1/routes/orders.py
backend/app/api/v1/routes/reports.py
backend/app/api/v1/routes/feedback.py
```

الهدف:

- الطلبات ليست مفتوحة لأي مستخدم مطعم بدون تحديد.
- التقارير محصورة بالمالك/المدير/الكاشير.
- الشكاوى محصورة بالمالك/المدير/موظف الطلبات.

### 4) أمان رفع الصور
تم إيقاف SVG في رفع الصور لأنه قد يحمل سكربتات.

الملف المعدل:

```txt
backend/app/api/v1/routes/restaurant_menu.py
```

الإجراءات:

- منع امتداد `.svg`.
- منع `image/svg+xml`.
- منع محتوى يبدأ بـ `<svg`.
- التحقق من الامتداد بعد تنظيفه.

### 5) تنظيف نصوص مباشرة
تم تنظيف صفحات حساسة:

```txt
frontend/src/app/login/page.tsx
frontend/src/app/orders/page.tsx
frontend/src/app/restaurant/options/page.tsx
frontend/src/components/layouts/AppShell.tsx
```

## ملاحظات مهمة

هذه المرحلة لا تضيف جداول جديدة، لذلك غالباً لا تحتاج حذف قاعدة البيانات.

تشغيل عادي:

```powershell
cd D:\smart-menu-platform
docker compose down
docker compose up --build
```

إذا كانت البيانات التجريبية غير موجودة:

```powershell
docker compose exec backend python -m app.scripts.seed_admin
docker compose exec backend python -m app.scripts.repair_demo
```

## فحص تم داخل بيئة العمل
تم فحص ملفات Python في الباكند بنجاح عبر:

```bash
python -m compileall app
```

لم يتم تشغيل Docker داخل بيئة العمل هنا لأن Docker غير متاح داخل الحاوية.
