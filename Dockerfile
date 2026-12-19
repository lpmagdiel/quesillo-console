# Quesillo Console: build the game with pnpm, then serve the static files with nginx. A tiny Node
# server in the same container counts visits for the admin dashboard (/admin, server/).

FROM node:22-alpine AS build
WORKDIR /app
RUN npm install -g pnpm@9
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .
RUN pnpm build

# The free DB-IP country database (CC BY 4.0, https://db-ip.com), the latest one on each build,
# so the dashboard can tell visitors' countries without sending their IP anywhere.
FROM node:22-alpine AS geo
WORKDIR /geo
RUN npm pack @ip-location-db/dbip-country-mmdb --silent && tar xzf *.tgz && mv package/dbip-country.mmdb package/DBIP-LICENSE . && rm -rf package *.tgz

FROM nginx:1.27-alpine
RUN apk add --no-cache nodejs
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
COPY server/estadisticas.mjs server/mmdb.mjs server/admin.html /opt/estadisticas/
COPY --from=geo /geo /opt/estadisticas/geo
COPY docker/estadisticas.sh /docker-entrypoint.d/90-estadisticas.sh
EXPOSE 80
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://127.0.0.1/ >/dev/null || exit 1
