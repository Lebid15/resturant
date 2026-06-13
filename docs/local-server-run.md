# تشغيل المشروع على سيرفر المحل — Local Server Run Guide

هذا الدليل لتشغيل مشروع Smart Menu Platform على سيرفر داخل المحل أو على جهاز ضمن نفس الشبكة المحلية.

## 1. المتطلبات

يفضل أن يكون السيرفر:

- Ubuntu Server 22.04 أو 24.04، أو Windows مع Docker Desktop.
- RAM لا تقل عن 4GB، والأفضل 8GB.
- مساحة تخزين لا تقل عن 20GB.
- Docker + Docker Compose.

## 2. نقل المشروع إلى السيرفر

انسخ ملف المشروع إلى السيرفر، ثم فك الضغط:

```bash
unzip smart-menu-platform-pro.zip
cd smart-menu-platform-pro
```

## 3. تشغيل تلقائي سريع

استخدم سكربت التشغيل المحلي:

```bash
chmod +x scripts/local-server-deploy.sh
./scripts/local-server-deploy.sh
```

إذا تريد تحديد IP السيرفر يدوياً:

```bash
./scripts/local-server-deploy.sh 192.168.1.50
```

## 4. التشغيل اليدوي

إذا لا تريد استخدام السكربت:

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env.local
```

احصل على IP السيرفر داخل الشبكة:

```bash
hostname -I | awk '{print $1}'
```

افتح ملف `frontend/.env.local` وعدّل القيم حسب IP السيرفر:

```env
NEXT_PUBLIC_API_BASE_URL=http://SERVER_IP:8000/api/v1
NEXT_PUBLIC_WS_BASE_URL=ws://SERVER_IP:8000/api/v1/ws
NEXT_PUBLIC_APP_URL=http://SERVER_IP:3000
```

وافتح ملف `backend/.env` وعدّل CORS:

```env
BACKEND_CORS_ORIGINS=http://localhost:3000,http://127.0.0.1:3000,http://SERVER_IP:3000
```

ثم شغل المشروع:

```bash
docker compose up -d --build
```

أنشئ حساب الأدمن والباقات التجريبية:

```bash
docker compose exec backend python -m app.scripts.seed_admin
```

## 5. روابط الفحص

استبدل `SERVER_IP` بعنوان السيرفر الفعلي داخل شبكة المحل.

```txt
Frontend: http://SERVER_IP:3000
Backend Health: http://SERVER_IP:8000/health
API Docs: http://SERVER_IP:8000/docs
API Base: http://SERVER_IP:8000/api/v1
```

## 6. بيانات دخول الأدمن التجريبية

```txt
username: admin
password: admin123456
```

## 7. أوامر مهمة

عرض حالة الحاويات:

```bash
docker compose ps
```

عرض سجلات الباك إند:

```bash
docker compose logs -f backend
```

عرض سجلات الواجهة:

```bash
docker compose logs -f frontend
```

إيقاف المشروع:

```bash
docker compose down
```

إيقاف المشروع مع حذف قاعدة البيانات التجريبية:

```bash
docker compose down -v
```

إعادة تشغيل المشروع:

```bash
docker compose restart
```

## 8. خطة الاختبار داخل المحل

1. افتح `http://SERVER_IP:3000` من جهاز السيرفر.
2. افتح نفس الرابط من موبايل متصل بنفس شبكة Wi-Fi.
3. افتح `http://SERVER_IP:8000/health` وتأكد أن النتيجة `{"status":"ok"}`.
4. سجل دخول الأدمن.
5. أضف مطعم تجريبي باسم `مطعم تجربة` ورابط `demo`.
6. أنشئ حساب صاحب مطعم أثناء إضافة المطعم.
7. سجل دخول بحساب صاحب المطعم.
8. أضف أقسام وأصناف تجريبية.
9. افتح رابط المنيو للمطعم من الموبايل.
10. أرسل طلب برقم طاولة.
11. افتح شاشة الطلبات وتأكد من ظهور الطلب.
12. غيّر حالة الطلب: جديد → قيد التجهيز → جاهز → تم التسليم.

## 9. ملاحظة مهمة

هذه نسخة تطوير وتشغيل أولي داخل المحل. قبل البيع أو التشغيل الإنتاجي الخارجي يجب تجهيز نسخة Production مع دومين، SSL، نسخ احتياطي، حماية أقوى، وربط تخزين صور مناسب.
