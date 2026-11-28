# Documentación del uso de Inteligencia Artificial

## Objetivo

Documentar cómo se utilizaron herramientas de inteligencia artificial durante el desarrollo de la prueba técnica UPC Product Catalog.

## Herramientas utilizadas

### Claude Code
Se utilizó como herramienta de asistencia agéntica para:
- Implementación del backend con NestJS y Prisma.
- Implementación del frontend con Next.js.
- Generación y ejecución de pruebas.
- Revisión de errores, compilación y lint.
- Ajustes de implementación derivados de las validaciones.

### ChatGPT
Se utilizó como apoyo para:
- Análisis de requisitos y criterios de aceptación.
- Revisión de arquitectura y decisiones técnicas.
- Elaboración y refinamiento de instrucciones para Claude Code.
- Revisión de resultados, pruebas y entregables.
- Identificación de riesgos y aspectos pendientes.

## Forma de trabajo

El desarrollo se realizó incrementalmente:
1. Análisis de requisitos y datos CSV.
2. Diseño de arquitectura y decisiones técnicas.
3. Implementación de infraestructura y backend.
4. Validación de importación, CRUD y autenticación.
5. Implementación del frontend.
6. Validación de compilación, pruebas y lint.

## Criterio humano

Las propuestas generadas por IA no se aceptaron automáticamente. Se revisaron los resultados, se ejecutaron pruebas en el entorno local y se conservaron las decisiones consideradas adecuadas para los requisitos de la prueba.

## Contenido

- `prompts/`: reconstrucciones representativas de instrucciones utilizadas.
- `decisiones/`: decisiones técnicas y criterio aplicado.
- `evidencias/`: capturas de las pantallas generadas.

**Nota de trazabilidad:** los prompts incluidos son reconstrucciones representativas basadas en el trabajo realizado. No se presentan como transcripciones literales de conversaciones.
