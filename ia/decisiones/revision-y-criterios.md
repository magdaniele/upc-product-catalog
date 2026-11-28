# Qué se aceptó, modificó y descartó de lo que propuso la IA

Las propuestas de la IA se revisaron antes de aplicarlas, y varias cambiaron en esa revisión. La sección 1 se puede comprobar con el historial de Git. La sección 3 se puede comprobar con los prompts literales de la auditoría. La sección 2 es un resumen del candidato. La sección 4 es una reconstrucción documental: su evidencia está en el repositorio y en los resultados de las pruebas.

## 1. Revisión de la arquitectura (commits `c27f6c5` → `cff9002`)

**Tipo:** evidencia de Git. `c27f6c5` es la primera versión de la arquitectura y de las ADR. `cff9002` es la versión ajustada tras la revisión del mismo día. Cada fila se comprueba con el comando de su columna de evidencia.

| # | Propuesta en la primera versión | Decisión en la revisión | Motivo | Evidencia |
|---|---|---|---|---|
| 1 | ADR-0006 #2: **mitigar** el secreto JWT. Exigir `X-Jwt-Secret`, responder 401 si no coincide con un `JWT_SECRET` del servidor y firmar siempre con ese secreto | **Modificada:** se cumple al pie de la letra y la API firma y valida con el secreto que recibe | Es el contrato del enunciado y el Front del evaluador depende de él. El riesgo queda documentado | `git diff c27f6c5 cff9002 -- docs/decisions/0006-autenticacion-y-politicas-del-enunciado.md` |
| 2 | ADR-0006 #5: **mitigar** las contraseñas con un hash `scrypt` y un comando de restablecimiento para soporte | **Modificada:** se guardan legibles, como exige el enunciado, y se comparan en tiempo constante | El enunciado pide que soporte pueda leer la contraseña en la base de datos | Mismo diff |
| 3 | ADR-0006 #8: **mitigar** la auditoría. El servidor fija `addedBy` y `modifiedBy` con el usuario del token, y las fechas con su reloj | **Aceptada** como "desviación aprobada" de HU-02 #7 | Si no, cualquier cliente podría falsificar la auditoría | Mismo diff |
| 4 | ADR-0006 #4 y #7: aceptar el token en el body y en Bearer, y añadir `DELETE /products/:id` junto al `GET /products/:id/delete` | **Aceptada** como "ajuste compatible" | Resuelve la contradicción del borrado (un GET no lleva body) sin romper a un cliente que siga el enunciado al pie de la letra | Mismo diff |
| 5 | ADR-0006 #1, #3, #6 y #9: cumplir el login por GET, el token sin expiración, los dos mensajes de 401 y el CORS abierto | **Aceptada** | Son criterios explícitos del enunciado | Mismo diff |
| 6 | ADR-0007: un repositorio propio de la carga (`PrismaCatalogImportRepository`) que escribe todas las tablas en una sola transacción | **Modificada:** la carga escribe mediante los casos de uso de cada módulo, sin transacción global | Cada tabla la escribe su módulo y la carga aplica las mismas reglas que la API. La idempotencia permite repetirla si se interrumpe | `git diff c27f6c5 cff9002 -- docs/decisions/0007-carga-inicial-idempotente.md` |
| 7 | ADR-0007: `LoadController` (`POST /load`, público) "solo si se aprueba" | **Descartada:** la carga es solo un comando | Sería un endpoint sin token que modifica datos | Mismo diff |
| 8 | `ARCHITECTURE.md`: la primera versión no fijaba el tipo del UPC | **Añadida:** `VARCHAR(12)` con `CHECK` de 12 dígitos, en lugar del campo numérico que sugiere el enunciado | El CSV trae `010433218194`, y un número pierde el cero inicial | `git diff c27f6c5 cff9002 -- docs/ARCHITECTURE.md` |
| 9 | ADR-0004: "Pendiente: decidir si se valida el dígito verificador del UPC" | **Decidida:** no se valida | El enunciado solo exige 12 dígitos y unicidad | `git diff c27f6c5 cff9002 -- docs/decisions/0004-validacion-en-tres-niveles.md` |

## 2. Otras decisiones de diseño

**Tipo:** resumen del candidato.

**Aceptadas:**

- Monolito modular en NestJS, con una separación ligera entre dominio, aplicación, infraestructura y presentación (ADR-0001 y ADR-0002).
- PostgreSQL con Prisma 7 (ADR-0003).
- JWT HS256 con los roles `admin` y `manager`, siguiendo el contrato de la prueba.
- El Front Next.js separado de la API NestJS, con validaciones en los dos.
- Carga idempotente que guarda en cuarentena las filas rechazadas (ADR-0007).

**Modificadas durante el desarrollo:**

- La estructura de la documentación y de las ADR se ajustó a las responsabilidades reales de los módulos (`cff9002`).
- Las reglas de Git se revisaron para excluir dependencias, archivos compilados, secretos locales y el cliente generado de Prisma.
- El backend y el Front se registraron en commits separados (`6f46f81` y `42c5b94`).
- Las credenciales de evaluación se trataron como valores de desarrollo, no como secretos personales.

**Descartadas:**

- Microservicios, Redis, RabbitMQ y CQRS: innecesarios para el alcance.
- El CRUD de categorías y subcategorías: está fuera del alcance.
- Versionar `node_modules` y los artefactos compilados. Los `.env` personales, como `apps/web/.env.local`, siguen fuera del repositorio. Los `.env` de demostración se versionan desde la Etapa 2 de la auditoría, porque el enunciado lo pide.

## 3. Auditoría final con Claude (Cowork)

