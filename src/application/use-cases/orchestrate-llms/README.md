# Orchestrate LLMs

## 🎯 Objetivo

Coordinar tres flujos separados de comparación, evaluación y selección dinámica
de modelos, con políticas compartidas y sin historial persistente.

<a id="indice-de-casos"></a>

## Índice de casos de uso

- [1. Comparación de modelos](examples/comparison.md#caso-comparacion)
- [2. Evaluación automática](examples/evaluation.md#caso-evaluacion)
- [3. Selección dinámica de modelos](examples/dynamic-selection.md#caso-seleccion-dinamica)

Recorre los ejemplos en orden: [comparación](examples/comparison.md) →
[evaluación](examples/evaluation.md) → [selección dinámica](examples/dynamic-selection.md).

---

Orchestrate LLMs agrupa tres flujos interactivos detrás de la opción 9 del menú:
comparación de modelos, evaluación automática y selección dinámica. La aplicación
los implementa como casos de uso separados dentro de este módulo y reutiliza los
puertos y servicios neutrales existentes. No agrega historial, persistencia,
proveedores, configuración ni dependencias.

## Flujo de selección

```mermaid
flowchart TD
    Menu[Opción 10] --> Choice{Elegir flujo}
    Choice --> Comparison[Comparación]
    Choice --> Evaluation[Evaluación automática]
    Choice --> Dynamic[Selección dinámica]
    Comparison --> Present[Presentar resultado]
    Evaluation --> Present
    Dynamic --> Present
```

## ▶️ Ejemplo de ejecución

```txt
╔══════════════════╗
║ Orchestrate Llms ║
╚══════════════════╝


🧭 Compara modelos, evalúa respuestas automáticamente y enruta solicitudes por categoría.

Orchestrate LLMs
1. Comparación de modelos
2. Evaluación automática
3. Selección dinámica de modelos
4. Volver
Selecciona una opción:
```

Esta es la salida observada del submenú. Las salidas completas reales están
enlazadas por escenario: [comparación](examples/comparison.md),
[evaluación automática](examples/evaluation.md) y
[selección dinámica](examples/dynamic-selection.md). Proporciona una captura
real si quieres añadir un ejemplo actualizado; las respuestas y métricas no se
inventan.

## Comparación de modelos

`ComparisonUseCase` configura un generador de preguntas, entre dos y cinco
competidores y un juez. Cada rol selecciona proveedor/modelo de forma independiente
y obtiene su propio cliente de `LlmClientFactory`. Primero se selecciona el
generador y la pregunta se transmite inmediatamente como streaming. Después se
selecciona cada competidor y se transmite su respuesta antes de pasar al siguiente.
El juez se selecciona después de las respuestas y su salida también se transmite
en streaming. El prompt pide una respuesta completa de aproximadamente 150 palabras
(rango de 120–180), con cierre de ideas y un máximo absoluto de 200 palabras.

Se informan los participantes exitosos y fallidos por separado. El juez solo se
invoca cuando hay al menos dos respuestas válidas; el ranking debe contener una
vez cada competidor evaluado y respetar los índices válidos. Fallos de etapas,
rechazos de Guardrails y rankings inválidos no generan reintentos ni reparaciones.

Ejemplo de ejecución completa: [comparación de modelos](examples/comparison.md).

## Evaluación automática

`AutomaticEvaluationUseCase` configura un respondedor y un evaluador y procesa
cada pregunta independientemente, sin historial. Conserva el escenario de Bilbo
Bolsón y su información de referencia. El candidato se muestra solo después de
evaluarlo: si se rechaza, se solicita una única corrección con feedback y se
presenta sin reevaluarla. Una evaluación mal formada se trata como rechazo con
feedback local fijo; un error del proveedor no se interpreta como rechazo.

Ejemplo de ejecución completa: [evaluación automática con Bilbo](examples/evaluation.md).

## Selección dinámica

`DynamicModelSelectionUseCase` configura un router y respondedores para las
categorías `general`, `code` y `reasoning`. El router clasifica cada pregunta y
solo se invoca al respondedor de la categoría válida elegida. Una respuesta del
router que no sea JSON válido o una categoría desconocida produce un error seguro
y no llama a respondedores.

Ejemplo de ejecución completa: [selección dinámica](examples/dynamic-selection.md).

## Políticas compartidas e interacción

Los tres casos reciben `GuardrailsService` y `LlmClientFactory` por inyección. Los
prompts derivados también pasan por Guardrails; se usan entradas sanitizadas y se
rechazan excesos sin truncamiento. Las salidas de modelos se tratan como datos no
confiables. Limiter y tracker son compartidos con el resto de la sesión; las
métricas se presentan por llamada completada y rol mediante `writeLlmUsage`.

La capa CLI adapta los puertos internos con `OrchestrateLlmCliInteraction` y usa
el selector, readline, presentador de rechazos y presentación de consumo global
existentes. Evaluación y selección dinámica aceptan `/usage`, `/exit` y `/salida`;
las entradas vacías se ignoran y los comandos se reconocen antes de Guardrails.
La guía de presentación está en
[`src/presentation/cli/README.md`](../../../presentation/cli/README.md).

Las salidas enlazadas son ejecuciones observadas. Los proveedores, modelos, textos,
tokens y costos disponibles pueden cambiar; la longitud o contenido de las
respuestas también varía entre ejecuciones.

## ⚙️ Decisiones técnicas

- Mantener comparación, evaluación y selección dinámica como casos de uso
  independientes.
- Inyectar la fábrica neutral y Guardrails; no añadir historial ni persistencia.
- No reparar automáticamente salidas inválidas ni reinterpretar fallos del
  proveedor como rechazos de evaluación.

[↑ Volver al índice de casos](#indice-de-casos)

## 🧭 Navegación

- [← Casos de uso](../README.md)
- [↑ README principal](../../../../README.md)
- Siguiente: [Dev Assistant](../dev-assistant/README.md)
