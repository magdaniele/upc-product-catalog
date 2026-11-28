# Arquitectura del backend (`apps/api`)

> **Estado:** Implementada. Se aprobó en la revisión del 2026-11-27 y las ADR 0001 a 0007 están aceptadas. Las diferencias con lo previsto se indican en cada sección.
> **Fecha:** 2026-11-27 (incluye la revisión y la actualización tras la implementación).
> Las decisiones se registran como ADR en [`docs/decisions/`](decisions/README.md).

## 1. Contexto

API REST de la prueba técnica *Catálogo de Productos UPC*. Carga `data/productos.csv` en PostgreSQL, expone el CRUD de productos y las consultas de categorías y subcategorías que usan los formularios, y autentica con JWT y dos roles (`admin`, `manager`).

| Aspecto | Valor |
|---|---|
| Runtime | Node.js 22 LTS (`.nvmrc`: 22.23.4) |
| Framework | NestJS 11, compilado a CommonJS |
| Lenguaje | TypeScript 5.9 |
| Persistencia | Prisma ORM 7.10.1 (`prisma-client` + `@prisma/adapter-pg`) sobre PostgreSQL 16 en Docker Compose |
| Pruebas | Jest 30 + ts-jest |
| Monorepo | pnpm 10: `apps/api` (este documento) y `apps/web` (Next.js 16) |

**Alcance funcional** (según el enunciado):
- HU-01: carga inicial idempotente.
- HU-02: CRUD de productos.
- HU-03: autenticación JWT.
- HU-04: consulta de productos para el rol manager.
- Extras: HU-E1 (pruebas con Jest), HU-E2 (`/health`) y HU-E3 (solo Front).

**Fuera de alcance:** CRUD de categorías y subcategorías, y administración de usuarios y roles.

### Principios

1. **Proporcionalidad.** La estructura es la justa para seis módulos pequeños y un agregado principal (`Product`). Sin microservicios, CQRS, colas, eventos ni caché.
2. **Reglas de negocio fuera de HTTP y de Prisma**, para poder probarlas sin servidor ni base de datos.
3. **Un solo lugar por cada requisito controvertido del enunciado**: origen del secreto JWT, transporte del token, almacenamiento de contraseñas, detalle de los errores, borrado por GET y auditoría. Se cumplen como los pide el enunciado, salvo los ajustes aprobados en la revisión, y aplicar una mitigación autorizada no tocaría el dominio ([ADR-0006](decisions/0006-autenticacion-y-politicas-del-enunciado.md)).
4. **Seguro por defecto:** todo endpoint exige token, salvo los marcados explícitamente como públicos.
5. **Ubicación predecible** de cada responsabilidad, pensando en los cambios en vivo de la sesión de defensa.
6. **Respetar el contrato de la prueba.** Cualquier desviación del enunciado necesita autorización explícita y queda documentada en su ADR.

## 2. Estado actual

```text
apps/api/
├── prisma/                     # schema.prisma y 3 migraciones: catálogo, cuarentena y usuarios
├── prisma7.config.ts           # configuración del CLI de Prisma 7.10
├── Dockerfile                  # imagen del servicio opcional `api` de docker-compose.yml (HU-E2)
├── .env / .env.example         # .env con valores de demostración, versionado (§7.2)
├── src/
│   ├── main.ts                 # entrada HTTP: CORS, shutdown hooks y manejo de errores de arranque
│   ├── load.ts                 # entrada CLI de la carga inicial (ADR-0007)
│   ├── app.module.ts           # compone los módulos, el ValidationPipe y el filtro global
│   ├── app.controller.ts       # andamiaje del CLI ("Hello World"), con su spec (§5)
│   ├── app.service.ts
│   ├── prisma/                 # PrismaModule + PrismaService
│   ├── shared/                 # código transversal: domain/ y presentation/ (§7.1)
│   ├── modules/                # auth, catalog-import, categories, health, products y subcategories
│   └── generated/prisma/       # cliente generado (ignorado por git; se crea en postinstall)
└── test/                       # e2e con Supertest: app.e2e-spec.ts y health.e2e-spec.ts
```

