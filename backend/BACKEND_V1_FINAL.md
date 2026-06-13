# Backend V1 Final — Smart Menu Platform

هذه النسخة جهّزت الباكند كطبقة تشغيل احترافية لمنصة SaaS للمنيو الإلكتروني والطلبات الداخلية داخل المطاعم والكافيهات الفخمة.

## ما تم تثبيته

- FastAPI + SQLAlchemy + PostgreSQL.
- Multi-tenant isolation عبر `restaurant_id` في بيانات المطاعم، المنيو، الموظفين، الطاولات، الطلبات، الشكاوى، والسجلات.
- أدوار تشغيلية موسعة:
  - `platform_admin`
  - `restaurant_owner`
  - `restaurant_manager`
  - `cashier`
  - `kitchen_staff`
  - `waiter`
  - `orders_staff` للتوافق مع الواجهة الحالية.
- نظام مطاعم كامل:
  - تفعيل/إيقاف مطعم.
  - بيانات هوية المطعم والألوان والعملة واللغة.
  - التحكم بفتح/إغلاق الطلبات العامة.
  - توليد طاولات تلقائياً حسب `tables_count`.
- نظام طاولات مستقل:
  - رقم طاولة، اسم، منطقة، عدد مقاعد، حالة، QR token.
  - إعادة توليد QR.
- إدارة المنيو:
  - أقسام.
  - أصناف.
  - صور.
  - خصم السعر.
  - معلومات إضافية مثل السعرات ووقت التحضير والحساسية.
  - مجموعات إضافات واختيارات مع تحقق من required/min/max/single/multiple.
- نظام طلبات احترافي:
  - طلبات QR من الزبون.
  - طلبات من الموظفين.
  - Snapshot للأسعار والأسماء والصور والإضافات وقت الطلب.
  - حالات الطلب مع انتقالات مضبوطة.
  - سجل تغيّر حالة الطلب.
  - WebSocket لإشعار شاشة الطلبات مباشرة.
- تقارير:
  - تقرير اليوم.
  - تقرير مبيعات حسب فترة.
  - أكثر الأصناف مبيعاً.
  - ملخص حسب الطاولات والحالات.
- شكاوى/تقييمات العملاء.
- Audit Logs للتعديلات المهمة.
- Seed جاهز للأدمن والباقات ومطعم تجريبي.

## التشغيل

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env.local
docker compose up --build
```

ثم:

```bash
docker compose exec backend python -m app.scripts.seed_admin
```

## حسابات تجريبية بعد seed

```txt
Platform Admin:
username: admin
password: admin123456

Demo Owner:
username: owner
password: owner123456

Demo Orders Staff:
username: orders
password: orders123456
```

## ملاحظة مهمة عند وجود قاعدة بيانات قديمة

إذا كان لديك volume قديم من النسخة السابقة، الأفضل للتجربة النظيفة تنفيذ:

```bash
docker compose down -v
docker compose up --build
```

لأن هذه النسخة أضافت جداول وأعمدة جديدة كثيرة.
