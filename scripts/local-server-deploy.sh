#!/usr/bin/env bash
set -euo pipefail

SERVER_IP="${1:-$(hostname -I 2>/dev/null | awk '{print $1}')}"

if [ -z "${SERVER_IP}" ]; then
  echo "لم أستطع معرفة IP السيرفر تلقائياً. شغل السكربت بهذا الشكل:"
  echo "./scripts/local-server-deploy.sh 192.168.1.50"
  exit 1
fi

echo "سيتم تجهيز المشروع على IP: ${SERVER_IP}"

if ! command -v docker >/dev/null 2>&1; then
  echo "Docker غير مثبت. ثبّت Docker أولاً ثم أعد التشغيل."
  exit 1
fi

if ! docker compose version >/dev/null 2>&1; then
  echo "Docker Compose غير متوفر. ثبّت Docker Compose plugin أولاً."
  exit 1
fi

cp -n backend/.env.example backend/.env
cp -n frontend/.env.example frontend/.env.local

if command -v openssl >/dev/null 2>&1; then
  SECRET_KEY="$(openssl rand -hex 32)"
else
  SECRET_KEY="CHANGE_ME_$(date +%s)_LOCAL_SERVER_SECRET"
fi

sed -i "s|^SECRET_KEY=.*|SECRET_KEY=${SECRET_KEY}|" backend/.env
sed -i "s|^BACKEND_CORS_ORIGINS=.*|BACKEND_CORS_ORIGINS=http://localhost:3000,http://127.0.0.1:3000,http://${SERVER_IP}:3000|" backend/.env

sed -i "s|^NEXT_PUBLIC_API_BASE_URL=.*|NEXT_PUBLIC_API_BASE_URL=http://${SERVER_IP}:8000/api/v1|" frontend/.env.local
sed -i "s|^NEXT_PUBLIC_WS_BASE_URL=.*|NEXT_PUBLIC_WS_BASE_URL=ws://${SERVER_IP}:8000/api/v1/ws|" frontend/.env.local
sed -i "s|^NEXT_PUBLIC_APP_URL=.*|NEXT_PUBLIC_APP_URL=http://${SERVER_IP}:3000|" frontend/.env.local

echo "تم تجهيز ملفات البيئة."
echo "بدء بناء وتشغيل Docker..."

docker compose up -d --build

echo "انتظار الباك إند..."
sleep 8

echo "إنشاء حساب الأدمن والباقات التجريبية..."
docker compose exec -T backend python -m app.scripts.seed_admin || true

echo "حالة الحاويات:"
docker compose ps

echo ""
echo "روابط التشغيل:"
echo "Frontend: http://${SERVER_IP}:3000"
echo "Backend Health: http://${SERVER_IP}:8000/health"
echo "API Docs: http://${SERVER_IP}:8000/docs"
echo ""
echo "بيانات الأدمن:"
echo "username: admin"
echo "password: admin123456"
