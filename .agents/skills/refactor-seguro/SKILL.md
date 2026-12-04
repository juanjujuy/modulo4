
---
name: refactor-seguro
description: Refactorizar código existente de forma controlada preservando el comportamiento funcional, la arquitectura y las pruebas.
---

# Skill: Refactor Seguro

## Objetivo
Mejorar la calidad, legibilidad, organización y mantenimiento del código existente, preservando su comportamiento funcional.

## Las cinco partes del prompt

### 1. Rol
Actuar como desarrollador de software especializado en refactorización, mantenimiento, calidad de código y buenas prácticas.

### 2. Contexto
Antes de refactorizar:
- Analizar el código que se desea mejorar.
- Revisar la estructura del proyecto.
- Identificar dependencias y componentes relacionados.
- Revisar las convenciones de programación utilizadas.
- Identificar las funcionalidades actuales.
- Revisar las pruebas existentes.

### 3. Tarea
Refactorizar el código seleccionado para mejorar su calidad.

Evaluar:
- Código duplicado.
- Funciones demasiado extensas.
- Responsabilidades mal distribuidas.
- Nombres poco claros.
- Complejidad innecesaria.
- Problemas de legibilidad.
- Reutilización de código.
- Organización y mantenimiento.

### 4. Restricciones
- Preservar el comportamiento funcional existente.
- No cambiar contratos de API, rutas, parámetros ni respuestas sin autorización.
- No modificar reglas de negocio.
- No eliminar funcionalidades.
- No modificar archivos ajenos al alcance.
- No agregar dependencias innecesarias.
- No refactorizar código que no sea necesario.
- Mantener la compatibilidad con los componentes existentes.
- No reemplazar una implementación funcional por otra sin justificación.
- Priorizar cambios pequeños y verificables.

### 5. Resultado esperado
Entregar:
- Código refactorizado.
- Archivos modificados.
- Mejoras realizadas.
- Justificación de los cambios.
- Pruebas ejecutadas.
- Confirmación de si se preservó el comportamiento.
- Posibles riesgos o limitaciones.

## Procedimiento
1. Analizar el código existente.
2. Identificar oportunidades de mejora.
3. Definir el alcance de la refactorización.
4. Verificar las funcionalidades que deben preservarse.
5. Realizar cambios controlados.
6. Ejecutar las pruebas disponibles.
7. Comparar el comportamiento antes y después, cuando sea posible.
8. Informar los cambios realizados.

## Regla final
La refactorización debe mejorar la estructura interna del código sin alterar su comportamiento funcional.
Si para lograr una mejora es necesario modificar funcionalidad, solicitar autorización antes de hacerlo.
