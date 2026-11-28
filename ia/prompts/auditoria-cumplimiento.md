# Auditoría de cumplimiento y cierre de brechas

**Tipo:** literal. Son los dos mensajes que el candidato envió a Claude (Cowork) el 2026-11-27, copiados de la conversación. Pueden variar espacios o viñetas por el formato de la interfaz; el texto es el enviado.

**Herramienta:** Claude (Cowork), con acceso a una copia local del repositorio.

**Resultado:** el informe de la Etapa 1 está en [`../planes/auditoria-etapa-1.md`](../planes/auditoria-etapa-1.md). Las decisiones que el candidato tomó sobre él están en [`../decisiones/revision-y-criterios.md`](../decisiones/revision-y-criterios.md).

## Mensaje 1: encargo de la auditoría (Etapa 1)

```text
# Prompt — Auditoría y cierre de brechas de cumplimiento de la prueba técnica UPC

Actúa como un **ingeniero de software senior y auditor técnico**, con experiencia en NestJS, Next.js, PostgreSQL, Prisma, arquitectura limpia, pruebas automatizadas y evaluación de pruebas técnicas.

Necesito que realices una auditoría del proyecto **UPC Product Catalog** y corrijas las brechas de cumplimiento que existan frente al documento original de la prueba técnica.

## 1. Contexto del proyecto

Repositorio:
https://github.com/magdaniele/upc-product-catalog

Rama de trabajo: `main`.

El proyecto ya cuenta con:

- Backend desarrollado con NestJS, Prisma y PostgreSQL.
- Frontend desarrollado con Next.js, React y Tailwind CSS.
- Autenticación JWT y roles `admin` y `manager`.
- CRUD de productos.
- Gestión de categorías y subcategorías.
- Importación del catálogo desde CSV.
- Pruebas unitarias y E2E.
- Documentación inicial en `ia/`.
- Arquitectura modular con separación de responsabilidades.

No debes asumir que todo lo anterior está completo o correctamente implementado. Verifica el estado real del código.

## 2. Fuente de verdad

El documento `PruebaTecnica_Productos_UPC.pdf` es la fuente principal de los requisitos.

Antes de modificar cualquier archivo:

1. Lee el documento completo.
2. Identifica los requisitos funcionales, técnicos, entregables y criterios de evaluación.
3. Inspecciona el estado actual del repositorio.
4. Contrasta cada requisito contra su implementación real.
5. Clasifica cada requisito como:
   - Cumplido.
   - Parcialmente cumplido.
   - No cumplido.
   - No verificable.

No sustituyas los requisitos del documento por tus propios criterios de diseño.

Si encuentras contradicciones en el documento, identifícalas y explica las alternativas. No resuelvas contradicciones silenciosamente.

## 3. Brechas prioritarias que debes investigar

### A. Importación del CSV

En una ejecución anterior se obtuvieron estos resultados:

- Registros CSV: 120.
- Productos importados: 109.
- Categorías: 5.
- Subcategorías: 17.
- Registros en cuarentena: 11.

El documento solicita cargar todos los registros del archivo CSV oficial.

Necesito que:

1. Inspecciones los 11 registros enviados a cuarentena.
2. Identifiques individualmente por qué fueron rechazados.
3. Determines si el problema está en el CSV, en las validaciones o en el proceso de importación.
4. Evalúes cómo preservar todos los registros sin introducir datos incorrectos ni relaciones inválidas.
5. Propongas una solución compatible con los requisitos originales.

**No elimines validaciones, no descartes registros silenciosamente y no conviertas automáticamente datos inválidos en datos válidos.**

Si algún registro no puede convertirse en un producto válido, explica por qué y presenta una alternativa que preserve la información y permita demostrar el cumplimiento de la importación.

No implementes cambios en esta sección hasta presentar el diagnóstico y la solución propuesta.

### B. README y configuración de entorno

El README principal debe cumplir con los entregables del documento.

Verifica y completa:

- Requisitos previos.
- Instalación de dependencias.
- Configuración de variables de entorno.
- Levantamiento de PostgreSQL mediante Docker Compose.
- Ejecución de migraciones.
- Inicialización de datos.
- Importación del CSV.
- Ejecución del backend.
- Ejecución del frontend.
- Ejecución de pruebas.
- Credenciales de prueba.
- Ejemplo de autenticación y consumo de endpoints.
- Supuestos y decisiones técnicas.

También verifica el requisito del documento relacionado con incluir un archivo `.env` en el repositorio.

Si debes crearlo, utiliza exclusivamente valores de demostración y credenciales desechables. No incluyas secretos personales, credenciales reales ni tokens válidos de otros entornos.

Mantén `.env.example` como plantilla y explica claramente la diferencia entre ambos archivos.

### C. Documentación de inteligencia artificial

Inspecciona el directorio `ia/` y compáralo con los entregables exigidos.

Debe quedar documentado:

- Prompts utilizados.
- Planes de implementación.
- Conversaciones o extractos relevantes.
- Herramientas utilizadas.
- Resultados aceptados.
- Resultados modificados.
- Resultados descartados.
- Justificación de las decisiones.

No inventes conversaciones ni presentes prompts reconstruidos como transcripciones literales.

Si no dispones del historial original, identifica el contenido como reconstrucción o resumen técnico.

Organiza la documentación de forma clara y verificable.

### D. Campos de auditoría

Revisa el comportamiento de los campos:

- `DateAdded`
- `AddedBy`
- `UpdatedDate`
- `ModifiedBy`

El documento solicita que los valores enviados desde el formulario se registren conforme a lo que el usuario visualiza.

Verifica si el frontend envía estos campos y si el backend los conserva o los reemplaza.

Documenta la diferencia entre el comportamiento implementado y el requerido.

Presenta una propuesta que cumpla el documento sin introducir inconsistencias ni permitir modificaciones indebidas de información de auditoría.

No cambies este comportamiento sin explicar primero el impacto funcional y de seguridad.

### E. Requisitos adicionales

Verifica especialmente:

- HU-E1: pruebas unitarias.
- HU-E2: endpoint `/health` y healthcheck de Docker Compose.
- HU-E3: selectores dependientes de categoría y subcategoría.

No marques un requisito como cumplido únicamente porque existe un archivo o una implementación parcial. Debes verificar su comportamiento.

## 4. Restricciones de trabajo

Estas restricciones son obligatorias:

1. No reescribas el proyecto.
2. No cambies el stack tecnológico.
3. No hagas refactorizaciones arquitectónicas generales.
4. No modifiques funcionalidades que ya funcionan si no existe una razón de cumplimiento.
5. No cambies contratos de API sin justificarlo.
6. No elimines pruebas existentes.
7. No desactives validaciones para hacer pasar pruebas.
8. No agregues dependencias innecesarias.
9. No realices commits ni pushes.
10. No modifiques archivos ajenos al alcance de esta auditoría.
11. Conserva la compatibilidad con Windows y PowerShell.
12. Antes de ejecutar migraciones destructivas, limpiar datos o modificar registros existentes, solicita autorización.

## 5. Forma de trabajo

Divide el trabajo en dos etapas.

### Etapa 1 — Auditoría y propuesta

Inspecciona el proyecto y entrega:

1. Matriz de cumplimiento de todos los requisitos.
2. Brechas encontradas, ordenadas por impacto en la evaluación.
3. Diagnóstico detallado de los 11 registros en cuarentena.
4. Propuesta concreta de solución para cada brecha.
5. Archivos que necesitarían modificarse.
6. Riesgos de cada modificación.
7. Pruebas necesarias para validar los cambios.

**Al finalizar esta etapa, detente y espera mi autorización. No modifiques archivos todavía.**

### Etapa 2 — Implementación controlada

Una vez autorizada la propuesta:

1. Implementa únicamente los cambios aprobados.
2. Mantén los cambios pequeños y enfocados.
3. Ejecuta las pruebas correspondientes.
4. Ejecuta lint, typecheck y build.
5. Ejecuta las pruebas E2E.
6. Comprueba que la importación siga siendo idempotente.
7. Verifica que los registros originales no se hayan perdido.
8. Actualiza la documentación.
9. Presenta un resumen de archivos modificados y resultados.

Si una prueba falla, no ocultes el error ni alteres la prueba para obtener un resultado positivo. Investiga y reporta la causa.

## 6. Criterios de aceptación

Consideraré terminado el trabajo cuando:

- Los requisitos del documento estén contrastados con evidencia.
- Las brechas prioritarias estén corregidas o documentadas como limitaciones justificadas.
- Los 120 registros CSV tengan un tratamiento explícito y verificable.
- El README permita levantar el proyecto desde cero.
- La configuración de entorno esté documentada.
- La documentación de IA sea honesta y trazable.
- Los campos de auditoría tengan un comportamiento definido frente al requisito.
- Las pruebas existentes continúen pasando.
- No existan cambios no autorizados.

## 7. Informe final

Entrega un informe con:

| Requisito | Estado inicial | Acción realizada | Estado final | Evidencia |
|---|---|---|---|---|

Incluye también:

- Pruebas ejecutadas y resultados.
- Archivos modificados.
- Brechas pendientes.
- Decisiones técnicas tomadas.
- Riesgos conocidos.
- Recomendaciones antes de entregar la prueba.

**Mi prioridad es cumplir fielmente la prueba técnica, no perseguir una arquitectura ideal ni introducir mejoras que no aporten a los criterios de evaluación.**

Comienza exclusivamente con la Etapa 1: auditoría y propuesta. No modifiques archivos hasta recibir mi autorización.
```

