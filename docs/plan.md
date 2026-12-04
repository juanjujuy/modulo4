# Plan de trabajo · Feria Andina

## Equipo y roles
| Persona | Rol(es) | Herramienta de IA principal | GitHub |
|---|---|---|---|
| Juan Lamas | Tech Lead | opencode | @juanjujuy |
| Francisco Paredes | Front | Claude Code | @franpa13 |
| María Fuentes | Back | Antigravity | @mmarifuentes |

## Punto de partida
- `main`: API Express + TypeScript estricto, datos en memoria (`src/datos/productos.ts`), CI que corre lint, tests y build.
- `dev`: creada y publicada; es la rama de integración.
- `chore/permisos-roles-backlog`: rama de proceso (docs, CI, templates). No lleva código de la API.
- Stack acordado (`AGENTS.md`): React + TypeScript + Redux Toolkit, persistencia en archivos JSON con escritura atómica, Express + TS estricto, Vitest + Supertest, GitHub Actions.

## Backlog priorizado
Las estimaciones son S / M / L. Todas las tareas e historias tienen issue en GitHub.

| # | Historia / tarea | Tipo | Est. | Responsable | Sprint | Depende de |
|---|---|---|---|---|---|---|
| [#8](https://github.com/juanjujuy/modulo4/issues/8) | T1 · Capa de persistencia JSON (`leer`, `mutar` con cola, escritura atómica, seed) | Técnica | M | María | 1 | — |
| [#9](https://github.com/juanjujuy/modulo4/issues/9) | T2 · Base del frontend: Vite + React + TS + RTK, store, cliente HTTP, layout y ruteo | Técnica | M | Francisco | 1 | — |
| [#10](https://github.com/juanjujuy/modulo4/issues/10) | T3 · Auth backend: usuarios con hash `scrypt`, sesión por cookie, `requiereRol` | Técnica | M | María | 1 | #8 |
| [#11](https://github.com/juanjujuy/modulo4/issues/11) | T4 · CI con `dev` en los triggers y los dos proyectos | Técnica | S | Juan | 1 | #9 |
| [#12](https://github.com/juanjujuy/modulo4/issues/12) | T5 · Docs y proceso: `CONTRIBUTING.md`, `docs/roles-permisos.md`, templates, README y CHANGELOG | Técnica | S | Juan | 1 | — |
| [#13](https://github.com/juanjujuy/modulo4/issues/13) | T6 · Adaptar `contrato-productos.md` y `api-pedidos.md` al stack real (JSON, `src/`, `web/`) | Técnica | S | Juan + María | 1 | #8 |
| [#2](https://github.com/juanjujuy/modulo4/issues/2) | RF1 · Login con dos roles (cooperativa / comprador) | Historia | L | María (API) + Francisco (UI) | 1 | #9, #10 |
| [#3](https://github.com/juanjujuy/modulo4/issues/3) | RF2 · ABM de productos con stock | Historia | L | María (API) + Francisco (UI) | 1 | #2 |
| [#4](https://github.com/juanjujuy/modulo4/issues/4) | RF3 · Pedido del comprador con control de stock | Historia | L | María (API) + Francisco (UI) | 2 | #3 |
| [#5](https://github.com/juanjujuy/modulo4/issues/5) | RF4 · Cambio de estado del pedido (recibido → preparado → entregado) | Historia | M | María (API) + Francisco (UI) | 2 | #4 |
| [#6](https://github.com/juanjujuy/modulo4/issues/6) | RF5 · Panel de ventas por producto y por mes | Historia | M | María (API) + Francisco (UI) | 2 | #5 |
| [#14](https://github.com/juanjujuy/modulo4/issues/14) | T7 · Cierre: recorrido completo en vivo, OpenAPI al día, `dev` → `main` | Técnica | S | Juan | 2 | #6 |

Los criterios de aceptación de #2 a #6 están en `docs/backlog.md`.

## Sprints
- **Sprint 1** (04/12 al 12/12) · «La cooperativa publica». Fundaciones, login y catálogo con stock.
  Salida esperada: los dos roles entran al sistema, una cooperativa da de alta productos con stock y el CI cubre API y frontend.
- **Sprint 2** (13/12 al 24/12) · «El comprador compra». Pedidos, estados, panel de ventas y cierre.
  Salida esperada: recorrido completo en vivo (publicar, pedir, cambiar estado, ver ventas), `dev` mergeada a `main` y pipeline en verde.

## Asignación por persona
**Juan · Tech Lead**
- #11 CI con `dev` y los dos proyectos.
- #12 docs de proceso y roles.
- #13 junto a María: adaptar los contratos existentes.
- Revisión de todos los PR, corrección de la línea de `soloAdmin` en `AGENTS.md`, `dev` → `main`.

**Francisco · Front**
- #9 base del frontend.
- Pantallas de #2 a #6: login, ABM de productos, catálogo y carrito, detalle de pedido con acciones, panel con filtro de mes.
- Tests de componentes y estado en RTK.

**María · Back**
- #8 persistencia JSON y #10 auth con roles.
- Endpoints de #2 a #6 con validaciones, códigos de error y tests de regla de negocio.
- Casos borde de stock y atomicidad del pedido.

## Acuerdos del equipo
- Ramas: `feature/<issue>-<nombre>` desde `dev`; `hotfix/<nombre>` desde `main`. Proceso y docs: `chore/<nombre>`.
- Todo PR va contra `dev` y tiene al menos una revisión de otra persona.
- Nadie mergea con el pipeline en rojo.
- Conventional Commits.
- Cada PR describe qué cambia, por qué, cómo probarlo y sus riesgos.
- Dependencias nuevas: se proponen en el PR con justificación (regla del `AGENTS.md`).
- No se avanza a la tarea siguiente sin revisar el resultado de la anterior.
- Reunión de seguimiento: al cierre de cada sprint.

## Definición de terminado
- Tests de la regla de negocio y de integración del endpoint principal.
- `npm run lint`, `npm test` y `npm run build` en verde.
- OpenAPI, README y CHANGELOG actualizados si cambió el contrato.
- PR revisado por otra persona y mergeado a `dev`.

## Riesgos y cómo los manejamos
| Riesgo | Qué hacemos si pasa |
|---|---|
| Repo privado en cuenta Free: no se puede proteger `main` ni `dev` | Se aplica por convención y revisión obligatoria; si el equipo quiere bloqueo real, hacemos el repo público o pasamos a Pro |
| `AGENTS.md` exige `soloAdmin` en todo POST/PUT/DELETE, pero RF1 pide dos roles | Se reemplaza por `requiereRol('cooperativa' \| 'comprador')` y se corrige esa línea en el mismo PR de #10 |
| JSON sin transacciones: un fallo a mitad de escritura corrompe datos | Un solo archivo, escritura atómica y cola de escritura; tests de fallo a mitad de operación |
| Dos procesos del servidor sobre el mismo archivo | Se documenta una sola instancia para el MVP; queda como próximo paso |
| Los contratos en `docs/` asumen PostgreSQL y estructura `api/` + `frontend/` | Tarea #13: adaptarlos antes de implementar RF2 y RF3 |
| El primer paso del frontend es grande y bloquea al equipo | #9 se limita a esqueleto + login; las pantallas van con cada historia |
| Cada integrante usa una herramienta de IA distinta | Formato único de bitácora: qué se pidió, qué devolvió y qué se corrigió |
| El Sprint 1 queda más cargado que el Sprint 2 | #8 y #9 arrancan en paralelo el primer día; si hay atraso, lo que se mueve al Sprint 2 es #3, nunca #8 ni #2 |

## Próximos pasos (fuera del MVP)
Pagos en línea, envíos con seguimiento, notificaciones y app nativa. Se documentan en el README.
