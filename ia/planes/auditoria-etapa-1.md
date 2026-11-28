> **Tipo:** salida de IA. Informe generado por Claude (Cowork) el 2026-11-27 como documento de Claude Docs, en respuesta al prompt de [`../prompts/auditoria-cumplimiento.md`](../prompts/auditoria-cumplimiento.md). Se reproduce sin cambios de contenido; solo se omitió la línea de autor y fecha.
>
> El informe describe el estado del commit `42c5b94`, previo a la Etapa 2. Lo que el candidato aceptó, modificó o descartó de él está en [`../decisiones/revision-y-criterios.md`](../decisiones/revision-y-criterios.md).

# Auditoría de cumplimiento · UPC Product Catalog · Etapa 1

## Resumen

HU-01 a HU-04 funcionan, y lo verifiqué ejecutándolas, no solo leyendo el código. Las brechas están en los entregables (README, `.env`, `ia/`), en HU-E2 (`/health`) y en la auditoría del formulario (HU-02 #7).

- **Pruebas:** pasan las 85 unitarias y las 18 E2E de la API. Lint, typecheck y build pasan en la API y en el Front.
- **Carga del CSV:** 120 filas = 109 productos + 11 en cuarentena con su texto original. La segunda ejecución no crea ni actualiza nada.
- **Seguridad:** el contrato del enunciado permite fabricar tokens de admin con cualquier secreto. Lo comprobé: un token falso obtuvo 200. Está documentado en ADR-0006 como riesgo aceptado.
- **Plazo:** la entrega cerraba a las 10:00 p. m., hora de El Salvador, y los commits posteriores no cuentan. Empecé a las 9:33 p. m. Si el plazo era el 27 de noviembre, la Etapa 2 sirve para la defensa, no para la nota.
- **Sin commit en tu copia local:** la suite Playwright (`apps/web/e2e/`, `playwright.config.ts`) y los cambios en `package.json`, `apps/web/package.json`, `apps/web/README.md`, `apps/web/.gitignore` y `pnpm-lock.yaml`.

Las decisiones que necesito de ti están en la última sección. No modifiqué ningún archivo del repositorio.

## Metodología y evidencia

Todo lo de la matriz sale de una copia del repositorio que cloné aparte, así que tu carpeta no se tocó.

1. Leí el PDF completo (11 páginas, v1.0) y saqué cada criterio de HU-01 a HU-04, de HU-E1 a HU-E3, de los §2–§11 y de los entregables.
2. Cloné `main` desde GitHub en un entorno aislado (commit `42c5b94`) y lo comparé con tu copia local (cambios sin commit).
3. Ejecuté con PostgreSQL 16: `pnpm test`, `pnpm test:e2e`, `pnpm lint`, `tsc`, `pnpm catalog:load` dos veces y `pnpm build` de la API y el Front.
4. Levanté la API y probé con curl 23 casos: login, 400, 401, 403, 404, 409, 500 con `detail`, CORS, `/health` y los campos de auditoría.
5. Con Chromium (Playwright) probé el Front: login, selectores dependientes, el body que se envía al crear y la vista del manager.
6. Analicé las 120 filas del CSV con un script propio, independiente del importador, incluido el dígito verificador UPC-A.

**Límites del entorno:** el proxy bloqueó `binaries.prisma.sh`, así que `prisma migrate deploy` no pudo ejecutarse. Apliqué los tres `migration.sql` con `psql`, que es lo mismo que hacen las pruebas E2E del proyecto. No probé en Windows ni con Docker Compose. Tampoco ejecuté tu suite Playwright, que no está en GitHub; su último resultado local dice `passed`.

**Efecto secundario:** un `git fetch --dry-run` sobre tu carpeta dejó un archivo vacío en `.git/objects/maintenance.lock`. No bloquea commits. Puedes borrarlo.

## Contradicciones del enunciado

El enunciado se contradice en seis puntos, así que cumplir uno obliga a incumplir otro. Ninguno se puede resolver sin elegir: hay que dejar la elección escrita en el README.

| # | El enunciado pide | Choca con | Alternativas | Cómo está hoy |
| --- | --- | --- | --- | --- |
| C1 | Cargar todas las filas del CSV "tal como vienen" (HU-01 #3, §6) | UPC único, campos obligatorios, subcategoría de su categoría, UPC de 12 dígitos y fechas ISO (§4, §6) | Cuarentena · tabla de staging con las 120 filas · relajar restricciones · corregir datos | Cuarentena: 109 productos + 11 filas guardadas tal cual (ADR-0007) |
| C2 | UPC "siempre 12 dígitos", guardado como campo numérico (HU-01, notas) | El CSV trae `010433218194` (línea 24): un número pierde el cero inicial | `VARCHAR(12)` + `CHECK` · `BIGINT` + relleno con ceros al leer | `VARCHAR(12)` + `CHECK`, documentado en ARCHITECTURE.md §7.5 |
| C3 | Eliminar con `GET /products/:id/delete` "desde un enlace" (§9) | "En eliminar, el token va en el body" (§7): un GET no lleva body ni un enlace lleva headers | `DELETE` + token en el body · GET + Bearer | La API acepta los dos. El Front usa `DELETE` + token en el body |
| C4 | El formulario envía la auditoría y se registra "tal como el usuario la ve" (HU-02 #7) | La integridad de la auditoría: cualquier cliente podría inventar autor y fecha | Guardar lo enviado · guardarlo solo si coincide con el servidor · que la fije el servidor | La fija el servidor (desviación en ADR-0006 #8) |
| C5 | La API firma y valida con el secreto que manda el Front en `X-Jwt-Secret` (§7) | "Todos los endpoints requieren un token válido": con cualquier secreto se fabrica un token válido | Literal · secreto del servidor | Literal, con el riesgo documentado (ADR-0006 #2) |
| C6 | El token no expira (§7, HU-03) | El `.env.example` del paquete trae `JWT_EXPIRES_IN=1h` y `JWT_SECRET` | Seguir el PDF · seguir el `.env.example` | Sigue el PDF: la API ignora esas dos variables |

## Matriz de cumplimiento

De 54 requisitos, 37 se cumplen, 7 se cumplen en parte, 9 no se cumplen y 1 no aplica. Los 9 incumplidos son el README, el `.env`, `/health`, la documentación del comando de pruebas y el UPC numérico.

| # | Requisito | Fuente | Estado | Evidencia |
| --- | --- | --- | --- | --- |
| 1 | Categoría → subcategorías → productos navegables | HU-01 #1 | Cumplido | FK y FK compuesta; prueba "recorre la jerarquía" |
| 2 | Un producto pertenece a una sola subcategoría | HU-01 #2 | Cumplido | FK compuesta `NOT NULL` en `products` |
| 3 | Cargar todas las filas tal como vienen | HU-01 #3 | Parcial | 109 en `products` + 11 en `catalog_quarantine` con el texto original (C1) |
| 4 | Resumen con cantidades | HU-01 #4 | Cumplido | Salida de `pnpm catalog:load`: 5 / 17 / 109 / 11 |
| 5 | Repetir la carga sin duplicar | HU-01 #5 | Cumplido | 2.ª ejecución: 0 creados, 109 sin cambios |
| 6 | Usuarios admin y manager tras la carga | HU-01 #6 | Cumplido | Creados desde las variables `SEED_*`. Sin `apps/api/.env`, la carga se detiene con un error claro |
| 7 | Modelo reproducible con migraciones | HU-01 DoD | Cumplido | 3 migraciones; `pnpm db:migrate` |
| 8 | Carga con un comando documentado en el README | HU-01 DoD | No cumplido | `pnpm catalog:load` existe, pero el README raíz no lo menciona |
| 9 | Relaciones respetadas en la BD | HU-01 DoD | Cumplido | FK + `CHECK`, con sus pruebas |
| 10 | Usar el docker-compose entregado | HU-01 nota | Cumplido | Es el mismo archivo del paquete |
| 11 | UPC como campo numérico | HU-01 nota | No cumplido (desviación justificada) | `VARCHAR(12)` para conservar `010433218194` (C2); falta explicarlo en el README |
| 12 | Carga por endpoint sin token | HU-01 nota | No aplica | Se eligió un CLI, que el enunciado permite |
| 13 | Tabla con descripción, UPC, categoría, subcategoría, alta y modificación | HU-02 #1 | Cumplido | 6 columnas, 20 por página |
| 14 | Detalle completo | HU-02 #2 | Cumplido | `/products/[id]` |
| 15 | 404 claro para un id inexistente | HU-02 #3 | Cumplido | curl: 404 "El producto … no existe" |
| 16 | Obligatorios validados en el Front y en la API (400) | HU-02 #4 | Cumplido | curl: 400 con los 3 mensajes |
| 17 | UPC duplicado: aviso del Front con el listado + rechazo de la API | HU-02 #5 | Cumplido | El Front carga `GET /products`; la API responde 409 |
| 18 | Listas existentes y subcategoría de su categoría | HU-02 #6 | Cumplido | Navegador: opciones LAC-\* y BEB-\*; la API responde 400 |
| 19 | Auditoría enviada y registrada tal como se ve | HU-02 #7 | Parcial | Se envía, pero la API la descarta (curl 15 y 18) (C4) |
| 20 | Confirmación y listado actualizado | HU-02 #7 | Cumplido | Aviso emergente y fila resaltada |
| 21 | Eliminar con confirmación | HU-02 #8 | Cumplido | Diálogo; borra con `DELETE` (C3) |
| 22 | Token en el body al crear, editar y eliminar | HU-02 #9 | Cumplido | Body capturado con `token` |
| 23 | Error inesperado con el mensaje técnico completo | HU-02 #10 | Parcial | `detail` solo con `EXPOSE_ERROR_DETAILS=true`, que falta en tu `apps/api/.env` |
| 24 | Fechas UTC ISO 8601 | HU-02 DoD | Cumplido | `2026-03-10T15:20:00Z` |
| 25 | Login GET + X-Jwt-Secret → JWT HS256 con el rol | HU-03 #1 | Cumplido | `alg: HS256`; payload `{sub, username, role, iat}` |
| 26 | 401: usuario inexistente o contraseña incorrecta | HU-03 #2 | Cumplido | curl: los dos mensajes |
| 27 | 401 sin token o con un token inválido | HU-03 #3 | Cumplido | curl 8 y 9 |
| 28 | Token en localStorage; token y secreto en cada petición | HU-03 #4 | Cumplido | Claves `upc-catalog.*`; `src/lib/api.ts` |
| 29 | El manager recibe 403 | HU-03 #5 | Cumplido | curl 13 |
| 30 | Logout descarta el token | HU-03 #6 | Cumplido | `clearSession('logout')` |
| 31 | El token no expira | HU-03 DoD | Cumplido | Sin claim `exp` |
| 32 | Secreto en la configuración del Front | HU-03 nota | Cumplido | `NEXT_PUBLIC_JWT_SECRET` |
| 33 | CORS para cualquier origen | HU-03 nota | Cumplido | `Access-Control-Allow-Origin: *` |
| 34 | Contraseña legible en la BD | §7 | Cumplido | Texto plano, con el riesgo documentado en ADR-0006 |
| 35 | El manager ve el listado y el detalle | HU-04 #1–#2 | Cumplido | Navegador con el manager |
| 36 | El manager no ve crear, editar ni eliminar | HU-04 #3 | Cumplido | Navegador: 0 botones |
| 37 | 403 desde la API | HU-04 #4 | Cumplido | curl 13 y prueba E2E |
| 38 | Permisos aplicados en la API | HU-04 DoD | Cumplido | `RolesGuard` global |
| 39 | Endpoints de la tabla | §9 | Cumplido | Los 8 existen; `POST /load` es opcional |
| 40 | Stack obligatorio | §3 | Cumplido | NestJS 11, Next.js 16, PostgreSQL 16 |
| 41 | Pruebas Jest: obligatorios, UPC único, login y roles | HU-E1 | Cumplido | 85 unitarias + 18 E2E, todas pasan |
| 42 | Comando de pruebas documentado | HU-E1 | No cumplido | Solo el README genérico de Nest. Además, `pnpm test` necesita PostgreSQL |
| 43 | `/health` con el estado de la API y la BD | HU-E2 | No cumplido | `GET /health` → 404 |
| 44 | Healthcheck de la API en docker-compose | HU-E2 | No cumplido | Compose solo tiene `db` y `adminer` |
| 45 | Recargar las subcategorías y limpiar la selección | HU-E3 | Cumplido | Navegador: al pasar de LAC a BEB queda vacía y se piden las de BEB |
| 46 | Repositorio público | §10 | Cumplido | Clonado sin credenciales |
| 47 | Historial incremental con mensajes claros | §10 | Parcial | 4 commits; 2 concentran el código (104 y 59 archivos) |
| 48 | `ia/` con README, `prompts/` y `planes/` | §10 | Parcial | La estructura está, pero el contenido es genérico |
| 49 | `ia/`: qué se aceptó, modificó y descartó, y por qué | §10 | Parcial | No cita la evidencia real (diff `c27f6c5..cff9002`) |
| 50 | README: levantar BD, API y Front | §10 | No cumplido | El README raíz es el del paquete |
| 51 | README: carga inicial | §10 | No cumplido | Falta |
| 52 | `.env` incluido en el repositorio | §10 | No cumplido | `.gitignore` excluye `.env` y `.env.*` |
| 53 | README: credenciales y ejemplo de login | §10 | No cumplido | Falta |
| 54 | README: Supuestos y decisiones | §10 | Parcial | Están en `docs/`, pero no en el README |

Número de curl = caso de la prueba manual descrita en Metodología.

## Brechas ordenadas por impacto

B1 y B2 se cierran con poco esfuerzo y desbloquean tres criterios. B3 es la que más pesa (15 %), pero necesita material que solo tú tienes.

| Prioridad | Brecha | Criterio afectado (peso) | Filas de la matriz | Esfuerzo | Riesgo |
| --- | --- | --- | --- | --- | --- |
| B1 | No hay README del proyecto | README (5 %), funcionalidad (30 %: comando de carga), extras (HU-E1) | 8, 42, 50, 51, 53, 54 | Bajo | Bajo |
| B2 | No hay `.env` versionado | README (5 %), funcionalidad (30 %: usuarios `SEED_*`, `detail` de los 500) | 52, 23, 6 | Bajo | Bajo: solo valores de demostración |
| B3 | `ia/` es genérica y no cita la evidencia real | Uso de IA (15 %) | 48, 49 | Medio | Bajo, si nada se presenta como literal sin serlo |
| B4 | El tratamiento de las 120 filas no se explica fuera de `docs/` | Funcionalidad (30 %: HU-01 #3) | 3 | Bajo (A) o medio (B) | Bajo / medio |
| B5 | La API descarta la auditoría del formulario | Funcionalidad (30 %), validaciones (10 %) | 19 | Medio | Medio: seguridad y pruebas |
| B6 | No hay `/health` ni healthcheck de la API | Extras (10 %, HU-E2) | 43, 44 | Bajo (endpoint) o medio-alto (Docker) | Bajo / medio |
| B7 | La suite Playwright no está en GitHub | Calidad (15 %) | — | Bajo | Las capturas de referencia dependen de la plataforma |
| B8 | La documentación técnica está desactualizada | Calidad (15 %), defensa | — | Bajo | Bajo |
| B9 | El código está concentrado en 2 commits | Historial (15 %) | 47 | No se corrige | Reescribir el historial sería engañoso: de aquí en adelante, commits pequeños |

Detalle de B8:

- Las ADR siguen en estado "Propuesta" y con las acciones sin marcar, aunque ya están implementadas.
- El "Estado actual" de `ARCHITECTURE.md` describe un proyecto sin módulos y con `ia/` vacía.
- ADR-0006 #7 dice que el Front borra con Bearer, pero borra con `DELETE` y el token en el body.
- `apps/api/README.md` es la plantilla de Nest.
- `GET /` devuelve el "Hello World" de la plantilla, protegido con 401.

## Diagnóstico de las 120 filas del CSV

Los 11 rechazos se deben a defectos del CSV, no a fallos del importador ni a validaciones más estrictas que el enunciado. 5 se podrían recuperar con una corrección que la empresa apruebe, 5 no se pueden recuperar sin información nueva y 1 es una fila repetida que no aporta nada.

La línea es la del archivo, contando el encabezado como línea 1. Un script independiente encontró las mismas anomalías que el importador.

| Línea | Id | Producto | Valor problemático | Regla incumplida | ¿Se puede cargar sin inventar datos? | Tratamiento propuesto |
| --- | --- | --- | --- | --- | --- | --- |
| 11 | 101 | Jugo de Naranja Natural 1L | UPC `731135748917`, igual al de la línea 10 (Id 9, "Jugo de Naranja 1L Pack 6") | UPC único | No: hay que decidir de quién es el código. La línea 11 es la más reciente (actualizada el 2026-04-02 frente al 2026-02-10) | Cuarentena; decide la empresa |
| 17 | 2 | Leche Entera 1L | Idéntica a la línea 3 en sus 9 campos | UPC único | Ya está cargada: no se pierde nada | Cuarentena, con el motivo "fila idéntica a la línea 3" |
| 32 | 103 | Agua Mineral 1.5L Pack 6 | UPC `10433218194` (11 dígitos) | 12 dígitos | No: con el cero inicial sería `010433218194`, el UPC de otro producto (línea 24) | Cuarentena |
| 39 | 104 | Queso Crema 200g | UPC `4.24E+11` | 12 dígitos | No: la notación científica perdió 9 dígitos. `424000000000` ni siquiera tiene un dígito verificador válido | Cuarentena |
| 45 | 105 | Detergente Líquido 3L | UPC `32871O122691` (letra O) | 12 dígitos | Probablemente: `328710122691` tiene un dígito verificador válido | Corrección sugerida, sin aplicar |
| 81 | 112 | Leche Deslactosada 1L | Categoría `BEB` con la subcategoría `LAC-LEC` | La subcategoría pertenece a su categoría | Probablemente: `LAC-LEC` solo existe en `LAC` | Corrección sugerida: `LAC` |
| 86 | 113 | Toallas de Cocina 2 Rollos | `CategoryCode` vacío | Obligatorio | Probablemente: `LIM-PAP` solo existe en `LIM`. La línea 87 tiene la misma descripción con otro UPC | Corrección sugerida: `LIM`, y revisar si es un duplicado |
| 91 | 114 | Nachos Queso 200g | `SubCategoryCode` vacío | Obligatorio | No: `SNK` tiene 4 subcategorías | Cuarentena |
| 101 | 115 | Pan Dulce Concha 4u | `DateAdded` = `2026-02-30T10:00:00Z` | Fecha que exista | No: cualquier fecha sería inventada | Cuarentena |
| 106 | 116 | Croissant Mantequilla 2u | `DateAdded` = `15/03/2026 10:00` | UTC ISO 8601 | Probablemente: 15 no puede ser un mes y el enunciado dice que todo está en UTC → `2026-03-15T10:00:00Z` | Corrección sugerida |
| 116 | 118 | Cereal Maíz Azucarado 500g, Pack 2 | Coma sin comillas: 10 columnas | Formato CSV (RFC 4180) | Probablemente: unidas las columnas 2 y 3, todo lo demás valida | Corrección sugerida |

**¿CSV, validaciones o importador?** Las 11 son defectos del CSV. Las validaciones son las del enunciado: UPC único de 12 dígitos, obligatorios, subcategoría de su categoría y fechas UTC ISO 8601. El importador no pierde filas: 109 + 11 = 120, y las pruebas lo comprueban línea por línea. Hay dos matices:

- En la línea 11 gana la primera fila con ese UPC. Que gane la más reciente también sería defendible.
- El motivo de la línea 17 no distingue una fila idéntica de un conflicto real.

**Filas cargadas con nota (9).** Estas también son anomalías y cuentan dentro de las 109:

| Línea | Id | Particularidad | Resultado |
| --- | --- | --- | --- |
| 24 | 102 | UPC con cero inicial `010433218194` | Se carga tal cual, como texto |
| 49 | 106 | `600133890832` es el único UPC de 12 dígitos del archivo con el dígito verificador inválido | Se carga sin aviso, porque el enunciado no exige validarlo |
| 54 | 107 | UPC con espacios alrededor | Se carga sin los espacios |
| 62 | 108 | Códigos en minúsculas (`lac`, `lac-yog`) | Se carga en mayúsculas |
| 67 | 109 | Coma dentro de comillas | Se carga: es CSV válido |
| 72 | 110 | Comillas escapadas | Se carga: es CSV válido |
| 76 | 111 | Descripción vacía | Se carga con la descripción nula, que no es obligatoria |
| 96 | 50 | Id repetido (también en la línea 59) con otro producto | Se carga. Dos productos quedan con `sourceId` 50, sin aviso |
| 111 | 117 | `UpdatedDate` anterior a `DateAdded` | Se carga con una advertencia |

**Solución recomendada (opción A).** Mantener las validaciones y dejar a la vista que las 120 filas están en la base de datos: 109 en `products` y 11 en `catalog_quarantine`, con su texto original. Las correcciones sugeridas no las aplica el código. La empresa corrige el CSV, que es la fuente oficial, y se vuelve a ejecutar la carga, que es idempotente. Las alternativas están en la propuesta de B4.

## Propuesta por brecha

Cada propuesta toca solo los archivos que nombra, no cambia el stack y no desactiva ninguna validación. Solo B4-A2, B5-D2 y B6 cambian comportamiento.

### B1 · README del proyecto

- **Solución:** reescribir el `README.md` de la raíz con estas secciones, todas con comandos que funcionen en PowerShell:
  - Requisitos: Node 22 LTS, pnpm con `corepack enable`, Docker Desktop y los puertos 5432, 3000 y 3001.
  - Instalación con `pnpm install` y los archivos de entorno (B2).
  - Base de datos: `docker compose up -d` y `docker compose ps`.
  - `pnpm db:migrate` y `pnpm catalog:load`, con la salida esperada (120 = 109 + 11) y la idempotencia.
  - `pnpm dev:api` y `pnpm dev:web`, y cómo ejecutar las pruebas, el lint y el build.
  - Credenciales y ejemplos en curl y en PowerShell: login, `GET /products` con Bearer y `POST /products` con `token` en el body.
  - Supuestos y decisiones (C1–C6) y cómo reiniciar con `docker compose down -v`.
- **Archivos:** `README.md`. Opcionales: `apps/api/README.md` (cambiar la plantilla por un enlace) y los scripts `test` y `lint` en el `package.json` raíz.
- **Riesgo:** bajo. El único es que un comando no funcione en PowerShell, por ejemplo `cp` o `&&` en PowerShell 5.1.
- **Pruebas:** seguir el README desde un clon limpio con un volumen de Docker nuevo. Yo lo hago en Linux; tú, en Windows.

### B2 · `.env` en el repositorio

- **Solución:** versionar tres archivos con valores de demostración:
  - `.env` en la raíz, para Docker Compose: las variables `POSTGRES_*`, sin las JWT que la API no usa (C6).
  - `apps/api/.env`: el contenido de su `.env.example`, con `EXPOSE_ERROR_DETAILS=true` y las variables `SEED_*`.
  - `apps/web/.env` (no `.env.local`), con la URL de la API y un secreto de demostración.
  - Excepciones `!` en los dos `.gitignore`.
  - En el README, la diferencia: `.env` tiene valores desechables listos para evaluar; `.env.example` es la plantilla comentada; `.env.local` son ajustes personales sin versionar.
- **Archivos:** los tres `.env`, `.gitignore`, `apps/web/.gitignore` y `README.md`.
- **Riesgos:**
  - Hay que sobrescribir tu `apps/api/.env`, al que le faltan cuatro variables, así que necesito tu autorización.
  - Tu `apps/web/.env.local` seguirá teniendo prioridad en tu equipo: confirma que su secreto no lo usas en ningún otro sistema.
- **Pruebas:** clon limpio sin copiar nada. Deben funcionar Docker Compose, la migración, la carga y el login, un error 500 debe traer `detail` y `git status` no debe mostrar nada más.

### B3 · Documentación de IA

- **Solución:**
  - `ia/README.md`: herramientas por fase e índice, con cada archivo marcado como literal o reconstrucción.
  - `ia/prompts/`: este prompt de auditoría (literal) y los prompts que recuperes de Claude Code (`%USERPROFILE%\.claude\projects\`) o de ChatGPT.
  - `ia/planes/`: enlaces a `ARCHITECTURE.md`, las 7 ADR y este informe.
  - `ia/decisiones/`: una tabla "propuesta de la IA → decisión → motivo → evidencia".
- **Qué entra en esa tabla:** lo que demuestra el diff `c27f6c5..cff9002`:
  - Se propuso un secreto del servidor y un hash scrypt, y se descartaron en la revisión.
  - Se aceptó la auditoría en el servidor.
  - Se sustituyó el repositorio transaccional único de la carga.
  - Se descartó `POST /load`.
  - Se cambió el UPC numérico por texto y no se valida el dígito verificador.
- **Extractos de conversaciones:** solo si aportas los registros reales. Si no, se declara que no existen.
- **Archivos:** `ia/README.md`, `ia/prompts/auditoria-cumplimiento.md`, `ia/planes/README.md` y `ia/decisiones/revision-y-criterios.md`.
- **Riesgo:** presentar como literal algo reconstruido. Se evita etiquetando cada archivo y enlazando cada afirmación a un commit o un archivo.
- **Pruebas:** cada enlace existe (`git show <hash> --stat`) y ningún texto reconstruido lleva la etiqueta "literal".

### B4 · Tratamiento de las 120 filas

- **Opción A (recomendada):**
  - A1: en el README, la conciliación 120 = 109 + 11, las dos tablas del diagnóstico y la consulta `select line_number, reason_code, reason from catalog_quarantine order by line_number;`.
  - A2, opcional: el motivo `DUPLICATE_ROW` para la línea 17, y advertencias que no bloquean para el dígito verificador (línea 49) y el Id repetido (línea 96).
- **Opción B:** una tabla de staging `catalog_source_rows` con las 120 filas tal como vienen, su estado y el producto creado. Es más literal, pero suma una migración, un repositorio y sus pruebas.
- **Descartadas:**
  - Relajar las restricciones: rompe el UPC único y el DoD de HU-01.
  - Corregir datos de forma automática: inventa valores, y `2026-02-30` y `4.24E+11` no tienen un valor correcto.
- **Archivos:** A1 solo toca `README.md`. A2 toca `classify-catalog.ts`, `quarantine.ts`, `load.ts` y sus tres pruebas. B añade una migración y cambia el módulo `catalog-import`.
- **Riesgos:**
  - A1, ninguno.
  - A2 cambia códigos de motivo. Las pruebas se actualizan porque cambia el comportamiento, no para ocultar un fallo.
  - B añade una migración sin borrar datos.
- **Pruebas:** las actuales ya comprueban las 120 filas, las 11 líneas con su motivo y la idempotencia. Con A2 se añaden casos para el motivo y las advertencias nuevas.

### B5 · Auditoría del formulario (HU-02 #7)

- **Hoy:** el Front envía los 4 campos y la API los cambia por la hora del servidor y el usuario del token.
- **Uso normal:** en la prueba con navegador, lo enviado y lo registrado coincidieron al segundo.
- **Valores distintos:** `addedBy: "otro.usuario"` y `dateAdded: 2020-01-01` se ignoraron sin error.
- **D1, guardar lo que llega:** cumple al pie de la letra, pero permite cambiar la fecha o firmar como otro. Con el contrato de `X-Jwt-Secret`, cualquiera fabrica tokens. No lo recomiendo.
- **D2, eco validado (recomendado para cumplir HU-02 #7):** la API acepta los 4 campos y los guarda tal como llegan si son coherentes. Si no, responde 400 indicando el campo.
  - `addedBy` y `modifiedBy` tienen que ser el usuario del token.
  - Al editar, `dateAdded` y `addedBy` tienen que ser los ya guardados.
  - Las fechas van en UTC ISO 8601, a menos de 300 s de la hora del servidor (configurable) y con `updatedDate` ≥ `dateAdded`.
  - Si no llegan, se usan los del servidor, como hoy.
- **D3, mantener y documentar:** sin riesgo técnico. La desviación se explica en el README y en `ia/`.
- **Archivos (D2):**
  - `product.dto.ts`, `products.controller.ts` y `products.service.ts`, más un validador de auditoría nuevo.
  - `utc-timestamp.ts`, que pasaría a `shared`.
  - Las pruebas de servicio y E2E, ADR-0006 #8 y el README.
  - El Front no cambia.
- **Riesgos (D2):**
  - Un reloj del cliente desfasado haría fallar un guardado legítimo.
  - El contrato crece: la API acepta campos que hoy descarta.
  - Una prueba E2E cambia de expectativa porque cambia el comportamiento pedido.
- **Pruebas (D2):**
  - Valores coherentes → se guardan.
  - Otro usuario, una fecha fuera de tolerancia o editar `dateAdded` → 400.
  - Sin los campos → valores del servidor.

### B6 · HU-E2

- **E2-a (mínimo):** módulo `health` con `GET /health` público. Responde 200 con `{status, api, database, timestamp}`, o 503 si `SELECT 1` falla. No añade dependencias y retira el `AppController` de la plantilla.
- **E2-b (completo):** `apps/api/Dockerfile` multietapa, `.dockerignore` y un servicio `api` en `docker-compose.yml`.
  - Va en el perfil `app`, con `depends_on: db` (healthy) y un `healthcheck` que llama a `/health`.
  - Con el perfil, `docker compose up -d` sigue levantando solo la base de datos, como dice el PDF.
- **Archivos:**
  - E2-a: `src/modules/health/*`, `app.module.ts`, los archivos `app.controller` y `app.service` (se retiran) y `test/app.e2e-spec.ts`.
  - E2-b: `Dockerfile`, `.dockerignore`, `docker-compose.yml` y el README.
- **Riesgos:**
  - E2-a, bajo.
  - E2-b: la imagen descarga los motores de Prisma y el puerto 3000 puede chocar con la API local.
  - Aquí no puedo probar Docker.
- **Pruebas:**
  - Unitaria (BD arriba y abajo) y E2E de `/health` sin token.
  - Con E2-b: `docker compose --profile app up -d --build` debe dejar `api` en `healthy`.

### B7 · Suite Playwright

No es un requisito, pero suma en calidad. Recomiendo versionarla con `e2e/.auth/` ignorado, que tu `.gitignore` local ya excluye. Las pruebas `@visual` deberían quedar fuera de la ejecución por defecto, porque sus capturas dependen de la plataforma. Es tu trabajo: el commit lo decides tú.

### B8 · Documentación técnica

- Marcar las ADR implementadas como "Aceptada" y marcar sus acciones.
- Actualizar el estado de `ARCHITECTURE.md` y corregir ADR-0006 #7.
- Reemplazar `apps/api/README.md`.
- Riesgo: bajo, porque solo cambia documentación.

## Decisiones que necesito antes de la Etapa 2

No modificaré ningún archivo hasta que respondas estas siete preguntas. Los commits y los pushes los haces tú.

| # | Decisión | Opciones | Mi recomendación |
| --- | --- | --- | --- |
| 1 | ¿Seguimos, aunque los commits de después de las 10:00 p. m. (hora de El Salvador) no cuenten para la nota? | Sí, para la defensa · No | Sí, empezando por B1, B2, B3 y B4-A1 |
| 2 | ¿Puedo sobrescribir tu `apps/api/.env` y crear `.env` y `apps/web/.env` con valores de demostración? | Sí · No | Sí |
| 3 | ¿Qué tratamiento das al CSV? | A1 · A1 + A2 · B | A1, y A2 si hay tiempo |
| 4 | ¿Qué hacemos con la auditoría del formulario? | D2 (eco validado) · D3 (mantener y documentar) | D2 si priorizas cumplir al pie de la letra; D3 si prefieres no tocar la lógica |
| 5 | ¿Qué alcance tiene HU-E2? | E2-a · E2-a + E2-b | E2-a + E2-b: solo E2-b cumple "usado como healthcheck" |
| 6 | ¿Puedes aportar los historiales reales de Claude Code o ChatGPT? | Sí · No | Si no, `ia/` solo tendrá reconstrucciones etiquetadas y este prompt literal |
| 7 | ¿Autorizas actualizar la documentación técnica (B8)? | Sí · No | Sí |

La suite Playwright (B7) y el historial de commits (B9) quedan en tus manos.
