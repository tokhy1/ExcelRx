#!/bin/bash
# ============================================================
# ExcelRx — Production Deployment Script
#
# Run from the project root on the EC2 instance:
#   ./deploy/deploy.sh
# ============================================================
set -e

echo "[deploy] Starting ExcelRx production deployment..."

cd "$(dirname "$0")/.."

# ─── Pre-flight checks ──────────────────────────────────────
if [ ! -f .env.production ]; then
    echo "[deploy] ERROR: .env.production not found!"
    echo "[deploy] Copy .env.production.example to .env.production and fill in values."
    exit 1
fi

# ─── Pull latest code ──────────────────────────────────────
echo "[deploy] Pulling latest changes..."
git pull origin main

# ─── Build Docker images ───────────────────────────────────
echo "[deploy] Building Docker images..."
docker compose -f docker/docker-compose.prod.yml build --no-cache

# ─── Start services ────────────────────────────────────────
echo "[deploy] Starting services..."
docker compose -f docker/docker-compose.prod.yml up -d

# ─── Clean up old images ───────────────────────────────────
echo "[deploy] Pruning unused Docker images..."
docker image prune -af

# ─── Verify status ─────────────────────────────────────────
echo "[deploy] Service status:"
docker compose -f docker/docker-compose.prod.yml ps

echo "[deploy] Deployment complete!"
echo "[deploy] Verify: https://excelrx.co.uk"
