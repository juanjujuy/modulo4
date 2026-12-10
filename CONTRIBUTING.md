# Contribuir · Feria Andina

Gracias por sumarte. Este documento resume cómo trabajamos en el repo.

## Requisitos

- Node 20.19 o más nuevo y git.
- Dos terminales para desarrollo: API en la raíz del repo y frontend en `web/`.

## Ramas

| Rama | Uso |
|---|---|
| `main` | Versión estable. Solo recibe merges desde `dev` (o `hotfix/*`). |
| `dev` | Integración. Todo PR va acá. |
| `feature/<issue>-<nombre>` | Una historia o tarea, creada desde `dev`. |
| `chore/<nombre>` | Documentación, CI y proceso, creada desde `dev`. |
| `hotfix/<nombre>` | Urgencias, creada desde `main`. |

## Commits

Usamos [Conventional Commits](https://www.conventionalcommits.org/), con el mensaje en imperativo y en español:

```
feat(ventas): filtrar el panel por mes
fix(auth): rechazar cabeceras sin sesión
docs: documentar roles y permisos
test(pedidos): cubrir stock insuficiente
chore: actualizar dependencias
ci: correr el frontend en el pipeline
refactor(productos): extraer validación de stock
```

## Antes de abrir un PR

En la raíz:

```bash
npm ci
npm run lint
npm test
npm run build
```

En `web/`:

```bash
npm ci
npm run lint
npm test
npm run build
```

El CI corre exactamente eso en dos jobs, `api` y `web`.

## Pull requests

- Base `dev`, salvo un hotfix que va contra `main`.
- Completar la plantilla: **qué cambia, por qué, cómo probarlo y riesgos**.
- Al menos una revisión de otra persona. Si el PR es de quien revisa, pedir a un tercero.
- No mergear con los checks en rojo.
- Si cambia el contrato de la API, actualizar `docs/openapi.yaml`.
- Si cambia el comportamiento o el setup, actualizar README y CHANGELOG.

## Definición de terminado

- Tests de la regla de negocio y de integración del endpoint principal.
- `lint`, tests y `build` en verde en la API y en `web/`.
- OpenAPI, README y CHANGELOG alineados con el código.
- PR revisado por otra persona y mergeado a `dev`.

## Issues

Usá las plantillas del repo:

- **Historia de usuario** para las RF, con criterios de aceptación verificables.
- **Bug** para comportamientos incorrectos, con pasos para reproducirlo.

Los issues abiertos y el plan vigente están en [`docs/plan.md`](docs/plan.md) y [`docs/backlog.md`](docs/backlog.md).