- En la raíz están `docker-compose.yml` (PostgreSQL 16, Adminer opcional y la API opcional del perfil `app`), `data/productos.csv`, `docs/` (esta documentación), `ia/` (uso de IA) y `apps/web` (Front Next.js 16, con su suite E2E de Playwright).
- Están implementadas las historias obligatorias (HU-01 a HU-04) y los extras HU-E1, HU-E2 y HU-E3. El servicio `api` de Docker Compose, que usa `/health` como healthcheck, lo verificó el candidato con Docker en Windows (§13.1).
- Diferencias con lo previsto: no existe `src/config/` (§7.2), el andamiaje `AppController` sigue en su sitio (§5) y las reglas de ESLint por capa de ADR-0002 no se añadieron (§4.3).

## 3. Estilo: monolito modular

Es una sola aplicación NestJS desplegable. El código se divide en **módulos por capacidad de negocio**; cada uno tiene sus capas internas y una API pública mínima, que son los providers que exporta. Justificación y alternativas: [ADR-0001](decisions/0001-monolito-modular.md).

## 4. Capas dentro de cada módulo: hexagonal ligera

### 4.1 Evaluación

| Opción | Resumen | Veredicto |
|---|---|---|
| A. Módulos planos del CLI (un controller y un service que usa Prisma) | Mínimo código | Descartada: mezcla las reglas con Prisma y HTTP, y dispersa los requisitos controvertidos |
| B. Clean Architecture completa (un caso de uso por clase, puertos y mappers en todas las fronteras de todos los módulos) | Máximo aislamiento | Descartada: más archivos que lógica en los módulos de solo lectura |
| **C. Hexagonal ligera** | Cuatro capas donde hay reglas, se omiten donde no aportan y hay un servicio de aplicación por módulo | **Recomendada** |

Detalle en [ADR-0002](decisions/0002-capas-hexagonal-ligera.md).

### 4.2 Responsabilidades

| Capa | Responsabilidad | Contiene | No contiene |
|---|---|---|---|
| **Domain** | Reglas e invariantes del negocio | Entidades, value objects (p. ej. `Upc`), errores de dominio y puertos de persistencia (clases abstractas) | NestJS, Prisma, HTTP, validadores de DTO |
| **Application** | Casos de uso: orquesta el dominio y los puertos | Un servicio de aplicación por módulo, comandos y vistas (tipos) y puertos técnicos (firma JWT, verificación de contraseñas, lectura del CSV) | Prisma, `HttpException`, DTOs HTTP, `process.env` |
| **Infrastructure** | Adaptadores técnicos que implementan los puertos | Repositorios Prisma, mappers Prisma ↔ dominio, firma JWT, verificación de contraseñas, lector CSV | Controladores, reglas de negocio |
| **Presentation** | Entrada HTTP (la entrada CLI de la carga es `src/load.ts`, §5) | Controladores, DTOs de request y response con validación de forma, guards, mapeo a JSON | Acceso a Prisma, reglas de negocio |

El archivo `<módulo>.module.ts` es la **raíz de composición** del módulo: enlaza cada puerto con su adaptador, por ejemplo `{ provide: ProductRepository, useClass: PrismaProductRepository }`.

### 4.3 Reglas de dependencia

```mermaid
flowchart LR
  P[Presentation] --> A[Application]
  A --> D[Domain]
  I[Infrastructure] --> A
  I --> D
  P -. solo tipos .-> D
```

| Desde \ Hacia | Domain | Application | Infrastructure | Presentation | `shared/` | Prisma y cliente generado |
|---|---|---|---|---|---|---|
| Domain | ✔ | ✘ | ✘ | ✘ | solo `shared/domain` | ✘ |
| Application | ✔ | ✔ | ✘ | ✘ | ✔ | ✘ |
| Infrastructure | ✔ | ✔ (implementa puertos) | ✔ | ✘ | ✔ | ✔ |
| Presentation | solo tipos | ✔ | ✘ | ✔ | ✔ | ✘ |

- Application solo usa del framework los decoradores de inyección de `@nestjs/common` (`@Injectable`, `@Inject`).
- Solo `src/prisma/` y las carpetas `infrastructure/` importan el cliente generado (`src/generated/prisma`). Los controladores nunca devuelven modelos de Prisma.
- Si una capa no tiene contenido, se omite: no se crean capas, carpetas ni archivos vacíos (por ejemplo, `categories` no tiene `domain/`).
- Reforzar estas reglas con `no-restricted-imports` de ESLint sigue pendiente (acción 2 de ADR-0002). Se comprobaron a mano el 2026-11-27: ninguna capa importa lo que no le corresponde.

## 5. Estructura de carpetas

