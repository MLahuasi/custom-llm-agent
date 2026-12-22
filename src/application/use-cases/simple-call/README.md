# Simple Call

## 🎯 Objetivo

La opción `2. Simple Call` muestra una pregunta libre, selecciona proveedor y
modelo, valida la entrada con Guardrails y ejecuta una sola llamada sin historial,
system prompt, streaming ni tools.

## 📝 Descripción y flujo

El usuario elige un proveedor/modelo y escribe una pregunta. El caso de uso valida
el prompt con Guardrails; si se acepta, la fábrica crea el cliente seleccionado y
se realiza una llamada simple. La respuesta y las métricas de esa llamada se
presentan y después se muestra el consumo global. No hay conversación ni prompt
especializado.

```mermaid
flowchart TD
    U[Usuario] -->|selecciona proveedor y modelo| I[Interacción CLI]
    U -->|pregunta| I
    I -->|pregunta| G[GuardrailsService]
    G -->|rechazo| R[Presentar rechazo; sin llamada LLM]
    G -->|entrada aceptada y sanitizada| F[LlmClientFactory]
    F --> C[Cliente LLM seleccionado]
    C -->|respuesta| I
    I -->|respuesta y métricas por llamada| U
    I -->|consumo global| U
```

## ▶️ Ejemplo de ejecución

La siguiente salida observada se conserva tal como se capturó y corresponde a un
menú anterior: allí el catálogo aparecía como opción 11. En el menú vigente, Dev
Assistant es la opción 10 y el mantenimiento del catálogo es la opción 11. Si
necesitas una captura actual, proporciona una ejecución real para reemplazarla.

```txt
--------------------------------------------------
╔══════════════════╗
║        IA Agents         ║
╚══════════════════╝

Seleccione un caso de uso:

1. Security - Guardrails
2. Simple Call
3. System Prompt
4. Streaming Response
5. Read file and call LLM
6. Chat
7. Agentic Loop with tools
8. Agentic Loop with RAG
9. Agentic Loop
10. Orchestrate Llms
11. Mantenimiento: catálogo LLM
────────────────────────────────────────
0. Salir
Selecciona una opción: 2

--------------------------------------------------
╔═════════════╗
║ Simple Call ║
╚═════════════╝

💬 Pregunta libre, sin prompt especializado. La respuesta depende del LLM y modelo seleccionados.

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

Ingresa tu pregunta: Cual es el mejor equipo de futbol del mundo?
Agente: El mejor equipo de futbol del mundo puede variar según la opinión de diferentes personas, pero en términos generales, algunas de las selecciones más reconocidas y exitosas han sido: 1. Brasil (1958, 1962, 1970, 1994, 2002) 2. Alemania (1954, 1974, 1990, 2006) 3. Argentina (1986, 1990) 4. España (1982, 2010, 2014) 5. Uruguay (1930, 1950, 1954, 1970, 1986, 2010) 6. Italia (1988, 2006) 7. Portugal (1966, 1990, 2004, 2016) Es importante notar que el título del Mundial de Fútbol es el más alto reconocido en el deporte y puede variar en su validez según el año en que se celebra. Además, la formación y el rendimiento de cada equipo dependen de muchos factores, como el talento individual, la estrategia y el apoyo técnico.
--------------------------------------------------
🧾 Tokens Entrada: 41
🧾 Tokens Salida: 296
🏢 Proveedor: ollama
🤖 Modelo: qwen2.5-coder:3b
📡 Requests físicos: 1
--------------------------------------------------

📊 Requests
   • Requests sesión: 1
   • Requests últimos 10m: 1
   • Requests disponibles: 19

🧠 Consumo acumulado
   • Tokens entrada: 41
   • Tokens salida: 296
   • Tokens totales: 337

💰 Costo estimado
   • Total sesión: $0.000000 USD
--------------------------------------------------
```

Los precios y métricas cambian según selección y catálogo. Una entrada rechazada
no produce llamada LLM.

## ⚙️ Decisiones técnicas

- Validar la pregunta antes de crear el cliente o llamar al proveedor.
- No conservar historial ni activar prompt de sistema, streaming o tools.
- Presentar métricas por llamada solo después de completar la respuesta.

## 🧭 Navegación

- [← Casos de uso](../README.md)
- [↑ README principal](../../../../README.md)
- Siguiente: [System Prompt](../system-prompt/README.md)
