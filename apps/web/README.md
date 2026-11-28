# UPC Product Catalog · Front

Next.js 16 (App Router) y React 19. Consume la API de `apps/api`.

## Configuración

El Front lee `apps/web/.env`, que se versiona con valores de demostración. Para cambiar un valor solo en tu equipo, copia `.env.example` a `.env.local`, que no se versiona y tiene prioridad sobre `.env`:

| Variable | Uso |
|---|---|
| `NEXT_PUBLIC_API_URL` | URL base de la API, por defecto `http://localhost:3000`. |
| `NEXT_PUBLIC_JWT_SECRET` | Secreto que el Front envía en `X-Jwt-Secret` en cada petición; la API firma y valida el JWT con él (enunciado §7, ADR-0006). |

Next.js incrusta las variables `NEXT_PUBLIC_*` al compilar: tras cambiarlas, reinicia `pnpm dev:web` o vuelve a compilar.

## Comandos (desde la raíz)

- `pnpm dev:web`: desarrollo en http://localhost:3001.
- `pnpm build:web`: compilación de producción; `pnpm --filter web start` la sirve en el puerto 3001.
- `pnpm --filter web lint`.

## Pruebas E2E (Playwright)

La suite de `e2e/` prueba el Front contra la API y PostgreSQL reales.

Requisitos:

- PostgreSQL en marcha (`docker compose up -d`), con las migraciones aplicadas y la carga inicial hecha (`pnpm db:migrate` y `pnpm catalog:load`).
- El navegador de Playwright instalado una sola vez: `pnpm --filter web exec playwright install chromium`.

Comandos:

- `pnpm test:e2e` (desde la raíz): ejecuta la suite. Si la API (3000) y el Front (3001) ya están levantados, los reutiliza; si no, los inicia, compilando antes el Front. La prueba del error 500 (HU-02 #10) deja en el log de la API una traza esperada.
- `pnpm --filter web test:e2e:snapshots`: crea o actualiza las capturas de referencia de `e2e/__screenshots__`. Dependen de las fuentes del sistema, así que hay una por plataforma: en un sistema nuevo, genéralas, revísalas y después versiónalas.
- `pnpm --filter web typecheck`: TypeScript sin emitir archivos.

Datos:

- Las pruebas solo crean productos con los UPC reservados `000000999901` a `000000999904` y la marca `[E2E]`, y los borran al terminar.
- Al empezar y al terminar comparan una huella de productos, categorías y subcategorías: si los datos originales cambian, la ejecución falla.
- Las credenciales salen de `SEED_*` en `apps/api/.env` (o de `E2E_ADMIN_*` y `E2E_MANAGER_*`). La URL de la API y el secreto salen de `apps/web/.env` (o de `apps/web/.env.local`, si existe, que tiene prioridad).

## Decisiones

- Todas las peticiones pasan por `src/lib/api.ts`: añade `X-Jwt-Secret`, envía el token en `Authorization: Bearer` en los GET y en el campo `token` del body al crear, editar y eliminar (HU-02 #9), y normaliza los errores de la API.
- La sesión (token, rol y usuario) vive en `localStorage` (HU-03). El rol solo decide qué acciones se muestran; los permisos los aplica la API (HU-04).
- Editar usa `PATCH` si solo cambia la descripción y `PUT` si cambia el UPC, la categoría o la subcategoría.
- El formulario envía la auditoría que muestra (HU-02 #7); la API registra la suya (ADR-0006 #8).
- Un 401 en una vista privada cierra la sesión y vuelve al login.
