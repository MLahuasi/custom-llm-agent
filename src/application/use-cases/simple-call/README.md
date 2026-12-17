# Simple Call

[← Volver al README principal](../../../../README.md)

La opción `2. Simple Call` muestra una pregunta libre, selecciona proveedor y
modelo, valida la entrada con Guardrails y ejecuta una sola llamada sin historial,
system prompt, streaming ni tools.

## Ejemplo de ejecución

```text
╔═════════════╗
║ Simple Call ║
╚═════════════╝
💬 Pregunta libre, sin prompt especializado. La respuesta depende del LLM y modelo seleccionados.

Selecciona proveedor: openai
Selecciona modelo: gpt-6-luna
Ingresa tu pregunta: De que color es el caballo blanco de Simón Bolivar?
```

**Agente:** Blanco.

```text
🧾 Tokens Entrada: 19
🧾 Tokens Salida: 65
🏢 Proveedor: openai
🤖 Modelo: gpt-6-luna
📡 Requests físicos: 1

📊 Requests
   • Requests sesión: 1
   • Requests últimos 10m: 1
   • Requests disponibles: 19

🧠 Consumo acumulado
   • Tokens entrada: 19
   • Tokens salida: 65
   • Tokens totales: 84

💰 Costo estimado
   • Total sesión: $0.000034 USD

🤖 Consumo por modelo
   • openai / gpt-6-luna
     Requests sesión: 1
     Tokens: 19 entrada / 65 salida
     Costo: $0.000034 USD
```

Los precios y métricas cambian según selección y catálogo. Una entrada rechazada
no produce llamada LLM.
