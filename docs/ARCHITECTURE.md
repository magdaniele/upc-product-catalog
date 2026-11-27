# Arquitectura del backend (`apps/api`)

> **Estado:** Propuesta, pendiente de revisión.
> **Fecha:** 2026-11-27.
> Las decisiones se registran como ADR en [`docs/decisions/`](decisions/README.md). Mientras una ADR esté en estado *Propuesta*, la estructura descrita aquí es el objetivo y **todavía no se ha aplicado al código**.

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
3. **Un solo lugar por cada requisito controvertido del enunciado**: origen del secreto JWT, transporte del token, almacenamiento de contraseñas, detalle de los errores y borrado por GET. Así, cumplirlo o mitigarlo no toca el dominio ([ADR-0006](decisions/0006-autenticacion-y-politicas-del-enunciado.md)).
4. **Seguro por defecto:** todo endpoint exige token, salvo los marcados explícitamente como públicos.
5. **Ubicación predecible** de cada responsabilidad, pensando en los cambios en vivo de la sesión de defensa.

## 2. Estado actual

```text
apps/api/
├── prisma/schema.prisma        # generador + datasource; sin modelos
├── prisma7.config.ts           # configuración del CLI de Prisma 7.10
├── .env / .env.example         # DATABASE_URL (.env no se versiona)
├── src/
│   ├── main.ts                 # bootstrap: shutdown hooks y manejo de errores de arranque
│   ├── app.module.ts           # ConfigModule global + PrismaModule
│   ├── app.controller.ts       # andamiaje del CLI ("Hello World"), con su spec
│   ├── app.service.ts
│   ├── prisma/                 # PrismaModule + PrismaService (validado en Windows)
│   └── generated/prisma/       # cliente generado (ignorado por git; se crea en postinstall)
└── test/app.e2e-spec.ts        # e2e del andamiaje
```

- En la raíz están `docker-compose.yml` (PostgreSQL 16 y Adminer opcional), `data/productos.csv`, `docs/`, `ia/` (vacías) y `apps/web` (sin cambios).
- Lo único ya decidido e implementado es la persistencia con Prisma 7.10.1 ([ADR-0003](decisions/0003-persistencia-prisma-7.md), *Aceptada*).
- Todavía no hay modelos, migraciones ni módulos funcionales, y el repositorio no tiene commits.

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
| **Application** | Casos de uso: orquesta el dominio y los puertos | Un servicio de aplicación por módulo, comandos y vistas (tipos) y puertos técnicos (firma JWT, hash, lectura del CSV) | Prisma, `HttpException`, DTOs HTTP, `process.env` |
| **Infrastructure** | Adaptadores técnicos que implementan los puertos | Repositorios Prisma, mappers Prisma ↔ dominio, firma JWT, hash de contraseñas, lector CSV | Controladores, reglas de negocio |
| **Presentation** | Entrada HTTP y comando CLI de la carga | Controladores, DTOs de request y response con validación de forma, guards, mapeo a JSON | Acceso a Prisma, reglas de negocio |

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
- Si una capa no tiene contenido, se omite (por ejemplo, `categories` no tiene `domain/`).
- Se propone reforzar estas reglas con `no-restricted-imports` de ESLint, que ya está instalado (acciones de ADR-0002).

## 5. Estructura de carpetas propuesta

```text
apps/api/src/
├── main.ts
├── app.module.ts               # solo compone módulos
├── config/                     # validación y lectura tipada de variables de entorno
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
    ├── catalog-import/         # HU-01 (ADR-0007)
    └── health/                 # HU-E2, opcional
```

**Convenciones:**
- Archivos en kebab-case con sufijo por tipo: `.controller.ts`, `.service.ts`, `.repository.ts`, `.mapper.ts`, `.dto.ts`, `.module.ts` y `.spec.ts`.
- Los adaptadores llevan como prefijo la tecnología (`prisma-product.repository.ts`).
- Los identificadores de código van en inglés; los mensajes al usuario y la documentación, en español.

**Cambios estructurales propuestos (pendientes de aprobación, no aplicados):**
1. Crear `src/config/`, `src/shared/` y `src/modules/`.
2. Mantener `src/prisma/` donde está. Ya está validado, y moverlo solo cambiaría rutas de import.
3. Eliminar el andamiaje `AppController`/`AppService` (con su spec) cuando exista el módulo `health`, y adaptar `test/app.e2e-spec.ts`.

## 6. Módulos

