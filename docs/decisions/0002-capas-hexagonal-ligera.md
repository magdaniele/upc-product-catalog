# ADR-0002: Capas por módulo: arquitectura hexagonal ligera

**Estado:** Aceptada. Aprobada en la revisión del 2026-11-27 e implementada en todos los módulos. La acción 2 (reglas de ESLint por capa) sigue pendiente; las dependencias entre capas se comprobaron a mano el 2026-11-27.
**Fecha:** 2026-11-27
**Decisores:** responsable técnico del proyecto

## Contexto

- Las reglas de negocio se concentran en tres sitios:
  - Productos: campos obligatorios, UPC válido y único, subcategoría que pertenece a la categoría y 404.
  - Autenticación.
  - Carga del CSV.
- Categorías y subcategorías son datos de referencia: la API solo los consulta y la carga inicial los crea.
- Varios requisitos del enunciado son discutibles desde el punto de vista de la seguridad (ADR-0006). Se cumplen tal como están, pero una mitigación que se autorice más adelante debe poder aplicarse sin tocar las reglas de negocio.
- HU-E1 pide pruebas automatizadas de las reglas de productos y de la autenticación.
- La API compila a CommonJS y usa Jest.

## Decisión

Cada módulo se organiza en hasta cuatro capas (`domain/`, `application/`, `infrastructure/` y `presentation/`), con estas reglas:

1. **Las dependencias apuntan hacia dentro:** presentation → application → domain. La capa de infraestructura implementa los puertos de domain y de application. La tabla completa está en `ARCHITECTURE.md`, §4.3.
2. **Domain es TypeScript puro.** No usa NestJS, Prisma ni librerías de validación HTTP.
3. **Application solo usa los decoradores de inyección** de `@nestjs/common`. No lanza `HttpException` ni lee `process.env`.
4. **Los puertos son clases abstractas**, que Nest acepta como token de inyección sin necesidad de `@Inject`.
   - Los de persistencia van en `domain/`.
   - Los técnicos (firma JWT, verificación de contraseñas, lector CSV) van en `application/`.
5. **Hay un servicio de aplicación por módulo**, no una clase por caso de uso. Se divide si supera unas 200 líneas o mezcla responsabilidades.
6. **Si una capa no tiene contenido, se omite.** No se crean capas, carpetas ni archivos vacíos (tampoco `.gitkeep`): cada carpeta nace con su primer archivo. `categories`, `subcategories` y `health` no tienen `domain/`, y `catalog-import` no tiene `presentation/` porque su entrada es `src/load.ts`.
7. **Los mappers van en la frontera:** los de Prisma ↔ dominio en infrastructure, y los de dominio ↔ JSON en presentation. Los controladores nunca devuelven modelos de Prisma.
8. **`*.module.ts` es la raíz de composición:** enlaza cada puerto con su adaptador.

## Opciones consideradas

### Opción A: Módulos planos del CLI de Nest (controller + service que usa Prisma)

| Dimensión | Evaluación |
|---|---|
| Complejidad | Baja |
| Costo | El menor |
| Escalabilidad | Baja: la lógica crece dentro de services acoplados a Prisma |
| Familiaridad | Muy alta |

**A favor:** rapidez y poco código.
**En contra:**
- Las reglas se mezclan con Prisma y HTTP.
- Las pruebas unitarias requieren simular Prisma.
- Los requisitos controvertidos quedan repartidos entre controllers y services.

### Opción B: Clean Architecture completa en todos los módulos

| Dimensión | Evaluación |
|---|---|
| Complejidad | Alta |
| Costo | Alto: un archivo por caso de uso, y puertos y mappers en cada frontera incluso para lecturas triviales |
| Escalabilidad | Alta |
| Familiaridad | Media |

**A favor:** máximo aislamiento y uniformidad.
**En contra:** en los módulos de solo lectura hay más archivos que lógica, y se consume tiempo del plazo.

### Opción C: Hexagonal ligera (elegida)

| Dimensión | Evaluación |
|---|---|
| Complejidad | Media-baja |
| Costo | Moderado y concentrado donde hay reglas |
| Escalabilidad | Buena: un módulo concreto puede evolucionar hacia B si crece |
| Familiaridad | Alta en equipos NestJS que usan DDD o arquitectura hexagonal |

**A favor:**
- Las reglas se prueban sin base de datos.
- Las políticas del enunciado quedan aisladas.
- La estructura es predecible.

**En contra:** exige disciplina en los imports y algo de código de mapeo.

## Análisis de trade-offs

La opción C conserva lo que importa de B (dominio puro, puertos y adaptadores) solo donde hay reglas, y acepta la simplicidad de A donde no las hay. La uniformidad total de B no compensa su coste en un alcance de días. A cambio, la estructura se aplica de forma desigual entre módulos; se documenta por qué y se aplica siempre la misma regla.

## Consecuencias

- **Más fácil:**
  - Probar las reglas con dobles en memoria.
  - Sustituir un adaptador (por ejemplo, el de persistencia) en un módulo.
  - Aplicar en un solo punto las decisiones de ADR-0006.
- **Más difícil:** hay algo de código de mapeo y hay que vigilar los imports entre capas.
- **A revisar:** si un módulo de solo lectura empieza a tener reglas, se le añade `domain/`.

## Acciones

1. [x] Aplicar esta estructura al crear cada módulo. El código existente no se reorganiza, salvo lo listado en `ARCHITECTURE.md` §5.
2. [ ] Añadir reglas `no-restricted-imports` por capa en `apps/api/eslint.config.mjs`, sin dependencias nuevas:
   - Domain no puede importar `@nestjs/*`, `@prisma/*`, `generated/` ni otras capas.
   - Application no puede importar `@prisma/*`, `generated/` ni `infrastructure/`.
   - Presentation no puede importar `@prisma/*`, `generated/` ni `infrastructure/`.
3. [x] Escribir pruebas unitarias de domain y application sin Nest ni base de datos.
