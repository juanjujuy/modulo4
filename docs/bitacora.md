# Bitácora de uso de IA · Feria Andina

Registro de decisiones técnicas y de producto tomadas por el equipo con asistencia de IA durante el desarrollo del MVP de Feria Andina. Cada entrada documenta qué propuso la herramienta, qué decidió el equipo y cómo se verificó.

---

## 2026-12-09 · Persistencia atómica en JSON con escritura temporal y cola secuencial (#8)
- **Quién:** María Fuentes
- **Herramienta:** Antigravity 
- **Prompt (resumido o link a la skill):** «Diseñar e implementar una capa de persistencia en archivos JSON locales (`src/datos/persistenciaJson.ts`) sin dependencias externas, respetando `AGENTS.md`: escritura atómica (`.tmp` + `rename`), cola secuencial por archivo para evitar escrituras concurrentes corruptas y modo solo memoria en tests.»
- **Qué propuso la IA:** Crear la clase genérica `AlmacenJson<T>` junto con `leerJson` y `escribirJsonAtomico`, serializando operaciones mediante un `Map<string, Promise<void>>` por ruta absoluta, escribiendo en un archivo temporal único (`pid` + `randomUUID`) en el mismo directorio antes de `rename`, limpiando el temporal si hay error y soportando `soloMemoria: true` para aislar Vitest.
- **Decisión:** `🟢 aceptado`
- **Por qué:** Cumple el requisito de persistencia atómica de `AGENTS.md` usando solo módulos nativos de Node (`node:fs/promises`, `node:crypto`, `node:path`), evita archivos a medio escribir ante fallos y elimina la necesidad de incorporar una base de datos o dependencias nuevas en el MVP.
- **Cómo lo verificamos:** Pruebas de unidad y concurrencia en `tests/persistenciaJson.test.ts` (lectura inicial, persistencia atómica sin `.tmp` residuales y escrituras concurrentes secuenciadas), más `npm run lint`, `npm test` y `npm run build` en verde.

---

## 2026-12-09 · Aislamiento por cooperativa con 404 y transición estricta de estados (#2, #5)
- **Quién:** María Fuentes  y Juan Lamas
- **Herramienta:** Antigravity 
- **Prompt (resumido o link a la skill):** Skill [`.agents/skills/nuevo-endpoint/SKILL.md`](../.agents/skills/nuevo-endpoint/SKILL.md) aplicada a `PUT/DELETE /productos/:id` y `PATCH /pedidos/:id/estado` con control de roles (`requiereRol`) y aislamiento multi-cooperativa.
- **Qué propuso la IA:** Inicialmente propuso responder `403 Forbidden` cuando una cooperativa intenta editar o consultar un producto o pedido de otra cooperativa, y aceptar transiciones libres o hacia atrás en el estado del pedido si el rol era `cooperativa`.
- **Decisión:** `🟡 ajustado`
- **Por qué:** Devolver `403` ante un ID ajeno filtra la existencia de recursos de otra cooperativa (OWASP A01 · Broken Access Control). Se ajustó para devolver `404` cuando el recurso no pertenece a la cooperativa autenticada, ignorar `cooperativaId` enviado en el body y restringir `PATCH /pedidos/:id/estado` a la máquina de estados estricta `recibido -> preparado -> entregado` (devolviendo `409` ante saltos o retrocesos).
- **Cómo lo verificamos:** Tests de aislamiento cruzado entre cooperativa 1 y cooperativa 2 en `tests/productos.test.ts` y `tests/pedidos.test.ts`, pruebas de transiciones inválidas (`409`) y validación de `requiereRol` en `tests/auth.test.ts`.

---

## 2026-12-09 · Reserva y descuento atómico de stock todo-o-nada al confirmar pedidos (#4)
- **Quién:** María Fuentes
- **Herramienta:** Antigravity / Gemini
- **Prompt (resumido o link a la skill):** Skill [`.agents/skills/nuevo-endpoint/SKILL.md`](../.agents/skills/nuevo-endpoint/SKILL.md) para `POST /pedidos`: «Validar ítems, verificar que todos pertenezcan a la misma cooperativa, calcular el total en servidor y descontar stock de forma atómica todo-o-nada devolviendo `409` si algún ítem no alcanza.»
- **Qué propuso la IA:** Implementar `reservarStockParaPedido` en `src/datos/productos.ts` validando todos los ítems contra el inventario antes de mutar cualquier cantidad, rechazando con `stock_insuficiente` (`409`) sin tocar ítems previos si uno falla, y agregando `restaurarStock` como compensación en caso de fallar la persistencia del pedido en `src/datos/pedidos.ts`.
- **Decisión:** `🟢 aceptado`
- **Por qué:** Resuelve el riesgo central del negocio (sobreventa y descuentos parciales de stock en pedidos multi-ítem) respetando la regla de cálculo de totales exclusivamente en servidor y sin introducir dependencias externas.
- **Cómo lo verificamos:** Casos borde en `tests/pedidos.test.ts` (pedido con dos ítems donde el primero tiene stock y el segundo no: devuelve `409` y verifica que el stock del primero permanece intacto; ítems vacíos, duplicados o de otra cooperativa devuelven `400`; producto inexistente devuelve `404`).