```text
apps/api/src/
├── main.ts                     # entrada HTTP
├── load.ts                     # entrada CLI de la carga: compone catalog-import y auth
├── app.module.ts               # solo compone módulos
├── config/                     # prevista para validar la configuración; no se creó (§7.2)
├── prisma/                     # (existente) PrismaModule + PrismaService
├── generated/prisma/           # (existente, ignorado) cliente de Prisma
├── shared/
│   ├── domain/                 # DomainError y subclases, Role, utilidades puras (fechas UTC)
│   └── presentation/           # filtro global de excepciones, @Public(), @Roles(), formato de fechas
└── modules/
    ├── products/
    │   ├── domain/             # Product, Upc, ProductRepository (puerto), errores
    │   ├── application/        # ProductsService (casos de uso)
    │   ├── infrastructure/     # PrismaProductRepository, product.mapper.ts
    │   ├── presentation/       # ProductsController, dto/
    │   └── products.module.ts
    ├── categories/             # application/ + infrastructure/ + presentation/
    ├── subcategories/          # application/ + infrastructure/ + presentation/
    ├── auth/                   # domain/ + application/ + infrastructure/ + presentation/
    ├── catalog-import/         # HU-01: domain/ + application/ + infrastructure/ (ADR-0007)
    └── health/                 # HU-E2: application/ + infrastructure/ + presentation/
```

**Convenciones:**
- Archivos en kebab-case con sufijo por tipo: `.controller.ts`, `.service.ts`, `.repository.ts`, `.mapper.ts`, `.dto.ts`, `.module.ts` y `.spec.ts`.
- Los adaptadores llevan como prefijo la tecnología (`prisma-product.repository.ts`).
- Los identificadores de código van en inglés; los mensajes al usuario y la documentación, en español.
- Cada carpeta se crea cuando recibe su primer archivo con contenido: no hay capas, carpetas ni archivos vacíos.

**Cambios estructurales previstos y su estado:**
1. Crear `src/shared/` y `src/modules/` a medida que tengan contenido. Hecho. `src/config/` no se creó.
2. Mantener `src/prisma/` donde está. Hecho.
3. Eliminar el andamiaje `AppController`/`AppService` (con su spec) cuando exista el módulo `health`. Pendiente: el módulo `health` ya existe, pero retirar el andamiaje eliminaría una prueba existente, así que queda para una decisión explícita.
4. Añadir `src/load.ts` al implementar la carga inicial. Hecho.

## 6. Módulos

| Módulo | Responsabilidad | Endpoints | Capas | Exporta | Depende de |
|---|---|---|---|---|---|
| `products` | Catálogo de productos (HU-02, HU-04) | `GET /products`, `GET /products/:id`, `POST /products`, `PUT`/`PATCH /products/:id`, `GET /products/:id/delete` y `DELETE /products/:id` como alternativa | D·A·I·P | `ProductsService` (incluye el caso de uso de la carga) y el value object `Upc` | `categories`, `subcategories` |
| `categories` | Consulta de categorías y su alta idempotente para la carga | `GET /categories` | A·I·P | `CategoriesService` | — |
| `subcategories` | Consulta de subcategorías de una categoría y su alta idempotente para la carga | `GET /categories/:categoryCode/subcategories` | A·I·P | `SubcategoriesService` | `categories` |
| `auth` | Login, JWT HS256 con el rol, guards globales y usuarios | `GET /auth/login` | D·A·I·P | Provisión de usuarios (la usa `src/load.ts`) | — |
| `catalog-import` | Carga inicial idempotente del CSV (HU-01) | — (la ejecuta `src/load.ts`) | D·A·I | `CatalogImportService` | `products`, `categories`, `subcategories` |
| `health` | Estado de la API y de la base de datos (HU-E2) | `GET /health` (público) | A·I·P | — | — |

D = Domain, A = Application, I = Infrastructure, P = Presentation.

