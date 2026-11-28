# Backend: catálogo UPC

**Tipo:** reconstrucción representativa del objetivo de implementación.

## Objetivo

Implementar el backend de UPC Product Catalog utilizando NestJS, TypeScript y PostgreSQL con Prisma.

## Alcance

- Modelar categorías, subcategorías y productos.
- Implementar la importación inicial desde `data/productos.csv`.
- Garantizar que la importación sea repetible sin duplicar registros.
- Gestionar filas inválidas mediante cuarentena y resumen.
- Implementar consulta, creación, edición y eliminación de productos.
- Implementar autenticación JWT HS256 y autorización por roles admin y manager.
- Validar campos obligatorios, UPC único y relación categoría-subcategoría.
- Implementar pruebas unitarias y E2E.

## Restricciones

- Mantener el stack obligatorio.
- Respetar los contratos y criterios de aceptación del enunciado.
- Evitar cambios innecesarios en módulos ya validados.
- Mantener una arquitectura modular y responsabilidades separadas.
- Ejecutar build, pruebas y lint antes de considerar terminada la implementación.

## Criterio de aceptación

La solución debe ser ejecutable localmente y demostrar el cumplimiento de las historias obligatorias HU-01 a HU-04.