| Módulo | Responsabilidad | Endpoints | Capas | Exporta | Depende de |
|---|---|---|---|---|---|
| `products` | Catálogo de productos (HU-02, HU-04) | `GET /products`, `GET /products/:id`, `POST /products`, `PUT`/`PATCH /products/:id`, `GET /products/:id/delete` | D·A·I·P | Dominio `Upc` (código, para `catalog-import`) | `categories`, `subcategories` |
| `categories` | Consulta de categorías (solo lectura) | `GET /categories` | A·I·P | `CategoriesService` | — |
| `subcategories` | Consulta de subcategorías de una categoría | `GET /categories/:categoryCode/subcategories` | A·I·P | `SubcategoriesService` | `categories` |
| `auth` | Login, JWT HS256 con el rol, guards globales y usuarios | `GET /auth/login` | D·A·I·P | Servicio de provisión de usuarios | — |
| `catalog-import` | Carga inicial idempotente del CSV (HU-01) | Comando CLI; `POST /load` opcional | D·A·I·P | — | `products` (dominio), `auth` |
| `health` (opcional) | Estado de la API y de la base de datos (HU-E2) | `GET /health` | A·I·P | — | — |

D = Domain, A = Application, I = Infrastructure, P = Presentation.

- **products** concentra las reglas: campos obligatorios, UPC de 12 dígitos y único, subcategoría que pertenece a la categoría, 404 si el producto no existe y fechas en UTC.
- **categories y subcategories** son datos de referencia sin invariantes propias, porque solo se crean en la carga. Por eso no tienen capa de dominio. Se mantienen separados porque cada uno tiene su endpoint y su consulta (ADR-0001 describe la alternativa de un único módulo `catalog`).
- **auth** no tiene un módulo `users` aparte: los usuarios solo existen para autenticarse y la administración de usuarios está fuera del alcance.
- **catalog-import** reutiliza las reglas del dominio de productos para clasificar las filas. Escribe en bloque dentro de una sola transacción, lo que es una excepción documentada a la propiedad de tablas ([ADR-0007](decisions/0007-carga-inicial-idempotente.md)).
- **health** usaría el endpoint como healthcheck en Docker Compose (HU-E2). Eso implica contenerizar la API, que es opcional.

### 6.1 Dependencias entre módulos

```mermaid
flowchart LR
  products --> categories
  products --> subcategories
  subcategories --> categories
  catalogImport[catalog-import] --> products
  catalogImport --> auth
  prisma[("src/prisma")]
  products -.-> prisma
  categories -.-> prisma
  subcategories -.-> prisma
  auth -.-> prisma
  catalogImport -.-> prisma
  health -.-> prisma
```

El grafo es acíclico (sin `forwardRef`). Las flechas punteadas indican que la capa de infraestructura importa `PrismaModule`.

## 7. Elementos compartidos, configuración y persistencia

### 7.1 `shared/`

Aquí solo va código transversal que usen dos o más módulos y que no contenga reglas de ninguno en concreto. `shared/` no depende de ningún módulo.
- `shared/domain`: jerarquía `DomainError` (`NotFoundError`, `ConflictError`, `BusinessRuleError`, `InvalidCredentialsError`), enumeración `Role` y utilidades puras, como validar y normalizar fechas UTC.
- `shared/presentation`: filtro global de excepciones ([ADR-0005](decisions/0005-errores-de-dominio-y-filtro-global.md)), decoradores `@Public()` y `@Roles()`, y formato de fechas de salida.

### 7.2 Configuración (`config/`)

- `ConfigModule` global (ya existe). Se le añadirá una función `validate`, sin dependencias nuevas, que haga fallar el arranque si falta una variable obligatoria o su formato no es válido.
- Solo `config/`, los `*.module.ts` y la infraestructura leen `ConfigService`. Domain y application reciben los valores ya resueltos por inyección.
- Cada app tiene su propio `.env` (`apps/api/.env` y `apps/web/.env*`). El `.env` de la raíz, si existe, solo lo usa Docker Compose.

| Variable | Estado | Uso |
|---|---|---|
| `DATABASE_URL` | Existe | Conexión de Prisma (runtime y CLI) |
| `PORT` | Existe (opcional, 3000) | Puerto HTTP |
| `JWT_SECRET` | Prevista | Firma HS256 (política en ADR-0006) |
| `JWT_EXPIRES_IN` | Prevista | Vacía = sin expiración, como pide el enunciado |
| `CORS_ORIGIN` | Prevista | Orígenes permitidos (`*` por defecto, según el enunciado) |
| `CATALOG_CSV_PATH` | Prevista | Ruta del CSV de la carga |
| `EXPOSE_ERROR_DETAILS` | Prevista | Incluir el detalle técnico en los errores (ADR-0005) |
| Credenciales iniciales de `admin` y `manager` | Previstas | Provisión de usuarios en la carga, fuera del código (ADR-0007) |

