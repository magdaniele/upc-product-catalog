# ADR-0004: Validación en tres niveles

**Estado:** Propuesta (pendiente de aprobación; incluye dos dependencias nuevas)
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
2. **Nivel 2, negocio (domain y application):**
   - Los value objects y las invariantes de `Product` viven en domain. Por ejemplo, `Upc` exige 12 dígitos después de normalizar.
   - Las reglas que necesitan datos viven en `ProductsService`: UPC único, pertenencia de la subcategoría y existencia del producto.
   - Ambos lanzan errores de dominio (409, 400 o 404, según ADR-0005).
   - La carga del CSV reutiliza las mismas reglas de dominio.
3. **Nivel 3, integridad (base de datos):**
   - Restricciones: PK, `UNIQUE` del UPC, FK compuesta subcategoría–categoría, `NOT NULL` y `CHECK` de formato.
   - El repositorio traduce las violaciones (por ejemplo, `P2002` en una carrera de concurrencia).
4. **Cada regla vive en un nivel.** Un nivel superior solo la repite si hace falta para dar un mensaje claro antes de llegar a la base de datos.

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
- **Pendiente:** decidir si se valida el dígito verificador del UPC (estándar GS1). La fila 106 del CSV no lo cumple.

## Acciones

1. [ ] Aprobar e instalar en `apps/api`, con versión exacta, `class-validator@0.15.1` y `class-transformer@0.5.1`.
2. [ ] Registrar el `ValidationPipe` global en `main.ts`.
3. [ ] Crear el value object `Upc` con sus pruebas (tarea de productos).
