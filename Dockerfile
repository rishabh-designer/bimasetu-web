# Build the static app
FROM node:20-slim AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build:staging

# Serve it with nginx; /api is proxied to the API so the browser stays on one origin.
FROM nginx:1.27-alpine
COPY --from=build /app/dist /usr/share/nginx/html
COPY docker/nginx.conf.template /etc/nginx/templates/default.conf.template
COPY docker/40-runtime-config.sh /docker-entrypoint.d/40-runtime-config.sh
RUN chmod +x /docker-entrypoint.d/40-runtime-config.sh
# API_UPSTREAM: where /api goes (the API container on the shared "local" network by default).
# VITE_API_BASE_URL: leave empty to call /api on this origin; set it only if the API has its own public URL.
ENV API_UPSTREAM=http://bimasetu-api:8030 \
    VITE_API_BASE_URL= \
    NGINX_ENVSUBST_FILTER=^API_UPSTREAM$
EXPOSE 80
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 CMD wget -qO- http://127.0.0.1/ >/dev/null || exit 1
