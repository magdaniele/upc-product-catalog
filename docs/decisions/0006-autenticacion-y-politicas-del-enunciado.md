# ADR-0006: Autenticación, autorización y políticas del enunciado

**Estado:** Propuesta. La arquitectura se presenta para aprobación y cada política de la tabla final requiere una decisión.
**Fecha:** 2026-11-27
**Decisores:** responsable técnico del proyecto

## Contexto

El enunciado (§7, HU-02, HU-03 y HU-04) define un contrato de autenticación que incluye varias prácticas inseguras:

| # | Requisito del enunciado | Riesgo |
|---|---|---|
| 1 | `GET /auth/login?username=…&password=…` | Las credenciales viajan en la URL y quedan en logs, en el historial y en los proxies |
| 2 | El Front envía `JWT_SECRET` en `X-Jwt-Secret` y la API firma y valida con el secreto recibido | Cualquiera puede fabricar tokens válidos con su propio secreto, así que la autenticación no protege nada |
| 3 | El token no expira | Un token robado sirve para siempre |
| 4 | El token va en el campo `token` del body al crear, editar y eliminar, y en `Authorization: Bearer` en los GET | Hay dos mecanismos distintos. Además, el borrado es `GET /products/:id/delete` "desde un enlace", que no puede llevar ni body ni headers |
| 5 | Las contraseñas deben poder leerse desde la base de datos | Si la base se filtra, se filtran todas las contraseñas, que además suelen reutilizarse |
| 6 | El 401 distingue "el usuario no existe" de "la contraseña es incorrecta" | Permite enumerar usuarios |
| 7 | La eliminación se hace con `GET /products/:id/delete` | Un GET con efectos secundarios: lo pueden disparar el prefetch, los rastreadores o un ataque CSRF |
| 8 | El Front envía `DateAdded`, `AddedBy`, `UpdatedDate` y `ModifiedBy` | El cliente puede falsificar la auditoría |
| 9 | CORS abierto a cualquier origen | Más superficie de ataque (riesgo bajo, porque no hay cookies) |
| 10 | El token se guarda en `localStorage` | Robo del token por XSS. Es una decisión del Front y queda fuera de esta ADR |

La evaluación pondera el criterio (15 %, carpeta `ia/`) y la funcionalidad (30 %), y después hay una sesión de defensa.

## Decisión

### Arquitectura (válida se resuelvan como se resuelvan las políticas)

1. **Guards globales:** `JwtAuthGuard` y `RolesGuard` se registran con `APP_GUARD` desde el módulo `auth`.
   - `@Public()` marca las excepciones: `/auth/login`, `/health` y `/load` si existe.
   - `@Roles(Role.Admin)` protege las escrituras, de modo que el manager recibe 403 desde la API.
2. **Cada política vive en un único componente:**

   | Política | Componente | Capa |
   |---|---|---|
   | Transporte del token | `TokenExtractor` | presentation (`auth`) |
   | Origen del secreto | `JwtSecretPolicy` | infrastructure (`auth`) |
   | Firma y verificación HS256 | Puerto `TokenService` y adaptador sobre `@nestjs/jwt` | application / infrastructure (`auth`) |
   | Almacenamiento de contraseñas | Puerto `PasswordHasher` y su adaptador | application / infrastructure (`auth`) |
   | Mensajes de login | `AuthService` | application (`auth`) |
   | Expiración | Variable `JWT_EXPIRES_IN` | config |
   | Detalle de los errores | Filtro global (ADR-0005) | shared/presentation |
   | Campos de auditoría | `ProductsService` | application (`products`) |

3. **Usuarios:** viven en una tabla propia de `auth`, sin un módulo `users`. `auth` expone una provisión idempotente que usa la carga inicial (ADR-0007).
4. **JWT:** se firma con `@nestjs/jwt` 11.0.2 (pendiente de aprobación; la 12.x es solo ESM). El payload es `{ sub, username, role }`.

### Políticas (pendientes de aprobación, una por una)