**Tipo:** evidencia literal. El encargo y las decisiones del candidato son los mensajes de [`../prompts/auditoria-cumplimiento.md`](../prompts/auditoria-cumplimiento.md). El informe de la IA está en [`../planes/auditoria-etapa-1.md`](../planes/auditoria-etapa-1.md).

| Brecha | Opciones que propuso la IA | Recomendación de la IA | Decisión del candidato | Motivo |
|---|---|---|---|---|
| Carga del CSV (120 filas) | A1: documentar la cuarentena · A2: motivos y avisos más precisos · B: tabla de staging · relajar restricciones · corregir datos | A1, y A2 si había tiempo. Las dos últimas, descartadas | **A1.** A2 queda como mejora opcional sin implementar | Mantener las reglas de integridad y no inventar datos. La conciliación 120 = 109 + 11 queda documentada en el README |
| Auditoría del formulario (HU-02 #7) | D1: guardar lo que llega · D2: guardarlo si coincide con el servidor · D3: mantener y documentar | D2 si se priorizaba la literalidad; D3 si se prefería no tocar la lógica | **D3** | No cambiar contratos, DTO, servicios ni pruebas. Se conserva la integridad y la desviación se documenta |
| `.env` en el repositorio | Versionar tres `.env` con valores de demostración | Sí | **Sí, con precauciones:** respaldo local de `apps/api/.env` y sin tocar `apps/web/.env.local` | El enunciado pide incluir el `.env`. Ningún valor es personal |
| HU-E2 | E2-a: `/health` · E2-b: Dockerfile y healthcheck en Compose | Las dos | **E2-a primero.** E2-b no se da por terminada sin verificarla con Docker | Evitar entregar una configuración de Docker sin probar |
| Documentación de IA | Recuperar los historiales de Claude Code y ChatGPT | Etiquetar como reconstrucción lo que no se pueda recuperar | **No inventar nada** | No se dispone de las transcripciones originales del desarrollo. Los prompts de esa etapa son reconstrucciones y así se indica |
| Plantilla `AppController` | Retirarla junto con su prueba al añadir `/health` | Retirarla | **Se conserva** | Retirarla habría eliminado una prueba existente, y el candidato pidió conservarlas todas |

## 4. Pruebas E2E, tema y auditoría de entrega

**Tipo:** Reconstrucción documental basada en evidencia disponible. No corresponde a una transcripción literal del prompt original. Los objetivos y las restricciones de cada actividad están en [`../prompts/pruebas-tema-y-entrega.md`](../prompts/pruebas-tema-y-entrega.md). Esta carpeta no incluye evidencia literal de estas actividades; la columna de evidencia se puede comprobar en el repositorio.

| Actividad | Qué aportó la IA | Decisión del candidato | Evidencia en el repositorio |
|---|---|---|---|
| Pruebas E2E con Playwright | La suite contra la API y PostgreSQL reales, con capturas de referencia por plataforma | Registrarla en un commit propio y versionar solo las referencias de Windows | `git show --stat 30fa42d` y `apps/web/e2e/` |
| Pruebas visuales | Reloj fijo en lugar de máscaras para las fechas del formulario, y espera de las animaciones antes de medir el contraste | Autorizar la regeneración de las dos referencias del formulario y hacerla él mismo en Windows | `apps/web/e2e/visual.spec.ts`, `apps/web/e2e/support/contrast.ts` y `apps/web/e2e/__screenshots__/` |
| Tema claro y oscuro | Variables de color por tema, selector accesible y tema aplicado antes del primer pintado | Sin dependencias nuevas ni cambios en la API, las peticiones HTTP o las claves de sesión | `apps/web/src/lib/theme.ts`, `apps/web/src/components/theme-toggle.tsx`, `apps/web/src/components/theme-script.tsx` y `apps/web/e2e/theme.spec.ts` |
| Contraste y legibilidad | Comprobación automática del contraste de WCAG 1.4.3 en los dos temas y en móvil | No relajar la comprobación para que las pruebas pasen | `apps/web/e2e/support/contrast.ts` |
| Auditoría de entrega | Revisión de Git, variables de entorno (sin mostrar valores), contrato, roles, auditoría de productos, carga, documentación y un clon limpio | Autorizar las correcciones y reservarse el commit y la publicación | `docs/ARCHITECTURE.md`, sección 13.1 |
| Correcciones documentales | Ajustes puntuales en `README.md`, `apps/web/README.md`, `docs/ARCHITECTURE.md` y esta carpeta | Documentar estas actividades como reconstrucción, sin prompts literales | Los archivos citados |

**Seguimiento de la sección 3:** E2-b ya está verificada. El candidato comprobó en Windows el servicio `api` de Docker Compose (sección 13.1 de [`ARCHITECTURE.md`](../../docs/ARCHITECTURE.md)).

### Resultados de las pruebas

**Tipo:** resultado de pruebas. Cada línea indica quién las ejecutó y dónde.

- **El candidato, en Windows:** Docker Compose con el perfil `app`, con PostgreSQL y la API en estado `healthy` y `GET /health` correcto. También la suite Playwright completa, incluidas las pruebas `@visual`, después de regenerar las referencias del formulario.
- **La auditoría, en un clon limpio de Linux:** instalación, migraciones sobre una base vacía, carga repetida sin cambios, lint, typecheck y build de la API y del Front, pruebas unitarias y E2E de la API, y la suite Playwright sin las pruebas `@visual`.
- **No las ejecutó la auditoría:** Docker Compose, `pnpm db:migrate` con el CLI de Prisma y las pruebas `@visual`.

## 5. Validación humana

**Tipo:** resumen del candidato. Las decisiones se contrastaron con el enunciado, con la estructura del repositorio y con las pruebas ejecutadas en local. Los resultados de las herramientas de IA se trataron como evidencia que había que verificar, no como sustituto de las pruebas.
