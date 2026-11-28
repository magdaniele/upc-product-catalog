# UPC Product Catalog

Solución de la prueba técnica *Catálogo de Productos UPC*: una API NestJS que carga `data/productos.csv` en PostgreSQL y expone el CRUD de productos con JWT y roles, y un Front Next.js para consultarlos y administrarlos.

| Carpeta o archivo | Contenido |
|---|---|
| `apps/api` | API: NestJS 11, Prisma 7 y PostgreSQL. Puerto 3000 |
| `apps/web` | Front: Next.js 16, React 19 y Tailwind CSS 4. Puerto 3001 |
| `data/productos.csv` | CSV oficial del negocio: 120 filas de datos |
| `docker-compose.yml` | PostgreSQL 16 y Adminer opcional, como en el entregado con la prueba, más el servicio opcional `api` (perfil `app`, HU-E2) |
| `docs/` | Arquitectura (`ARCHITECTURE.md`) y decisiones (ADR) |
| `ia/` | Uso de inteligencia artificial: herramientas, prompts, planes y criterio |

## Requisitos previos

- Node.js 22 LTS. Es la versión con la que se probó (`.nvmrc`: 22.23.4).
- pnpm 10: `npm install -g pnpm@10`.
- Docker Desktop, o Docker Engine con Compose v2.
- Puertos libres: 5432 (PostgreSQL), 3000 (API), 3001 (Front) y 8080 (Adminer, opcional).
- Conexión a internet en la primera instalación: `pnpm install` descarga los paquetes y los motores de Prisma.

## Puesta en marcha desde cero

