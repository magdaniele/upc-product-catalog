# API NestJS en un contenedor, para el servicio opcional `api` de docker-compose.yml (HU-E2).
# El contexto de construcción es la raíz del repositorio:
#   docker compose --profile app up -d --build

FROM node:22-alpine AS build
# Prisma necesita OpenSSL en Alpine para su motor de migraciones.
RUN apk add --no-cache openssl
RUN corepack enable && corepack prepare pnpm@10.28.0 --activate
WORKDIR /repo

# Primero los manifiestos, para reutilizar la caché de dependencias entre construcciones.
# El lockfile describe todo el monorepo, así que también hace falta el package.json del Front.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json
# El postinstall de la API ejecuta `prisma generate`: necesita el esquema y la configuración.
COPY apps/api/prisma apps/api/prisma
COPY apps/api/prisma7.config.ts apps/api/prisma7.config.ts
RUN pnpm install --frozen-lockfile --filter api

COPY apps/api apps/api
RUN pnpm --filter api build

FROM node:22-alpine
RUN apk add --no-cache openssl
WORKDIR /repo
COPY --from=build /repo /repo
WORKDIR /repo/apps/api
ENV NODE_ENV=production
EXPOSE 3000
# Aplica las migraciones pendientes (no borra datos) y arranca la API.
# Las variables llegan de docker-compose.yml: la imagen no lleva ningún .env.
CMD ["sh", "-c", "node_modules/.bin/prisma migrate deploy && node dist/main.js"]
