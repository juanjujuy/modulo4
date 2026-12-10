# Cheatsheet de onboarding · Feria Andina

## 1. Los 5 prompts / skills más usados

| Uso | Skill o prompt | Cuándo usarla |
|---|---|---|
| **Nuevo endpoint** | [`.agents/skills/nuevo-endpoint/SKILL.md`](../.agents/skills/nuevo-endpoint/SKILL.md) | Agregar o ampliar rutas en `src/rutas/` respetando validaciones `400`, roles (`requiereRol`), `AlmacenJson` y tests. |
| **Diagnóstico de bugs** | [`.agents/skills/debug-error/SKILL.md`](../.agents/skills/debug-error/SKILL.md) | Investigar causa raíz antes de tocar código (ej. preflight CORS, fallos de stock `409`, errores en RTK). |
| **Refactor controlado** | [`.agents/skills/refactor-seguro/SKILL.md`](../.agents/skills/refactor-seguro/SKILL.md) | Limpiar duplicación o extraer helpers preservando contratos HTTP, reglas de negocio y tests verdes. |
| **Descripción de PR** | [`.agents/skills/describir-pr/SKILL.md`](../.agents/skills/describir-pr/SKILL.md) | Redactar *Qué cambia, Por qué, Cómo probarlo y Riesgos* a partir del `git diff` real y comandos existentes. |
| **Auditoría técnica** | *«Auditar el repo contra `AGENTS.md`, `docs/brief.md` y `docs/roles-permisos.md`: revisar seguridad OWASP A01, tipos TS, móvil `360 px` y desvíos en OpenAPI/README sin modificar código.»* | Antes de cerrar un sprint o mergear `dev` → `main` para detectar brechas de contrato, UX móvil o documentación. |

---

## 2. Comandos reales del proyecto

| Objetivo | API (raíz del repo) | Frontend (`cd web`) |
|---|---|---|
| Instalar dependencias | `npm ci` | `npm ci` |
| Levantar en desarrollo | `npm run dev` (`http://localhost:3000`) | `npm run dev` (`http://localhost:5173`) |
| Chequear tipos (lint TS) | `npm run lint` | `npm run lint` |
| Correr tests | `npm test` | `npm test` |
| Compilar build | `npm run build` | `npm run build` |
| Lint + tests juntos | `npm run check` | `npm run check` |


---

## 3. Reglas clave de `AGENTS.md`

- **TypeScript estricto sin `any`:** tanto en `src/` como en `web/`; nombres de variables, funciones y rutas en español.
- **Validación y códigos HTTP:** validar parámetros antes de tocar datos (`400`); lista vacía = `200 []`; inexistente o ajeno = `404`; conflicto de stock/estado = `409`; `500` genérico sin `stack` ni `error.message`.
- **Aislamiento por cooperativa:** rutas de escritura exigen `requiereRol(...)`; el `cooperativaId` sale siempre de la sesión, nunca del body, y acceder a recursos de otra cooperativa responde `404` (OWASP A01).
- **Persistencia y dependencias:** escritura JSON siempre atómica (`.tmp` + `rename` en `AlmacenJson`), cero secretos en el código y **cero dependencias nuevas** sin acuerdo explícito del equipo.
- **Flujo Git y calidad:** Conventional Commits en español (`feat(pedidos): ...`, `fix(auth): ...`), PR hacia `dev` con plantilla completa, tests de regla de negocio y `README.md`, `docs/openapi.yaml` y `CHANGELOG.md` al día.

---

## 4. Errores típicos de la IA en este proyecto y cómo detectarlos

- **Devolver `403` en vez de `404` ante IDs de otra cooperativa:** se detecta con tests cruzados (coop 2 intentando leer/editar datos de coop 1).
- **Olvidar CORS o sugerir `npm install cors`:** al probar `localhost:5173` → `localhost:3000` falla el preflight `OPTIONS`; revisar `src/app.ts` y `package.json`.
- **Inconsistencias en datos semilla o contratos:** revisar manualmente que los nombres/IDs en `src/datos/usuarios.ts`, `src/datos/productos.ts` y `docs/openapi.yaml` coincidan.
- **Tablas que desbordan en celular (`360 px`) o frontmatter roto:** inspeccionar vistas en viewport `360 px` en DevTools y verificar que todo `SKILL.md` empiece con `---` en la línea 1.
- **Tests superficiales («responde 200»):** exigir aserciones sobre estado persistido (ej. que un `409` no descontó stock parcial del ítem anterior).

---

## 5. Cuándo NO conviene usar la IA

- **Definir alcance de producto o cambiar reglas de negocio:** eso lo acuerdan el cliente y el equipo (`docs/brief.md`, `docs/backlog.md`).
- **Aprobar seguridad o permisos «a ciegas»:** el aislamiento por cooperativa, los roles y las credenciales requieren lectura humana línea por línea.
- **Manejar secretos, `.env` productivos o datos reales de personas:** nunca pegar credenciales ni datos sensibles en prompts.
- **Ediciones triviales de 1–2 líneas o merges con conflicto complejo:** suele ser más rápido y seguro resolverlo manualmente que revisar un diff largo generado por IA.