## Mensaje 2: decisiones sobre el informe y autorización de la Etapa 2

```text
He revisado tu auditoría completa y autorizo continuar con la Etapa 2 bajo las siguientes decisiones:
1. Continuidad del trabajo: SÍ.
Continúa con las correcciones aunque los cambios posteriores al plazo original no sean considerados para la calificación. El objetivo ahora es cerrar brechas y preparar una versión técnicamente defendible. No alteres fechas ni historial de Git.
2. Archivos de entorno: SÍ, con precauciones.
Autorizo crear los tres archivos `.env` de demostración:

* `.env`
* `apps/api/.env`
* `apps/web/.env`

Sin embargo, antes de sobrescribir `apps/api/.env`, crea una copia de seguridad local y revisa si contiene valores que debamos preservar.
No modifiques ni incluyas `apps/web/.env.local`. Los secretos deben ser exclusivamente desechables y de demostración.
Configura las excepciones necesarias en `.gitignore`, pero verifica que no se incorporen archivos personales ni credenciales reales.
3. Tratamiento del CSV: A1.
Mantén los 109 productos y los 11 registros en cuarentena.
Documenta en el README:

* La conciliación de las 120 filas.
* Los motivos de cuarentena.
* Las anomalías encontradas.
* La consulta SQL para revisar los registros.
* La razón por la que no se corrigen automáticamente.

No modifiques el importador en esta primera etapa. Tampoco inventes datos para convertir los registros inválidos en productos.
Si queda tiempo, presenta A2 como una mejora opcional, pero no la implementes sin autorización.
4. Campos de auditoría: D3.
Mantén el comportamiento actual del backend, que controla los campos de auditoría desde el servidor.
Documenta claramente la desviación frente a HU-02 #7, la justificación de integridad de datos y el comportamiento observado.
No implementes D2 ni cambies contratos, DTO, servicios o pruebas relacionados con auditoría.
5. HU-E2: E2-a primero y E2-b después.
Implementa inicialmente el módulo `/health`:

* Endpoint público.
* Estado de la API.
* Estado de la base de datos.
* Timestamp.
* Respuesta 503 cuando la base de datos no esté disponible.

Después evalúa E2-b: Dockerfile, `.dockerignore` y healthcheck del servicio API en Docker Compose, preferiblemente bajo un perfil para no alterar el comportamiento actual de `docker compose up -d`.
No declares E2-b terminado si no puedes verificarlo con Docker.
6. Historiales de IA: NO inventar.
Utiliza únicamente conversaciones y prompts reales que puedas recuperar.
Si no encuentras los historiales originales, documenta los prompts reconstruidos como reconstrucciones y declara que no se dispone de transcripciones literales.
Utiliza evidencia de Git para explicar las decisiones técnicas.
7. Documentación técnica: SÍ.
Autorizo actualizar:

* `docs/ARCHITECTURE.md`.
* Las ADR que correspondan.
* `ADR-0006`.
* `apps/api/README.md`.
* `ia/README.md`.
* La documentación de decisiones y planes.

Marca las ADR según su estado real de implementación y corrige las referencias desactualizadas.
Consideración adicional sobre B7 — Playwright:
La auditoría se hizo sobre el commit remoto anterior `42c5b94`. Desde entonces ya registré localmente el commit:
`30fa42d test(web): add Playwright E2E safety net`
Por tanto, considera ese commit como parte del estado actual de trabajo. La suite Playwright ya está incorporada localmente, pero todavía no he confirmado su publicación en GitHub.
Restricciones finales

* No hagas commits ni pushes.
* No alteres el historial.
* No hagas cambios fuera de los alcances autorizados.
* No modifiques el rediseño visual.
* Conserva todas las pruebas existentes.
* Ejecuta las pruebas después de cada cambio relevante.
* Si una prueba falla, investiga la causa; no la desactives.
* Si encuentras un problema que requiera una decisión adicional, detente y consúltame.

Trabaja por bloques pequeños y entrega un informe con los archivos modificados, pruebas ejecutadas, resultados y brechas pendientes.
Puedes comenzar con B1, B2, B3 y B4-A1, y continuar después con B6 y B8.
```
