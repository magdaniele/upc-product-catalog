# Pruebas E2E, tema claro y oscuro y auditoría de entrega

**Tipo:** Reconstrucción documental basada en evidencia disponible. No corresponde a una transcripción literal del prompt original.

**Herramienta:** Claude (Cowork), con acceso a la copia local del repositorio.

**Evidencia en la que se basa:** el código y las pruebas del repositorio, el commit `30fa42d` y los resultados de las pruebas de [`../decisiones/revision-y-criterios.md`](../decisiones/revision-y-criterios.md) (sección 4). Los prompts de estas actividades no se incluyen de forma literal en esta carpeta.

## 1. Pruebas E2E con Playwright

**Objetivo:** proteger el Front con pruebas de punta a punta contra la API y PostgreSQL reales antes de seguir cambiándolo.

**Alcance:**

- Login, sesión y cierre de sesión.
- Catálogo, detalle y permisos por rol.
- Alta, edición y borrado de productos, con las validaciones del formulario.
- Errores de la API, navegación y vista móvil.
- Comparaciones de capturas, marcadas con `@visual`.

**Restricciones que se reflejan en el código:**

- Las pruebas solo crean productos con UPC reservados y la marca `[E2E]`, y comprueban al empezar y al terminar que la huella de los datos originales no cambia (`apps/web/e2e/support/test-data.ts` y `apps/web/e2e/global-setup.ts`).
- Un error de consola que la prueba no declara la hace fallar (`apps/web/e2e/support/fixtures.ts`).
- Las capturas de referencia dependen de la plataforma: su nombre incluye el sistema (`snapshotPathTemplate` en `apps/web/playwright.config.ts`).

**Evidencia en Git:** `git show --stat 30fa42d`.

## 2. Revisión de las pruebas visuales

**Objetivo:** que las capturas de referencia sean estables y reflejen la interfaz real.

**Cambios, comprobables con `git diff 30fa42d -- apps/web/e2e apps/web/playwright.config.ts`:**

- La prueba del formulario fija el reloj del navegador (`page.clock.setFixedTime`), así que las fechas de auditoría siempre son las mismas. Antes se tapaban con máscaras (`apps/web/e2e/visual.spec.ts`).
- La comprobación de contraste espera a que terminen las animaciones antes de medir (`apps/web/e2e/support/contrast.ts`).
- Las referencias no se actualizan solas: `updateSnapshots: 'none'` en `apps/web/playwright.config.ts`.

**Restricciones:**

- Las referencias oficiales son las de Windows (`*-win32.png`). No se sustituyen por capturas de otra plataforma, y una prueba de Linux no se presenta como ejecutada en Windows.
- Las referencias solo se regeneran con autorización del candidato y después de revisar capturas de prueba.

## 3. Tema claro y oscuro

**Objetivo:** ofrecer los dos temas sin parpadeo al cargar y sin cambiar el comportamiento del catálogo.

**Alcance:**

- Colores definidos como variables CSS para cada tema (`apps/web/src/app/globals.css`).
- Selector en la cabecera, con `aria-pressed` (`apps/web/src/components/theme-toggle.tsx`).
- Tema aplicado antes del primer pintado, con la preferencia del sistema cuando no hay una elección guardada (`apps/web/src/lib/theme.ts` y `apps/web/src/components/theme-script.tsx`).

**Restricciones:**

- Sin dependencias nuevas: `apps/web/package.json` no cambia respecto de `30fa42d`.
- Sin cambios en la API, en las peticiones HTTP del Front ni en las claves de sesión: `apps/web/src/lib/api.ts` y `apps/web/src/lib/session.ts` no cambian.

**Pruebas:** `apps/web/e2e/theme.spec.ts`.

## 4. Ajustes de interfaz y accesibilidad visual

**Objetivo:** que los textos sean legibles en los dos temas, en escritorio y en móvil.

**Alcance:**

- Comprobación automática del contraste mínimo de WCAG 1.4.3 (`apps/web/e2e/support/contrast.ts`).
- La usan `apps/web/e2e/theme.spec.ts`, que recorre el login, la página 404, el catálogo, el diálogo de borrado, el detalle y los formularios en los dos temas, y `apps/web/e2e/responsive.spec.ts`, en la vista móvil.

**Restricción:** la comprobación de contraste no se relaja ni se elimina para que las pruebas pasen.

## 5. Auditoría de entrega

**Objetivo:** comprobar, antes de publicar, que el repositorio está completo, se puede reproducir, está documentado y es fiel al enunciado.

**Alcance:**

- Git: estado local y remoto, y archivos que no deben publicarse.
- Variables de entorno: nombres y presencia, sin mostrar valores.
- Contrato de autenticación, roles, campos de auditoría (decisión D3) y carga del CSV.
- Documentación y validación técnica en un clon limpio de Linux.

**Restricciones:**

- Sin commits, sin push y sin cambios en el historial.
- Sin modificar los `.env`, los datos, los contratos ni la lógica.
- No dar por aprobada una prueba que no se ejecutó ni atribuir a la auditoría las pruebas del candidato.
- Detenerse y consultar ante cualquier decisión del candidato.

**Resultado:** el informe se entregó en la conversación y no se conserva en esta carpeta. Las decisiones que salieron de él están en la sección 4 de [`../decisiones/revision-y-criterios.md`](../decisiones/revision-y-criterios.md).

## 6. Correcciones documentales derivadas de la auditoría

Solo correcciones puntuales, sin cambiar el significado técnico:

- `README.md`: la descripción de `docker-compose.yml` incluye el servicio opcional `api` (perfil `app`).
- `apps/web/README.md`: el Front lee `apps/web/.env`, y `apps/web/.env.local` es opcional.
- `docs/ARCHITECTURE.md`: la verificación con Docker que hizo el candidato y la sección 13.1, que separa lo que verificó el candidato de lo que ejecutó la auditoría.
- `ia/`: este archivo, la sección 4 de las decisiones y los índices de [`../README.md`](../README.md) y [`../planes/README.md`](../planes/README.md).