- **products** concentra las reglas: campos obligatorios, UPC de 12 dígitos y único, subcategoría que pertenece a la categoría, 404 si el producto no existe, fechas en UTC y auditoría fijada por el servidor. Su caso de uso de carga aplica las mismas validaciones, pero toma la auditoría del CSV, que es la fuente oficial.
- **categories y subcategories** son datos de referencia sin invariantes propias, porque solo se crean en la carga. Por eso no tienen capa de dominio. Se mantienen separados porque cada uno tiene su endpoint y su consulta (ADR-0001 describe la alternativa de un único módulo `catalog`). Además de la consulta, cada uno expone un alta idempotente (`ensure`) que solo usa la carga; no hay endpoints de escritura.
- **auth** no tiene un módulo `users` aparte: los usuarios solo existen para autenticarse y la administración de usuarios está fuera del alcance.
- **catalog-import** procesa todas las filas: las clasifica con sus reglas de lectura del CSV y con el value object `Upc` de `products`, y registra las válidas mediante los casos de uso de aplicación de `categories`, `subcategories` y `products`. Así aplica las mismas reglas que la API y no escribe en tablas ajenas: solo es dueño de su tabla de cuarentena ([ADR-0007](decisions/0007-carga-inicial-idempotente.md)). No depende de `auth`, porque es un proceso CLI sin autenticación.
- **`src/load.ts`** es la entrada CLI. Ejecuta `catalog-import` y después la provisión de usuarios de `auth`, de modo que al terminar la carga existen `admin` y `manager` (HU-01 #6) sin que `catalog-import` dependa de `auth`.
- **health** responde 200 si PostgreSQL contesta a `SELECT 1` en menos de 2 s, y 503 si no. El servicio opcional `api` de Docker Compose (perfil `app`, `apps/api/Dockerfile`) lo usa como healthcheck; el candidato lo verificó con Docker en Windows (§13.1).

### 6.1 Dependencias entre módulos

```mermaid
flowchart LR
  load["src/load.ts (CLI)"] --> catalogImport[catalog-import]
  load --> auth
  catalogImport --> products
  catalogImport --> categories
  catalogImport --> subcategories
  products --> categories
  products --> subcategories
  subcategories --> categories
  prisma[("src/prisma")]
  products -.-> prisma
  categories -.-> prisma
  subcategories -.-> prisma
  auth -.-> prisma
  catalogImport -.-> prisma
  health -.-> prisma
```

El grafo es acíclico (sin `forwardRef`). Las flechas punteadas indican que la capa de infraestructura importa `PrismaModule`; en `catalog-import` es solo para su tabla de cuarentena.

## 7. Elementos compartidos, configuración y persistencia

### 7.1 `shared/`

Aquí solo va código transversal que usen dos o más módulos y que no contenga reglas de ninguno en concreto. `shared/` no depende de ningún módulo.
- `shared/domain`: jerarquía `DomainError` (`NotFoundError`, `ConflictError`, `BusinessRuleError`, `InvalidCredentialsError`), enumeración `Role` y utilidades puras, como validar y normalizar fechas UTC.
- `shared/presentation`: filtro global de excepciones ([ADR-0005](decisions/0005-errores-de-dominio-y-filtro-global.md)), decoradores `@Public()` y `@Roles()`, y formato de fechas de salida.

### 7.2 Configuración (`config/`)

- `ConfigModule` global. La función `validate` prevista, que haría fallar el arranque si falta una variable obligatoria, no se implementó. Aun así, `PrismaService` no arranca sin `DATABASE_URL` y `src/load.ts` comprueba las variables `SEED_*` antes de escribir.
- Leen `ConfigService` las entradas (`main.ts` y `src/load.ts`), la infraestructura y el filtro global de errores. Domain y application reciben los valores ya resueltos por inyección.
- Cada app tiene su propio `.env` (`apps/api/.env` y `apps/web/.env*`). El `.env` de la raíz, si existe, solo lo usa Docker Compose.

| Variable | Estado | Uso |
|---|---|---|
| `DATABASE_URL` | Existe | Conexión de Prisma (runtime y CLI) |
| `PORT` | Existe (opcional, 3000) | Puerto HTTP |
| `JWT_EXPIRES_IN` | Existe (opcional) | Vacía = sin expiración, como pide el enunciado |
| `CORS_ORIGIN` | Existe (opcional) | Orígenes permitidos: `*` por defecto, como pide el enunciado |
| `CATALOG_CSV_PATH` | Existe (opcional) | Ruta del CSV de la carga |
| `EXPOSE_ERROR_DETAILS` | Existe | Incluir el detalle técnico en los errores (ADR-0005) |
| `SEED_ADMIN_USERNAME`, `SEED_ADMIN_PASSWORD`, `SEED_MANAGER_USERNAME` y `SEED_MANAGER_PASSWORD` | Existen (solo la carga) | Credenciales iniciales de `admin` y `manager`, que provisiona `src/load.ts` sin ponerlas en el código (ADR-0006 y ADR-0007) |

- **El secreto JWT no es una variable de la API.** Llega en cada request en `X-Jwt-Secret` y lo define el Front (ADR-0006). El `.env.example` del paquete sugiere `JWT_SECRET` y `JWT_EXPIRES_IN=1h` para la API, pero prevalece el enunciado (§7).
- **`.env` y Git.** Se versionan tres `.env` con valores de demostración desechables, como exige la prueba: el de la raíz (Docker Compose), `apps/api/.env` y `apps/web/.env`. Los `.env.local` y cualquier otro `.env.*` siguen ignorados.

### 7.3 Persistencia con Prisma

- `src/prisma/` (existente) es la infraestructura compartida. `PrismaModule`, que no es global, exporta `PrismaService`. Cada módulo lo importa en su raíz de composición y solo lo usa desde `infrastructure/`.
- Hay un repositorio por agregado o consulta, dentro del módulo dueño de la tabla. Los mappers Prisma ↔ dominio viven en el mismo `infrastructure/`.
- El esquema es único (`apps/api/prisma/schema.prisma`). Las migraciones van en `apps/api/prisma/migrations`: se crean con `pnpm --filter api run db:migrate:dev` y se aplican con `pnpm db:migrate` (`prisma migrate deploy`). Las restricciones CHECK, que Prisma no modela, se escriben a mano en el SQL de la migración.
- Los repositorios traducen los errores de Prisma (por ejemplo, `P2002` de unicidad) a errores de dominio.
- Las transacciones se hacen con `$transaction` dentro de infraestructura y nunca cruzan módulos. La carga inicial no necesita una transacción global: valida cada fila antes de escribir y sus escrituras son idempotentes (ADR-0007).
- El cliente generado va en `src/generated/prisma`, no se versiona y lo regenera `postinstall: prisma generate`. Configuración completa en ADR-0003.

### 7.4 Dependencias añadidas

Todas están instaladas, con versión exacta, desde la tarea que implementó su ADR.

| Paquete | Versión exacta | Para qué | Nota |
|---|---|---|---|
| `class-validator` | 0.15.1 | Validación de DTOs (ADR-0004) | CommonJS; sin advisories conocidos |
| `class-transformer` | 0.5.1 | Transformación en `ValidationPipe` | CommonJS; estable, sin publicaciones desde 2022 |
| `@nestjs/jwt` | 11.0.2 | Firma y verificación HS256 (ADR-0006) | Hay que fijar la 11.x: la 12.x es solo ESM |
| `csv-parse` | 7.0.3 | Parser RFC 4180 para la carga (ADR-0007) | Ofrece `require` para `csv-parse/sync` |

Regla general: no instalar paquetes `@nestjs/*` de la línea 12. Son solo ESM y Jest no puede cargarlos en Node 22; ya pasó con `@nestjs/config`.

### 7.5 Modelo de datos

Aprobado en la revisión del 2026-11-27 e implementado. `categories`, `subcategories` y `products` están en la migración `20261127233441_create_catalog_model`, y la cuarentena (`catalog_quarantine`), en `20261127235435_create_catalog_quarantine`. `users`, en `20261128001302_create_users`.

| Tabla (módulo dueño) | Columnas principales | Restricciones |
|---|---|---|
| `categories` (`categories`) | `code` (y `name` opcional; el CSV no trae nombres) | PK `code`; `CHECK` de código no vacío |
| `subcategories` (`subcategories`) | `code`, `category_code` | PK `code` (`CHECK` de código no vacío); FK `category_code` → `categories`; `UNIQUE (category_code, code)` como destino de la FK compuesta |
| `products` (`products`) | `id`, `source_id`, `upc_code`, `upc_description`, `category_code`, `subcategory_code`, `date_added`, `updated_date`, `added_by`, `modified_by` | PK `id` UUID; `upc_code` `VARCHAR(12)` con `UNIQUE` y `CHECK` de 12 dígitos; FK compuesta `(category_code, subcategory_code)` → `subcategories (category_code, code)` |
| `users` (`auth`) | `id`, `username`, `password`, `role` | PK `id` UUID; `UNIQUE (username)`; `role` admite `admin` o `manager`; `password` legible, como exige el enunciado (ADR-0006) |
| Cuarentena de la carga (`catalog-import`) | Número de línea, fila original sin modificar y motivos | Se reemplaza en cada ejecución |

- **UPC como `VARCHAR(12)`, no numérico.** El diccionario de datos del enunciado lo define como «texto numérico (12 dígitos)», y el CSV tiene un UPC con cero inicial (Id 102, `010433218194`) que un tipo numérico perdería. Por eso se aparta de la nota técnica de HU-01, que sugiere un campo numérico; el `CHECK` mantiene el formato de 12 dígitos.
- **ID interno UUID**, generado por el sistema y usado en `/products/:id`. El `Id` del CSV se conserva en `source_id` como referencia no única, porque el CSV repite los Id 2 y 50. Los productos creados desde la API no tienen `source_id`.
- **FK compuesta.** La base de datos garantiza que la subcategoría de un producto pertenece a su categoría. Como el código de subcategoría es único, cada subcategoría pertenece a una sola categoría.
- **Dígito verificador del UPC.** No se valida ni se rechaza, porque el enunciado solo exige 12 dígitos y unicidad.
- Las fechas se guardan como `timestamptz` (UTC). `upc_description` admite vacío porque no es obligatoria.
- Los nombres definitivos de tablas y columnas se fijan en la migración, con `@map`/`@@map` de Prisma si conviene.

## 8. Comunicación entre módulos

- Las llamadas son **síncronas y en proceso**, mediante la inyección de dependencias de Nest. Un módulo importa a otro (`imports: [CategoriesModule]`) e inyecta lo que ese módulo **exporta**, que son sus servicios de aplicación.
- Está prohibido importar la infraestructura, los DTOs HTTP o el cliente Prisma de otro módulo, y consultar tablas de otro módulo desde un repositorio. No hay excepciones: la carga inicial también pasa por los servicios de aplicación de cada módulo (ADR-0007).
- Sí se pueden importar tipos y value objects puros del dominio de otro módulo, porque no tienen efectos: `catalog-import` usa `Upc` de `products` para clasificar las filas.
- No hay eventos, bus de mensajes ni CQRS: no existen procesos asíncronos ni necesidades de escalado que los justifiquen.

Flujo de ejemplo, `POST /products`:

```mermaid
sequenceDiagram
  participant C as Cliente
  participant G as Guards de auth
  participant V as ValidationPipe
  participant PC as ProductsController
  participant PS as ProductsService
  participant L as CategoriesService y SubcategoriesService
  participant R as PrismaProductRepository
  C->>G: POST /products con token y X-Jwt-Secret
  G->>G: token válido y rol admin (401 / 403)
  G->>V: cuerpo del request
  V->>PC: ProductDto válido (400 si no)
  PC->>PS: create(comando, usuario del token)
  PS->>L: existe la categoría y la subcategoría le pertenece (400)
  PS->>R: UPC ya registrado (409)
  PS->>PS: fija la auditoría (usuario del token y hora del servidor)
  PS->>R: save(producto)
  R-->>PS: Product
  PS-->>PC: vista del producto
  PC-->>C: 201 con JSON y fechas UTC ISO 8601
```

## 9. Validaciones

Las validaciones se hacen en tres niveles y cada regla vive en uno solo ([ADR-0004](decisions/0004-validacion-en-tres-niveles.md)).

| Nivel | Qué valida | Dónde | Respuesta |
|---|---|---|---|
| 1. Forma | Tipos, obligatorios (`upcCode`, `categoryCode`, `subCategoryCode`), formato del UPC (12 dígitos) y longitudes | DTOs + `ValidationPipe` global (presentation) | 400 indicando el campo |
| 2. Negocio | UPC único, subcategoría perteneciente a la categoría, existencia del producto | `ProductsService` + value objects (application y domain) | 409 / 400 / 404 |
| 3. Integridad | PK, `UNIQUE` del UPC, FK compuesta subcategoría–categoría, `NOT NULL` y `CHECK` | Migraciones de Prisma (base de datos) | El repositorio lo traduce a 409 / 400 |

- La validación del Front, que también exige el enunciado, es para la experiencia de usuario. La autoridad es la API.
- `ValidationPipe` usa `whitelist: true` y `transform: true`, sin `forbidNonWhitelisted`. El campo `token` del cuerpo lo lee el guard antes del pipe; ese campo y los de auditoría que envíe el Front se descartan sin error.
- La carga del CSV clasifica las filas con el value object `Upc` y registra cada producto con el caso de uso de `ProductsService`, así que aplica exactamente las reglas de los niveles 2 y 3.
- No se valida el dígito verificador del UPC, porque el enunciado no lo exige (§7.5).

## 10. Errores

- Domain y application lanzan `DomainError` sin saber nada de HTTP. Un filtro global en `shared/presentation` los traduce a 400, 401, 404 o 409. Las `HttpException` de Nest (validación y guards) pasan sin cambios, y cualquier otro error se convierte en 500.
- El formato de respuesta es único: `{ statusCode, error, message, path, timestamp }`. El campo `detail`, con el mensaje técnico completo, se añade a los 500 solo si `EXPOSE_ERROR_DETAILS=true` (ADR-0005, opción B). El `.env` versionado de la API lo activa para la evaluación.
- Los logs nunca incluyen contraseñas, tokens, el secreto ni la URL de conexión.

## 11. Seguridad (resumen de ADR-0006)

- `JwtAuthGuard` y `RolesGuard` se registran globalmente (`APP_GUARD`). `@Public()` marca las excepciones: `/auth/login` y `/health`.
- `@Roles(Role.Admin)` protege crear, editar y eliminar. El manager recibe 403 desde la API, no solo desde el Front.
- **Se respeta el contrato del enunciado:**
  - El login es por GET.
  - El JWT HS256 se firma y se valida con el secreto recibido en `X-Jwt-Secret`.
  - El token no expira.
  - Las contraseñas se guardan legibles.

  Los riesgos y sus mitigaciones, que no se aplican sin autorización, están en ADR-0006.
- **Ajustes aprobados en la revisión:**
  - La auditoría la fija el servidor. Es la única desviación del enunciado (HU-02 #7).
  - El token se acepta en el campo `token` del body o en `Authorization: Bearer`, en cualquier endpoint protegido. Es compatible con el contrato y resuelve el borrado desde un enlace, que no puede llevar body.
  - Además de `GET /products/:id/delete` se admite `DELETE /products/:id`.
- Hay un único componente de `auth` para cada política: la extracción del token, el origen del secreto y la verificación de contraseñas.

## 12. Convenciones de la API

- Rutas y verbos exactamente como en el enunciado, porque son el contrato con el evaluador. Además se admite `DELETE /products/:id` como alternativa al borrado por GET, y `GET /health` (HU-E2) es público.
- El `:id` de un producto es su UUID interno. El `Id` del CSV no se usa en las rutas.
- `dateAdded`, `updatedDate`, `addedBy` y `modifiedBy` los fija el servidor. Si el Front los envía, se descartan, y la respuesta devuelve los valores registrados.
- JSON en camelCase: `upcDescription`, `upcCode`, `categoryCode`, `subCategoryCode`, `dateAdded`, `updatedDate`, `addedBy` y `modifiedBy`.
- Fechas en UTC con formato `YYYY-MM-DDTHH:mm:ssZ`, sin milisegundos, en las respuestas y en el CSV. La API no recibe fechas, porque la auditoría la fija el servidor. En la base de datos se guardan como `timestamptz`.
- Códigos: 200/201 éxito, 400 validación, 401 sin token o token inválido, 403 rol insuficiente, 404 no existe, 409 UPC duplicado y 500 error inesperado.

## 13. Estrategia de pruebas

| Tipo | Qué cubre | Cómo |
|---|---|---|
| Unitarias de dominio | `Upc` e invariantes de `Product` | Jest, sin Nest ni base de datos |
| Unitarias de aplicación | Reglas de `ProductsService` y login | Jest con dobles en memoria de los puertos |
| Guards | 401 sin token, sin `X-Jwt-Secret` o con un token firmado con otro secreto; token en body o Bearer; 403 del manager en escrituras | Supertest en `test/app.e2e-spec.ts`. `TokenExtractor` y `JwtSecretPolicy` tienen además pruebas unitarias |
| Carga | Clasificación de las filas anómalas del CSV e idempotencia (dos ejecuciones, mismo estado) | Jest: la clasificación sin base de datos y la idempotencia contra PostgreSQL |
| Modelo de datos | Migraciones, tipos, restricciones y relaciones (`src/prisma/catalog-schema.spec.ts`) | Jest contra PostgreSQL, en un esquema temporal que se elimina al terminar |
| Salud | `HealthService` y el indicador de PostgreSQL: arriba, conexión rechazada y tiempo agotado | Jest con dobles, sin base de datos |
| e2e | Contrato HTTP de punta a punta, incluido `/health` con la base de datos disponible e inalcanzable | Supertest contra la app, con PostgreSQL en un esquema temporal que se elimina al terminar (`test/support/isolated-database.ts`) |

Con esto se cubren los mínimos de HU-E1: campos obligatorios, UPC único, login y permisos por rol. El Front tiene además su propia suite E2E con Playwright (`apps/web/e2e`).

Jest compila con `module: commonjs` (opción `tsconfig` de ts-jest) para que los `import()` dinámicos del cliente de Prisma 7 funcionen sin `--experimental-vm-modules`.

### 13.1 Verificación de la entrega

| Quién y dónde | Qué se verificó |
|---|---|
| El candidato, en Windows | Docker Compose con el perfil `app`: los contenedores de PostgreSQL (`prueba-upc-db`) y de la API (`prueba-upc-api`) en estado `healthy`, y `GET /health` con `status: ok`, `api: up` y `database: up`, que confirma la conexión de la API con PostgreSQL. También la suite Playwright completa, incluidas las comparaciones `@visual`, cuyas referencias son de Windows |
| La auditoría, en un clon limpio de Linux con los archivos que se publican y PostgreSQL 16 sin Docker | `pnpm install --frozen-lockfile`; las tres migraciones sobre una base vacía; la carga dos veces (120 filas = 109 productos + 11 en cuarentena, sin cambios en la segunda); lint, typecheck y build de la API y del Front; pruebas unitarias y E2E de la API; la suite Playwright sin las pruebas `@visual` |
| No lo ejecutó la auditoría | Docker Compose (ni la imagen ni los contenedores), `pnpm db:migrate` con el CLI de Prisma y las pruebas `@visual`. En su entorno no se podía descargar el motor de migraciones de Prisma, así que aplicó las tres migraciones con `psql` |

## 14. Lo que no se introduce

Microservicios, CQRS o event sourcing, bus de eventos o colas, Redis o caché, repositorios genéricos, librerías adicionales de inyección o de mapeo, y multi-tenant.

## 15. Decisiones tras la revisión del 2026-11-27

| # | Decisión | Estado | ADR |
|---|---|---|---|
| 1 | Monolito modular con los seis módulos de la sección 6 | Aceptada (implementada) | [0001](decisions/0001-monolito-modular.md) |
| 2 | `categories` y `subcategories` como módulos separados | Aceptada (implementada) | [0001](decisions/0001-monolito-modular.md) |
| 3 | Hexagonal ligera, sin capas ni archivos vacíos, con refuerzo de ESLint | Aceptada (implementada; el refuerzo de ESLint sigue pendiente) | [0002](decisions/0002-capas-hexagonal-ligera.md) |
| 4 | Persistencia con Prisma 7.10.1 | Aceptada (implementada) | [0003](decisions/0003-persistencia-prisma-7.md) |
| 5 | Validación en tres niveles, sin rechazo por dígito verificador | Aceptada (implementada) | [0004](decisions/0004-validacion-en-tres-niveles.md) |
| 6 | Errores de dominio y filtro global | Aceptada (implementada; opción B para el campo `detail`) | [0005](decisions/0005-errores-de-dominio-y-filtro-global.md) |
| 7 | Contrato literal de autenticación, con auditoría fijada por el servidor, token en body o Bearer y `DELETE` como alternativa | Aceptada (implementada) | [0006](decisions/0006-autenticacion-y-politicas-del-enunciado.md) |
| 8 | Carga por CLI con casos de uso de aplicación, todas las filas procesadas, cuarentena, primera fila válida por UPC e idempotencia | Aceptada (implementada) | [0007](decisions/0007-carga-inicial-idempotente.md) |
| 9 | Modelo de datos de la sección 7.5 | Implementado | — |
| 10 | Dependencias de la sección 7.4 | Instaladas | — |
| 11 | `.env` ignorado por Git durante el desarrollo | Sustituida: desde la auditoría final se versionan tres `.env` de demostración (§7.2) | — |

Todas las ADR están aceptadas.

**Resueltos tras la implementación:** los `.env` de demostración se versionan (§7.2) y el campo `detail` sigue la opción B de ADR-0005, activada en el `.env` de la API.

**Pendientes de una decisión explícita:**
- Cualquier mitigación de ADR-0006 que cambie el contrato: secreto del servidor, hash de contraseñas, login por POST, expiración o mensaje de login genérico.
- Retirar el andamiaje `AppController`/`AppService` y su prueba (§5).
- Las reglas de ESLint por capa (acción 2 de ADR-0002) y la validación de configuración (§7.2).
