# UPC Product Catalog · Front

Next.js 16 (App Router) y React 19. Consume la API de `apps/api`.

## Configuración

Copia `.env.example` a `.env.local`:

| Variable | Uso |
|---|---|
| `NEXT_PUBLIC_API_URL` | URL base de la API, por defecto `http://localhost:3000`. |
| `NEXT_PUBLIC_JWT_SECRET` | Secreto que el Front envía en `X-Jwt-Secret` en cada petición; la API firma y valida el JWT con él (enunciado §7, ADR-0006). |

Next.js incrusta las variables `NEXT_PUBLIC_*` al compilar: tras cambiarlas, reinicia `pnpm dev:web` o vuelve a compilar.

## Comandos (desde la raíz)

- `pnpm dev:web`: desarrollo en http://localhost:3001.
- `pnpm build:web`: compilación de producción; `pnpm --filter web start` la sirve en el puerto 3001.
- `pnpm --filter web lint`.

## Decisiones

- Todas las peticiones pasan por `src/lib/api.ts`: añade `X-Jwt-Secret`, envía el token en `Authorization: Bearer` en los GET y en el campo `token` del body al crear, editar y eliminar (HU-02 #9), y normaliza los errores de la API.
- La sesión (token, rol y usuario) vive en `localStorage` (HU-03). El rol solo decide qué acciones se muestran; los permisos los aplica la API (HU-04).
- Editar usa `PATCH` si solo cambia la descripción y `PUT` si cambia el UPC, la categoría o la subcategoría.
- El formulario envía la auditoría que muestra (HU-02 #7); la API registra la suya (ADR-0006 #8).
- Un 401 en una vista privada cierra la sesión y vuelve al login.
