# UPC Product Catalog · API

API NestJS 11 con Prisma 7 y PostgreSQL 16. Escucha en el puerto 3000.

La puesta en marcha, las variables de entorno, la carga inicial, los ejemplos de uso y las decisiones están en el [README de la raíz](../../README.md).

## Comandos (desde la raíz del repositorio)

| Comando | Qué hace |
|---|---|
| `pnpm dev:api` | API en modo desarrollo, en http://localhost:3000 |
| `pnpm db:migrate` | Aplica las migraciones (`prisma migrate deploy`) |
| `pnpm catalog:load` | Carga inicial del CSV y de los usuarios `admin` y `manager` |
| `pnpm --filter api test` | Pruebas unitarias y de integración. Necesitan PostgreSQL en marcha |
| `pnpm --filter api test:e2e` | Pruebas E2E del contrato HTTP con Supertest |
| `pnpm --filter api lint` | ESLint |
| `pnpm build:api` y `pnpm --filter api start:prod` | Compila la API y sirve la versión compilada |

## Estructura

| Ruta | Contenido |
|---|---|
| `src/modules/` | `auth`, `catalog-import`, `categories`, `health`, `products` y `subcategories`, cada uno con sus capas |
| `src/load.ts` | Entrada de línea de comandos de la carga inicial |
| `src/shared/` | Errores de dominio, roles, filtro global de errores y decoradores |
| `prisma/` | Esquema y migraciones |
| `test/` | Pruebas E2E, con PostgreSQL en un esquema temporal |
| `Dockerfile` | Imagen del servicio opcional `api` de `docker-compose.yml` (perfil `app`) |

La arquitectura está en [`docs/ARCHITECTURE.md`](../../docs/ARCHITECTURE.md) y las decisiones, en [`docs/decisions/`](../../docs/decisions/README.md).
