#!/bin/sh
# ============================================================
# ExcelRx — Nginx Container Entrypoint
#
# 1. Checks for SSL certificates from Certbot.
# 2. Falls back to a temporary self-signed cert if missing.
# 3. Delegates to the standard nginx entrypoint which
#    auto-processes templates in /etc/nginx/templates/.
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
        -addext "subjectAltName=DNS:${DOMAIN},DNS:www.${DOMAIN},DNS:admin.${DOMAIN}" 2>/dev/null

    ln -sf "${FULLCHAIN}" "${CERT_DIR}/chain.pem"

    echo "[nginx] self-signed cert created (valid 30 days)."
    echo "[nginx] Run certbot on the host to obtain real certificates:"
    echo "[nginx]   sudo certbot certonly --standalone -d ${DOMAIN} -d www.${DOMAIN} -d admin.${DOMAIN}"
    echo "[nginx] Then restart this container."
fi

# ─── Start nginx via standard entrypoint ────────────────────
# The standard nginx entrypoint (/docker-entrypoint.sh) auto-
# processes .template files in /etc/nginx/templates/ using
# envsubst, then starts nginx. We must NOT run envsubst ourselves.
exec /docker-entrypoint.sh nginx -g "daemon off;"
