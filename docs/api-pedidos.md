# API de pedidos · Feria Andina

Diseño aprobado a partir de una cadena de 4 prompts (ver docs/bitacora-m2.md). Es el insumo para implementar el backend en la clase en vivo 2.

## Alcance del MVP

- Un comprador arma un pedido a *una sola cooperativa*, con uno o más productos de esa cooperativa.
- Se puede *crear* un pedido, *consultarlo* y *cambiar su estado*.
- No incluye en esta versión: login/roles, pagos online, envíos con tracking ni listados paginados de pedidos.
- Todas las rutas van bajo /api, como la existente GET /api/salud.
- Dinero siempre en *centavos enteros* (precioCentavos, totalCentavos).

---

## 1. Modelo de datos (PostgreSQL)

### Diagrama de relaciones


cooperativas 1 ──< productos
cooperativas 1 ──< pedidos
pedidos      1 ──< pedido_items >── 1 productos


### Tablas

sql
CREATE TYPE estado_pedido AS ENUM ('pendiente', 'confirmado', 'enviado', 'entregado', 'cancelado');

CREATE TABLE cooperativas (
  id         SERIAL PRIMARY KEY,
  nombre     TEXT NOT NULL UNIQUE,
  localidad  TEXT NOT NULL,
  telefono   TEXT,
  creada_en  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE productos (
  id               SERIAL PRIMARY KEY,
  cooperativa_id   INTEGER NOT NULL REFERENCES cooperativas(id),
  nombre           TEXT NOT NULL,
  descripcion      TEXT,
  precio_centavos  INTEGER NOT NULL CHECK (precio_centavos > 0),
  stock            INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
  activo           BOOLEAN NOT NULL DEFAULT true
);

CREATE TABLE pedidos (
  id                  SERIAL PRIMARY KEY,
  cooperativa_id      INTEGER NOT NULL REFERENCES cooperativas(id),
  comprador_nombre    TEXT NOT NULL,
  comprador_telefono  TEXT NOT NULL,
  estado              estado_pedido NOT NULL DEFAULT 'pendiente',
  total_centavos      INTEGER NOT NULL CHECK (total_centavos > 0),
  creado_en           TIMESTAMPTZ NOT NULL DEFAULT now(),
  actualizado_en      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE pedido_items (
  id                        SERIAL PRIMARY KEY,
  pedido_id                 INTEGER NOT NULL REFERENCES pedidos(id) ON DELETE CASCADE,
  producto_id               INTEGER NOT NULL REFERENCES productos(id),
  cantidad                  INTEGER NOT NULL CHECK (cantidad > 0),
  precio_unitario_centavos  INTEGER NOT NULL CHECK (precio_unitario_centavos > 0),
  UNIQUE (pedido_id, producto_id)
);


### Reglas del modelo

| Regla | Motivo |
|---|---|
| pedido_items.precio_unitario_centavos guarda el precio *al momento de comprar* | Si la cooperativa cambia el precio después, el pedido no cambia. |
| pedidos.total_centavos = Σ cantidad × precio_unitario_centavos | Se calcula en el servidor; el cliente nunca manda el total. |
| Un pedido pertenece a una sola cooperativa | Cada cooperativa confirma y envía lo suyo; un estado por pedido. |
| El stock se descuenta al crear el pedido y se repone al cancelarlo | Evita vender más de lo que hay. |

### Tipos TypeScript (api/src/tipos/pedido.ts)

ts
export type EstadoPedido = 'pendiente' | 'confirmado' | 'enviado' | 'entregado' | 'cancelado'

export interface ItemPedido {
  productoId: number
  nombre: string
  cantidad: number
  precioUnitarioCentavos: number
  subtotalCentavos: number
}

export interface Pedido {
  id: number
  cooperativaId: number
  comprador: { nombre: string; telefono: string }
  estado: EstadoPedido
  items: ItemPedido[]
  totalCentavos: number
  creadoEn: string
  actualizadoEn: string
}

export interface CrearPedidoEntrada {
  cooperativaId: number
  comprador: { nombre: string; telefono: string }
  items: { productoId: number; cantidad: number }[]
}


### Máquina de estados


pendiente ──> confirmado ──> enviado ──> entregado
    │              │
    └──────────────┴──> cancelado


| Desde | Puede pasar a |
|---|---|
| pendiente | confirmado, cancelado |
| confirmado | enviado, cancelado |
| enviado | entregado |
| entregado | — (final) |
| cancelado | — (final) |

---

## 2. Contrato de endpoints

### Formato de error (igual en todos los endpoints)

json
{
  "error": {
    "codigo": "STOCK_INSUFICIENTE",
    "mensaje": "No hay stock suficiente para uno o más productos",
    "detalles": [{ "campo": "items[0].cantidad", "problema": "pedido 5, disponible 2" }]
  }
}


detalles es opcional. codigo es estable (el front puede hacer switch sobre él); mensaje es para mostrar.

### 2.1 Crear un pedido

POST /api/pedidos

*Body*
json
{
  "cooperativaId": 3,
  "comprador": { "nombre": "Ana Quispe", "telefono": "+54 388 400 0000" },
  "items": [
    { "productoId": 12, "cantidad": 2 },
    { "productoId": 15, "cantidad": 1 }
  ]
}


*201 Created* (header Location: /api/pedidos/41)
json
{
  "id": 41,
  "cooperativaId": 3,
  "comprador": { "nombre": "Ana Quispe", "telefono": "+54 388 400 0000" },
  "estado": "pendiente",
  "items": [
    { "productoId": 12, "nombre": "Queso de cabra 500 g", "cantidad": 2, "precioUnitarioCentavos": 450000, "subtotalCentavos": 900000 },
    { "productoId": 15, "nombre": "Dulce de cayote", "cantidad": 1, "precioUnitarioCentavos": 280000, "subtotalCentavos": 280000 }
  ],
  "totalCentavos": 1180000,
  "creadoEn": "2026-12-03T18:30:00.000Z",
  "actualizadoEn": "2026-12-03T18:30:00.000Z"
}


*Errores*

| HTTP | codigo | Cuándo |
|---|---|---|
| 400 | VALIDACION | Body con forma inválida (ver sección 4). |
| 404 | COOPERATIVA_NO_ENCONTRADA | cooperativaId no existe. |
| 422 | PRODUCTO_INVALIDO | Algún productoId no existe, está inactivo o es de otra cooperativa. |
| 409 | STOCK_INSUFICIENTE | Alguna cantidad supera el stock disponible. |

### 2.2 Consultar un pedido

GET /api/pedidos/:id

*200 OK*: mismo cuerpo que la respuesta 201.

| HTTP | codigo | Cuándo |
|---|---|---|
| 400 | ID_INVALIDO | :id no es un entero positivo. |
| 404 | PEDIDO_NO_ENCONTRADO | No existe un pedido con ese id. |

### 2.3 Cambiar el estado de un pedido

PATCH /api/pedidos/:id/estado

*Body*
json
{ "estado": "confirmado" }


*200 OK*: el pedido completo con el estado y actualizadoEn nuevos.

| HTTP | codigo | Cuándo |
|---|---|---|
| 400 | ID_INVALIDO | :id no es un entero positivo. |
| 400 | VALIDACION | estado falta o no es uno de los 5 valores. |
| 404 | PEDIDO_NO_ENCONTRADO | No existe el pedido. |
| 409 | TRANSICION_INVALIDA | La transición no está permitida por la máquina de estados (ej. entregado → pendiente). detalles incluye estadoActual y permitidos. |

Al pasar a cancelado, el servidor repone el stock de cada ítem en la misma transacción.

---

## 3. Estructura en Express

Se agrega dentro de api/ sin mover lo existente (AGENTS.MD: no cambiar la estructura de carpetas).


api/
├── src/
│   ├── index.ts                      # existente: se agrega app.use('/api/pedidos', pedidosRouter) y manejarErrores
│   ├── db.ts                         # existente: pool de pg
│   ├── tipos/
│   │   └── pedido.ts                 # tipos de la sección 1
│   ├── errors/
│   │   └── ErrorApi.ts               # class ErrorApi(estado, codigo, mensaje, detalles?)
│   ├── middlewares/
│   │   └── manejarErrores.ts         # traduce ErrorApi → JSON; resto → 500 ERROR_INTERNO
│   ├── validations/
│   │   └── pedidos.validation.ts     # validarCrearPedido, validarId, validarCambioEstado
│   ├── routes/
│   │   └── pedidos.routes.ts         # POST /, GET /:id, PATCH /:id/estado
│   ├── controllers/
│   │   └── pedidos.controller.ts     # leen req, llaman validación + servicio, responden
│   └── services/
│       ├── pedidos.service.ts        # crearPedido, buscarPedidoPorId, cambiarEstado (SQL + transacciones)
│       └── transiciones.ts           # TRANSICIONES y puedeTransicionar(desde, hacia), función pura
└── test/
    ├── salud.test.ts                 # existente
    ├── pedidos.validation.test.ts    # casos de la sección 4
    └── transiciones.test.ts          # tabla de la máquina de estados


### Responsabilidades

| Capa | Hace | No hace |
|---|---|---|
| routes | Asocia método + ruta a un controlador. | Lógica. |
| controllers | Toma params/body, llama a la validación y al servicio, elige el código HTTP. | SQL. |
| validations | Revisa forma y tipos del input; lanza ErrorApi(400, 'VALIDACION'). | Consultar la base. |
| services | Reglas de negocio, SQL parametrizado, transacciones; lanza 404/409/422. | Tocar req/res. |
| middlewares/manejarErrores | Única salida de errores con el formato de la sección 2. | Loguear datos del comprador. |

Notas:
- Express 5 (express@^5.1.0) propaga las promesas rechazadas al middleware de errores: no hace falta try/catch ni wrapper en cada handler.
- Validaciones escritas a mano para no agregar dependencias (ver decisión del equipo en la bitácora).
- crearPedido usa una transacción: SELECT ... FOR UPDATE de los productos → verificar stock → INSERT pedidos → INSERT pedido_items → UPDATE productos SET stock = stock - $n.

---

## 4. Validaciones y errores por endpoint

### POST /api/pedidos

| Campo | Regla | Si falla |
|---|---|---|
| body | Objeto JSON | 400 VALIDACION |
| cooperativaId | Entero > 0 | 400 VALIDACION |
| comprador.nombre | String, 2–100 caracteres sin espacios a los costados | 400 VALIDACION |
| comprador.telefono | String, 6–20 caracteres, solo dígitos, espacios, + y - | 400 VALIDACION |
| items | Array de 1 a 50 elementos | 400 VALIDACION |
| items[i].productoId | Entero > 0, sin repetidos dentro del pedido | 400 VALIDACION |
| items[i].cantidad | Entero entre 1 y 999 | 400 VALIDACION |
| Campos extra (ej. total, precio) | Se ignoran: el precio y el total los pone el servidor | — |
| cooperativaId existe | Consulta en el servicio | 404 COOPERATIVA_NO_ENCONTRADA |
| Cada producto existe, está activo y es de esa cooperativa | Consulta en el servicio | 422 PRODUCTO_INVALIDO |
| cantidad ≤ stock | Consulta con FOR UPDATE | 409 STOCK_INSUFICIENTE |

En los 400, detalles lista *todos* los campos con problema, no solo el primero.

### GET /api/pedidos/:id

| Campo | Regla | Si falla |
|---|---|---|
| :id | Entero > 0 (/^\d+$/, sin 0) | 400 ID_INVALIDO |
| Pedido existe | Consulta | 404 PEDIDO_NO_ENCONTRADO |

### PATCH /api/pedidos/:id/estado

| Campo | Regla | Si falla |
|---|---|---|
| :id | Entero > 0 | 400 ID_INVALIDO |
| estado | Uno de pendiente, confirmado, enviado, entregado, cancelado | 400 VALIDACION |
| Pedido existe | Consulta | 404 PEDIDO_NO_ENCONTRADO |
| Transición permitida | puedeTransicionar(actual, nuevo) | 409 TRANSICION_INVALIDA |

### Errores no previstos

Cualquier otro error → *500* ERROR_INTERNO con mensaje genérico. El detalle va solo al log del servidor, nunca a la respuesta.

### Resumen de códigos

| HTTP | Códigos |
|---|---|
| 400 | VALIDACION, ID_INVALIDO |
| 404 | COOPERATIVA_NO_ENCONTRADA, PEDIDO_NO_ENCONTRADO |
| 409 | STOCK_INSUFICIENTE, TRANSICION_INVALIDA |
| 422 | PRODUCTO_INVALIDO |
| 500 | ERROR_INTERNO |