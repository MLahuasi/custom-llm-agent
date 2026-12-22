# Ejemplo: comparación de modelos

<a id="caso-comparacion"></a>

[← Volver al índice](../README.md#indice-de-casos) ·
[README principal](../../../../../README.md) ·
[Siguiente: evaluación automática →](evaluation.md#caso-evaluacion)

Transcript de una ejecución con dos competidores. Las respuestas y métricas son
observadas y pueden variar según los modelos seleccionados.

La salida de una versión anterior se conserva tal como se capturó; no garantiza
los mismos textos, participantes o métricas en otra ejecución.

## Cómo funciona

La aplicación selecciona primero el modelo que genera una pregunta común. Luego
permite elegir entre dos y cinco competidores; cada uno recibe la misma pregunta y
su respuesta se transmite antes de seleccionar al siguiente. El juez recibe la
pregunta junto con las respuestas válidas identificadas por competidor y devuelve
un ranking JSON. El juez solo participa cuando existen al menos dos respuestas
válidas. Los modelos no se invocan directamente entre sí: el caso de uso coordina
las llamadas, transporta sus resultados y presenta el ranking.

## Flujo de comunicación

```mermaid
flowchart TD
    U[Usuario] -->|elige cantidad y modelos| O[ComparisonUseCase]
    O -->|prompt de pregunta| G[Generador]
    G -->|pregunta común en streaming| O
    O -->|misma pregunta, secuencialmente| C1[Competidor 1]
    C1 -->|respuesta| O
    O -->|misma pregunta, siguiente turno| C2[Competidor 2]
    C2 -->|respuesta| O
    O --> V{¿Hay al menos<br/>2 respuestas válidas?}
    V -->|No| R[Mostrar resultados disponibles]
    V -->|Sí| J[Juez]
    O -->|pregunta + respuestas válidas| J
    J -->|ranking JSON| O
    O -->|ranking y métricas| U
```

## ▶️ Ejemplo de ejecución

```txt
__________________________________________________
╔═══════════════════════════╗
║ 1. Comparación de modelos ║
╚═══════════════════════════╝

🧪 Genera una pregunta común, compara las respuestas de varios modelos y pide a un juez que las ordene.


Selecciona el número de competidores (2–5):
Cantidad (0 para cancelar): 2

Seleccionando proveedor y modelo para: pregunta común.

Selecciona un proveedor:

1. anthropic
2. gemini
3. groq
4. ollama
5. openai
0. Cancelar

Opción: 4

Selecciona un modelo:

1. granite3.3:2b — entrada: $0.000000/M tokens, salida: $0.000000/M tokens, tool_calling=yes
2. hermes3:3b — entrada: $0.000000/M tokens, salida: $0.000000/M tokens, tool_calling=no
3. llama3.2:3b — entrada: $0.000000/M tokens, salida: $0.000000/M tokens, tool_calling=yes
4. qwen2.5-coder:3b — entrada: $0.000000/M tokens, salida: $0.000000/M tokens, tool_calling=yes
5. qwen2.5-coder:7b — entrada: $0.000000/M tokens, salida: $0.000000/M tokens, tool_calling=yes
6. qwen3.5 — entrada: $0.000000/M tokens, salida: $0.000000/M tokens, tool_calling=yes
0. Cancelar

Opción: 4

agente: Un proyecto de investigación en el ámbito de la biotecnología está en desacuerdo entre dos opciones: una que requiere una inversión de 15 millones de euros para desarrollar una tecnología avanzada pero que podría necesitar 10 años para llegar a un producto viable y una alternativa de menos inversión de 5 millones de euros que podría tener un producto pronto disponible. ¿Qué opción seleccionaría y por qué?

Seleccionando proveedor y modelo para: competidor 1.

Selecciona un proveedor:

1. anthropic
2. gemini
3. groq
4. ollama
5. openai
0. Cancelar

Opción: 2

Selecciona un modelo:

1. gemini-2.5-flash-lite — entrada: $0.100000/M tokens, salida: $0.400000/M tokens, tool_calling=yes
2. gemini-3.1-flash-lite — entrada: $0.250000/M tokens, salida: $1.500000/M tokens, tool_calling=yes
3. gemini-3.5-flash-lite — entrada: $0.300000/M tokens, salida: $2.500000/M tokens, tool_calling=yes
4. gemini-3.8-flash — entrada: $0.750000/M tokens, salida: $3.750000/M tokens, tool_calling=yes
0. Cancelar

Opción: 2

competidor#1: Ante este dilema, la elección estratégica depende de la naturaleza del mercado y los objetivos organizacionales. Seleccionaría la opción de menor inversión (5 millones de euros) para desarrollar un producto de salida rápida. En el volátil sector biotecnológico, el riesgo de obsolescencia durante una década es crítico; la velocidad de comercialización permite generar flujo de caja inmediato, validar la tecnología en condiciones reales y establecer una base de clientes sólida.

Este enfoque de "iteración rápida" mitiga el riesgo financiero y proporciona aprendizaje constante. La tecnología avanzada de 15 millones podría reservarse como una segunda fase de evolución, financiada parcialmente por los beneficios de la primera. Priorizar el despliegue temprano garantiza relevancia competitiva y adaptabilidad frente a cambios regulatorios o científicos. En conclusión, la prudencia financiera y la agilidad operativa hacen de la opción de menor inversión la alternativa más viable y segura para asegurar la sostenibilidad a largo plazo de la empresa.

Seleccionando proveedor y modelo para: competidor 2.

Selecciona un proveedor:

1. anthropic
2. gemini
3. groq
4. ollama
5. openai
0. Cancelar

Opción: 3

Selecciona un modelo:

1. openai/gpt-oss-20b — entrada: $0.170000/M tokens, salida: $0.360000/M tokens, tool_calling=yes
2. openai/gpt-oss-safeguard-20b — entrada: $0.170000/M tokens, salida: $0.360000/M tokens, tool_calling=yes
3. openai/gpt-oss-120b — entrada: $0.330000/M tokens, salida: $0.710000/M tokens, tool_calling=yes
4. qwen/qwen3.8-27b — entrada: $0.800000/M tokens, salida: $4.000000/M tokens, tool_calling=yes
0. Cancelar

Opción: 1

competidor#2: Entre las dos alternativas, optaría por la inversión menor de 5 millones de euros con una entrega rápida. El plazo

Seleccionando proveedor y modelo para: juez de la comparación.

Selecciona un proveedor:

1. anthropic
2. gemini
3. groq
4. ollama
5. openai
0. Cancelar

Opción: 5

Selecciona un modelo:

1. gpt-6-luna — entrada: $0.100000/M tokens, salida: $0.500000/M tokens, tool_calling=yes
2. gpt-5.6-luna — entrada: $0.200000/M tokens, salida: $1.200000/M tokens, tool_calling=yes
0. Cancelar

Opción: 1

juez: {"ranking":[{"competitorId":"competitor-1","rank":1},{"competitorId":"competitor-2","rank":2}]}

Consumo de la llamada: generador de pregunta
--------------------------------------------------
🧾 Tokens Entrada: 116
🧾 Tokens Salida: 88
🏢 Proveedor: ollama
🤖 Modelo: qwen2.5-coder:3b
📡 Requests físicos: 1
--------------------------------------------------

Consumo de la llamada: competidor competitor-1
--------------------------------------------------
🧾 Tokens Entrada: 145
🧾 Tokens Salida: 195
🏢 Proveedor: gemini
🤖 Modelo: gemini-3.1-flash-lite
📡 Requests físicos: 1
--------------------------------------------------

Consumo de la llamada: competidor competitor-2
--------------------------------------------------
🧾 Tokens Entrada: 205
🧾 Tokens Salida: 1024
🏢 Proveedor: groq
🤖 Modelo: openai/gpt-oss-20b
📡 Requests físicos: 1
--------------------------------------------------

Consumo de la llamada: juez de la comparación
--------------------------------------------------
🧾 Tokens Entrada: 438
🧾 Tokens Salida: 82
🏢 Proveedor: openai
🤖 Modelo: gpt-6-luna
📡 Requests físicos: 1
--------------------------------------------------

Ranking:
1. competitor-1
2. competitor-2
```

[↑ Volver al índice](../README.md#indice-de-casos) ·
[README principal](../../../../../README.md) ·
[Siguiente: evaluación automática →](evaluation.md#caso-evaluacion)
