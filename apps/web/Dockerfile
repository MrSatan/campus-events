# syntax=docker/dockerfile:1

FROM node:24-alpine AS base
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN npm install -g pnpm@11.28.6

FROM base AS build
WORKDIR /workspace

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY packages/shared/package.json packages/shared/
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/

RUN --mount=type=cache,id=pnpm,target=/pnpm/store \
    pnpm install --frozen-lockfile

COPY packages/shared packages/shared
COPY apps/web apps/web

ARG VITE_API_BASE_URL=/api
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL

RUN pnpm --filter @campus-events/shared build && \
    pnpm --filter @campus-events/web build

FROM nginx:1.27-alpine AS runner
RUN rm -f /etc/nginx/conf.d/default.conf && \
    mkdir -p /etc/nginx/snippets /etc/nginx/campus-templates /var/www/certbot

COPY deploy/nginx/security-headers.conf /etc/nginx/snippets/security-headers.conf
COPY deploy/nginx/app-locations.conf /etc/nginx/snippets/app-locations.conf
COPY deploy/nginx/http.conf.template /etc/nginx/campus-templates/http.conf.template
COPY deploy/nginx/https.conf.template /etc/nginx/campus-templates/https.conf.template
COPY deploy/nginx/40-render-nginx-conf.sh /docker-entrypoint.d/40-render-nginx-conf.sh
RUN sed -i 's/\r$//' /docker-entrypoint.d/40-render-nginx-conf.sh && \
    chmod +x /docker-entrypoint.d/40-render-nginx-conf.sh && \
    cp /etc/nginx/campus-templates/http.conf.template /etc/nginx/conf.d/default.conf && \
    printf '# HSTS disabled in HTTP mode\n' > /etc/nginx/snippets/tls-headers.conf
COPY --from=build /workspace/apps/web/dist /usr/share/nginx/html

EXPOSE 80 443

HEALTHCHECK --interval=15s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1/nginx-health >/dev/null 2>&1 || exit 1
