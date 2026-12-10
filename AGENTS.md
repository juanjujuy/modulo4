# AGENTS.md · Feria Andina API

## Stack
- React + TypeScript + Redux Toolkit
- Persistencia en archivos JSON con escritura atómica
- Node + Express + TypeScript en modo estricto.
- Tests con Vitest + Supertest. Se corren con `npm test`.
- GitHub Actions

## Reglas
- TypeScript estricto: no usar `any`.
- Nombres de variables, funciones y rutas en español.
- Validar los parámetros en la ruta, antes de llamar a los datos: si son inválidos, `400`.
- Lista vacía = `200` con `[]`. Recurso inexistente = `404`.
- Errores `500`: mensaje genérico al cliente; el detalle va al log. Nunca devolver `stack` ni `error.message`.
- Las rutas que modifican datos exigen autenticación y el rol que corresponda (`requiereRol`); la matriz está en `docs/roles-permisos.md`.
- Nada de secretos en el código: se leen de variables de entorno (`process.env`).
- La escritura de datos, siempre atómica (archivo temporal + rename); nunca dejar un archivo a medio escribir.
- No sumar dependencias nuevas sin acordarlo con el equipo.
- Todo cambio va con sus tests, y los tests prueban la regla de negocio, no solo que «responde 200».
- Mantener README, OpenAPI y CHANGELOG alineados con el código real.
- Usar Conventional Commits y describir en cada PR qué cambia, por qué, cómo probarlo y sus riesgos.
- El CI debe ejecutar lint, tests y build antes de aceptar un cambio.

## No hacer

- No implementar toda la API en un solo paso.
- No avanzar sin revisar el resultado del paso anterior.
- No agregar dependencias nuevas sin explicarlo.