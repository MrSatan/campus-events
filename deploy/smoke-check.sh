#!/usr/bin/env bash
set -euo pipefail

RAW_BASE_URL="${1:-${BASE_URL:-}}"
TIMEOUT_SECONDS="${2:-30}"

if [ -z "${RAW_BASE_URL}" ]; then
  echo "Usage: $0 <base-url> [timeout-seconds]" >&2
  echo "Example: $0 https://events.example.com 30" >&2
  exit 1
fi

BASE_URL="${RAW_BASE_URL%/}"
DEADLINE=$((SECONDS + TIMEOUT_SECONDS))
HEALTH_BODY=""
HEALTH_OK=0

echo "[smoke-check] Checking ${BASE_URL}/api/health (timeout: ${TIMEOUT_SECONDS}s)..."

while [ "${SECONDS}" -le "${DEADLINE}" ]; do
  TMP_FILE="$(mktemp)"
  HTTP_CODE="$(curl -sS --max-time 5 -o "${TMP_FILE}" -w '%{http_code}' "${BASE_URL}/api/health" || echo "000")"
  HEALTH_BODY="$(cat "${TMP_FILE}")"
  rm -f "${TMP_FILE}"

  if [ "${HTTP_CODE}" = "200" ] \
    && printf '%s' "${HEALTH_BODY}" | grep -q '"status"[[:space:]]*:[[:space:]]*"ok"' \
    && printf '%s' "${HEALTH_BODY}" | grep -q '"db"[[:space:]]*:[[:space:]]*"up"' \
    && printf '%s' "${HEALTH_BODY}" | grep -q '"redis"[[:space:]]*:[[:space:]]*"up"'; then
    HEALTH_OK=1
    break
  fi

  sleep 2
done

if [ "${HEALTH_OK}" -ne 1 ]; then
  echo "[smoke-check] FAILED: ${BASE_URL}/api/health did not become healthy within ${TIMEOUT_SECONDS}s." >&2
  echo "[smoke-check] Last response: ${HEALTH_BODY}" >&2
  exit 1
fi
echo "[smoke-check] OK /api/health -> 200 (db: up, redis: up)"

EVENTS_BODY="$(curl -fsS --max-time 10 "${BASE_URL}/api/events")"
if ! printf '%s' "${EVENTS_BODY}" | grep -q '"items"'; then
  echo "[smoke-check] FAILED: /api/events response did not contain expected items payload." >&2
  exit 1
fi
echo "[smoke-check] OK /api/events -> 200"

HOME_HTML="$(curl -fsS --max-time 10 "${BASE_URL}/")"
if ! printf '%s' "${HOME_HTML}" | grep -q 'dir="rtl"' || ! printf '%s' "${HOME_HTML}" | grep -q 'Campus Events'; then
  echo "[smoke-check] FAILED: / did not return expected RTL Campus Events HTML shell." >&2
  exit 1
fi
echo "[smoke-check] OK / -> 200 (RTL HTML shell)"

LOGIN_HTML="$(curl -fsS --max-time 10 "${BASE_URL}/login")"
if ! printf '%s' "${LOGIN_HTML}" | grep -q '<div id="root"></div>'; then
  echo "[smoke-check] FAILED: /login SPA fallback did not return index.html shell." >&2
  exit 1
fi
echo "[smoke-check] OK /login -> 200 (SPA fallback)"

echo "[smoke-check] All live production smoke checks passed for ${BASE_URL}."
