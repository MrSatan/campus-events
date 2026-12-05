#!/bin/sh
set -eu

if [ "${RUN_MIGRATIONS:-true}" = "true" ]; then
  echo "[api-entrypoint] Applying Prisma database migrations..."
  prisma migrate deploy
fi

if [ "${SEED_DEMO_DATA:-false}" = "true" ]; then
  echo "[api-entrypoint] Seeding idempotent demo data..."
  node dist/core/prisma/seed-cli.js
fi

exec "$@"
