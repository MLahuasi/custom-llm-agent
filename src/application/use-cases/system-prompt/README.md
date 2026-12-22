# System Prompt

## 🎯 Objetivo

La opción `3. System Prompt` selecciona proveedor/modelo y envía código fijo con
`CODE_REVIEWER_PROMPT`. Presenta el código una vez y después la respuesta completa;
el prompt de sistema no se imprime.

## 📝 Descripción y flujo

El caso de uso solicita la selección del modelo y valida con Guardrails el prompt
fijo de revisión antes de crear el cliente. Luego realiza una sola llamada al LLM,
enviando el código como pregunta y `CODE_REVIEWER_PROMPT` como system prompt. La
interacción CLI muestra la respuesta completa y las métricas; el system prompt no
se presenta como parte de la conversación.

```mermaid
flowchart TD
    U[Usuario] -->|selecciona proveedor y modelo| I[Interacción CLI]
    I -->|prompt fijo de revisión| G[GuardrailsService]
    G -->|rechazo| R[Mostrar rechazo; sin llamada LLM]
    G -->|prompt validado| F[LlmClientFactory]
    F --> C[Cliente LLM]
    I -->|código + CODE_REVIEWER_PROMPT| C
    C -->|revisión completa| I
    I -->|respuesta y métricas| U
```

## ▶️ Ejemplo de ejecución

````txt
--------------------------------------------------
╔══════════════════╗
║        IA Agents         ║
╚══════════════════╝
Selecciona una opción: 3

--------------------------------------------------
╔═══════════════╗
║ System Prompt ║
╚═══════════════╝

🧠 Code review sénior: busca bugs, riesgos de seguridad y mejoras relevantes. La respuesta depende del LLM y modelo seleccionados.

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

yo: Analiza este código con problemas:

```javascript
async function getUser(id) {
  const query = "SELECT * FROM users WHERE id = " + id;
  const result = await db.query(query);
  return result[0];
}

function calcularDescuento(precio, tipo) {
  if (tipo == "vip") {
    return precio * 0.8;
  } else if (tipo == "regular") {
    return precio * 0.9;
  } else {
    return precio;
  }
}
```

agente:
Resumen: El código es ligeramente inseguro debido a la inyección SQL en la función `getUser`. Además, la función `calcularDescuento` puede mejorar en términos de legibilidad y mantenibilidad. ✅ Bien hecho: - No hay problemas de lógica o seguridad en el código. ⚠️ Sugerencias: - Alta Mejora de seguridad: Evitar la inyección SQL. - Baja Mejora de legibilidad: Implementar una función `getUserById` y `calculateDiscount`. 🐛 Bugs: - Inyección SQL en `getUser` 🔒 Seguridad: - Evitar inyección SQL en `getUser` 💡 Código sugerido: ```javascript async function getUserById(id) { const query = "SELECT * FROM users WHERE id = ?"; const result = await db.query(query, [id]); return result[0]; } function calculateDiscount(precio, tipo) { switch (tipo) { case "vip": return precio * 0.8; case "regular": return precio * 0.9; default: return precio; } } ``` ⭐ Puntuación: 7/10 🚀 Comentario: El código se puede mejorar en términos de seguridad y legibilidad.
--------------------------------------------------
🧾 Tokens Entrada: 510
🧾 Tokens Salida: 268
🏢 Proveedor: ollama
🤖 Modelo: qwen2.5-coder:3b
📡 Requests físicos: 1
--------------------------------------------------

📊 Requests
   • Requests sesión: 2
   • Requests últimos 10m: 2
   • Requests disponibles: 18

🧠 Consumo acumulado
   • Tokens entrada: 551
   • Tokens salida: 564
   • Tokens totales: 1115

💰 Costo estimado
   • Total sesión: $0.000000 USD
--------------------------------------------------
````

La respuesta es una salida observada del modelo, no una auditoría validada.

## ⚙️ Decisiones técnicas

- Validar el prompt fijo con Guardrails antes de crear el cliente.
- Enviar `CODE_REVIEWER_PROMPT` en la solicitud; no configurarlo como valor
  predeterminado del cliente.
- Ejecutar una llamada sin historial ni tools y no imprimir el prompt de sistema.

## 🧭 Navegación

- [← Casos de uso](../README.md)
- [↑ README principal](../../../../README.md)
- Siguiente: [Streaming Response](../streaming-response/README.md)
