# Roles y permisos

## Roles del producto

| Rol | Qué puede hacer |
|---|---|
| `cooperativa` | Gestionar solo sus productos, sus pedidos y sus ventas. |
| `comprador` | Consultar catálogos y crear pedidos. |

Una cooperativa nunca ve ni modifica datos de otra. El `cooperativaId` sale siempre de la sesión, nunca del cuerpo del request.

## Matriz por endpoint

| Endpoint | Público | Cooperativa | Comprador | Códigos y notas |
|---|---|---|---|---|
| `POST /auth/login` | ✅ | ✅ | ✅ | `400` datos faltantes, `401` credenciales inválidas sin distinguir el motivo |
| `GET /productos?coop=<id>` | ✅ | ✅ | ✅ | `400` `coop`/`pagina`/`precioMax` inválidos, `404` cooperativa inexistente, lista vacía `200 []` |
| `POST /productos` | ❌ | ✅ | ❌ `403` | `400` validación de nombre/precio/stock; ignora `cooperativaId` del body |
| `PUT /productos/:id` | ❌ | ✅ | ❌ `403` | `400` id o body inválidos, `404` producto inexistente o de otra cooperativa |
| `DELETE /productos/:id` | ❌ | ✅ | ❌ `403` | `400` id inválido, `404` producto inexistente o ajeno, `204` al borrar |
| `POST /pedidos` | ❌ | ❌ `403` | ✅ | `400` pedido vacío, cantidad inválida, duplicados o producto de otra cooperativa; `404` cooperativa o producto inexistente; `409` stock insuficiente (todo o nada) |
| `GET /pedidos?estado=<estado>` | ❌ | ✅ | ❌ `403` | `400` estado inválido; devuelve solo los pedidos de la cooperativa autenticada |
| `PATCH /pedidos/:id/estado` | ❌ | ✅ | ❌ `403` | `400` id o estado inválidos; `404` pedido ajeno; `409` transición no permitida |
| `GET /ventas` | ❌ | ✅ | ❌ `403` | Panel de la cooperativa autenticada |

Sin sesión, toda ruta protegida responde `401`. Las rutas de la matriz marcadas como públicas no piden credenciales.

## Códigos de error

| Código | Cuándo |
|---|---|
| `400` | Parámetros o cuerpo inválidos, JSON malformado |
| `401` | Falta la sesión o no es válida |
| `403` | La sesión es válida pero el rol no corresponde |
| `404` | Recurso inexistente o de otra cooperativa (no revela si existe) |
| `409` | Conflicto de negocio: stock insuficiente o transición de estado inválida |
| `500` | Error interno; mensaje genérico, el detalle va al log |

## Estado actual de la autenticación

Hoy `requiereRol` identifica al usuario con las cabeceras `x-usuario-rol` y `x-cooperativa-id`, que envía el frontend. Es una implementación provisoria: el reemplazo por una sesión real (cookie firmada y claves hasheadas) está en los issues **#2 (RF1)** y **#10 (T3)**. Cuando eso se implemente, esta sección se actualiza y las cabeceras dejan de usarse.

## Permisos del repositorio

| Persona | Rol en GitHub | Permisos |
|---|---|---|
| Juan Lamas ([@juanjujuy](https://github.com/juanjujuy)) | admin | lectura, escritura, triage y administración |
| María Fuentes ([@mmarifuentes](https://github.com/mmarifuentes)) | write | lectura, escritura y triage |
| Francisco Paredes ([@franpa13](https://github.com/franpa13)) | write | lectura, escritura y triage |

Con `write` se puede crear ramas, pushear y abrir PRs. La configuración del repo y los cambios de visibilidad quedan en manos de `admin`.

La revisión cruzada es obligatoria por acuerdo del equipo: ningún PR se mergea sin al menos una revisión de otra persona. Ver [`CONTRIBUTING.md`](../CONTRIBUTING.md).
