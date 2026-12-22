# Chat

## 🎯 Objetivo

La opción `6. Chat` abre una conversación técnica en memoria. Proveedor y modelo
se seleccionan una vez; cada turno válido se transmite y se añade al historial
solo si termina correctamente. Los comandos no pasan por Guardrails ni se envían
al modelo. `/clear` solo limpia la conversación; el consumo LLM global permanece.

## 📝 Descripción y flujo

Al inicio se selecciona un modelo fijo para la sesión y se crea una conversación
en memoria. Cada entrada que no sea comando pasa por Guardrails y, si se acepta,
se envía al cliente en streaming junto con el historial confirmado. Los chunks se
presentan una sola vez; solo los turnos completados entran en el historial.
`/clear`, `/stats`, `/usage` y `/exit` se resuelven localmente y no llaman al LLM.

```mermaid
flowchart TD
    U[Usuario] -->|selecciona proveedor y modelo| I[ChatCliInteraction]
    I --> S[ChatUseCase]
    S -->|crea conversación en memoria| C[ConversationService]
    U -->|pregunta| S
    S -->|validar entrada| G[GuardrailsService]
    G -->|rechazo| R[Mostrar rechazo; continuar sesión]
    G -->|entrada sanitizada| C
    C -->|prompt + historial confirmado| L[Cliente LLM fijo]
    L -->|chunks streaming| C
    C -->|chunks| I
    I -->|respuesta incremental| U
    C -->|turno exitoso| H[Confirmar historial]
    U -->|comando de sesión| S
    S -->|/clear, /stats, /usage, /exit| I
```

## ▶️ Ejemplo de ejecución

La siguiente salida corresponde a una ejecución real. Incluye la cabecera, las
opciones seleccionadas, la conversación, comandos y métricas tal como se
observaron:

````txt
╔══════╗
║ Chat ║
╚══════╝


💬 Conversación técnica en memoria con respuestas en streaming y comandos de sesión.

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

Comandos:

        /clear: limpia la conversación
        /stats: muestra sus estadísticas
        /usage: muestra el consumo global
        /exit: regresa al menú.

yo: Cual es la ventaja de usar TypeScript frente al uso unicamente de JavaScript?
agente: La ventaja principal de usar TypeScript frente a JavaScript es la seguridad de tipos. TypeScript es un superset de JavaScript que añade tipos estáticos, lo que significa que puedes definir el tipo de variables, funciones y objetos de forma explícita. Esto ayuda a prevenir errores de tipo en tiempo de ejecución y facilita la comprensión del código por otros desarrolladores, ya que puedes ver qué tipo de datos se esperan para cada parte del código.

Además, TypeScript ofrece mejoras de sintaxis y herramientas adicionales, como la inferencia de tipos, la documentación de tipos, la generación de código JavaScript compatible y la integración con herramientas de compilación y depuración.

En resumen, TypeScript ofrece seguridad de tipos, mejoras de sintaxis y herramientas adicionales, lo que lo convierte en una herramienta muy poderosa y popular para el desarrollo de aplicaciones web.

Comandos: /clear  /stats  /usage  /exit

yo: además for que otras opciones para recorrer un elemento tenemos en TypeScript?
agente: Además de los métodos de iteración nativos de JavaScript como `forEach`, `map`, `filter` y `reduce`, TypeScript ofrece otros métodos y funcionalidades para recorrer un elemento:

1. **Array.prototype.entries()**: Devuelve un iterador que contiene una pareja [índice, valor] para cada elemento en el array.

   ```typescript
   const array = ['a', 'b', 'c'];
   for (const [index, value] of array.entries()) {
     console.log(`${index}: ${value}`);
   }
   ```

2. **Array.prototype.keys()**: Devuelve un iterador que contiene los índices del array.

   ```typescript
   const array = ['a', 'b', 'c'];
   for (const key of array.keys()) {
     console.log(key);
   }
   ```

