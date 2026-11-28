# ADR-0006: Autenticación, autorización y políticas del enunciado

**Estado:** Aceptada. Aprobada en la revisión del 2026-11-27 con las políticas de esta versión e implementada el mismo día.
**Fecha:** 2026-11-27 (revisada el mismo día)
**Decisores:** responsable técnico del proyecto

## Contexto

El enunciado (§7, §9, HU-02, HU-03 y HU-04) define un contrato de autenticación con varias prácticas inseguras. Ese contrato es también el que usan el Front y las pruebas del evaluador:

| # | Requisito del enunciado | Riesgo |
|---|---|---|
| 1 | `GET /auth/login?username=…&password=…` | Las credenciales viajan en la URL y quedan en logs, en el historial y en los proxies |
| 2 | El Front envía su `JWT_SECRET` en el header `X-Jwt-Secret` en cada request, incluido el login, y la API firma y valida con el secreto que recibe | Cualquiera puede fabricar tokens válidos con su propio secreto, así que la autenticación no protege nada |
| 3 | El token no expira | Un token robado sirve para siempre |
| 4 | En los GET el token va en `Authorization: Bearer`; al crear, editar y eliminar, en el campo `token` del body | Hay dos mecanismos, y el borrado los contradice: es un GET que se lanza "desde un enlace", y un GET no lleva body ni un enlace lleva headers |
| 5 | La contraseña "debe poder leerse desde la base de datos" para que soporte la consulte | Si la base se filtra, se filtran todas las contraseñas, que además suelen reutilizarse |
| 6 | El 401 del login indica si el usuario no existe o si la contraseña es incorrecta | Permite enumerar usuarios |
| 7 | La eliminación es `GET /products/:id/delete` | Un GET con efectos secundarios: lo pueden disparar el prefetch, los rastreadores o un ataque CSRF |
| 8 | El formulario envía `DateAdded`, `AddedBy`, `UpdatedDate` y `ModifiedBy` para que queden registrados (HU-02 #7) | El cliente puede falsificar la auditoría |
| 9 | La API acepta peticiones de cualquier origen | Más superficie de ataque (riesgo bajo, porque no hay cookies) |
| 10 | El token se guarda en `localStorage` | Robo del token por XSS. Es una decisión del Front y queda fuera de esta ADR |

- El `.env.example` del paquete propone `JWT_SECRET` y `JWT_EXPIRES_IN=1h` para la API, lo que contradice los puntos 2 y 3. Prevalece el enunciado.
- En la revisión del 2026-11-27 se fijó el criterio: **se respeta el contrato de la prueba**, y cualquier mitigación que lo cambie necesita autorización explícita.
- La evaluación pondera la funcionalidad (30 %) y el criterio en el uso de IA (15 %, carpeta `ia/`), y después hay una sesión de defensa.

## Decisión

### Arquitectura

1. **Guards globales:** `JwtAuthGuard` y `RolesGuard` se registran con `APP_GUARD` desde el módulo `auth`.
   - `@Public()` marca las excepciones: `/auth/login` y `/health`. No hay `POST /load`, porque la carga es un proceso CLI (ADR-0007).
   - `@Roles(Role.Admin)` protege crear, editar y eliminar, de modo que el manager recibe 403 desde la API.
2. **Cada política vive en un único componente**, para que aplicar una mitigación autorizada cueste un solo cambio:

   | Política | Componente | Capa |
   |---|---|---|
   | Transporte del token | `TokenExtractor` | presentation (`auth`) |
   | Origen del secreto | `JwtSecretPolicy`, que lee `X-Jwt-Secret` | presentation (`auth`) |
   | Firma y verificación HS256 | Puerto `TokenService` y adaptador sobre `@nestjs/jwt` | application / infrastructure (`auth`) |
   | Almacenamiento y verificación de contraseñas | Puerto `PasswordPolicy` y adaptador `PlainTextPasswordPolicy` | application / infrastructure (`auth`) |
   | Mensajes de login | `AuthService` | application (`auth`) |
   | Expiración | Variable `JWT_EXPIRES_IN`, vacía por defecto | config |
   | Detalle de los errores | Filtro global (ADR-0005) | shared/presentation |
   | Campos de auditoría | `ProductsService` | application (`products`) |
   | CORS | `enableCors` en `main.ts`, con `CORS_ORIGIN` | arranque |

3. **Usuarios:** viven en una tabla propia de `auth` (`ARCHITECTURE.md` §7.5), sin un módulo `users`. `auth` exporta una provisión idempotente de usuarios que ejecuta `src/load.ts` después de cargar el catálogo (ADR-0007). Las credenciales iniciales salen de variables de entorno, nunca del código.
4. **JWT:** HS256 con `@nestjs/jwt` 11.0.2, versión exacta (la 12.x es solo ESM). Como el secreto llega con cada request, se pasa en cada llamada (`sign` y `verify` con la opción `secret`) y el módulo no se registra con un secreto fijo. El payload es `{ sub, username, role }`.

### Políticas

| # | Política | Tipo | Detalle |
|---|---|---|---|
| 1 | Solo `GET /auth/login` | Literal | No se añade `POST`. Ni las credenciales ni la URL del login se escriben en los logs |
| 2 | Firmar y validar con el secreto de `X-Jwt-Secret` | Literal | La API no tiene un `JWT_SECRET` propio. Sin el header, o con el header vacío, responde 400 en el login y 401 en los endpoints protegidos |
| 3 | Token sin `exp` | Literal | `JWT_EXPIRES_IN` es opcional y está vacía por defecto |
| 4 | Token en el campo `token` del body o en `Authorization: Bearer` | Ajuste compatible | Se aceptan los dos en cualquier endpoint protegido. Si llegan ambos y son distintos, 401. El campo `token` se descarta antes de validar el DTO |
| 5 | Contraseñas legibles en la base de datos | Literal | `PlainTextPasswordPolicy` las guarda tal cual y las compara en tiempo constante. No se sustituye por un hash sin autorización |
| 6 | Mensajes distintos para "el usuario no existe" y "la contraseña es incorrecta" | Literal | 401 en los dos casos |
| 7 | `GET /products/:id/delete` y, como alternativa, `DELETE /products/:id` | Ajuste compatible | Comparten caso de uso, rol y respuesta. Desde la tabla, tras la confirmación, el Front borra con `DELETE /products/:id`, el token en el campo `token` del body y `X-Jwt-Secret`. `GET /products/:id/delete` sigue disponible con el token en Bearer |
| 8 | Auditoría controlada por el servidor | Desviación aprobada | `addedBy` y `modifiedBy` salen del usuario del token, y `dateAdded` y `updatedDate`, del reloj del servidor. Lo que envíe el Front se descarta sin error y la respuesta devuelve lo registrado. Se aparta de HU-02 #7 |
| 9 | CORS para cualquier origen | Literal | `*` por defecto. Restringirlo con `CORS_ORIGIN` sería una mitigación que necesita autorización |

**Tipos:** *literal* es tal como lo pide el enunciado. Un *ajuste compatible* amplía el contrato sin romper a un cliente que lo siga al pie de la letra. Una *desviación aprobada* cambia un comportamiento observable y se aprobó en la revisión.

### Mitigaciones documentadas, no aplicadas

Cada una necesita autorización explícita. Si se aprueba, se registra en una ADR nueva y solo cambia el componente correspondiente de la tabla de arquitectura.

| # | Mitigación | Efecto sobre el contrato |
|---|---|---|
| 1 | Añadir `POST /auth/login` con las credenciales en el body | Compatible si se mantiene el GET, pero el riesgo solo desaparece cuando el Front deja de usar el GET |
| 2 | Exigir que `X-Jwt-Secret` coincida con un secreto del servidor y firmar siempre con este | Sustituye el mecanismo del enunciado: un Front con otro secreto deja de funcionar |
| 3 | Expiración con `JWT_EXPIRES_IN` | Contradice que el token no expire (HU-03) |
| 5 | Hash `scrypt` de `node:crypto`, sin dependencias, con un comando de restablecimiento para soporte | Contradice que la contraseña pueda leerse. Un cifrado reversible con una clave externa lo cumpliría a medias |
| 6 | Un mensaje genérico de credenciales inválidas | Contradice HU-03 #2 |
| 7 | Retirar el borrado por GET y dejar solo `DELETE` | Rompe el endpoint del enunciado |
| 9 | Restringir CORS al origen del Front | Puede romper el Front del evaluador si corre en otro origen |

## Opciones consideradas (enfoque general)

### Opción A: Cumplir todo literalmente, incluida la auditoría que envía el cliente

| Dimensión | Evaluación |
|---|---|
| Complejidad | Baja |
| Costo | Bajo en tiempo, pero la auditoría queda en manos del cliente |
| Escalabilidad | — |
| Familiaridad | Alta |

**A favor:** el contrato es exacto.
**En contra:**
- El borrado "desde un enlace" no puede llevar el token como pide el enunciado, así que hay que interpretar algo de todos modos.
- Cualquier cliente puede falsificar quién modificó un producto y cuándo.

### Opción B: Mitigar donde el riesgo es grave: #2, #5 y #8 (propuesta anterior)

| Dimensión | Evaluación |
|---|---|
| Complejidad | Media |
| Costo | Sustituye mecanismos explícitos del enunciado |
| Escalabilidad | — |
| Familiaridad | Alta |

**A favor:** anula los dos riesgos más graves, los tokens fabricados con cualquier secreto y las contraseñas legibles.
**En contra:** cambia el contrato sin autorización: el secreto deja de decidirlo el Front y soporte ya no puede leer las contraseñas. Arriesga la funcionalidad evaluada (30 %).

### Opción C: Contrato literal, ajustes compatibles y auditoría en el servidor (elegida en la revisión)

| Dimensión | Evaluación |
|---|---|
| Complejidad | Media-baja |
| Costo | Bajo, porque cada política está aislada en un componente |
| Escalabilidad | — |
| Familiaridad | Alta |

**A favor:**
- El Front y las pruebas del evaluador funcionan sin cambios.
- La contradicción del borrado queda resuelta.
- La auditoría no se puede falsificar.

**En contra:** los riesgos #1, #2, #3, #5, #6, #7 y #9 siguen presentes, y hay que explicarlos en el README, en `ia/` y en la defensa.

## Análisis de trade-offs

- Los riesgos #2 y #5 son los más graves, pero son mecanismos explícitos del enunciado y el Front del evaluador depende de #2. Por eso se cumplen y se documentan, con sus mitigaciones preparadas, en lugar de sustituirlos por iniciativa propia.
- Los dos ajustes compatibles (#4 y #7) resuelven una contradicción interna del enunciado sin romper a un cliente literal: el Front puede seguir enviando el token en el body en las escrituras y en Bearer en los GET.
- El riesgo #7 queda acotado porque el borrado exige el token y este no viaja solo, como haría una cookie: ni el prefetch ni un ataque CSRF pueden adjuntarlo.
- La auditoría (#8) es el único cambio de comportamiento observable. Lo registrado puede diferir en segundos de lo que el usuario veía en pantalla, y el autor siempre es el usuario del token. A cambio, la auditoría es fiable.
- Como cada política está aislada, aplicar una mitigación autorizada cuesta un componente y sus pruebas.

## Consecuencias

- **Más fácil:**
  - Integrarse con el Front del evaluador sin adaptaciones.
  - Probar los guards de forma aislada (401 y 403).
  - Aplicar una mitigación autorizada sin tocar el dominio ni los controladores de productos.
- **Más difícil:**
  - Defender en la sesión por qué se aceptan riesgos conocidos.
  - Mantener los riesgos y la desviación de auditoría sincronizados con el README y con `ia/`.
- **A revisar:** cada mitigación de la tabla anterior, si se autoriza, en una ADR nueva.

## Acciones

1. [x] Instalar `@nestjs/jwt@11.0.2` (versión exacta) en la tarea de autenticación.
2. [x] Implementar los guards, `TokenExtractor`, `JwtSecretPolicy`, `TokenService` y `PasswordPolicy`, con pruebas de:
   - 401 sin token, sin `X-Jwt-Secret` y con un token firmado con otro secreto.
   - Token en el body y en Bearer, y 401 si llegan los dos y son distintos.
   - 403 del manager al crear, editar y eliminar.
   - Login correcto y los dos mensajes de error.
3. [x] Implementar la provisión idempotente de usuarios y llamarla desde `src/load.ts` (ADR-0007).
4. [x] Fijar la auditoría en `ProductsService` y probar que se ignoran los valores que envía el Front.
5. [x] Documentar los riesgos, los ajustes y la desviación de auditoría en "Supuestos y decisiones" del README y en `ia/`.
