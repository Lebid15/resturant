#!/usr/bin/env bash
set -euo pipefail
SERVER_IP="${1:-localhost}"

echo "فحص الحاويات..."
docker compose ps

echo "فحص Backend Health..."
curl -f "http://${SERVER_IP}:8000/health" || true

echo "فحص Frontend..."
curl -I "http://${SERVER_IP}:3000" || true
