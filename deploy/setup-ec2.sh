#!/bin/bash
# ============================================================
# ExcelRx — EC2 Server Setup Script
# Run ONCE on a fresh Ubuntu EC2 instance to prepare it
# for hosting ExcelRx in production.
# ============================================================
set -e

echo "[setup-ec2] Configuring EC2 for ExcelRx production..."

# ─── Update system ─────────────────────────────────────────
sudo apt-get update
sudo apt-get upgrade -y

# ─── Install Docker ────────────────────────────────────────
if ! command -v docker &> /dev/null; then
    echo "[setup-ec2] Installing Docker..."
    curl -fsSL https://get.docker.com -o get-docker.sh
    sudo sh get-docker.sh
    sudo usermod -aG docker $USER
    echo "[setup-ec2] Docker installed. You may need to re-login for group changes."
fi

# ─── Install Docker Compose plugin ─────────────────────────
sudo apt-get install docker-compose-plugin -y

# ─── Install Nginx & Certbot ───────────────────────────────
# Nginx runs inside Docker, but Certbot on the host manages
# SSL certificates that are mounted into the nginx container.
sudo apt-get install nginx certbot python3-certbot-nginx -y

# Stop system nginx — Docker nginx handles traffic
sudo systemctl stop nginx
sudo systemctl disable nginx

# ─── Firewall: allow HTTP/HTTPS and SSH ────────────────────
sudo ufw allow OpenSSH
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw --force enable

echo ""
echo "[setup-ec2] ✅ EC2 setup complete!"
echo ""
echo "Next steps:"
echo "  1. Point your Hostinger DNS A records (@, www, admin) to this server's IP."
echo "  2. Obtain SSL certificates:"
echo "     sudo certbot certonly --standalone -d excelrx.co.uk -d www.excelrx.co.uk -d admin.excelrx.co.uk"
echo "  3. Clone the repository to this server."
echo "  4. Copy .env.production.example → .env.production and fill in values."
echo "  5. Deploy: ./deploy/deploy.sh"
echo "  6. The nginx container auto-generates a self-signed cert if real"
echo "     certs are missing, so it starts even before certbot runs."