| # | Cumplir literalmente | Mitigar | Recomendación |
|---|---|---|---|
| 1 | Solo `GET /auth/login` | Añadir también `POST /auth/login` | **Cumplir** (es el contrato con el evaluador) y documentar el riesgo |
| 2 | Firmar y validar con `X-Jwt-Secret` | Exigir el header, responder 401 si no coincide con el `JWT_SECRET` del servidor y firmar siempre con el secreto del servidor | **Mitigar**: el Front del evaluador funciona igual |
| 3 | Token sin `exp` | `JWT_EXPIRES_IN` configurable | **Cumplir**, con `JWT_EXPIRES_IN` vacío por defecto |
| 4 | Bearer en GET y `token` en el body en escrituras | Aceptar también Bearer en las escrituras | **Ambas**: un borrado lanzado desde un enlace no puede llevar body |
| 5 | Contraseñas en texto plano | Hash `scrypt` de `node:crypto` (sin dependencias) y un comando de restablecimiento para soporte | **Mitigar** (se aparta del texto del enunciado y hay que documentarlo) |
| 6 | Mensajes distintos para usuario y contraseña | Un mensaje genérico | **Cumplir** (es un criterio de aceptación explícito y el riesgo es moderado) y documentarlo |
| 7 | Solo `GET /products/:id/delete` | Añadir también `DELETE /products/:id` | **Ambas** |
| 8 | Guardar lo que envíe el Front | El servidor fija `addedBy`/`modifiedBy` con el usuario del token y pone las fechas | **Mitigar** (se aparta de HU-02 #7 y hay que documentarlo) |
| 9 | `*` | `CORS_ORIGIN` configurable | `*` por defecto, configurable |

## Opciones consideradas (enfoque general)

### Opción A: Cumplir todo literalmente

| Dimensión | Evaluación |
|---|---|
| Complejidad | Baja |
| Costo | Bajo en tiempo, alto en riesgo: la autenticación queda anulada (#2) y las contraseñas expuestas (#5) |
| Escalabilidad | — |
| Familiaridad | Alta |

**A favor:** el contrato es exacto y no hay discusión con el evaluador.
**En contra:** es una mala señal de criterio, que es justo lo que evalúan la carpeta `ia/` y la defensa.

### Opción B: Mitigar todo

| Dimensión | Evaluación |
|---|---|
| Complejidad | Media |
| Costo | Puede romper el contrato con el Front o con las pruebas del evaluador (login por POST, token solo en header) |
| Escalabilidad | — |
| Familiaridad | Alta |

**A favor:** es lo más seguro.
**En contra:** arriesga puntos de funcionalidad (30 %).

### Opción C: Cumplir el contrato observable y mitigar donde el riesgo es grave y la mitigación no afecta al evaluador (recomendada)

| Dimensión | Evaluación |
|---|---|
| Complejidad | Media |
| Costo | Bajo, porque cada política está aislada |
| Escalabilidad | — |
| Familiaridad | Alta |

**A favor:** conserva la funcionalidad evaluada y demuestra criterio con desviaciones justificadas.
**En contra:** obliga a documentar con cuidado cada desviación (README e `ia/`).

## Análisis de trade-offs

El riesgo mayor (#2) se puede mitigar sin que el evaluador lo note: su Front envía el mismo secreto que tiene el servidor. Mitigar #5 y #8 sí se aparta del texto del enunciado, así que es donde más pesa la decisión. Cumplir #1, #3 y #6 conserva el contrato a cambio de riesgos acotados y documentados. Como cada política está aislada en un componente, cambiar de opinión después de la revisión cuesta un archivo.

## Consecuencias

- **Más fácil:** ajustar cualquier política sin tocar el dominio ni los controladores de productos, y probar los guards de forma aislada (401 y 403).
- **Más difícil:** hay que mantener la lista de desviaciones sincronizada con el README y con `ia/`.
- **A revisar:** si el evaluador exige literalmente las contraseñas legibles (#5), la alternativa intermedia es un cifrado reversible con una clave externa. Sigue siendo una mala práctica, pero mejor que el texto plano.

## Acciones

1. [ ] Aprobar o ajustar cada política de la tabla.
2. [ ] Aprobar `@nestjs/jwt@11.0.2` (versión exacta).
3. [ ] Implementar en la tarea de autenticación los guards, `TokenExtractor`, `JwtSecretPolicy` y `PasswordHasher`, con pruebas de 401 sin token, 401 con secreto distinto, 403 del manager y login.
4. [ ] Documentar las desviaciones en "Supuestos y decisiones" del README y en `ia/`.
