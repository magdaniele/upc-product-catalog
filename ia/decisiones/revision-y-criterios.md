# Revisión y decisiones técnicas

Este documento resume decisiones tomadas durante el desarrollo y revisión de la solución.

## Decisiones aceptadas

- Arquitectura de monolito modular en NestJS.
- Separación ligera entre dominio, aplicación, infraestructura y presentación.
- PostgreSQL y Prisma para persistencia.
- UPC almacenado como texto para conservar ceros iniciales.
- Importación idempotente con registro de filas rechazadas.
- JWT HS256 con roles admin y manager, siguiendo el contrato de la prueba.
- Frontend Next.js separado del backend NestJS.
- Validaciones tanto en frontend como en API.

## Decisiones modificadas durante la revisión

- Se ajustó la estructura de documentación y ADR para reflejar las responsabilidades reales de los módulos.
- Se revisaron reglas de Git para excluir dependencias, archivos compilados, secretos locales y cliente generado.
- Se separó el trabajo del backend y frontend en commits incrementales.
- Se mantuvieron las credenciales de evaluación como valores de desarrollo y no como secretos personales.

## Decisiones descartadas

- No se adoptó arquitectura de microservicios por ser innecesaria para el alcance.
- No se incorporaron Redis, RabbitMQ ni CQRS.
- No se incorporó CRUD de categorías o subcategorías porque está fuera del alcance.
- No se versionaron `node_modules`, artefactos compilados ni archivos `.env` locales.

## Validación humana

Las decisiones se contrastaron con el enunciado, la estructura del repositorio y las pruebas ejecutadas localmente. Los resultados de herramientas externas se trataron como evidencia a verificar, no como sustituto de las pruebas locales.
