# ============================================================
# ExcelRx — Nginx Reverse Proxy (Production)
#
# The ONLY publicly-exposed container.
#   Port 80  → 301 redirect to HTTPS
#   Port 443 → TLS 1.2/1.3 + HSTS + all application routes
#
# SSL certs are mounted from the host at /etc/letsencrypt.
# If certs are missing, the entrypoint generates a temporary
# self-signed certificate so the container can start.
# ============================================================

FROM nginx:alpine

# openssl is already included in nginx:alpine — no extra deps needed

RUN rm /etc/nginx/conf.d/default.conf

# Copy our custom entrypoint to a DIFFERENT path than the
# standard nginx /docker-entrypoint.sh to avoid overwriting it.
COPY excelrx-entrypoint.sh /excelrx-entrypoint.sh
RUN chmod +x /excelrx-entrypoint.sh

COPY nginx.conf /etc/nginx/nginx.conf
COPY conf.d/default.template.conf /etc/nginx/templates/default.conf.template
COPY proxy_params.conf /etc/nginx/proxy_params.conf

RUN mkdir -p /etc/letsencrypt /var/www/certbot

EXPOSE 80 443

# Health check: hit port 80, expect 301 → 443 (exit 0 = success)
HEALTHCHECK --interval=10s --timeout=5s --retries=3 --start-period=5s \
    CMD wget --no-verbose --tries=1 --max-redirect=0 --spider http://localhost:80/ || exit 1

ENTRYPOINT ["/excelrx-entrypoint.sh"]
