# Orchestrate LLMs

Orchestrate LLMs agrupa tres flujos interactivos detrás de la opción 10 del menú:
comparación de modelos, evaluación automática y selección dinámica. La aplicación
los implementa como casos de uso separados dentro de este módulo y reutiliza los
puertos y servicios neutrales existentes. No agrega historial, persistencia,
proveedores, configuración ni dependencias.

## Comparación de modelos

`ComparisonUseCase` configura un generador de preguntas, entre dos y cinco
competidores y un juez. Cada rol selecciona proveedor/modelo de forma independiente
y obtiene su propio cliente de `LlmClientFactory`. Se genera una pregunta común y
las respuestas de competidores se solicitan concurrentemente, pero se presentan
en bloques en orden de selección.

Se informan los participantes exitosos y fallidos por separado. El juez solo se
invoca cuando hay al menos dos respuestas válidas; el ranking debe contener una
vez cada competidor evaluado y respetar los índices válidos. Fallos de etapas,
rechazos de Guardrails y rankings inválidos no generan reintentos ni reparaciones.

## Evaluación automática

`AutomaticEvaluationUseCase` configura un respondedor y un evaluador y procesa
cada pregunta independientemente, sin historial. Conserva el escenario de Bilbo
Bolsón y su información de referencia. El candidato se muestra solo después de
evaluarlo: si se rechaza, se solicita una única corrección con feedback y se
presenta sin reevaluarla. Una evaluación mal formada se trata como rechazo con
feedback local fijo; un error del proveedor no se interpreta como rechazo.

## Selección dinámica

`DynamicModelSelectionUseCase` configura un router y respondedores para las
categorías `general`, `code` y `reasoning`. El router clasifica cada pregunta y
solo se invoca al respondedor de la categoría válida elegida. Una respuesta del
router que no sea JSON válido o una categoría desconocida produce un error seguro
y no llama a respondedores.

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
