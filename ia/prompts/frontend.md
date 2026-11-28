# Frontend: catálogo UPC

**Tipo:** reconstrucción representativa del objetivo de implementación.

## Objetivo

Implementar la interfaz de UPC Product Catalog con Next.js y React, consumiendo la API NestJS existente.

## Alcance

- Crear pantalla de login.
- Mantener sesión mediante localStorage.
- Enviar JWT y X-Jwt-Secret conforme al contrato de la API.
- Implementar listado, búsqueda, filtros y paginación.
- Implementar detalle, creación, edición y eliminación de productos.
- Implementar selectores dependientes de categoría y subcategoría.
- Restringir las acciones de escritura en la interfaz para el rol manager.
- Mostrar errores de validación y errores HTTP de la API.
- Adaptar la interfaz a dispositivos móviles.

## Restricciones

- No modificar el backend ni Prisma.
- No introducir dependencias innecesarias.
- Centralizar las llamadas HTTP y el manejo de errores.
- Mantener consistencia visual y componentes reutilizables.
- Ejecutar build, TypeScript y lint.

## Criterio de aceptación

El administrador debe poder realizar el CRUD completo y el manager debe disponer únicamente de funcionalidades de consulta.
