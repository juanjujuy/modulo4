# Backlog · Feria Andina

Historias de usuario del MVP, derivadas de los requerimientos RF1 a RF5 de `docs/brief.md`.
Solo hay dos roles: **cooperativa** y **comprador**. Los estados del pedido son los tres del brief:
`recibido → preparado → entregado`.

Las tareas técnicas (persistencia, CI, auth base, docs) están en `docs/plan.md` como issues #8 a #14.
Las estimaciones son S / M / L y los sprints son los dos definidos en el plan.

---

## [#2](https://github.com/juanjujuy/modulo4/issues/2) · RF1 · Login con dos roles — **L** · Sprint 1

**Como** usuario de la feria, **quiero** iniciar sesión identificándome como cooperativa o como comprador, **para** operar con el rol que me corresponde y no ver datos de otros.

- [ ] Desde la pantalla de login, credenciales válidas entran al sistema con su rol; credenciales inválidas muestran un error y la API responde `401` sin revelar si el usuario existe.
- [ ] Un comprador que intenta una acción de cooperativa (alta/edición/baja de producto) no ve el botón en la UI y, si fuerza el endpoint, recibe `403`; sin sesión, todo devuelve `401`.
- [ ] Una cooperativa no puede leer ni modificar productos de otra (`404`/`403`); la contraseña se guarda hasheada y no hay credenciales en el repo.

---

## [#3](https://github.com/juanjujuy/modulo4/issues/3) · RF2 · ABM de productos con stock — **L** · Sprint 1

**Como** cooperativa, **quiero** dar de alta, editar, listar y dar de baja mis productos con su stock, **para** tener el catálogo al día y saber qué tengo disponible.

- [ ] Alta con nombre, precio y stock válidos devuelve `201` y el producto aparece en la tabla; nombre vacío, precio ≤ 0 o stock negativo devuelve `400` con el campo señalado.
- [ ] Al editar el stock, la tabla muestra el nuevo valor sin recargar la página; con stock `0` el producto se marca sin stock.
- [ ] Editar o dar de baja un producto de otra cooperativa devuelve `403`/`404`, y un producto dado de baja deja de aparecer en el catálogo.

---

## [#4](https://github.com/juanjujuy/modulo4/issues/4) · RF3 · Pedido del comprador — **L** · Sprint 2

**Como** comprador, **quiero** armar un pedido con varios productos y confirmarlo, **para** reservar lo que necesito sin pedir más de lo que hay.

- [ ] Un pedido con cantidades ≤ stock se confirma, descuenta el stock y el catálogo refleja el nuevo valor.
- [ ] Un pedido que supera el stock de cualquier ítem devuelve `409` con mensaje claro y **no** descuenta stock de ningún producto (todo o nada).
- [ ] Un pedido vacío devuelve `400` y uno con producto inexistente devuelve `404`; el total lo calcula el servidor y el cliente no puede enviarlo.

---

## [#5](https://github.com/juanjujuy/modulo4/issues/5) · RF4 · Estado del pedido — **M** · Sprint 2

**Como** cooperativa, **quiero** cambiar el estado del pedido de recibido a preparado y a entregado, **para** que el comprador sepa en qué va y llevar el control de lo despachado.

- [ ] Las transiciones `recibido → preparado → entregado` se aplican y el estado nuevo se ve al consultar el pedido.
- [ ] Saltar `preparado` o volver de `entregado` a `recibido` devuelve `400`/`409` y deja el estado sin cambios.
- [ ] Un comprador, o una cooperativa distinta a la del pedido, no puede cambiar el estado (`403`).

---

## [#6](https://github.com/juanjujuy/modulo4/issues/6) · RF5 · Panel de ventas — **M** · Sprint 2

**Como** cooperativa, **quiero** ver las ventas por producto y por mes, **para** saber qué se vende más y decidir qué reponer.

- [ ] El panel muestra, por producto, cantidad vendida e ingreso total, contando solo los pedidos `entregado`.
- [ ] El filtro por mes (`AAAA-MM`) actualiza la tabla; un mes sin ventas devuelve `200` con lista vacía y la pantalla lo muestra como «sin ventas».
- [ ] El panel incluye solo datos de la cooperativa autenticada; un comprador que lo abre recibe `403`.

---

## Resumen

| Issue | RF | Historia | Est. | Sprint | API / UI |
|---|---|---|---|---|---|
| [#2](https://github.com/juanjujuy/modulo4/issues/2) | RF1 | Login con dos roles | L | 1 | María / Francisco |
| [#3](https://github.com/juanjujuy/modulo4/issues/3) | RF2 | ABM de productos con stock | L | 1 | María / Francisco |
| [#4](https://github.com/juanjujuy/modulo4/issues/4) | RF3 | Pedido y control de stock | L | 2 | María / Francisco |
| [#5](https://github.com/juanjujuy/modulo4/issues/5) | RF4 | Estado del pedido | M | 2 | María / Francisco |
| [#6](https://github.com/juanjujuy/modulo4/issues/6) | RF5 | Panel de ventas | M | 2 | María / Francisco |

## Supuestos

- «Venta» = pedido en estado `entregado`.
- Un pedido pertenece a una sola cooperativa.
- El total del pedido lo calcula el servidor; el cliente no lo envía.
- Los 3 estados son los del brief. Si el equipo adopta los 5 de `docs/api-pedidos.md`, cambian RF4 y RF5 y hay que justificarlo como decisión de producto.
- Quedan fuera del MVP: pagos en línea, envíos con seguimiento, notificaciones y app nativa.
