# syntax=docker/dockerfile:1

FROM node:24-alpine AS base
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN npm install -g pnpm@11.28.6

FROM base AS build
WORKDIR /workspace
RUN apk add --no-cache openssl

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY packages/shared/package.json packages/shared/
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/

RUN --mount=type=cache,id=pnpm,target=/pnpm/store \
    pnpm install --frozen-lockfile

COPY packages/shared packages/shared
COPY apps/api apps/api

RUN pnpm --filter @campus-events/shared build && \
    pnpm --filter @campus-events/api build && \
    pnpm --filter @campus-events/api deploy --prod --legacy /prod/api && \
    mkdir -p /prod/prisma && \
    npm install --prefix /prod/prisma --no-save --omit=dev prisma@7.10.1

FROM node:24-alpine AS runner
RUN apk add --no-cache openssl
WORKDIR /app/api

ENV NODE_ENV=production
ENV PORT=3000
ENV PATH="/app/node_modules/.bin:${PATH}"

COPY --from=build --chown=node:node /prod/prisma/node_modules /app/node_modules
COPY --from=build --chown=node:node /prod/api /app/api
COPY --from=build --chown=node:node /workspace/apps/api/dist /app/api/dist
COPY --from=build --chown=node:node /workspace/apps/api/prisma /app/api/prisma
COPY --from=build --chown=node:node /workspace/apps/api/prisma.config.ts /app/api/prisma.config.ts
COPY --chown=node:node apps/api/docker-entrypoint.sh /app/api/docker-entrypoint.sh

RUN rm -rf /app/api/src /app/api/test /app/api/*.vitest* /app/api/tsconfig* && \
    sed -i 's/\r$//' /app/api/docker-entrypoint.sh && \
    chmod +x /app/api/docker-entrypoint.sh

USER node
EXPOSE 3000

HEALTHCHECK --interval=15s --timeout=5s --start-period=25s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 3000) + '/api/health').then((r) => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

ENTRYPOINT ["/app/api/docker-entrypoint.sh"]
CMD ["node", "dist/main.js"]
