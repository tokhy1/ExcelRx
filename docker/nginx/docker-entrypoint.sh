#!/bin/sh
# ============================================================
# ExcelRx — Nginx Container Entrypoint
#
# 1. Checks for SSL certificates from Certbot.
# 2. Falls back to a temporary self-signed cert if missing.
# 3. The standard nginx entrypoint auto-processes templates in
#    /etc/nginx/templates/ — we must NOT run envsubst ourselves
#    or the config gets double-processed and corrupted.
# ============================================================
set -e

DOMAIN="${DOMAIN:-localhost}"
echo "[nginx] starting for DOMAIN=${DOMAIN}"

# ─── SSL Certificate Check ──────────────────────────────────
CERT_DIR="/etc/letsencrypt/live/${DOMAIN}"
FULLCHAIN="${CERT_DIR}/fullchain.pem"
PRIVKEY="${CERT_DIR}/privkey.pem"

if [ -f "${FULLCHAIN}" ] && [ -f "${PRIVKEY}" ]; then
    echo "[nginx] using LetsEncrypt certificates from ${CERT_DIR}"

    # Create chain.pem symlink if it doesn't exist (for OCSP stapling)
    if [ ! -f "${CERT_DIR}/chain.pem" ]; then
        ln -sf "${FULLCHAIN}" "${CERT_DIR}/chain.pem"
    fi
else
    echo "[nginx] WARNING: LetsEncrypt certs not found at ${CERT_DIR}"
    echo "[nginx] Generating temporary self-signed certificate..."

    mkdir -p "${CERT_DIR}" /var/www/certbot

    openssl req -x509 -nodes -days 30 \
        -newkey rsa:2048 \
        -keyout "${PRIVKEY}" \
        -out "${FULLCHAIN}" \
        -subj "/CN=${DOMAIN}" \
        -addext "subjectAltName=DNS:${DOMAIN},DNS:www.${DOMAIN}" 2>/dev/null

    ln -sf "${FULLCHAIN}" "${CERT_DIR}/chain.pem"

    echo "[nginx] self-signed cert created (valid 30 days)."
    echo "[nginx] Run certbot on the host to obtain real certificates:"
    echo "[nginx]   sudo certbot certonly --standalone -d ${DOMAIN} -d www.${DOMAIN}"
    echo "[nginx] Then restart this container."
fi

# ─── Start nginx ────────────────────────────────────────────
# The standard nginx entrypoint auto-detects ${DOMAIN} in
# /etc/nginx/templates/default.conf.template and writes the
# processed config to /etc/nginx/conf.d/default.conf
exec /docker-entrypoint.sh nginx -g "daemon off;"
