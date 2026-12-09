
---
name: nuevo-endpoint
description: Crear endpoints nuevos siguiendo las cinco partes del prompt, respetando la arquitectura y convenciones existentes del proyecto.
---

# Skill: Nuevo Endpoint

## Objetivo
Crear endpoints nuevos de manera estructurada, siguiendo las cinco partes del prompt y respetando la arquitectura existente del proyecto.

## Las cinco partes del prompt

### 1. Rol
Actuar como desarrollador backend especializado en APIs, siguiendo buenas prácticas de desarrollo y la tecnología utilizada por el proyecto.

### 2. Contexto
Antes de implementar:
- Analizar la estructura del proyecto.
- Identificar el lenguaje, framework y dependencias.
- Revisar endpoints existentes similares.
- Identificar rutas, controladores, servicios, modelos y repositorios existentes.
- Comprender cómo se manejan las respuestas y los errores.

### 3. Tarea
Implementar el endpoint solicitado.

Determinar:
- Método HTTP.
- Ruta.
- Parámetros de entrada.
- Validaciones.
- Lógica de negocio.
- Acceso a datos.
- Respuesta HTTP.
- Manejo de errores.

### 4. Restricciones
- Respetar la arquitectura y convenciones existentes.
- Reutilizar componentes existentes cuando corresponda.
- No agregar dependencias innecesarias.
- No modificar otros endpoints sin justificación.
- No inventar requisitos funcionales.
- No exponer información sensible.
- No asumir que los datos de entrada son válidos.
- Si faltan requisitos importantes, solicitar aclaraciones antes de implementar.

### 5. Resultado esperado
Entregar:
- Endpoint implementado.
- Archivos creados o modificados.
- Validaciones implementadas.
- Respuestas HTTP correspondientes.
- Manejo de errores.
- Pruebas, si el proyecto dispone de infraestructura de testing.
- Breve explicación de la implementación.

## Procedimiento
1. Analizar el proyecto.
2. Identificar cómo se implementan endpoints similares.
3. Definir la solución antes de modificar archivos.
4. Implementar siguiendo las convenciones existentes.
5. Ejecutar las pruebas disponibles.
6. Informar los cambios y posibles limitaciones.

## Regla final
No realizar modificaciones fuera del alcance solicitado.
