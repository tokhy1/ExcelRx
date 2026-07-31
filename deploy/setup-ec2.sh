#!/bin/bash
set -e

echo "Setting up EC2 for ExcelRx Production"

# Update system
sudo apt-get update
sudo apt-get upgrade -y

# Install Docker
if ! command -v docker &> /dev/null
then
    curl -fsSL https://get.docker.com -o get-docker.sh
    sudo sh get-docker.sh
    sudo usermod -aG docker $USER
    echo "Docker installed. You may need to log out and log back in to apply group changes."
fi

# Install Docker Compose plugin
sudo apt-get install docker-compose-plugin -y

# Install Nginx and Certbot
sudo apt-get install nginx certbot python3-certbot-nginx -y

# Setup UFW (Firewall)
sudo ufw allow OpenSSH
sudo ufw allow 'Nginx Full'
sudo ufw --force enable

echo "EC2 Setup Complete!"
echo "Next steps:"
echo "1. Point your domain (excelrx.co.uk) to this EC2 instance's IP address."
echo "2. Obtain SSL certificates: sudo certbot --nginx -d excelrx.co.uk -d www.excelrx.co.uk"
echo "3. Copy your project files to this server."
echo "4. Copy .env.production.example to .env.production and fill in your RDS and SES values."
echo "5. Copy docker/nginx/nginx.conf to /etc/nginx/nginx.conf and run: sudo systemctl restart nginx"
echo "6. Run ./deploy/deploy.sh to build and start the Docker containers."
