# ADR-0005: Errores de dominio y filtro global de excepciones

**Estado:** Aceptada con la opción B. Implementada el 2026-11-27. El `.env` versionado de la API activa `EXPOSE_ERROR_DETAILS=true` para la evaluación.
**Fecha:** 2026-11-27
**Decisores:** responsable técnico del proyecto

## Contexto

- Se necesitan respuestas 400, 401, 403, 404 y 409 coherentes (HU-02, HU-03 y HU-04) sin que el dominio dependa de HTTP.
- HU-02 #10 pide que, ante un error inesperado, la respuesta incluya "el mensaje técnico completo del error (incluido el detalle)". Eso puede filtrar información interna: rutas, consultas, versiones y nombres de tablas.
- Las restricciones del proyecto prohíben exponer credenciales en los logs.

## Decisión

1. **En `shared/domain`:** una clase abstracta `DomainError` con subclases semánticas:

   | Subclase | Código HTTP |
   |---|---|
   | `NotFoundError` | 404 |
   | `ConflictError` | 409 |
   | `BusinessRuleError` | 400 |
   | `InvalidCredentialsError` | 401 |

   El 403 lo emite el `RolesGuard`, que pertenece a presentation.
2. **En `shared/presentation`:** un filtro global (`APP_FILTER`).
   - Traduce cada `DomainError` a su código HTTP.
   - Respeta las `HttpException` de Nest (validación y guards).
   - Convierte cualquier otro error en 500 y registra el stack.
3. **Formato único de respuesta:** `{ statusCode, error, message, path, timestamp }`. En un 400 de validación, `message` puede ser una lista.
4. **Traducción en los repositorios:** los errores conocidos de Prisma se convierten en errores de dominio (`P2002` → `ConflictError`, `P2025` → `NotFoundError`).
5. **Detalle técnico:** se incluye un campo `detail` solo si `EXPOSE_ERROR_DETAILS=true` (opción B).
6. **Logs:** nunca registran cuerpos con credenciales, tokens, el secreto ni la URL de conexión.

## Opciones consideradas (detalle técnico, HU-02 #10)

### Opción A: Incluir siempre el detalle técnico

| Dimensión | Evaluación |
|---|---|
| Complejidad | Baja |
| Costo | Fuga de información interna en cualquier entorno |
| Escalabilidad | — |
| Familiaridad | Alta |

**A favor:** cumple el texto literal del enunciado.
**En contra:** en producción facilita el reconocimiento del sistema a un atacante.

### Opción B: `detail` controlado por `EXPOSE_ERROR_DETAILS` (recomendada)

| Dimensión | Evaluación |
|---|---|
| Complejidad | Baja: una variable y una rama en el filtro |
| Costo | Mínimo |
| Escalabilidad | — |
| Familiaridad | Alta |

**A favor:**
- Cumple el criterio con el flag activado en el `.env` de evaluación.
- Está desactivado por defecto.
- El riesgo queda documentado en el README.

**En contra:** el `.env` de evaluación lleva el flag activado y hay que acordarse de desactivarlo fuera de ese entorno.

### Opción C: No incluirlo nunca; devolver un identificador de correlación

| Dimensión | Evaluación |
|---|---|
| Complejidad | Media |
| Costo | Bajo |
| Escalabilidad | Buena |
| Familiaridad | Media |

**A favor:** es la práctica más segura, y soporte encuentra el detalle en los logs.
**En contra:** no cumple el criterio literal del enunciado.

## Análisis de trade-offs

La opción B satisface al evaluador sin convertir la fuga de información en el comportamiento por defecto. La opción C es preferible en un sistema real y queda como evolución natural.

## Consecuencias

- **Más fácil:**
  - Hay un solo lugar para el formato de errores y para la política de detalle.
  - El dominio se prueba sin HTTP.
- **Más difícil:** cada error nuevo necesita su correspondencia en el filtro (se cubre con una prueba unitaria del filtro).
- **A revisar:** pasar a la opción C fuera de la prueba técnica.

## Acciones

1. [x] Crear la jerarquía `DomainError` y el filtro global con sus pruebas.
2. [ ] Añadir `EXPOSE_ERROR_DETAILS` a la validación de configuración y al `.env.example`. Está en `apps/api/.env.example` y en `apps/api/.env`; la validación de configuración (`ARCHITECTURE.md` §7.2) no se implementó.
3. [x] Explicar la decisión en "Supuestos y decisiones" del README.
