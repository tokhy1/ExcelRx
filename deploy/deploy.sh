#!/bin/bash
set -e

echo "Deploying ExcelRx Production..."

# Make sure we're in the right directory (repo root)
cd "$(dirname "$0")/.."

# Check for production environment file
if [ ! -f .env.production ]; then
    echo "ERROR: .env.production not found in the root directory!"
    echo "Please copy .env.production.example to .env.production and fill in the values."
    exit 1
fi

# Pull latest code
echo "Pulling latest changes..."
git pull origin main

# Build Docker images
echo "Building Docker images..."
docker compose -f docker/docker-compose.prod.yml build

# Start services (recreates containers if image changed)
echo "Starting services..."
docker compose -f docker/docker-compose.prod.yml up -d

# Clean up dangling images to save space
echo "Pruning old Docker images..."
docker image prune -f

# Verify status
echo "Checking service status..."
docker compose -f docker/docker-compose.prod.yml ps

echo "Deployment complete!"
