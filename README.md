# Smart Menu Platform — منصة المنيو الإلكتروني

منصة SaaS مركزية للمطاعم والكافيهات الفخمة: منيو إلكتروني، طلبات داخلية للطاولات، لوحة مطعم، شاشة موظف، ولوحة منصة لإدارة المطاعم والاشتراكات.

## حالة هذه النسخة

هذه الدفعة ركّزت على تجهيز **Backend V1 Final** كبنية احترافية قابلة للبناء عليها وربط الواجهات بها.

راجع:

```txt
backend/BACKEND_V1_FINAL.md
```

## الميزات الأساسية

- Backend: FastAPI + SQLAlchemy + PostgreSQL
- Frontend: Next.js + TypeScript + Tailwind CSS
- Multi-Tenant: كل البيانات التشغيلية مربوطة بـ `restaurant_id`
- أدوار وصلاحيات: `platform_admin`, `restaurant_owner`, `restaurant_manager`, `cashier`, `kitchen_staff`, `waiter`, `orders_staff`
- مطاعم + باقات + اشتراكات
- طاولات حقيقية مع QR token لكل طاولة
- منيو عام للزبون عبر QR
- طلبات داخلية للطاولات مع WebSocket
- تحقق احترافي من إضافات الأصناف
- سجلات Audit Logs
- تقارير مبيعات وتشغيل
- شكاوى وتقييمات العملاء
- عربي / إنكليزي كبنية مركزية
- RTL / LTR كبنية مركزية
- Docker Compose للتشغيل

## التشغيل السريع

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env.local
docker compose up --build
```

بعد تشغيل الباك إند لأول مرة، أنشئ بيانات البداية:

```bash
docker compose exec backend python -m app.scripts.seed_admin
```

بيانات الدخول التجريبية:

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

روابط التشغيل:

```txt
Frontend: http://localhost:3000
Backend API: http://localhost:8000/api/v1
API Docs: http://localhost:8000/docs
Health: http://localhost:8000/health
Public Demo Menu: http://localhost:3000/menu/demo
```

## مهم عند الترقية من نسخة قديمة

هذه النسخة أضافت جداول وأعمدة جديدة. إذا كان عندك قاعدة قديمة/volume قديم أثناء التطوير، استخدم تشغيل نظيف:

```bash
docker compose down -v
docker compose up --build
docker compose exec backend python -m app.scripts.seed_admin
```
