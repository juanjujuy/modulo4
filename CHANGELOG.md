# Changelog

Todos los cambios relevantes de Feria Andina se registran en este archivo.

## [Unreleased]

### Added

- Frontend en `web/` (React + TypeScript + Redux Toolkit): login con dos roles, ABM de productos con stock, catálogo y pedido del comprador, cambio de estado de pedidos y panel de ventas.
- Regla mayorista desde 10 unidades con test de límites.
- Documentación OpenAPI y workflow de CI con lint, tests y build.
- El CI corre en `dev` y `main`, cubre el proyecto `web/` y se puede disparar a mano (`workflow_dispatch`).
- Plantilla de Pull Request para explicar cambios y riesgos.

### Security

- El acceso administrativo falla cerrado si falta `TOKEN_ADMIN`.
