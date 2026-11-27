# Registro de decisiones de arquitectura (ADR)

Cada ADR documenta una decisión: su contexto, las opciones consideradas, los trade-offs, las consecuencias y las acciones. La visión de conjunto está en [`../ARCHITECTURE.md`](../ARCHITECTURE.md).

**Estados:** *Propuesta* (pendiente de aprobación) → *Aceptada* | *Rechazada* | *Reemplazada por ADR-XXXX*.

| ADR | Título | Estado |
|---|---|---|
| [0001](0001-monolito-modular.md) | Monolito modular y límites de módulos | Propuesta |
| [0002](0002-capas-hexagonal-ligera.md) | Capas por módulo: arquitectura hexagonal ligera | Propuesta |
| [0003](0003-persistencia-prisma-7.md) | Persistencia con Prisma ORM 7.10.1 | Aceptada |
| [0004](0004-validacion-en-tres-niveles.md) | Validación en tres niveles | Propuesta |
| [0005](0005-errores-de-dominio-y-filtro-global.md) | Errores de dominio y filtro global de excepciones | Propuesta |
| [0006](0006-autenticacion-y-politicas-del-enunciado.md) | Autenticación, autorización y políticas del enunciado | Propuesta |
| [0007](0007-carga-inicial-idempotente.md) | Carga inicial idempotente con cuarentena | Propuesta |

**Para registrar una decisión nueva:** se usa el siguiente número libre, se copia la estructura de una ADR existente y se añade a esta tabla. Una ADR aceptada no se reescribe: se reemplaza por otra nueva.