---

## 2026-12-09 · Integración Frontend React + Redux Toolkit 
- **Quién:** Francisco Paredes y Juan Lamas 
- **Herramienta:** Antigravity / Gemini
- **Prompt (resumido o link a la skill):** Skill [`.agents/skills/debug-error/SKILL.md`](../.agents/skills/debug-error/SKILL.md) y prompt de integración: «Levantar el cliente React + Redux Toolkit en `web/` (`localhost:5173`) consumiendo la API Express (`localhost:3000`) con manejo de sesión y cabeceras `x-usuario-rol` y `x-cooperativa-id`.»
- **Qué propuso la IA:** Generó el cliente HTTP (`web/src/api/cliente.ts`) y los slices de Redux Toolkit (`sesion`, `productos`, `carrito`, `pedidos`, `ventas`), pero inicialmente omitió el soporte de CORS en `src/app.ts` y luego sugirió instalar el paquete `cors` de npm.
- **Decisión:** `🟡 ajustado`
- **Por qué:** Al probar `localhost:5173` contra `localhost:3000`, el navegador bloqueó las peticiones preflight `OPTIONS` por las cabeceras personalizadas `x-usuario-rol` y `x-cooperativa-id`. En lugar de sumar una dependencia nueva (regla de `AGENTS.md`), se agregó un middleware liviano en `src/app.ts` configurable por `process.env.CORS_ORIGIN`, habilitando los métodos y cabeceras del contrato y respondiendo `204` a `OPTIONS`.
- **Cómo lo verificamos:** Test de preflight `OPTIONS` con cabeceras CORS en `tests/productos.test.ts`, suite de frontend en `web/src/api/cliente.test.ts`, `web/src/store/carritoSlice.test.ts` y `web/src/App.test.tsx`, y prueba manual extremo a extremo entre ambos servidores locales.

---

## 2026-12-09 · Descarte de alcance fuera del MVP y dependencias externas innecesarias (#12)
- **Quién:** Juan Lamas , María Fuentes y Francisco Paredes 
- **Herramienta:** Antigravity / Gemini
- **Prompt (resumido o link a la skill):** «Revisar el brief (`docs/brief.md`) y el backlog (`docs/backlog.md`) para proponer mejoras de producto y arquitectura antes del cierre del Sprint 2.»
- **Qué propuso la IA:** Sugirió integrar una pasarela de pagos en línea (Mercado Pago/Stripe), seguimiento de envíos con estados adicionales, envío de notificaciones por email/WhatsApp, una librería de validación externa (Zod) y un router/ORM para preparar una migración futura.
- **Decisión:** `🔴 descartado`
- **Por qué:** `docs/brief.md` y `docs/plan.md` establecen explícitamente que pagos en línea, envíos con seguimiento, notificaciones y app nativa quedan fuera del MVP. Además, `AGENTS.md` prohíbe sumar dependencias sin acuerdo del equipo; agregarlas aumentaba la complejidad y el riesgo sin resolver ningún criterio de aceptación de RF1–RF5.
- **Cómo lo verificamos:** Contraste directo con los criterios de éxito de `docs/brief.md` y la matriz de alcance en `docs/backlog.md`; los ítems descartados quedaron registrados formalmente como «Próximos pasos (fuera del alcance del MVP)» en `README.md`.

---

## 2026-12-09 · Revisión cruzada de contratos, visualización móvil y cierre del MVP (#14)
- **Quién:** Juan Lamas , María Fuentes y Francisco Paredes 
- **Herramienta:** Antigravity / Gemini
- **Prompt (resumido o link a la skill):** «Revisar extremo a extremo el estado del MVP comparando `src/rutas/`, `web/src/api/cliente.ts`, `docs/openapi.yaml`, `README.md` y `CHANGELOG.md` para detectar desfasajes de contrato, detalles de uso en celular (`360 px`) y documentación pendiente de cierre.»
- **Qué propuso la IA:** Además de señalar diferencias de documentación y detalles de diseño en pantallas angostas, propuso rehacer la hoja de estilos de las tablas en `web/` y migrar en el mismo paso la autenticación a contraseñas hasheadas con sesión por cookie firmada.
- **Decisión:** `🟡 ajustado`
- **Por qué:** Como el código de la API y del frontend ya estaba probado y en verde, decidimos no introducir cambios de riesgo sobre `src/` ni `web/` a último momento. Contrastamos extremo a extremo `src/rutas/` contra `web/src/api/cliente.ts` y `docs/openapi.yaml`, completamos el `README.md` con los próximos pasos fuera del alcance y dejamos documentadas para la siguiente iteración las mejoras de responsive en tablas de `360 px` y el hash de contraseñas (`scrypt`) con sesión firmada.
- **Cómo lo verificamos:** Revisión manual de endpoints y respuestas contra el cliente HTTP y el contrato OpenAPI, validación de la documentación de cierre (`README.md`, `CHANGELOG.md`, `docs/impacto.md` y `docs/cheatsheet.md`) y control con `git status` para confirmar que el código ya probado permaneció intacto.
