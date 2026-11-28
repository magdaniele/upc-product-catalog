# Uso de inteligencia artificial

La prueba se desarrolló con asistencia de IA: Claude Code y ChatGPT durante el desarrollo, y Claude (Cowork) en las pruebas E2E del Front, el tema claro y oscuro, la auditoría de cumplimiento contra el enunciado y la auditoría de entrega. Las propuestas se revisaron antes de aplicarlas. La evidencia que se puede comprobar está en el historial de Git, en el código y las pruebas del repositorio y en los prompts literales de la auditoría de cumplimiento.

## Herramientas

| Herramienta | Para qué se usó | Fases |
|---|---|---|
| Claude Code | Asistencia agéntica: implementación del backend (NestJS y Prisma) y del Front (Next.js), generación y ejecución de pruebas, revisión de errores de compilación y lint, ajustes derivados de las validaciones | Implementación y pruebas |
| ChatGPT | Análisis de requisitos y criterios de aceptación, revisión de la arquitectura y las decisiones técnicas, redacción y refinamiento de instrucciones para Claude Code, revisión de resultados y entregables, identificación de riesgos | Análisis y revisión |
| Claude (Cowork) | Suite E2E del Front con Playwright. Auditoría de cumplimiento contra el enunciado (Etapa 1) y cierre de las brechas autorizadas (Etapa 2): README, `.env` de demostración, documentación y `/health`. Tema claro y oscuro, comprobación de contraste y revisión de las pruebas visuales. Auditoría de entrega y sus correcciones documentales | Pruebas E2E, interfaz y auditorías finales |

## Forma de trabajo

1. Análisis de los requisitos y de los datos del CSV.
2. Diseño de la arquitectura y de las decisiones técnicas, revisado antes de implementar (`c27f6c5` → `cff9002`).
3. Implementación de la infraestructura y del backend.
4. Validación de la carga, el CRUD y la autenticación.
5. Implementación del Front.
6. Validación de la compilación, las pruebas y el lint, y red de pruebas E2E del Front con Playwright (`30fa42d`).
7. Auditoría final contra el enunciado y cierre de brechas, con una decisión explícita del candidato por cada brecha.
8. Tema claro y oscuro, comprobación de contraste y revisión de las pruebas visuales.
9. Auditoría de entrega y correcciones documentales. El candidato verificó Docker Compose y las pruebas visuales en Windows.

## Cómo leer esta carpeta

Cada archivo o sección indica su tipo:

- **Literal:** texto copiado sin cambios de un prompt enviado o de una salida de la IA.
- **Reconstrucción:** resumen escrito después, a partir del trabajo realizado. No es una transcripción. Lo que se documentó al cierre lo indica con la frase «Reconstrucción documental basada en evidencia disponible. No corresponde a una transcripción literal del prompt original.»
- **Evidencia de Git:** afirmaciones que se comprueban con un commit o un diff.
- **Resultado de pruebas:** el resultado de una ejecución, con quién la hizo y dónde: el candidato en Windows o la auditoría en un clon limpio de Linux.

No se dispone de las transcripciones originales de las sesiones de desarrollo con Claude Code ni con ChatGPT. Por eso los prompts de esa etapa son reconstrucciones. Los únicos prompts literales son los de la auditoría de cumplimiento. Las demás actividades con Claude (Cowork) —la suite E2E, el tema claro y oscuro y la auditoría de entrega— también se documentan como reconstrucción: sus prompts no se incluyen de forma literal.

## Contenido

| Ruta | Tipo | Qué contiene |
|---|---|---|
| [`prompts/backend.md`](prompts/backend.md) | Reconstrucción | Objetivo, alcance y restricciones del backend |
| [`prompts/frontend.md`](prompts/frontend.md) | Reconstrucción | Objetivo, alcance y restricciones del Front |
| [`prompts/auditoria-cumplimiento.md`](prompts/auditoria-cumplimiento.md) | Literal | Encargo de la auditoría y decisiones del candidato para la Etapa 2 |
| [`prompts/pruebas-tema-y-entrega.md`](prompts/pruebas-tema-y-entrega.md) | Reconstrucción | Objetivo, alcance y restricciones de la suite E2E, las pruebas visuales, el tema claro y oscuro, la comprobación de contraste y la auditoría de entrega |
| [`planes/plan-de-implementacion.md`](planes/plan-de-implementacion.md) | Reconstrucción | Fases del desarrollo |
| [`planes/README.md`](planes/README.md) | Evidencia de Git | Planes generados con IA dentro del repositorio (arquitectura y ADR) y cómo comprobar su revisión |
| [`planes/auditoria-etapa-1.md`](planes/auditoria-etapa-1.md) | Literal (salida de IA) | Informe de auditoría: matriz de cumplimiento, brechas, diagnóstico del CSV y propuestas |
| [`decisiones/revision-y-criterios.md`](decisiones/revision-y-criterios.md) | Cada sección indica su tipo | Qué se aceptó, modificó y descartó de lo que propuso la IA, y por qué, incluidas las pruebas E2E, el tema y la auditoría de entrega, con quién ejecutó cada prueba |
| [`evidencias/`](evidencias/) | Capturas | Pantallas del Front: catálogo del admin, catálogo del manager y formulario, con la interfaz anterior al rediseño visual y al tema claro y oscuro. Las referencias actuales de las pruebas visuales están en `apps/web/e2e/__screenshots__/` |

## Criterio humano

Las propuestas de la IA no se aceptaron automáticamente. Ejemplos que se pueden comprobar:

- La primera versión de la arquitectura recomendaba sustituir dos mecanismos del enunciado: el secreto que envía el Front y las contraseñas legibles. En la revisión se decidió cumplir el contrato de la prueba y documentar los riesgos.
- En la auditoría final, la IA propuso una forma de cumplir HU-02 #7 al pie de la letra: guardar la auditoría del formulario solo si coincide con la del servidor. El candidato prefirió mantener el comportamiento actual y documentar la desviación.
- En la auditoría de entrega, el candidato autorizó regenerar las referencias visuales del formulario y las regeneró él mismo en Windows. Las referencias versionadas son solo las de Windows (`*-win32.png`).

El detalle está en [`decisiones/revision-y-criterios.md`](decisiones/revision-y-criterios.md).
