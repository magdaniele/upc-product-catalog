# ADR-0007: Carga inicial idempotente con cuarentena

**Estado:** Aceptada. Aprobada en la revisión del 2026-11-27 con los ajustes de esta versión e implementada el mismo día. El resultado real coincide con la tabla "Resultado esperado con el CSV actual".
**Fecha:** 2026-11-27 (revisada el mismo día)
**Decisores:** responsable técnico del proyecto

## Contexto

- HU-01 pide:
  - Cargar todas las filas de `data/productos.csv` "tal como vienen", porque es la fuente oficial y no se quiere perder ningún registro (#3).
  - Un resumen con la cantidad de categorías, subcategorías y productos cargados (#4).
  - Poder repetir la carga sin duplicar información (#5).
  - Que al terminar existan `admin@prueba.local` y `manager@prueba.local` (#6).
  - Un comando de carga documentado en el README (Definition of Done).
- Las reglas de negocio exigen `UpcCode`, `CategoryCode` y `SubCategoryCode`, un UPC de 12 dígitos único y una subcategoría que pertenezca a la categoría. Las fechas van en UTC ISO 8601 (`YYYY-MM-DDTHH:mm:ssZ`).
- El mecanismo de carga queda a criterio del candidato. `POST /load` es opcional y, si existe, debe poder ejecutarse sin token.
- Las restricciones del proyecto prohíben poner credenciales en el código.
- El CSV tiene 120 filas de datos. Estas se apartan del formato esperado (la línea es la del archivo, contando el encabezado como línea 1):

  | Caso | Línea (Id) | Resultado con esta ADR |
  |---|---|---|
  | Fila idéntica a la de la línea 3 | 17 (Id 2) | Cuarentena: UPC duplicado |
  | Mismo UPC que la línea 10 (Id 9), en otro producto | 11 (Id 101) | Cuarentena: UPC duplicado |
  | Mismo Id en dos productos distintos | 59 y 96 (Id 50) | Se cargan los dos: el Id del CSV es una referencia no única |
  | UPC de 11 dígitos (el de la línea 24 sin el cero inicial) | 32 (Id 103) | Cuarentena: UPC inválido |
  | UPC en notación científica (`4.24E+11`) | 39 (Id 104) | Cuarentena: UPC inválido |
  | UPC con una letra O en lugar de un cero | 45 (Id 105) | Cuarentena: UPC inválido |
  | UPC con el dígito verificador incorrecto | 49 (Id 106) | Se carga: el dígito verificador no se valida (ADR-0004) |
  | UPC con espacios alrededor | 54 (Id 107) | Se carga tras recortar los espacios |
  | Códigos en minúsculas (`lac`, `lac-yog`) | 62 (Id 108) | Se carga tras pasarlos a mayúsculas |
  | Comas o comillas escapadas en la descripción | 67 (Id 109) y 72 (Id 110) | Se cargan: es CSV válido (RFC 4180) |
  | Descripción vacía | 76 (Id 111) | Se carga: la descripción no es obligatoria |
  | Subcategoría `LAC-LEC` con la categoría `BEB` | 81 (Id 112) | Cuarentena: la subcategoría pertenece a `LAC` |
  | `CategoryCode` vacío | 86 (Id 113) | Cuarentena: obligatorio vacío |
  | `SubCategoryCode` vacío | 91 (Id 114) | Cuarentena: obligatorio vacío |
  | Fecha inexistente (`2026-02-30`) | 101 (Id 115) | Cuarentena: fecha inválida |
  | Fecha en otro formato (`15/03/2026 10:00`) | 106 (Id 116) | Cuarentena: fecha inválida |
  | `UpdatedDate` anterior a `DateAdded` | 111 (Id 117) | Se carga con una advertencia |
  | Coma sin comillas en la descripción (10 columnas) | 116 (Id 118) | Cuarentena: fila mal formada |

- "Cargar todo tal como viene" choca con las reglas de integridad: no se puede tener un UPC único y, a la vez, cargar los duplicados.

## Decisión

1. **Módulo `catalog-import`.** No tiene capa de presentation ni depende de `auth`.

   | Capa | Contenido |
   |---|---|
   | domain | Funciones puras que normalizan y clasifican cada fila como válida, en cuarentena (con sus motivos) o con advertencias. Reutiliza el value object `Upc` de `products` |
   | application | `CatalogImportService.run()`, que orquesta las fases y devuelve el resumen. Puertos `CatalogSource` (filas crudas con su número de línea) y `QuarantineRepository` |
   | infrastructure | `CsvCatalogSource` (`csv-parse`, RFC 4180) y `PrismaQuarantineRepository`, que solo escribe en la tabla de cuarentena |

2. **Escritura mediante casos de uso de aplicación.** `catalog-import` no escribe en tablas ajenas: usa los servicios que exportan los módulos dueños.
   - `CategoriesService.ensure(code)` crea la categoría si no existe.
   - `SubcategoriesService.ensure(categoryCode, code)` crea la subcategoría si no existe, y la rechaza si ya existe con otra categoría.
   - `ProductsService` ofrece un caso de uso de carga por UPC (`upsertFromCatalog`). Aplica las mismas validaciones que la API, crea el producto si el UPC no existe y, si existe, lo actualiza con los valores del CSV. Devuelve si lo creó, lo actualizó o no hubo cambios.
   - La auditoría de la carga (`DateAdded`, `UpdatedDate`, `AddedBy` y `ModifiedBy`) se toma del CSV, que es la fuente oficial. La regla de ADR-0006 de que la fija el servidor se aplica a las peticiones de la API.
3. **Ejecución por CLI, sin endpoint.**
   - `src/load.ts` crea un contexto de Nest sin servidor HTTP (`NestFactory.createApplicationContext`), con un módulo raíz propio que importa la configuración, `catalog-import` y `auth`.
   - Ejecuta la carga del catálogo y después la provisión de usuarios de `auth`, imprime el resumen y cierra el contexto.
   - Un script de `apps/api/package.json` (`catalog:load`), con un alias en la raíz del monorepo, compila y ejecuta `src/load.ts`. El comando se documenta en el README.
   - No se expone `POST /load`.
   - El proceso termina con un código distinto de 0 solo ante un error técnico, por ejemplo si no encuentra el CSV o la base de datos. Las filas en cuarentena no son un error.
4. **Se procesan todas las filas, en cuatro fases:**
   1. **Clasificar**, sin escribir nada. Se recorre el archivo en orden y cada fila pasa estas reglas; la primera que falla la manda a cuarentena con su motivo.
      1. Tiene el mismo número de columnas que el encabezado.
      2. Normalización: se recortan los espacios de todos los campos y los códigos de categoría y subcategoría pasan a mayúsculas.
      3. `UpcCode`, `CategoryCode` y `SubCategoryCode` no están vacíos.
      4. El UPC tiene exactamente 12 dígitos. El dígito verificador no se valida.
      5. `DateAdded` y `UpdatedDate` están en UTC ISO 8601 estricto (`YYYY-MM-DDTHH:mm:ssZ`) y son fechas reales.
      6. La subcategoría es coherente: la primera fila válida que la menciona fija su categoría, y las siguientes con otra categoría van a cuarentena.
      7. El UPC no está repetido: gana la primera fila válida con ese UPC, y las siguientes van a cuarentena indicando qué línea se cargó.

      Una fila con `UpdatedDate` anterior a `DateAdded` se carga, y el resumen la informa como advertencia.
   2. **Registrar**, en este orden, las categorías, las subcategorías y los productos de las filas válidas, mediante los casos de uso del punto 2. Si un caso de uso rechaza una fila con un error de dominio, la fila pasa a cuarentena con ese motivo y la carga continúa.
   3. **Reemplazar la cuarentena:** en una transacción sobre la tabla de `catalog-import`, se borra la de la ejecución anterior y se guarda la actual, con el número de línea, la fila original sin modificar y los motivos.
   4. **Resumir:** categorías, subcategorías y productos (creados, actualizados y sin cambios), filas en cuarentena agrupadas por motivo, advertencias y usuarios provisionados. Las filas cargadas más las filas en cuarentena suman el total del archivo.

   Así, cada fila termina en el catálogo o en la cuarentena, y ninguna se pierde.
5. **Idempotencia.** Repetir la carga deja el mismo estado.
   - Las categorías se identifican por código, las subcategorías por código (con su categoría), los productos por UPC y los usuarios por nombre de usuario.
   - Si un producto ya existe, el CSV prevalece: sus valores sustituyen a los de la base de datos. El UUID interno no cambia entre ejecuciones.
   - La cuarentena se reemplaza en cada ejecución.

   Una segunda ejecución sobre el mismo CSV, sin cambios intermedios desde la API, no crea ni actualiza nada y vuelve a poner en cuarentena las mismas filas.
6. **Sin transacción global.** Las escrituras pasan por servicios de varios módulos, y las transacciones no cruzan módulos (`ARCHITECTURE.md` §7.3). No hace falta: cada fila se valida antes de escribirse y cada escritura es idempotente, así que si la carga se interrumpe, volver a ejecutarla lleva al mismo estado final.
7. **Usuarios (HU-01 #6):**
   - `auth` expone una provisión idempotente: crea cada usuario si no existe y, si ya existe, le deja la contraseña y el rol configurados.
   - Las credenciales salen de variables de entorno, con los nombres `SEED_ADMIN_USERNAME`, `SEED_ADMIN_PASSWORD`, `SEED_MANAGER_USERNAME` y `SEED_MANAGER_PASSWORD`. Si falta alguna, `src/load.ts` termina con un error claro antes de empezar.
   - Se almacenan según la política #5 de ADR-0006.

### Resultado esperado con el CSV actual

| Concepto | Primera ejecución | Segunda ejecución |
|---|---|---|
| Filas procesadas | 120 | 120 |
| Productos | 109 creados, dos de ellos normalizados (Id 107 y 108) | 109 sin cambios |
| Categorías | 5 creadas: `BEB`, `LAC`, `LIM`, `PAN` y `SNK` | 5 sin cambios |
| Subcategorías | 17 creadas | 17 sin cambios |
| Cuarentena | 11 filas: 2 por UPC duplicado, 3 por UPC inválido, 2 por obligatorio vacío, 2 por fecha inválida, 1 por subcategoría de otra categoría y 1 mal formada | Las mismas 11 |
| Advertencias | 1 (Id 117) | 1 (Id 117) |
| Usuarios | 2 creados | 2 sin cambios |

## Opciones consideradas

### Mecanismo de ejecución

| Opción | A favor | En contra |
|---|---|---|
| **A. CLI con `src/load.ts` (elegida)** | No expone nada por HTTP; se documenta en el README; reutiliza los módulos de Nest sin levantar el servidor | El evaluador tiene que ejecutar un comando |
| B. `POST /load` público | Cómodo para el evaluador | Cualquiera puede volver a cargar o alterar datos sin autenticarse |
| C. `prisma db seed` | Encaja con las migraciones | Saca las reglas de negocio de la arquitectura de módulos |

### Escritura del catálogo

| Opción | A favor | En contra |
|---|---|---|
| **A. Casos de uso de aplicación de cada módulo (elegida)** | La carga aplica las mismas reglas que la API; cada tabla la escribe su módulo dueño; no hay excepciones a ADR-0001 | No hay "todo o nada": una carga interrumpida queda parcial hasta la siguiente ejecución |
| B. Repositorio propio de la carga que escribe todas las tablas en una transacción (versión anterior de esta ADR) | Todo o nada | Es una excepción a la propiedad de tablas y duplica la escritura de productos fuera de su módulo |

### Tratamiento de las filas inválidas

| Opción | A favor | En contra |
|---|---|---|
| **A. Cuarentena con motivos (elegida)** | No se pierde ningún registro y se mantiene la integridad | Necesita una tabla más |
| B. Rechazar y solo informar | Simple | Se pierden registros: incumple HU-01 #3 |
| C. Cargar todo relajando restricciones | Cumple el texto literal | Rompe el UPC único y la relación categoría–subcategoría |

### UPC duplicado dentro del CSV

| Opción | Evaluación |
|---|---|
| **Gana la primera fila válida y las demás van a cuarentena (elegida)** | Determinista; el motivo indica qué línea se cargó |
| Gana la última | Depende del orden del archivo y no es evidente |
| Todas van a cuarentena | Pierde también un producto válido |

### Producto que ya existe en la base de datos

| Opción | Evaluación |
|---|---|
| **El CSV prevalece (elegida)** | Idempotente y coherente con que el CSV sea la fuente oficial. Sobrescribe los cambios hechos desde la API en esos UPC y vuelve a crear los productos borrados |
| Solo insertar los que no existen | También es idempotente y respeta los cambios de la API, pero una corrección en el CSV nunca llega al catálogo. Pasar a esta opción solo afecta al caso de uso de carga |

### Parser de CSV

| Opción | Evaluación |
|---|---|
| **`csv-parse` 7.0.3 (elegida)** | RFC 4180 completo; se puede usar desde CommonJS |
| Parser propio | Sin dependencias, pero arriesgado con las comillas escapadas y las filas mal formadas |

## Análisis de trade-offs

- La cuarentena resuelve la contradicción del enunciado: todas las filas quedan registradas, en el catálogo o en la cuarentena con su motivo, y el catálogo mantiene sus reglas.
- Escribir mediante los casos de uso cuesta la transacción global, pero elimina la excepción a la propiedad de tablas y garantiza que la carga y la API aplican las mismas reglas. Con 120 filas, el coste de llamar a los servicios fila a fila es irrelevante.
- El CLI evita un endpoint público que modifica datos y separa la carga de la autenticación: `catalog-import` no conoce a `auth`, y es `src/load.ts` quien compone las dos cosas.
- La normalización (espacios y mayúsculas) es un supuesto: entiende "tal como vienen" como "sin perder datos", no como "sin tocar el formato". Se documenta en el README junto con el dígito verificador.

## Consecuencias

- **Más fácil:**
  - Defender la carga, porque cada fila tiene un destino y un motivo visibles.
  - Repetirla sin miedo.
  - Cambiar una regla de productos en un solo sitio, porque la API y la carga la comparten.
- **Más difícil:**
  - Una carga interrumpida queda parcial hasta la siguiente ejecución.
  - Repetir la carga sobrescribe, en los UPC del CSV, los cambios hechos desde la API y vuelve a crear los productos borrados.
- **A revisar:** pasar a "solo insertar" si hay que conservar los cambios de la API al repetir la carga.

## Acciones

1. [x] Instalar `csv-parse@7.0.3` (versión exacta) en la tarea de la carga.
2. [x] Crear la tabla de cuarentena (`ARCHITECTURE.md` §7.5). Quedó en su propia migración, `20261127235435_create_catalog_quarantine`.
3. [x] Implementar `ensure` en `categories` y `subcategories`, y el caso de uso de carga en `ProductsService`.
4. [x] Implementar `catalog-import`, `src/load.ts` y el script de carga, con su alias en la raíz.
5. [x] Probar la clasificación con las filas de la tabla del contexto, sin base de datos, y la idempotencia contra PostgreSQL (dos ejecuciones, mismo estado).
6. [x] Documentar en el README el comando, el resultado esperado y los supuestos (normalización y dígito verificador).
