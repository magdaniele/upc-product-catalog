# ADR-0007: Carga inicial idempotente con cuarentena

**Estado:** Propuesta (pendiente de aprobación)
**Fecha:** 2026-11-27
**Decisores:** responsable técnico del proyecto

## Contexto

- HU-01 pide:
  - Cargar todas las filas de `data/productos.csv` "tal como vienen", porque es la fuente oficial y no se quiere perder ningún registro.
  - Poder repetir la carga sin duplicar información.
  - Mostrar un resumen con las cantidades de categorías, subcategorías y productos.
  - Que al terminar existan `admin@prueba.local` y `manager@prueba.local`.
- Las reglas de negocio exigen `UpcCode`, `CategoryCode` y `SubCategoryCode` obligatorios, un UPC único y que la subcategoría pertenezca a la categoría.
- El CSV tiene 120 filas: 100 correctas y 20 con anomalías:

  | Anomalía | Filas (Id) |
  |---|---|
  | Duplicados | 2 (fila idéntica), 50 (mismo Id en dos productos), UPC repetido en 9 y 101 |
  | UPC inválido | 103 (11 dígitos), 104 (notación científica), 105 (letra O), 106 (dígito verificador), 107 (espacios), 118 (columnas corridas por una coma sin comillas) |
  | Obligatorios vacíos | 113, 114 |
  | Código en minúsculas | 108 |
  | Subcategoría de otra categoría | 112 |
  | Fechas inválidas o incoherentes | 115, 116, 117 |
  | Comas y comillas escapadas (válidas, pero rompen un `split(',')`) | 109, 110 |

- "Cargar todo tal como viene" contradice esas reglas de integridad.
- El mecanismo de carga queda a criterio del candidato. Si es un endpoint, debe poder ejecutarse sin token.
- Las restricciones del proyecto prohíben poner credenciales en el código.

## Decisión

1. **Módulo `catalog-import`:**

   | Capa | Contenido |
   |---|---|
   | domain | Normalización y clasificación de filas (funciones puras), reutilizando `Upc` y las reglas de `products` |
   | application | `CatalogImportService.run()`, que devuelve el resumen. Puertos `CatalogSource` (filas crudas) y `CatalogImportRepository` (escritura en bloque) |
   | infrastructure | `CsvCatalogSource` (`csv-parse`, RFC 4180) y `PrismaCatalogImportRepository` (una sola transacción) |
   | presentation | Comando CLI. `LoadController` (`POST /load`, `@Public()`) solo si se aprueba |

2. **Entrada principal: un comando CLI** (`pnpm --filter api run catalog:load`, con un alias en la raíz). Arranca Nest sin HTTP (`NestFactory.createApplicationContext`) e imprime el resumen.
3. **Normalización:** recortar espacios, pasar los códigos a mayúsculas y exigir fechas ISO 8601 en UTC estrictas.
4. **Clasificación de cada fila:**
   - Si es válida, se carga.
   - Si es inválida o entra en conflicto, va a una tabla de cuarentena con la fila original (texto crudo y número de línea) y los motivos.

   Así no se pierde ninguna fila.
5. **Idempotencia:**
   - Upsert por clave natural: la categoría por código, la subcategoría por (categoría, código) y el producto por UPC.
   - La cuarentena se reemplaza en cada ejecución.

   Repetir la carga deja el mismo estado.
6. **Una única transacción:** o se carga todo o nada.
7. **Resumen:**
   - Por entidad: creados, actualizados y sin cambios.
   - Rechazados, agrupados por motivo.
8. **Usuarios:**
   - `auth` expone una provisión idempotente.
   - Las credenciales iniciales salen de variables de entorno. Nombres tentativos: `SEED_ADMIN_USERNAME`, `SEED_ADMIN_PASSWORD`, `SEED_MANAGER_USERNAME` y `SEED_MANAGER_PASSWORD`.
   - Se almacenan según la política #5 de ADR-0006.
9. **Excepción a ADR-0001:** el repositorio de la carga escribe en las tablas de `categories`, `subcategories` y `products` para poder hacerlo en una sola transacción. Las reglas siguen siendo las del dominio de `products`.

## Opciones consideradas

### Mecanismo de ejecución

| Opción | A favor | En contra |
|---|---|---|
| **A. Comando CLI (recomendada)** | No expone nada por HTTP; se documenta en el README; reutiliza el contenedor de Nest | El evaluador tiene que ejecutar un comando |
| B. `POST /load` público | Cómodo para el evaluador | Cualquiera puede volver a cargar o alterar datos sin autenticarse |
| C. `prisma db seed` | Encaja con las migraciones | Saca las reglas de negocio de la arquitectura de módulos |

### Tratamiento de las filas inválidas

| Opción | A favor | En contra |
|---|---|---|
| **A. Cuarentena con motivos (recomendada)** | No se pierde ningún registro y se mantiene la integridad | Necesita una tabla más |
| B. Rechazar y solo informar | Simple | Se pierden registros: incumple HU-01 #3 |
| C. Cargar todo relajando restricciones | Cumple el texto literal | Rompe el UPC único y la relación categoría–subcategoría |

### UPC duplicado dentro del CSV

| Opción | Evaluación |
|---|---|
| **Gana la primera fila y las demás van a cuarentena (recomendada)** | Determinista, y el resumen explica el motivo |
| Gana la última | Depende del orden del archivo y no es evidente |
| Todas van a cuarentena | Pierde también un producto válido |

### Parser de CSV

| Opción | Evaluación |
|---|---|
| **`csv-parse` 7.0.3 (recomendada)** | RFC 4180 completo; se puede usar desde CommonJS |
| Parser propio | Sin dependencias, pero arriesgado con las comillas escapadas y las filas mal formadas |

## Análisis de trade-offs

La cuarentena resuelve la contradicción del enunciado: todas las filas quedan registradas (en el catálogo o en cuarentena) y el catálogo mantiene las reglas. El comando CLI evita un endpoint público que modifica datos. Si el evaluador lo prefiere, `POST /load` reutiliza el mismo servicio de aplicación sin duplicar lógica.

## Consecuencias

- **Más fácil:** defender la carga, porque cada rechazo tiene un motivo visible, y repetirla sin miedo.
- **Más difícil:** depende de decisiones del modelo de datos (tabla de cuarentena, UPC como texto, FK compuesta), y la carga conoce varias tablas, una excepción acotada.
- **A revisar:** si conviene exponer `POST /load` para la evaluación.

## Acciones

1. [ ] Aprobar el mecanismo, el tratamiento de las filas inválidas y el criterio para los duplicados.
2. [ ] Aprobar `csv-parse@7.0.3` (versión exacta).
3. [ ] Definir la tabla de cuarentena en la tarea de modelo de datos.
4. [ ] Escribir las pruebas de clasificación usando como casos las 20 filas anómalas del CSV.
5. [ ] Documentar el comando de carga en el README.
