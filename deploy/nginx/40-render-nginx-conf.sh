#!/bin/sh
set -eu

DOMAIN="$(printf '%s' "${APP_DOMAIN:-}" | tr -d '\r' | sed 's/^[[:space:]]*//;s/[[:space:]]*$//')"
TEMPLATE_DIR="/etc/nginx/campus-templates"
SNIPPETS_DIR="/etc/nginx/snippets"
OUT_CONF="/etc/nginx/conf.d/default.conf"
TLS_SNIPPET="${SNIPPETS_DIR}/tls-headers.conf"

if [ -n "${DOMAIN}" ] && printf '%s' "${DOMAIN}" | grep -Eq '^[A-Za-z0-9.-]+$'; then
  CERT_DIR="/etc/letsencrypt/live/${DOMAIN}"
  if [ -f "${CERT_DIR}/fullchain.pem" ] && [ -f "${CERT_DIR}/privkey.pem" ]; then
    export APP_DOMAIN="${DOMAIN}"
    printf '%s\n' 'add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;' > "${TLS_SNIPPET}"
    envsubst '${APP_DOMAIN}' < "${TEMPLATE_DIR}/https.conf.template" > "${OUT_CONF}"
    echo "[web-nginx] TLS certificates detected for ${DOMAIN}; enabled HTTPS (443) and HTTP->HTTPS redirect (80)."
    exit 0
  fi
fi

printf '%s\n' '# HSTS disabled in HTTP mode' > "${TLS_SNIPPET}"
cp "${TEMPLATE_DIR}/http.conf.template" "${OUT_CONF}"
echo "[web-nginx] No TLS certificate found for APP_DOMAIN='${DOMAIN:-<unset>}'; serving HTTP mode (80) with ACME challenge enabled."
