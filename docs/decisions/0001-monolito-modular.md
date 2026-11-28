# ADR-0001: Monolito modular y límites de módulos

**Estado:** Aceptada. Aprobada en la revisión del 2026-11-27 e implementada el mismo día: seis módulos en `src/modules/` (`auth`, `catalog-import`, `categories`, `health`, `products` y `subcategories`).
**Fecha:** 2026-11-27
**Decisores:** responsable técnico del proyecto

## Contexto

- Es una prueba técnica con plazo de entrega fijo y una sesión de defensa que incluye un cambio en vivo.
- Hay una persona, una base de datos PostgreSQL, unos 120 productos y dos roles. No hay requisitos de escalado ni de despliegue independientes.
- El enunciado exige NestJS para la API. Define cinco áreas (productos, categorías, subcategorías, autenticación y carga inicial) y un extra opcional (`/health`).
- Las restricciones del proyecto excluyen los microservicios y la complejidad innecesaria.

## Decisión

1. **Una única aplicación NestJS** (`apps/api`) organizada como monolito modular. Bajo `src/modules/` hay un módulo de Nest por capacidad de negocio: `products`, `categories`, `subcategories`, `auth`, `catalog-import` y, opcional, `health`.
2. La API pública de cada módulo son únicamente los providers que exporta en su `*.module.ts`. Todo lo demás es interno.
3. Los módulos se comunican de forma síncrona y en proceso, mediante inyección de dependencias. El grafo de dependencias es acíclico.
4. Cada tabla tiene un módulo dueño, y solo ese módulo la lee o la modifica. No hay excepciones: la carga inicial escribe a través de los servicios de aplicación de `categories`, `subcategories` y `products` (ADR-0007).
5. `categories` y `subcategories` son módulos separados.
6. `catalog-import` no depende de `auth`, porque es un proceso CLI sin autenticación. La entrada `src/load.ts` ejecuta la carga del catálogo y después la provisión de usuarios de `auth` (HU-01 #6).

## Opciones consideradas

### Opción A: Monolito modular (elegida)

| Dimensión | Evaluación |
|---|---|
| Complejidad | Baja |
| Costo | Bajo: un proceso, un despliegue y una sola batería de pruebas |
| Escalabilidad | Suficiente para el alcance; un módulo podría extraerse más adelante si hiciera falta |
| Familiaridad | Alta: es la organización estándar de NestJS |

**A favor:** límites claros sin coste de red, transacciones locales y pruebas e2e sencillas.
**En contra:** exige disciplina para respetar los límites. Se mitiga con las reglas de imports de ADR-0002.

### Opción B: Microservicios (por ejemplo, auth separado del catálogo)

| Dimensión | Evaluación |
|---|---|
| Complejidad | Alta |
| Costo | Alto: varios despliegues, comunicación por red y consistencia distribuida |
| Escalabilidad | Independiente por servicio, algo que aquí no se necesita |
| Familiaridad | Media |

**A favor:** aislamiento de despliegue.
**En contra:** contradice las restricciones del proyecto, multiplica la infraestructura sin beneficio para el alcance y convierte la carga inicial, que escribe en tablas de tres módulos, en un problema de consistencia distribuida.

### Opción C: Todo en `AppModule`, sin módulos de negocio

| Dimensión | Evaluación |
|---|---|
| Complejidad | Muy baja al principio y creciente después |
| Costo | Bajo al principio |
| Escalabilidad | Baja mantenibilidad |
| Familiaridad | Alta |

**A favor:** menos archivos.
**En contra:** no hay límites, y las reglas de productos, autenticación y carga quedan mezcladas. Da una peor señal en un criterio que pesa el 15 % de la evaluación (calidad y arquitectura).

### Sub-decisión: `categories` y `subcategories`

- **Separados (elegido).**
  - Cada entidad tiene su endpoint (`GET /categories` y `GET /categories/:categoryCode/subcategories`) y su consulta.
  - `subcategories` depende de `categories` para responder 404 si la categoría no existe.
  - `products` depende de ambos para validar que la subcategoría pertenece a la categoría.
  - Además de su consulta, cada uno expone un alta idempotente (`ensure`) que solo usa la carga inicial. No hay endpoints de escritura.
  - Coste: un módulo pequeño más.
- **Un único módulo `catalog`.** Tiene menos archivos, pero mezcla dos entidades y diluye de qué módulo es cada tabla. Es una alternativa válida si se prefiere reducir archivos.

## Análisis de trade-offs

El monolito modular da los límites que se esperan en una evaluación de arquitectura sin pagar el coste operativo de los microservicios. Los límites se protegen con convenciones y reglas de lint, no con la red. La opción C ahorra minutos al principio, pero los pierde en la defensa y en cada cambio posterior.

## Consecuencias

- **Más fácil:**
  - Llamadas en proceso entre módulos: la carga inicial usa directamente los servicios de aplicación de otros tres módulos.
  - Depuración y pruebas e2e.
  - Cambios en vivo durante la defensa.
- **Más difícil:** nada relevante para este alcance.
- **A revisar:** que `catalog-import` se limite a interpretar el CSV y delegue las reglas de productos en `ProductsService`, sin duplicarlas.

## Acciones

1. [x] Crear `src/modules/` y cada módulo a medida que se implemente su historia.
2. [x] Registrar los módulos en `AppModule`, que solo los compone. `AppModule` conserva además el `AppController` de la plantilla (`ARCHITECTURE.md` §5).
3. [x] Comprobar en cada revisión que el grafo de dependencias sigue siendo acíclico (sin `forwardRef`) y que `catalog-import` no importa `auth` ni la infraestructura de otros módulos. Última comprobación: 2026-11-27, sin `forwardRef` y sin imports de infraestructura entre módulos.
