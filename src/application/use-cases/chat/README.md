# Chat

La opción `6. Chat` abre una conversación técnica en memoria. Proveedor y modelo
se seleccionan una vez; cada turno válido se transmite y se añade al historial
solo si termina correctamente. Los comandos no pasan por Guardrails ni se envían
al modelo. `/clear` solo limpia la conversación; el consumo LLM global permanece.

## Cómo funciona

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

## Ejecución de ejemplo

Cabecera: `Chat` — “Conversación técnica en memoria con respuestas en streaming y
comandos de sesión.” Tras elegir proveedor/modelo se muestra:

```text
Comandos:
        /clear: limpia la conversación
        /stats: muestra sus estadísticas
        /usage: muestra el consumo global
        /exit: regresa al menú.
```

**Usuario:** `/stats`

📊 **Estadísticas de la conversación**

- Turnos: 0
- Requests físicos: 0
- Tokens entrada: 0
- Tokens salida: 0
- Contexto estimado: 0 tokens
- Tools último turno: 0
- Nombres de tools: ninguna

**Usuario:** `/usage`

📊 **Requests**

- Requests sesión: 0
- Requests últimos 10m: 0
- Requests disponibles: 20

🧠 **Consumo acumulado**

- Tokens entrada: 0
- Tokens salida: 0
- Tokens totales: 0

💰 **Costo estimado:** Total sesión: $0.000000 USD

**Usuario:** ¿Cuál es la diferencia entre C# y JavaScript?

**Agente:**

C# y JavaScript son lenguajes de programación, pero se usan en contextos distintos
y tienen modelos diferentes:

| Aspecto             | C#                                                                                                           | JavaScript                                                                         |
| ------------------- | ------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------- |
| **Tipado**          | Estático: normalmente declaras el tipo de las variables y los errores de tipo suelen detectarse al compilar. | Dinámico: los tipos se determinan durante la ejecución.                            |
| **Ejecución**       | Habitualmente se compila a código intermedio y se ejecuta en .NET.                                           | Se ejecuta en navegadores y también en servidores mediante entornos como Node.js.  |
| **Usos frecuentes** | Aplicaciones de escritorio, servicios web, videojuegos con Unity y sistemas empresariales.                   | Interactividad en páginas web, aplicaciones web y servicios del lado del servidor. |
| **Herramientas**    | Usa el ecosistema .NET.                                                                                      | Usa el ecosistema web y herramientas como Node.js.                                 |

En resumen: **C# suele ofrecer más estructura y comprobaciones de tipos**, mientras
que **JavaScript es fundamental para la programación web y permite empezar con
menos declaraciones de tipos**. Ambos pueden utilizarse para crear aplicaciones
de servidor y cuentan con herramientas que amplían sus capacidades.

Comandos disponibles: `/clear` `/stats` `/usage` `/exit`

**Usuario:** ¿Qué pasa si uso JavaScript con TypeScript?

**Agente:**

TypeScript es una extensión de JavaScript que añade, entre otras cosas, **tipos
estáticos**. Puedes incorporarlo a un proyecto JavaScript poco a poco:

- El código TypeScript se **compila a JavaScript**, que es lo que finalmente se ejecuta.
- Los tipos ayudan a detectar ciertos errores antes de ejecutar el programa.
- Puedes convertir archivos `.js` en `.ts` gradualmente; no es necesario cambiar todo de una vez.
- TypeScript no cambia el comportamiento en tiempo de ejecución por sí solo: sus anotaciones de tipos se eliminan al compilar.

Por ejemplo:

```ts
function saludar(nombre: string): string {
  return `Hola, ${nombre}`;
}
```

TypeScript avisa si intentas pasar un valor que no sea texto. El JavaScript
resultante ejecuta la función sin esas anotaciones.

Comandos disponibles: `/clear` `/stats` `/usage` `/exit`

**Usuario:** `/stats`

📊 **Estadísticas de la conversación**

- Turnos: 2
- Requests físicos: 2
- Tokens entrada: 670
- Tokens salida: 615
- Contexto estimado: 714 tokens
- Tools último turno: 0
- Nombres de tools: ninguna

**Usuario:** `/usage`

📊 **Requests:** 2 de sesión, 2 en los últimos 10 minutos, 18 disponibles.

🧠 **Consumo acumulado:** 670 tokens de entrada, 615 de salida, 1285 en total.

💰 **Costo estimado:** $0.000375 USD.

🤖 **Consumo por modelo:** `openai / gpt-6-luna` — 2 requests; 670 tokens de
entrada / 615 de salida; $0.000375 USD.

**Usuario:** ¿Pero mejora la comparación con C#?

**Agente:**

Sí, **TypeScript hace que JavaScript se parezca más a C# en el tipado**: permite
declarar tipos y detectar algunos errores antes de ejecutar el programa.

Pero no los vuelve equivalentes:

- **TypeScript se compila a JavaScript**, que luego se ejecuta en un navegador o en Node.js.
- **C# normalmente se compila a código intermedio y se ejecuta en .NET**.
- Los tipos de TypeScript se eliminan al compilar; no cambian por sí solos el comportamiento del programa en ejecución.

En resumen: **TypeScript acerca JavaScript a C# en cuanto a comprobación de tipos,
pero siguen teniendo entornos de ejecución distintos**.

Comandos disponibles: `/clear` `/stats` `/usage` `/exit`

**Usuario:** `/exit`

Resumen de la conversación: 3 turnos, 1331 tokens de entrada y 929 tokens de salida.
El consumo global muestra 3 requests de sesión, 3 en los últimos 10 minutos y
17 disponibles; 1331 tokens de entrada, 929 de salida y costo estimado de
$0.000375 USD.

> Las respuestas y métricas son la salida de una ejecución observada; pueden
> cambiar con el modelo y proveedor seleccionados.

## 🧭 Navegación

- [← Casos de uso](../README.md)
- [↑ README principal](../../../../README.md)
- Siguiente: [Agentic Loop with tools](../agentic-loop/README.md)
