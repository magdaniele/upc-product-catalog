# ADR-0003: Persistencia con Prisma ORM 7.10.1

**Estado:** Aceptada. Implementada y validada en Windows el 2026-11-27: la API conecta con PostgreSQL 16 al arrancar y cierra la conexión con Ctrl+C.
**Fecha:** 2026-11-27
**Decisores:** responsable técnico del proyecto

## Contexto

- El enunciado deja libre la elección del ORM y recomienda TypeScript. PostgreSQL 16 llega con el `docker-compose.yml` entregado.
- La API usa NestJS 11 compilado a CommonJS, Jest 30, Node 22.23.4 y pnpm 10.
- En npm, `prisma@latest` apunta a 8.0.0‑rc.36 (una versión candidata), mientras que `@prisma/client@latest` apunta a 7.10.1.
- Prisma 7 se distribuye pensando primero en ESM, exige un driver adapter y ya no lee `.env` por sí mismo.

## Decisión

1. **Prisma ORM 7.10.1**, con versión exacta y alineada en `prisma`, `@prisma/client` y `@prisma/adapter-pg`.
2. **Generador `prisma-client`:**
   - Salida en `src/generated/prisma`.
   - `moduleFormat = "cjs"`.
   - `importFileExtension = ""` (imports sin extensión, que funcionan con tsc, Node y Jest).
3. **CLI configurado en `apps/api/prisma7.config.ts`**, que es el nombre que la 7.10 busca primero.
   - Carga las variables con `dotenv`.
   - Usa `datasource.url = process.env.DATABASE_URL` y no `env()`, para que `prisma generate` no falle si la variable no existe.
4. **Conexión con `@prisma/adapter-pg`** y `connectionTimeoutMillis: 5000`. Sin ese límite, `pg` puede esperar indefinidamente.
5. **`PrismaModule` en `src/prisma/`**, no global, exporta `PrismaService`, que extiende `PrismaClient`:
   - `onModuleInit` ejecuta `$connect()` y después `SELECT 1`. Con adapters, `$connect()` no abre ninguna conexión: la consulta es la que hace fallar el arranque si la base no responde.
   - `onModuleDestroy` ejecuta `$disconnect()`.
   - `main.ts` activa `enableShutdownHooks()`.
6. **El cliente generado no se versiona:** `postinstall: prisma generate` lo regenera.
7. **Las migraciones se gestionarán con `prisma migrate`** en `apps/api/prisma/migrations`. Hoy hay tres (ver la acción 2).

Las reglas sobre quién puede usar el cliente (solo `src/prisma` y las carpetas `infrastructure/`) están en ADR-0002.

## Opciones consideradas

### Opción A: Prisma 7.10.1 (elegida)

| Dimensión | Evaluación |
|---|---|
| Complejidad | Media: generador nuevo y adapter obligatorio |
| Costo | Bajo: ya está integrado y validado |
| Escalabilidad | Adecuada para el alcance |
| Familiaridad | Alta |

**A favor:**
- Es la última versión estable.
- El cliente no usa un motor nativo de consultas (usa Wasm y el driver `pg`).
- Ofrece tipos generados.

**En contra:**
- Es ESM-first; se resuelve con `moduleFormat = "cjs"`.
- El CLI incluye `effect` 3.20.0, afectado por GHSA-7589-6fvf-x4pw. El riesgo se acepta porque:
  - solo afecta a la herramienta de desarrollo y el runtime no lo incluye;
  - la condición de explotación no se da, porque `@prisma/config` no usa `Schema.TemplateLiteral`.

### Opción B: Prisma 8 (versión candidata)

| Dimensión | Evaluación |
|---|---|
| Complejidad | Alta: cambia el modelo (no hay clase `PrismaClient` ni la misma configuración) |
| Costo | Alto: no es estable y hay poca documentación |
| Escalabilidad | — |
| Familiaridad | Baja |

**En contra:** no es estable, exige Node ≥ 22.18 y no tiene equivalentes 8.x de `@prisma/client` ni de `@prisma/adapter-pg`.

### Opción C: Prisma 6.19.3

| Dimensión | Evaluación |
|---|---|
| Complejidad | Baja: generador clásico |
| Costo | Medio: es la línea anterior (última publicación en abril de 2026) |
| Escalabilidad | Adecuada |
| Familiaridad | Alta |

**En contra:** usa un motor de consultas nativo en Rust y depende de scripts de instalación, lo que da más fricción con pnpm 10. Habría que migrar después.

### Opción D: TypeORM

| Dimensión | Evaluación |
|---|---|
| Complejidad | Media |
| Costo | Medio: habría que rehacer la integración |
| Escalabilidad | Adecuada |
| Familiaridad | Alta en NestJS |

**En contra:** el stack del proyecto ya fijó Prisma, y TypeORM no aporta ventajas para este alcance.

## Análisis de trade-offs

Prisma 7.10.1 es la única opción estable y actual que, con la configuración anterior, convive con CommonJS y Jest en Node 22. El coste de su configuración no habitual (generador, adapter y archivo de config) ya está pagado y documentado.

## Consecuencias

- **Más fácil:**
  - Los tipos se generan a partir del esquema.
  - La API falla rápido si la base de datos no responde.
  - El cierre de conexiones es ordenado.
- **Más difícil:**
  - El CLI necesita el `schema-engine`. Se descarga al instalar si `@prisma/engines` tiene permiso de build; si no, en el primer uso y con conexión a internet. Hoy `onlyBuiltDependencies` solo incluye `prisma`.
  - No se puede usar `npx prisma` ni `pnpm dlx prisma`, porque instalarían Prisma 8. Hay que usar el binario local: `pnpm --filter api exec prisma ...`.
- **A revisar:**
  - Actualizar a la siguiente 7.x estable cuyo `@prisma/config` dependa de `effect` ≥ 3.22.1.
  - Valorar añadir `@prisma/engines` a `onlyBuiltDependencies`.

## Acciones

1. [x] Integrar y validar Prisma en Windows.
2. [x] Crear los modelos y la primera migración (tarea de modelo de datos). Hay tres migraciones: `create_catalog_model`, `create_catalog_quarantine` y `create_users`.
3. [ ] Revisar `npm view @prisma/config dependencies.effect` antes de cada actualización.
