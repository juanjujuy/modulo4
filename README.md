# Feria Andina · MVP

Marketplace de cooperativas de la Quebrada y la Puna. Las cooperativas publican sus productos y controlan stock, pedidos y ventas; los compradores arman un pedido con el stock real de cada cooperativa.

## Plan de trabajo

- [Plan de dos sprints](docs/plan.md): backlog priorizado (#2 a #14), responsables, acuerdos, definición de terminado y riesgos.
- [Backlog RF1 a RF5](docs/backlog.md): historias de usuario con criterios de aceptación verificables.
- [Brief del proyecto](docs/brief.md): los requerimientos RF1 a RF5 y el alcance del MVP.

## Stack

- **API:** Node + Express + TypeScript estricto, con persistencia en archivos JSON y escritura atómica.
- **Frontend:** React + TypeScript + Redux Toolkit sobre Vite (`web/`).
- **Tests:** Vitest + Supertest en la API; Vitest + Testing Library en el frontend.
- **CI:** GitHub Actions con dos jobs (`api` y `web`) en `main` y `dev`.

## Ramas

| Rama | Qué tiene |
|---|---|
| `main` | Versión estable del MVP. |
| `dev` | Rama de integración: todo PR va acá. |

El flujo completo de ramas, commits y revisión está en [`CONTRIBUTING.md`](CONTRIBUTING.md).

## Antes de empezar

Necesitás Node 20.19 o más nuevo, git y dos terminales.

```bash
npm ci
npm run dev         # API en http://localhost:3000
```

En otra terminal:

```bash
cd web
npm ci
npm run dev         # frontend en http://localhost:5173
```

Si la API corre en otro puerto, copiá `web/.env.example` a `web/.env` y ajustá `VITE_API_URL`.

## Variables de entorno

Todas son opcionales: los valores por defecto alcanzan para desarrollo local. `.env.example` documenta las de la API.

| Variable | Default | Para qué |
|---|---|---|
| `PORT` | `3000` | Puerto de la API |
| `CORS_ORIGIN` | `*` | Origen permitido para el frontend |
| `DATA_DIR` | `./data` | Carpeta de los JSON persistentes |
| `VITE_API_URL` (en `web/`) | `http://localhost:3000` | URL de la API que usa el frontend |

## Usuarios de prueba

Clave `feria2026` para los tres:

| Email | Rol | Cooperativa |
|---|---|---|
| `coop1@feriaandina.ar` | Cooperativa | 1 |
| `coop2@feriaandina.ar` | Cooperativa | 2 |
| `comprador@feriaandina.ar` | Comprador | — |

| Rol | Pantallas |
|---|---|
| Cooperativa | Mis productos (alta, edición, baja y stock), Pedidos (recibido → preparado → entregado), Ventas (por producto y por mes) |
| Comprador | Catálogo de una cooperativa y armado del pedido |

La sesión vive en `sessionStorage`: para probar los dos roles a la vez, usá una ventana de incógnito.

## Datos

La API arranca con datos semilla en memoria. La primera escritura crea `data/*.json` (ignorada por git). Para volver al estado inicial, pará la API, borrá `data/` y volvé a levantarla.

La regla mayorista de la demo está en `src/descuentos.ts` y su límite en `tests/descuentos.test.ts`.

## API

El contrato está en [`docs/openapi.yaml`](docs/openapi.yaml). El catálogo se consulta por cooperativa: `GET /productos?coop=1`.

Los roles y permisos por endpoint están en [`docs/roles-permisos.md`](docs/roles-permisos.md).

## Tests y CI

```bash
npm run lint        # revisa los tipos (TypeScript estricto)
npm test            # suite de la API
npm run build       # compila TypeScript
npm run check       # lint + tests
```

Dentro de `web/`: `npm run lint`, `npm test` y `npm run build`.

El workflow `.github/workflows/ci.yml` corre ambos proyectos en cada push y PR a `main` y `dev`, y también se puede disparar a mano desde la pestaña **Actions**.

## Proceso

- Cómo ramificar, commitear y abrir PRs: [`CONTRIBUTING.md`](CONTRIBUTING.md).
- Roles del producto y permisos del repo: [`docs/roles-permisos.md`](docs/roles-permisos.md).
- Historial de cambios: [`CHANGELOG.md`](CHANGELOG.md).
- Plantilla de PR: [`.github/pull_request_template.md`](.github/pull_request_template.md).
- Uso de IA y onboarding: [`docs/bitacora.md`](docs/bitacora.md), [`docs/impacto.md`](docs/impacto.md) y [`docs/cheatsheet.md`](docs/cheatsheet.md).

## Próximos pasos (fuera del alcance del MVP)

Las siguientes capacidades quedaron explícitamente fuera del MVP y se proponen para iteraciones posteriores:

- **Pagos en línea:** integración con pasarelas de pago y conciliación automática de cobros.
- **Envíos con seguimiento:** gestión logística, costos de envío y seguimiento de despachos más allá de los estados internos del pedido.
- **Notificaciones:** avisos automáticos por correo electrónico o mensajería ante nuevos pedidos y cambios de estado.
- **App nativa:** aplicación móvil nativa para cooperativas y compradores (complementando la experiencia web adaptable).
- **Autenticación reforzada:** reemplazo de la autenticación provisoria por cabeceras (`x-usuario-rol` y `x-cooperativa-id`) y claves de demo en texto plano por contraseñas hasheadas (`scrypt`) y sesiones firmadas mediante cookies `HttpOnly`.
