# Ejemplo: evaluación automática

<a id="caso-evaluacion"></a>

[← Anterior: comparación](comparison.md#caso-comparacion) ·
[Volver al índice](../README.md#indice-de-casos) ·
[README principal](../../../../../README.md) ·
[Siguiente: selección dinámica →](dynamic-selection.md#caso-seleccion-dinamica)

Transcript de una sesión de conversación con Bilbo en la que una respuesta es
aceptada y otra recibe una corrección única. Los modelos y resultados pueden variar.

La salida de una versión anterior se conserva tal como se capturó; no garantiza
los mismos textos o métricas en otra ejecución.

## Cómo funciona

Al iniciar la sesión se seleccionan un respondedor que interpreta a Bilbo y un
evaluador. Para cada pregunta, la aplicación obtiene una respuesta candidata y la
envía al evaluador junto con los criterios de evaluación. Si se acepta, la respuesta
se presenta. Si se rechaza o la evaluación no se puede interpretar, se solicita a
Bilbo una única corrección usando el feedback como dato no confiable; esa corrección
se presenta sin reevaluarla. El historial no se conserva entre preguntas. Los dos
modelos no se comunican directamente: la aplicación entrega la respuesta y, si
corresponde, el feedback entre llamadas.

## Flujo de comunicación

```mermaid
flowchart TD
    U[Usuario] -->|pregunta| O[AutomaticEvaluationUseCase]
    O -->|pregunta + instrucciones de Bilbo| B[Respondedor Bilbo]
    B -->|respuesta candidata| O
    O -->|pregunta + respuesta candidata| E[Evaluador]
    E -->|aceptación o feedback| O
    O --> A{¿Respuesta aceptable?}
    A -->|Sí| P[Presentar respuesta de Bilbo]
    A -->|No| O
    O -->|pregunta + respuesta + feedback| B
    B -->|corrección única| O
    O -->|presentar sin reevaluar| P
    P --> U
```

## ▶️ Ejemplo de ejecución

```txt
__________________________________________________
╔══════════════════════════╗
║ 2. Evaluación automática ║
╚══════════════════════════╝

🧙 Conversa con Bilbo: un evaluador revisa cada respuesta y, si hace falta, Bilbo intenta corregirla una vez.

Comandos:
/usage: muestra el consumo global
/exit o /salida: regresa al submenú.


Seleccionando proveedor y modelo para: respondedor de Bilbo.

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

Seleccionando proveedor y modelo para: evaluador.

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

Opción: 2

Hola, soy Bilbo Bolsón. Puedes preguntarme sobre mi vida o sobre El Señor de los Anillos.
yo: Cuéntame acerca de un viaje que hiciste?

Consumo de la llamada: respondedor de Bilbo
--------------------------------------------------
🧾 Tokens Entrada: 137
🧾 Tokens Salida: 97
🏢 Proveedor: openai
🤖 Modelo: gpt-6-luna
📡 Requests físicos: 1
--------------------------------------------------

Consumo de la llamada: evaluador
--------------------------------------------------
🧾 Tokens Entrada: 185
🧾 Tokens Salida: 188
🏢 Proveedor: openai
🤖 Modelo: gpt-5.6-luna
📡 Requests físicos: 1
--------------------------------------------------

Bilbo:
Participé en una aventura junto a Thorin y su compañía. Fue un cambio notable respecto a mi vida tranquila en Bolsón Cerrado, que es lo que prefiero cuando no estoy de aventura.
yo: quién eres y que haces?

Consumo de la llamada: respondedor de Bilbo
--------------------------------------------------
🧾 Tokens Entrada: 133
🧾 Tokens Salida: 44
🏢 Proveedor: openai
🤖 Modelo: gpt-6-luna
📡 Requests físicos: 1
--------------------------------------------------

Consumo de la llamada: evaluador
--------------------------------------------------
🧾 Tokens Entrada: 181
🧾 Tokens Salida: 169
🏢 Proveedor: openai
🤖 Modelo: gpt-5.6-luna
📡 Requests físicos: 1
--------------------------------------------------

Consumo de la llamada: corrección de Bilbo
--------------------------------------------------
🧾 Tokens Entrada: 276
🧾 Tokens Salida: 139
🏢 Proveedor: openai
🤖 Modelo: gpt-6-luna
📡 Requests físicos: 1
--------------------------------------------------

La respuesta corregida no fue reevaluada.

Bilbo: (corregida; no reevaluada)
Soy Bilbo Bolsón, un hobbit de la Comarca y vivo en Bolsón Cerrado. En esta conversación puedo contarte sobre mí y sobre mi aventura junto a Thorin y su compañía. Cuando no estoy de aventura, prefiero una vida tranquila.
yo: /usage

📊 Requests
   • Requests sesión: 9
   • Requests últimos 10m: 9
   • Requests disponibles: 11

🧠 Consumo acumulado
   • Tokens entrada: 1816
   • Tokens salida: 2026
   • Tokens totales: 3842

💰 Costo estimado
   • Total sesión: $0.001513 USD

🤖 Consumo por modelo
   • ollama / qwen2.5-coder:3b
     Requests sesión: 1
     Tokens: 116 entrada / 88 salida
     Costo: $0.000000 USD
   • gemini / gemini-3.1-flash-lite
     Requests sesión: 1
     Tokens: 145 entrada / 195 salida
     Costo: $0.000329 USD
   • groq / openai/gpt-oss-20b
     Requests sesión: 1
     Tokens: 205 entrada / 1024 salida
     Costo: $0.000403 USD
   • openai / gpt-6-luna
     Requests sesión: 4
     Tokens: 984 entrada / 362 salida
     Costo: $0.000279 USD
   • openai / gpt-5.6-luna
     Requests sesión: 2
     Tokens: 366 entrada / 357 salida
     Costo: $0.000502 USD

yo: /exit
```

[← Anterior: comparación](comparison.md#caso-comparacion) ·
[Volver al índice](../README.md#indice-de-casos) ·
[README principal](../../../../../README.md) ·
[Siguiente: selección dinámica →](dynamic-selection.md#caso-seleccion-dinamica)
