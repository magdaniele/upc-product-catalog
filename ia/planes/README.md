# Planes y diseños generados con IA

**Tipo:** índice con evidencia de Git. Cada entrada apunta a un archivo o a un commit que se puede comprobar.

| Plan | Dónde está | Cómo se revisó | Evidencia |
|---|---|---|---|
| Plan de implementación por fases | [`plan-de-implementacion.md`](plan-de-implementacion.md) | Resume las fases que se siguieron | Reconstrucción posterior, no es una transcripción |
| Arquitectura del backend | [`../../docs/ARCHITECTURE.md`](../../docs/ARCHITECTURE.md) | Primera versión y versión ajustada tras una revisión el mismo día | `git show c27f6c5 --stat` y `git diff c27f6c5 cff9002 -- docs/ARCHITECTURE.md` |
| Decisiones de arquitectura (ADR-0001 a ADR-0007) | [`../../docs/decisions/`](../../docs/decisions/README.md) | Igual: el diff muestra qué recomendación cambió en la revisión | `git diff c27f6c5 cff9002 -- docs/decisions/` |
| Auditoría de cumplimiento (Etapa 1) | [`auditoria-etapa-1.md`](auditoria-etapa-1.md) | El candidato eligió una opción por brecha antes de cualquier cambio | Prompt en [`../prompts/auditoria-cumplimiento.md`](../prompts/auditoria-cumplimiento.md); decisiones en [`../decisiones/revision-y-criterios.md`](../decisiones/revision-y-criterios.md) |
| Pruebas E2E del Front | [`../../apps/web/e2e/`](../../apps/web/e2e/) y [`../../apps/web/playwright.config.ts`](../../apps/web/playwright.config.ts) | Registradas en un commit propio | `git show --stat 30fa42d` |
| Tema claro y oscuro, pruebas visuales y auditoría de entrega | [`../prompts/pruebas-tema-y-entrega.md`](../prompts/pruebas-tema-y-entrega.md) | Decisiones y resultados de las pruebas en la sección 4 de [`../decisiones/revision-y-criterios.md`](../decisiones/revision-y-criterios.md) | Reconstrucción documental basada en evidencia disponible; los archivos citados están en el repositorio |

## Cómo comprobar la revisión de la arquitectura

```bash
git show --stat c27f6c5    # docs: document initial backend architecture and ADRs (primera versión)
git show --stat cff9002    # docs: apply architecture review adjustments to ADRs (versión revisada)
git diff c27f6c5 cff9002 -- docs/decisions/0006-autenticacion-y-politicas-del-enunciado.md
git diff c27f6c5 cff9002 -- docs/decisions/0007-carga-inicial-idempotente.md
```

En ese diff se ve, por ejemplo, que la primera versión de ADR-0006 recomendaba mitigar el secreto enviado por el Front y guardar las contraseñas con hash. La versión revisada cumple el contrato del enunciado y documenta los riesgos. El detalle de cada cambio y su motivo está en [`../decisiones/revision-y-criterios.md`](../decisiones/revision-y-criterios.md).

`ia/README.md` indica que el diseño y la revisión se hicieron con apoyo de Claude Code y ChatGPT. No queda registro de qué herramienta redactó cada borrador.
