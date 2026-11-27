# Registro de decisiones de arquitectura (ADR)

Cada ADR documenta una decisión: su contexto, las opciones consideradas, los trade-offs, las consecuencias y las acciones. La visión de conjunto está en [`../ARCHITECTURE.md`](../ARCHITECTURE.md).

**Estados:** *Propuesta* (pendiente de aprobación o de implementación) → *Aceptada* | *Rechazada* | *Reemplazada por ADR-XXXX*.

**Revisión del 2026-11-27:** la arquitectura se aprobó conceptualmente. Se ajustaron las ADR 0001, 0002, 0004, 0006 y 0007. Las que siguen en *Propuesta* pasan a *Aceptada* cuando se implementan.

| ADR | Título | Estado |
|---|---|---|
| [0001](0001-monolito-modular.md) | Monolito modular y límites de módulos | Propuesta (aprobada conceptualmente) |
| [0002](0002-capas-hexagonal-ligera.md) | Capas por módulo: arquitectura hexagonal ligera | Propuesta (aprobada conceptualmente) |
| [0003](0003-persistencia-prisma-7.md) | Persistencia con Prisma ORM 7.10.1 | Aceptada |
| [0004](0004-validacion-en-tres-niveles.md) | Validación en tres niveles | Propuesta (aprobada conceptualmente) |
| [0005](0005-errores-de-dominio-y-filtro-global.md) | Errores de dominio y filtro global de excepciones | Propuesta (aprobada conceptualmente; la política de `detail` sigue pendiente) |
| [0006](0006-autenticacion-y-politicas-del-enunciado.md) | Autenticación, autorización y políticas del enunciado | Propuesta (aprobada conceptualmente) |
| [0007](0007-carga-inicial-idempotente.md) | Carga inicial idempotente con cuarentena | Propuesta (aprobada conceptualmente) |

**Para registrar una decisión nueva:** se usa el siguiente número libre, se copia la estructura de una ADR existente y se añade a esta tabla. Una ADR aceptada no se reescribe: se reemplaza por otra nueva.