Queda pendiente desde el Sprint 0 una decisión: el enunciado pide versionar el `.env`, pero hoy `.gitignore` lo excluye.

### 7.3 Persistencia con Prisma

- `src/prisma/` (existente) es la infraestructura compartida. `PrismaModule`, que no es global, exporta `PrismaService`. Cada módulo lo importa en su raíz de composición y solo lo usa desde `infrastructure/`.
- Hay un repositorio por agregado o consulta, dentro del módulo dueño de la tabla. Los mappers Prisma ↔ dominio viven en el mismo `infrastructure/`.
- El esquema es único (`apps/api/prisma/schema.prisma`). Las migraciones van en `apps/api/prisma/migrations` y se crean con `prisma migrate dev` en la tarea de modelo de datos; todavía no se ha ejecutado ninguna.
- Los repositorios traducen los errores de Prisma (por ejemplo, `P2002` de unicidad) a errores de dominio.
- Las transacciones se hacen con `$transaction` dentro de infraestructura. La única operación multitabla prevista es la carga inicial.
- El cliente generado va en `src/generated/prisma`, no se versiona y lo regenera `postinstall: prisma generate`. Configuración completa en ADR-0003.

### 7.4 Dependencias previstas (pendientes de aprobación)

| Paquete | Versión exacta | Para qué | Nota |
|---|---|---|---|
| `class-validator` | 0.15.1 | Validación de DTOs (ADR-0004) | CommonJS; sin advisories conocidos |
| `class-transformer` | 0.5.1 | Transformación en `ValidationPipe` | CommonJS; estable, sin publicaciones desde 2022 |
| `@nestjs/jwt` | 11.0.2 | Firma y verificación HS256 (ADR-0006) | Hay que fijar la 11.x: la 12.x es solo ESM |
| `csv-parse` | 7.0.3 | Parser RFC 4180 para la carga (ADR-0007) | Ofrece `require` para `csv-parse/sync` |

Regla general: no instalar paquetes `@nestjs/*` de la línea 12. Son solo ESM y Jest no puede cargarlos en Node 22; ya pasó con `@nestjs/config`.

## 8. Comunicación entre módulos

- Las llamadas son **síncronas y en proceso**, mediante la inyección de dependencias de Nest. Un módulo importa a otro (`imports: [CategoriesModule]`) e inyecta lo que ese módulo **exporta**, que son sus servicios de aplicación.
- Está prohibido importar la infraestructura, los DTOs HTTP o el cliente Prisma de otro módulo, y consultar tablas de otro módulo desde un repositorio. La única excepción es la carga inicial (ADR-0007).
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
  V->>PC: CreateProductDto válido (400 si no)
  PC->>PS: create(comando)
  PS->>L: existe la categoría y la subcategoría le pertenece (400)
  PS->>R: UPC ya registrado (409)
  PS->>R: save(producto)
  R-->>PS: Product
  PS-->>PC: vista del producto
  PC-->>C: 201 con JSON y fechas UTC ISO 8601
