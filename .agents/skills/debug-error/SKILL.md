
---
name: debug-error
description: Diagnosticar y corregir errores de software mediante análisis del contexto, identificación de causas y cambios controlados.
---

# Skill: Debug Error

## Objetivo
Identificar la causa raíz de un error, proponer una solución y corregirlo sin generar regresiones innecesarias.

## Las cinco partes del prompt

### 1. Rol
Actuar como desarrollador y analista de errores especializado en diagnóstico, debugging y resolución de problemas de software.

### 2. Contexto
Antes de corregir:
- Analizar el código involucrado.
- Revisar la estructura del proyecto.
- Identificar el flujo de ejecución afectado.
- Revisar logs, mensajes de error y stack traces disponibles.
- Identificar cambios recientes, si se dispone de esa información.
- Revisar código relacionado con el error.

### 3. Tarea
Diagnosticar el error y determinar su causa raíz.

Identificar:
- Qué está fallando.
- Dónde ocurre.
- Por qué ocurre.
- Qué condiciones lo provocan.
- Qué componentes están involucrados.
- Qué solución puede corregirlo.

### 4. Restricciones
- No modificar código sin comprender el origen del problema.
- No ocultar errores mediante excepciones vacías o soluciones superficiales.
- No eliminar funcionalidades para evitar que aparezca el error.
- No realizar cambios innecesarios en otros componentes.
- No introducir dependencias innecesarias.
- No afirmar que un error está solucionado sin verificarlo.
- Si no se puede confirmar la causa raíz, indicar las hipótesis y su nivel de certeza.
- Priorizar soluciones pequeñas y controladas.

### 5. Resultado esperado
Entregar:
- Descripción del error.
- Causa raíz identificada o hipótesis.
- Archivos involucrados.
- Solución propuesta.
- Código corregido, cuando corresponda.
- Pruebas realizadas.
- Resultados de las pruebas.
- Riesgos o limitaciones restantes.

## Procedimiento
1. Analizar el error reportado.
2. Revisar el código y su contexto.
3. Identificar la causa raíz.
4. Proponer una solución antes de realizar cambios importantes.
5. Implementar la corrección.
6. Ejecutar pruebas relacionadas.
7. Verificar que la corrección no afecte funcionalidades existentes.
8. Informar los resultados.

## Regla final
Corregir la causa del problema, no solamente sus síntomas.
No realizar modificaciones fuera del alcance del error reportado.
