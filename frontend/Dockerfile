FROM node:22-alpine AS build
WORKDIR /src
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build
FROM caddy:2.10.2-alpine
COPY --from=build /src/dist /srv
COPY ops/Caddyfile /etc/caddy/Caddyfile