```

## 9. Validaciones

Las validaciones se hacen en tres niveles y cada regla vive en uno solo ([ADR-0004](decisions/0004-validacion-en-tres-niveles.md)).

| Nivel | Qué valida | Dónde | Respuesta |
|---|---|---|---|
| 1. Forma | Tipos, obligatorios (`upcCode`, `categoryCode`, `subCategoryCode`), formatos (12 dígitos, fecha ISO UTC) y longitudes | DTOs + `ValidationPipe` global (presentation) | 400 indicando el campo |
| 2. Negocio | UPC único, subcategoría perteneciente a la categoría, existencia del producto | `ProductsService` + value objects (application y domain) | 409 / 400 / 404 |
| 3. Integridad | PK, `UNIQUE` del UPC, FK compuesta subcategoría–categoría, `NOT NULL` y `CHECK` | Migraciones de Prisma (base de datos) | El repositorio lo traduce a 409 / 400 |

- La validación del Front, que también exige el enunciado, es para la experiencia de usuario. La autoridad es la API.
- `ValidationPipe` usa `whitelist: true` y `transform: true`, sin `forbidNonWhitelisted`. El campo `token` del cuerpo lo lee el guard antes del pipe y después se descarta.
- La carga del CSV reutiliza las reglas de los niveles 2 y 3.

## 10. Errores

- Domain y application lanzan `DomainError` sin saber nada de HTTP. Un filtro global en `shared/presentation` los traduce a 400, 401, 404 o 409. Las `HttpException` de Nest (validación y guards) pasan sin cambios, y cualquier otro error se convierte en 500.
- El formato de respuesta es único: `{ statusCode, error, message, path, timestamp }`. El campo `detail` depende de la política pendiente en ADR-0005.
- Los logs nunca incluyen contraseñas, tokens, el secreto ni la URL de conexión.

## 11. Seguridad (resumen de ADR-0006)

- `JwtAuthGuard` y `RolesGuard` se registran globalmente (`APP_GUARD`). `@Public()` marca las excepciones: `/auth/login`, `/health` y `/load` si se expone.
- `@Roles(Role.Admin)` protege crear, editar y eliminar. El manager recibe 403 desde la API, no solo desde el Front.
- Hay un único componente de `auth` para cada política: la extracción del token, el origen del secreto (`X-Jwt-Secret`) y el almacenamiento de contraseñas.

## 12. Convenciones de la API

- Rutas y verbos exactamente como en el enunciado, porque son el contrato con el evaluador.
- JSON en camelCase: `upcDescription`, `upcCode`, `categoryCode`, `subCategoryCode`, `dateAdded`, `updatedDate`, `addedBy` y `modifiedBy`.
- Fechas en UTC con formato `YYYY-MM-DDTHH:mm:ssZ`, sin milisegundos, tanto en la entrada como en la salida. En la base de datos se guardan como `timestamptz`.
- Códigos: 200/201 éxito, 400 validación, 401 sin token o token inválido, 403 rol insuficiente, 404 no existe, 409 UPC duplicado y 500 error inesperado.

## 13. Estrategia de pruebas

| Tipo | Qué cubre | Cómo |
|---|---|---|
| Unitarias de dominio | `Upc` e invariantes de `Product` | Jest, sin Nest ni base de datos |
| Unitarias de aplicación | Reglas de `ProductsService` y login | Jest con dobles en memoria de los puertos |
| Guards | 401 sin token y 403 del manager en escrituras | Jest con un `ExecutionContext` simulado |
| e2e | Contrato HTTP de punta a punta | Supertest contra la app con el PostgreSQL de Docker (estrategia de datos pendiente) |

Con esto se cubren los mínimos de HU-E1: campos obligatorios, UPC único, login y permisos por rol.

## 14. Lo que no se introduce

Microservicios, CQRS o event sourcing, bus de eventos o colas, Redis o caché, repositorios genéricos, librerías adicionales de inyección o de mapeo, y multi-tenant.

## 15. Decisiones pendientes de aprobación

| # | Decisión | Recomendación | ADR |
|---|---|---|---|
| 1 | Monolito modular con los módulos de la sección 6 | Aprobar | [0001](decisions/0001-monolito-modular.md) |
| 2 | `categories` y `subcategories` como módulos separados | Separados | [0001](decisions/0001-monolito-modular.md) |
| 3 | Hexagonal ligera, reglas de dependencia y su refuerzo con ESLint | Aprobar | [0002](decisions/0002-capas-hexagonal-ligera.md) |
| 4 | Validación en tres niveles y librería `class-validator` | Aprobar e instalar | [0004](decisions/0004-validacion-en-tres-niveles.md) |
| 5 | Errores de dominio, filtro global y detalle técnico controlado por `EXPOSE_ERROR_DETAILS` | Aprobar | [0005](decisions/0005-errores-de-dominio-y-filtro-global.md) |
| 6 | Políticas de seguridad del enunciado | Ver la tabla de la ADR | [0006](decisions/0006-autenticacion-y-politicas-del-enunciado.md) |
| 7 | Carga inicial por comando CLI, con cuarentena e idempotencia | Aprobar | [0007](decisions/0007-carga-inicial-idempotente.md) |
| 8 | Cambios estructurales de la sección 5 | Aprobar | — |
| 9 | Dependencias de la sección 7.4 | Aprobar | — |
| 10 | Versionar el `.env`, como pide el enunciado | Decidir | — |

**Para la tarea de modelo de datos** quedan estas decisiones:
- Guardar el UPC como texto de 12 dígitos y no como número, por los ceros iniciales del CSV.
- El identificador interno del producto, porque el `Id` del CSV tiene duplicados.
- La FK compuesta subcategoría–categoría.
- Si se valida el dígito verificador del UPC.