3. **Array.prototype.values()**: Devuelve un iterador que contiene los valores del array.

   ```typescript
   const array = ['a', 'b', 'c'];
   for (const value of array.values()) {
     console.log(value);
   }
   ```

4. **Array.prototype.reduceRight()**: Similar a `reduce()`, pero recorre el array desde el final hacia el principio.

   ```typescript
   const numbers = [1, 2, 3, 4];
   const sum = numbers.reduceRight((accumulator, currentValue) => accumulator + currentValue, 0);
   console.log(sum); // Output: 10
   ```

5. **Array.prototype.find()**: Devuelve el primer elemento del array que cumple con la condición proporcionada.

   ```typescript
   const numbers = [1, 2, 3, 4];
   const firstEven = numbers.find(number => number % 2 === 0);
   console.log(firstEven); // Output: 2
   ```

6. **Array.prototype.findIndex()**: Similar a `find()`, pero devuelve el índice del primer elemento que cumple con la condición proporcionada.

   ```typescript
   const numbers = [1, 2, 3, 4];
   const index = numbers.findIndex(number => number % 2 === 0);
   console.log(index); // Output: 1
   ```

7. **Array.prototype.some()**: Devuelve `true` si al menos uno de los elementos del array cumple con la condición proporcionada.

   ```typescript
   const numbers = [1, 2, 3, 4];
   const hasEven = numbers.some(number => number % 2 === 0);
   console.log(hasEven); // Output: true
   ```

8. **Array.prototype.every()**: Devuelve `true` si todos los elementos del array cumplen con la condición proporcionada.

   ```typescript
   const numbers = [2, 4, 6, 8];
   const allEven = numbers.every(number => number % 2 === 0);
   console.log(allEven); // Output: true
   ```

Estos métodos y funcionalidades pueden ser útiles dependiendo del contexto y la lógica que desees implementar en tu código TypeScript.

Comandos: /clear  /stats  /usage  /exit

yo: /stats

📊 Estadísticas de la conversación
   • Turnos: 2
   • Requests físicos: 2
   • Tokens entrada: 699
   • Tokens salida: 858
   • Contexto estimado: 1066 tokens
   • Tools último turno: 0
   • Nombres de tools: ninguna

yo: /usage

📊 Requests
   • Requests sesión: 2
   • Requests últimos 10m: 2
   • Requests disponibles: 18

🧠 Consumo acumulado
   • Tokens entrada: 699
   • Tokens salida: 858
   • Tokens totales: 1557

💰 Costo estimado
   • Total sesión: $0.000000 USD

🤖 Consumo por modelo
   • ollama / qwen2.5-coder:3b
     Requests sesión: 2
     Tokens: 699 entrada / 858 salida
     Costo: $0.000000 USD

yo: /clear

La conversación y sus estadísticas fueron limpiadas.
yo: /exit

Resumen de la conversación
   • Turnos: 0
   • Tokens entrada: 0
   • Tokens salida: 0


📊 Requests
   • Requests sesión: 2
   • Requests últimos 10m: 2
   • Requests disponibles: 18

🧠 Consumo acumulado
   • Tokens entrada: 699
   • Tokens salida: 858
   • Tokens totales: 1557

💰 Costo estimado
   • Total sesión: $0.000000 USD

🤖 Consumo por modelo
   • ollama / qwen2.5-coder:3b
     Requests sesión: 2
     Tokens: 699 entrada / 858 salida
     Costo: $0.000000 USD
````

## ⚙️ Decisiones técnicas

- Seleccionar un solo modelo por sesión y mantener el historial en memoria.
- Procesar comandos locales antes de Guardrails y no añadirlos al historial.
- Confirmar únicamente turnos exitosos y conservar la salida parcial si falla un
  stream.

## 🧭 Navegación

- [← Casos de uso](../README.md)
- [↑ README principal](../../../../README.md)
- Siguiente: [Agentic Loop with tools](../agentic-loop/README.md)
