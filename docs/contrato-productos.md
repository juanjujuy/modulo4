# Contrato · GET /productos

## Request

```text
GET /productos?cooperativaId=<entero>&pagina=<entero>
```

| Parámetro | Tipo | Obligatorio | Regla |
| --- | --- | --- | --- |
| `cooperativaId` | entero | sí | mayor que 0 |
| `pagina` | entero | no | mayor que 0, por defecto `1` |

## Respuesta 200

Array plano con los productos de la cooperativa, ordenado por `id` ascendente y
de a 20 por página.

```json
[
  {
    "id": 1,
    "nombre": "Miel de monte",
    "precio": 1200,
    "stock": 8,
    "categoria": "Almacén",
    "cooperativaId": 10,
    "imagenUrl": "/images/placeholder.svg"
  }
]
```

Claves exactas: `id`, `nombre`, `precio`, `stock`, `categoria`, `cooperativaId`,
`imagenUrl`. `categoria` se muestra como etiqueta en `TarjetaProducto`.

## Errores

| HTTP | Body | Cuándo |
| --- | --- | --- |
| 400 | `{ "error": "cooperativaId inválido" }` | falta, no es entero o es menor o igual a 0 |
| 400 | `{ "error": "pagina inválida" }` | no es entero o es menor o igual a 0 |
| 404 | `{ "error": "Cooperativa no encontrada" }` | el id es válido pero no existe |
| 500 | `{ "error": "Error interno" }` | falla el acceso a datos; no se exponen detalles internos |

## Decisiones

- **Array plano, sin envelope.** El frontend consume la lista directamente y no
  necesita totales. Cambiar a `{ datos, total }` exige migrar el thunk y
  documentar el cambio; se descartó por no tener justificación.
- **camelCase en el borde HTTP.** La base mantiene snake_case y el `SELECT` usa
  alias (`cooperativa_id AS "cooperativaId"`, `imagen_url AS "imagenUrl"`) para
  que el JSON coincida con el tipo `Producto`.
- **Paginación estable.** Tamaño de página 20 y `ORDER BY id ASC` para que una
  fila no se repita ni se pierda entre páginas.
- **`cooperativaId` obligatorio.** Evita devolver el catálogo completo por error
  y permite responder 404 cuando la cooperativa no existe.
- **`categoria` se conserva.** Se consume en la tarjeta como etiqueta, así el
  `SELECT` no trae columnas que el frontend ignore.

## Assets de imagen

- `imagenUrl` es una ruta servida por el frontend. Los archivos viven en
  `frontend/public/images/` y Vite los publica en la raíz (`/images/...`), tanto
  en desarrollo como en el build.
- El catálogo usa un placeholder único, `/images/placeholder.svg`, hasta que
  existan fotos reales por producto.
- `TarjetaProducto` degrada al placeholder si la imagen falla (`onError`), así
  una ruta rota no muestra el ícono de imagen quebrada. El `alt` sigue siendo el
  nombre del producto.
- Si se publica la app en una subruta, las rutas deberán prefijarse con
  `import.meta.env.BASE_URL`.

## Verificación

- `api/tests/productos.test.ts`: validación, 404, contrato de claves, paginación
  de dos páginas e intento de inyección.
- `api/tests/productos.servicio.test.ts`: la consulta usa placeholders y los
  valores viajan en el segundo argumento de `db.query`.
- `api/tests/imagenes.test.ts`: cada `imagenUrl` del fixture existe en
  `frontend/public`.
- `frontend/src/catalogo/TarjetaProducto.test.tsx`: la imagen cae al placeholder
  cuando falla y conserva el `alt`.