Los comandos son los mismos en PowerShell, CMD y bash, y se ejecutan desde la raíz del repositorio. No hace falta copiar ni editar ningún archivo de entorno (ver [Variables de entorno](#variables-de-entorno)).

```bash
pnpm install              # dependencias del monorepo; genera el cliente de Prisma
docker compose up -d      # PostgreSQL 16
docker compose ps         # el servicio db debe aparecer como (healthy)
pnpm db:migrate           # crea las tablas (prisma migrate deploy)
pnpm catalog:load         # carga inicial: categorías, subcategorías, productos y usuarios
```

Después, en dos terminales:

```bash
pnpm dev:api              # API en http://localhost:3000
pnpm dev:web              # Front en http://localhost:3001
```

Abre http://localhost:3001 e inicia sesión con alguna de las [credenciales de prueba](#credenciales-de-prueba).

Para servir las versiones compiladas en lugar de las de desarrollo: `pnpm build:api`, `pnpm build:web`, `pnpm --filter api start:prod` y `pnpm --filter web start`.

### Reiniciar desde cero

```bash
docker compose down -v    # borra el contenedor y los datos de PostgreSQL
```

Después, vuelve a ejecutar los pasos desde `docker compose up -d`.

## Variables de entorno

El repositorio incluye tres archivos `.env` con valores de demostración, porque el enunciado pide versionarlos para levantar el proyecto sin configurar nada. Son credenciales locales y desechables, las mismas que publica el enunciado: no las reutilices en ningún otro sistema.

| Archivo | Lo usa | Contenido |
|---|---|---|
| `.env` | Docker Compose | `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD` y `POSTGRES_PORT` de PostgreSQL. También trae `DATABASE_URL`, que no usan ni Compose ni la API: la API lee el de `apps/api/.env` |
| `apps/api/.env` | La API, Prisma y la carga | `DATABASE_URL`, `CATALOG_CSV_PATH`, `EXPOSE_ERROR_DETAILS`, `JWT_EXPIRES_IN`, `CORS_ORIGIN` y los usuarios iniciales `SEED_*` |
| `apps/web/.env` | El Front y sus pruebas E2E | `NEXT_PUBLIC_API_URL` y `NEXT_PUBLIC_JWT_SECRET` |

Cómo se relacionan con los demás archivos:

- **`.env`** tiene los valores que se usan al ejecutar el proyecto.
- **`.env.example`** es la plantilla documentada de cada carpeta, para preparar otro entorno. Si cambias un valor, cópialo a su `.env`.
- **`apps/web/.env.local`** es opcional y no se versiona. Si existe, sus valores tienen prioridad sobre `apps/web/.env` en tu equipo.
- **Variables `NEXT_PUBLIC_*`:** Next.js las incrusta al compilar, así que hay que reiniciar `pnpm dev:web` o recompilar el Front tras cambiarlas.
- **`JWT_SECRET` y `JWT_EXPIRES_IN`** del `.env.example` de la raíz venían en el paquete de la prueba, pero la API no los usa. El secreto lo envía el Front en cada petición y el token no expira, como pide el enunciado (ver [Supuestos y decisiones](#supuestos-y-decisiones)).

## Carga inicial

`pnpm catalog:load` compila la API y ejecuta `apps/api/src/load.ts`, un proceso de línea de comandos sin servidor HTTP:

1. Lee y clasifica las 120 filas del CSV.
2. Registra las categorías, las subcategorías y los productos válidos.
3. Guarda en cuarentena, con su texto original y su motivo, las filas que incumplen las reglas de negocio.
4. Crea los usuarios `admin` y `manager`.

Se eligió un comando en lugar de `POST /load` para no exponer sin token un endpoint que modifica datos (ADR-0007). El enunciado deja el mecanismo a criterio del candidato.

### Resultado esperado

```text
Carga inicial del catálogo: …/data/productos.csv
  Filas leídas:   120 (109 cargadas, 11 en cuarentena)
  Categorías:     5 (creadas: 5, sin cambios: 0)
  Subcategorías:  17 (creadas: 17, sin cambios: 0)
  Productos:      109 (creados: 109, actualizados: 0, sin cambios: 0)
  Usuarios:       2 (creados: 2, actualizados: 0, sin cambios: 0)
  Normalizadas:   2 (líneas 54, 62)
  Advertencias:   1
    línea 111: UpdatedDate (2026-01-05T09:00:00Z) es anterior a DateAdded (2026-06-20T10:00:00Z)
  Cuarentena:     11
    UPC duplicado (2)
      línea 11: UpcCode 731135748917 repetido: se conserva la línea 10
      línea 17: UpcCode 778100434956 repetido: se conserva la línea 3
    UPC inválido (3)
      línea 32: UpcCode "10433218194" no tiene exactamente 12 dígitos
      línea 39: UpcCode "4.24E+11" no tiene exactamente 12 dígitos
      línea 45: UpcCode "32871O122691" no tiene exactamente 12 dígitos
    Subcategoría de otra categoría (1)
      línea 81: La subcategoría LAC-LEC pertenece a la categoría LAC (línea 3), no a BEB
    Campo obligatorio vacío (2)
      línea 86: Falta CategoryCode
      línea 91: Falta SubCategoryCode
    Fecha inválida (2)
      línea 101: DateAdded "2026-02-30T10:00:00Z" no es una fecha UTC ISO 8601 válida
      línea 106: DateAdded "15/03/2026 10:00" no es una fecha UTC ISO 8601 válida
    Fila mal formada (1)
      línea 116: Tiene 10 columnas y el encabezado 9
```

La línea es la del archivo, contando el encabezado como línea 1.

### Conciliación de las 120 filas

Ninguna fila se pierde: **120 filas = 109 productos + 11 filas en cuarentena**. Las 109 están en la tabla `products` y las 11 en `catalog_quarantine`, con el texto original de la fila sin modificar.

La carga es idempotente. Una segunda ejecución sobre el mismo CSV informa 0 creados, 0 actualizados y 109 sin cambios, y vuelve a dejar en cuarentena las mismas 11 filas. Las categorías se identifican por código, los productos por UPC y los usuarios por nombre de usuario.

Si la carga se repite después de editar productos desde la API, el CSV prevalece: vuelve a poner sus valores en esos UPC y crea de nuevo los productos borrados (ADR-0007).

### Motivos de cuarentena

Las 11 filas incumplen alguna regla del enunciado. En todas, el problema está en el dato del CSV, no en el importador.

| Línea | Id | Producto | Motivo | Detalle |
|---|---|---|---|---|
| 11 | 101 | Jugo de Naranja Natural 1L | UPC duplicado | Usa el UPC de la línea 10 (Id 9, *Jugo de Naranja 1L Pack 6*), que es otro producto |
| 17 | 2 | Leche Entera 1L | UPC duplicado | Fila idéntica a la línea 3: su información ya está cargada |
| 32 | 103 | Agua Mineral 1.5L Pack 6 | UPC inválido | 11 dígitos. Con el cero inicial sería `010433218194`, el UPC de otro producto (línea 24) |
| 39 | 104 | Queso Crema 200g | UPC inválido | `4.24E+11`: la notación científica perdió los dígitos reales |
| 45 | 105 | Detergente Líquido 3L | UPC inválido | `32871O122691` lleva una letra O |
| 81 | 112 | Leche Deslactosada 1L | Subcategoría de otra categoría | `LAC-LEC` pertenece a `LAC`, no a `BEB` |
| 86 | 113 | Toallas de Cocina 2 Rollos | Campo obligatorio vacío | Falta `CategoryCode` |
| 91 | 114 | Nachos Queso 200g | Campo obligatorio vacío | Falta `SubCategoryCode` |
| 101 | 115 | Pan Dulce Concha 4u | Fecha inválida | `2026-02-30` no existe |
| 106 | 116 | Croissant Mantequilla 2u | Fecha inválida | `15/03/2026 10:00` no es UTC ISO 8601 |
| 116 | 118 | Cereal Maíz Azucarado 500g, Pack 2 | Fila mal formada | Una coma sin comillas en la descripción produce 10 columnas |

### Otras anomalías, cargadas con nota

Estas 9 filas también se apartan del formato esperado. Se cargan porque ninguna incumple una regla del enunciado, y cuentan dentro de los 109 productos.

| Línea | Id | Particularidad | Tratamiento |
|---|---|---|---|
| 24 | 102 | UPC con cero inicial (`010433218194`) | Se guarda tal cual: el UPC es texto de 12 dígitos |
| 49 | 106 | `600133890832` tiene el dígito verificador UPC-A incorrecto | Se carga: el enunciado solo exige 12 dígitos y unicidad (ADR-0004) |
| 54 | 107 | UPC con espacios alrededor | Se recortan los espacios |
| 62 | 108 | Códigos en minúsculas (`lac`, `lac-yog`) | Se pasan a mayúsculas |
| 67 | 109 | Coma dentro de una descripción entre comillas | CSV válido (RFC 4180) |
| 72 | 110 | Comillas escapadas en la descripción | CSV válido (RFC 4180) |
| 76 | 111 | Descripción vacía | Se carga sin descripción, que no es obligatoria |
| 96 | 50 | El Id 50 se repite (también en la línea 59) en otro producto | Se cargan los dos: el Id del CSV es una referencia no única y el producto se identifica por UPC |
| 111 | 117 | `UpdatedDate` anterior a `DateAdded` | Se carga y el resumen lo informa como advertencia |

La normalización de las líneas 54 y 62 es un supuesto: entiende "tal como vienen" como "sin perder datos", no como "sin tocar los espacios ni las mayúsculas".

### Revisar los registros en la base de datos

```bash
docker exec -it prueba-upc-db psql -U prueba -d productos_upc -c "select line_number, reason_code, reason from catalog_quarantine order by line_number;"
docker exec -it prueba-upc-db psql -U prueba -d productos_upc -c "select (select count(*) from products) as productos, (select count(*) from catalog_quarantine) as cuarentena;"
```

La columna `raw_row` guarda el texto original de cada fila. También puedes consultar las tablas con Adminer: `docker compose --profile tools up -d` y http://localhost:8080 (sistema PostgreSQL, servidor `db`, usuario `prueba`, contraseña `prueba123`, base `productos_upc`).

### Por qué no se corrigen automáticamente

El CSV es la fuente oficial del negocio, así que corregir sus datos desde el código sería inventarlos:

- `4.24E+11` perdió nueve de sus doce dígitos y `2026-02-30` no tiene un valor correcto.
- En el UPC repetido de la línea 11, decidir qué producto se queda con el código es una decisión del negocio.
- Las correcciones probables también son supuestos: la O por un cero (línea 45), la categoría que se deduce de la subcategoría (líneas 81 y 86), la fecha `dd/mm/aaaa` en UTC (línea 106) y la descripción partida por la coma (línea 116).

El camino es que el negocio corrija esas filas en el CSV y se vuelva a ejecutar `pnpm catalog:load`. Como la carga es idempotente, las filas corregidas entran al catálogo y las demás no cambian.

## Credenciales de prueba

Las crea `pnpm catalog:load` a partir de `apps/api/.env`.

| Usuario | Contraseña | Rol | Permisos |
|---|---|---|---|
| `admin@prueba.local` | `Admin123!` | admin | Consultar, crear, editar y eliminar productos |
| `manager@prueba.local` | `Manager123!` | manager | Solo consultar (peticiones GET) |

## API

Base: `http://localhost:3000`. Todas las peticiones llevan el header `X-Jwt-Secret`, incluido el login. Con ese secreto la API firma y valida el token, como pide el enunciado.

En las consultas (GET), el token va en `Authorization: Bearer`. Al crear, editar y eliminar va en el campo `token` del body, aunque la API también acepta Bearer. Si llegan los dos y son distintos, responde 401.

| Método | Ruta | Token | Rol |
|---|---|---|---|
| GET | `/auth/login?username=…&password=…` | No | — |
| GET | `/products` | Sí | admin, manager |
| GET | `/products/:id` | Sí | admin, manager |
| POST | `/products` | Sí | admin |
| PUT o PATCH | `/products/:id` | Sí | admin |
| GET | `/products/:id/delete` | Sí | admin |
| DELETE | `/products/:id` | Sí | admin |
| GET | `/categories` | Sí | admin, manager |
| GET | `/categories/:categoryCode/subcategories` | Sí | admin, manager |
| GET | `/health` | No | — |

Códigos de respuesta:

- **400:** campo obligatorio vacío o formato inválido. El mensaje indica el campo.
- **401:** sin token, token inválido o credenciales incorrectas.
- **403:** el manager intenta escribir.
- **404:** el producto no existe.
- **409:** el UPC ya existe.
- **500:** error inesperado. Con `EXPOSE_ERROR_DETAILS=true`, la respuesta trae el campo `detail` con el mensaje técnico completo (HU-02 #10).

Las fechas viajan en UTC ISO 8601 sin milisegundos (`2026-01-15T14:30:00Z`).

### Estado de la API (HU-E2)

`GET /health` es público: no necesita token ni `X-Jwt-Secret`. Informa el estado de la API y de la conexión con PostgreSQL, que comprueba con `SELECT 1`, y no lo guarda en caché.

```bash
curl -i http://localhost:3000/health
```

| Situación | Código | Cuerpo |
|---|---|---|
| PostgreSQL responde | 200 | `{"status":"ok","api":"up","database":"up","timestamp":"2026-11-28T04:07:52Z"}` |
| PostgreSQL no responde o tarda más de 2 s | 503 | `{"status":"error","api":"up","database":"down","timestamp":"2026-11-28T04:07:53Z"}` |

Cuando la base de datos vuelve, el endpoint vuelve a responder 200 sin reiniciar la API.

En Docker Compose, el servicio opcional `api` (perfil `app`) construye la API en un contenedor, aplica las migraciones y usa este endpoint como healthcheck:

```bash
docker compose --profile app up -d --build
docker compose ps         # api debe aparecer como (healthy)
```

El contenedor usa el puerto 3000, así que antes hay que detener `pnpm dev:api`. Sin el perfil, `docker compose up -d` sigue levantando solo PostgreSQL.

### Ejemplo de login y consumo (bash)

El secreto puede ser cualquier texto, siempre que sea el mismo en el login y en las peticiones siguientes. El Front usa el de `apps/web/.env`.

```bash
SECRET='demo-prueba-upc-secreto-desechable'
TOKEN=$(curl -s -H "X-Jwt-Secret: $SECRET" \
  'http://localhost:3000/auth/login?username=admin@prueba.local&password=Admin123!' \
  | node -pe 'JSON.parse(require("fs").readFileSync(0, "utf8")).accessToken')

# Consulta: token en Authorization: Bearer
curl -s -H "X-Jwt-Secret: $SECRET" -H "Authorization: Bearer $TOKEN" http://localhost:3000/products

# Alta: token en el campo token del body
curl -s -X POST http://localhost:3000/products \
  -H "X-Jwt-Secret: $SECRET" -H 'Content-Type: application/json' \
  -d "{\"token\":\"$TOKEN\",\"upcCode\":\"000000000017\",\"upcDescription\":\"Producto de ejemplo\",\"categoryCode\":\"BEB\",\"subCategoryCode\":\"BEB-AGU\"}"
```

### Ejemplo de login y consumo (PowerShell)

```powershell
$secret = 'demo-prueba-upc-secreto-desechable'
$login = Invoke-RestMethod -Headers @{ 'X-Jwt-Secret' = $secret } `
  -Uri 'http://localhost:3000/auth/login?username=admin@prueba.local&password=Admin123!'
$token = $login.accessToken

# Consulta: token en Authorization: Bearer
Invoke-RestMethod -Uri 'http://localhost:3000/products' `
  -Headers @{ 'X-Jwt-Secret' = $secret; 'Authorization' = "Bearer $token" }

# Alta: token en el campo token del body
$body = @{ token = $token; upcCode = '000000000017'; upcDescription = 'Producto de ejemplo'; categoryCode = 'BEB'; subCategoryCode = 'BEB-AGU' } | ConvertTo-Json
Invoke-RestMethod -Method Post -Uri 'http://localhost:3000/products' `
  -Headers @{ 'X-Jwt-Secret' = $secret } -ContentType 'application/json' -Body $body
```

## Front

- `http://localhost:3001/login` usa `GET /auth/login` con `X-Jwt-Secret`. Guarda el token, el rol y el usuario en `localStorage`, así que la sesión se mantiene al recargar. "Cerrar sesión" los descarta y vuelve al login.
- El admin ve el listado (descripción, UPC, categoría, subcategoría, fecha de alta y de modificación), el detalle y las acciones de crear, editar y eliminar. El manager ve lo mismo sin esas acciones, y la API le responde 403 si intenta escribir.
- El formulario valida los obligatorios y el formato del UPC antes de enviar. También avisa de un UPC repetido con el listado completo de productos.
- Al cambiar la categoría, el formulario vacía la subcategoría elegida y recarga la lista con las subcategorías de la nueva (HU-E3).
- Eliminar pide confirmación y borra con `DELETE /products/:id`, con el token en el body (ver C3 en [Supuestos y decisiones](#supuestos-y-decisiones)).

Más detalles en [`apps/web/README.md`](apps/web/README.md).

## Pruebas

Las pruebas de la API usan Jest y necesitan PostgreSQL en marcha (`docker compose up -d`). Las que tocan la base de datos crean un esquema temporal propio y no modifican los datos cargados.

```bash
pnpm --filter api test        # pruebas unitarias e integración: reglas de productos, auth, carga y modelo
pnpm --filter api test:e2e    # contrato HTTP de punta a punta (Supertest)
pnpm --filter api lint
pnpm --filter web lint
pnpm --filter web typecheck
pnpm build:api
pnpm build:web
```

Cubren, entre otras cosas, los campos obligatorios, el UPC único, el login y los permisos por rol (HU-E1).

La suite E2E del Front usa Playwright contra la API y PostgreSQL reales, con las migraciones y la carga hechas:

```bash
pnpm --filter web exec playwright install chromium    # solo la primera vez
pnpm test:e2e                                         # suite completa
pnpm test:e2e --grep-invert @visual                   # sin las comparaciones de capturas
```

Las capturas de referencia de las pruebas `@visual` se generaron en Windows (`*-win32.png`). En otro sistema, genéralas primero con `pnpm --filter web test:e2e:snapshots`. Más detalles en [`apps/web/README.md`](apps/web/README.md).

## Supuestos y decisiones

El enunciado se contradice en algunos puntos: cumplir uno obliga a apartarse de otro. Estas son las decisiones tomadas y su motivo. El detalle está en `docs/decisions/`.

1. **C1. Todas las filas del CSV frente a las reglas de integridad.** HU-01 pide cargar todas las filas tal como vienen, pero el UPC es único y hay campos obligatorios. Las filas válidas van a `products` y las demás a `catalog_quarantine` con su texto original: no se pierde ninguna y el catálogo conserva sus reglas ([Carga inicial](#carga-inicial), ADR-0007).
2. **C2. UPC como texto.** La nota de HU-01 sugiere un campo numérico, pero el CSV trae `010433218194` y un número perdería el cero inicial. Se guarda como `VARCHAR(12)` con un `CHECK` de 12 dígitos (`docs/ARCHITECTURE.md` §7.5). El dígito verificador no se valida, porque el enunciado no lo exige (ADR-0004).
3. **C3. Borrado.** La tabla de endpoints pide `GET /products/:id/delete` "desde un enlace", pero el enunciado también pide el token en el body al eliminar, y un GET no lleva body. La API ofrece las dos rutas con el mismo caso de uso y el mismo rol. El Front borra con `DELETE` y el token en el body (ADR-0006 #4 y #7).
4. **C4. Campos de auditoría (desviación de HU-02 #7).** El formulario envía `dateAdded`, `addedBy`, `updatedDate` y `modifiedBy`, tal como los muestra en pantalla. La API los descarta y registra la hora de su servidor y el usuario del token. Al editar conserva la fecha y el autor del alta. Los detalles, más abajo.
5. **C5. Contrato de seguridad del enunciado.** Se cumple al pie de la letra y sus riesgos están documentados en ADR-0006, con las mitigaciones preparadas pero sin aplicar:
    - El login es un GET con la contraseña en la URL.
    - El secreto del JWT lo decide el Front y la API valida con el que recibe, así que cualquiera puede fabricar un token válido.
    - El token no expira.
    - La contraseña se guarda legible para que soporte pueda consultarla.
    - El 401 distingue "el usuario no existe" de "la contraseña es incorrecta".
    - CORS acepta cualquier origen y los errores 500 incluyen el detalle técnico.
6. **C6. Variables JWT del `.env.example` del paquete.** Proponían `JWT_SECRET` y `JWT_EXPIRES_IN=1h`, lo que contradice el enunciado: prevalece el enunciado.
7. **Carga por comando**, no por `POST /load`. Es idempotente y el CSV prevalece al repetirla (ADR-0007).
8. **Normalización en la carga:** se recortan los espacios y los códigos pasan a mayúsculas (líneas 54 y 62 del CSV).
9. **Archivos `.env` versionados** con valores de demostración ([Variables de entorno](#variables-de-entorno)).

### Detalle de la desviación de auditoría (C4)

La API no guarda los valores de auditoría que envía el formulario. Esto es lo que se observó al probarlo:

- **Uso normal:** lo registrado coincide con lo que el usuario ve. El autor es el usuario de la sesión, que es el mismo del token, y la hora del servidor coincide con la del formulario. En una prueba con el navegador, lo enviado y lo registrado fueron idénticos al segundo.
- **Valores distintos:** si un cliente envía `addedBy: "otro.usuario"` o `dateAdded: "2020-01-01T00:00:00Z"`, la API los ignora sin error y responde con lo que registró.
- **Por qué:** si la API guardara lo que llega, cualquier cliente podría firmar como otro usuario, cambiar la fecha de alta al editar o fechar un cambio en el pasado. Con el contrato de `X-Jwt-Secret`, además, cualquiera puede fabricar un token, así que la auditoría quedaría por completo en manos del cliente.
- **Dónde está la decisión:** ADR-0006, política #8. Una alternativa, guardar los valores solo si coinciden con los del servidor dentro de una tolerancia, está documentada en `ia/` y no se aplicó.

## Documentación

- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md): arquitectura del backend (monolito modular con capas).
- [`docs/decisions/`](docs/decisions/README.md): decisiones de arquitectura (ADR).
- [`ia/`](ia/README.md): uso de inteligencia artificial en la prueba.
- [`apps/web/README.md`](apps/web/README.md): Front y pruebas E2E.
