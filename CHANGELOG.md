# Changelog

Todos los cambios relevantes de Feria Andina se registran en este archivo.

## [Unreleased]

Sin cambios.

## [1.0.0] - 2026-12-09

### Added

- **Backend MVP (`RF1` a `RF5`):**
  - `RF1`: login con dos roles (`cooperativa` y `comprador`) en `POST /auth/login` y control de acceso mediante `requiereRol`.
  - `RF2`: ABM completo de productos con stock (`GET/POST/PUT/DELETE /productos`) y filtro por precio máximo.
  - `RF3`: creación de pedidos del comprador (`POST /pedidos`) con cálculo de totales en servidor y reserva/descuento atómico de stock todo-o-nada (`409` sin descuento parcial).
  - `RF4`: consulta de pedidos por cooperativa (`GET /pedidos`) y transición estricta de estado `recibido → preparado → entregado` (`PATCH /pedidos/:id/estado`).
  - `RF5`: panel de ventas (`GET /ventas`) agrupado por producto y por mes (`YYYY-MM`) a partir de los pedidos registrados de la cooperativa.
- **Persistencia atómica en JSON:** capa `AlmacenJson` (`src/datos/persistenciaJson.ts`) con escritura temporal (`.tmp` + `rename`), cola secuencial por archivo y modo solo memoria para tests.
- **CORS para integración local:** middleware liviano en `src/app.ts` configurable vía `CORS_ORIGIN` para conectar el frontend (`http://localhost:5173`) con la API (`http://localhost:3000`) y responder `204` a preflight `OPTIONS`.
- **Frontend en `web/`** (React + TypeScript + Redux Toolkit): login con dos roles, ABM de productos con stock, catálogo y pedido del comprador, cambio de estado de pedidos y panel de ventas.
- Regla mayorista desde 10 unidades con test de límites.
- **Contrato OpenAPI 3.1.0** completo en `docs/openapi.yaml` alineado con las rutas y códigos de error reales.
- **CI dual (`api` + `web`):** workflow `.github/workflows/ci.yml` con `lint`, `test` y `build` en ambos proyectos para `dev` y `main`, más disparo manual (`workflow_dispatch`).
- Plantilla de Pull Request para explicar cambios y riesgos.
- Documentación de proceso y cierre del Módulo 6: `CONTRIBUTING.md`, `docs/roles-permisos.md`, plantillas de issues, `docs/bitacora.md`, `docs/impacto.md` y `docs/cheatsheet.md`.
- README actualizado como documentación del MVP: stack, ramas, variables de entorno, datos, CI y próximos pasos fuera del alcance del MVP.

### Security

- Control de acceso por rol (`cooperativa` / `comprador`) y aislamiento de datos por cooperativa devolviendo `404` ante intentos cruzados (OWASP A01).
