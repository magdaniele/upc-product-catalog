# ADR-0004: Validación en tres niveles

**Estado:** Aceptada. Aprobada en la revisión del 2026-11-27 e implementada el mismo día.
**Fecha:** 2026-11-27
**Decisores:** responsable técnico del proyecto

## Contexto

- HU-02 pide:
  - Validar los campos obligatorios en el Front y en la API, respondiendo 400 e indicando qué campo falta.
  - UPC único.
  - Que la subcategoría pertenezca a la categoría.
  - 404 para los identificadores que no existen.
- El CSV trae anomalías:
  - UPC con una letra, en notación científica, con espacios o sin ceros iniciales.
  - Campos obligatorios vacíos.
  - Fechas inválidas.

  La API y la carga deben aplicar las mismas reglas.
- Las validaciones y el manejo de errores pesan el 10 % de la evaluación.
- `class-validator` y `class-transformer` no están instalados.

## Decisión

1. **Nivel 1, forma (presentation):**
   - DTOs con `class-validator` y un `ValidationPipe` global (`whitelist: true`, `transform: true`, `forbidNonWhitelisted: false`).
   - Responde 400 con un mensaje en español por cada campo.
   - El campo `token` del cuerpo lo consume el guard antes del pipe y después se descarta.
   - Los campos de auditoría (`dateAdded`, `updatedDate`, `addedBy` y `modifiedBy`) no forman parte de los DTOs: si el Front los envía, el pipe los descarta sin error, porque los fija el servidor (ADR-0006).
2. **Nivel 2, negocio (domain y application):**
   - Los value objects y las invariantes de `Product` viven en domain. Por ejemplo, `Upc` exige exactamente 12 dígitos después de recortar los espacios, sin validar el dígito verificador (punto 5).
   - Las reglas que necesitan datos viven en `ProductsService`: UPC único, pertenencia de la subcategoría y existencia del producto.
   - Ambos lanzan errores de dominio (409, 400 o 404, según ADR-0005).
   - La carga del CSV no reimplementa estas reglas: clasifica las filas con `Upc` y registra cada producto mediante el caso de uso de `ProductsService`, que aplica los niveles 2 y 3 igual que la API (ADR-0007).
3. **Nivel 3, integridad (base de datos):**
   - Restricciones: PK, `UNIQUE` del UPC, FK compuesta subcategoría–categoría, `NOT NULL` y `CHECK` de formato. `upc_code` es `VARCHAR(12)` con un `CHECK` de 12 dígitos (modelo en `ARCHITECTURE.md` §7.5).
   - El repositorio traduce las violaciones (por ejemplo, `P2002` en una carrera de concurrencia).
4. **Cada regla vive en un nivel.** Un nivel superior solo la repite si hace falta para dar un mensaje claro antes de llegar a la base de datos.
5. **El dígito verificador del UPC (GS1) no se valida.** El enunciado solo exige 12 dígitos y unicidad, así que un UPC con el dígito verificador incorrecto se acepta, tanto en la API como en la carga (Id 106 del CSV). Validarlo sería una regla nueva que necesita autorización.

## Opciones consideradas (librería del nivel 1)

### Opción A: `class-validator` 0.15.1 + `class-transformer` 0.5.1 (recomendada)

| Dimensión | Evaluación |
|---|---|
| Complejidad | Baja |
| Costo | Dos dependencias CommonJS sin advisories conocidos |
| Escalabilidad | Buena |
| Familiaridad | Muy alta: es el estándar de NestJS |

**A favor:** integración nativa con `ValidationPipe`, mensajes por campo, y es lo que espera un evaluador de NestJS.
**En contra:** se basa en decoradores, y `class-transformer` no se publica desde 2022 (aunque es estable).

### Opción B: Zod con un pipe propio

| Dimensión | Evaluación |
|---|---|
| Complejidad | Media |
| Costo | Una dependencia, más un pipe y un formato de errores propios |
| Escalabilidad | Buena |
| Familiaridad | Media en NestJS |

**A favor:** los esquemas podrían compartirse con el Front.
**En contra:** es menos idiomático en NestJS 11 y no está previsto compartir esquemas.

### Opción C: Validación manual en pipes

| Dimensión | Evaluación |
|---|---|
| Complejidad | Media |
| Costo | Sin dependencias, pero con más código propio |
| Escalabilidad | Baja |
| Familiaridad | Alta |

**En contra:** es más fácil dejar huecos y los mensajes salen inconsistentes.

## Análisis de trade-offs

La opción A minimiza el código propio y las sorpresas para el evaluador. B solo compensaría si se compartieran esquemas con el Front. C ahorra dependencias a costa de más superficie de errores.

## Consecuencias

- **Más fácil:** respuestas 400 consistentes y por campo, y reglas de negocio que se prueban sin HTTP.
- **Más difícil:** mantener alineados los mensajes del Front y de la API.
- **Decidido en la revisión:** no se valida el dígito verificador del UPC (punto 5).

## Acciones

1. [x] Instalar en `apps/api`, con versión exacta y en la tarea que implemente esta ADR, `class-validator@0.15.1` y `class-transformer@0.5.1`.
2. [x] Registrar el `ValidationPipe` global. Se registró con `APP_PIPE` en `AppModule`, no en `main.ts`, así que también se aplica en las pruebas E2E, que no pasan por `main.ts`.
3. [x] Crear el value object `Upc` con sus pruebas (tarea de productos), incluido un UPC con el dígito verificador incorrecto que se acepta.
