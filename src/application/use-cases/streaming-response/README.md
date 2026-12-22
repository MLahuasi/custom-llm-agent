# Streaming Response

## 🎯 Objetivo

La opción `4. Streaming Response` solicita una pregunta técnica y transmite una
respuesta incremental bajo `agente:`. No usa tools ni presupone acceso a archivos.
El caso está orientado a mostrar la experiencia de streaming.

## 📝 Descripción y flujo

Después de seleccionar el modelo, la pregunta se valida con Guardrails. Si pasa,
el caso crea el cliente y realiza exactamente una llamada `stream()` con el prompt
de documentación técnica. Cada chunk se escribe directamente conforme llega; el
resultado final se reserva para métricas. No se envían tools ni historial.

```mermaid
flowchart TD
    U[Usuario] -->|selecciona modelo y escribe pregunta| I[Interacción CLI]
    I -->|pregunta| G[GuardrailsService]
    G -->|rechazo| R[Mostrar rechazo; sin llamada LLM]
    G -->|pregunta sanitizada| F[LlmClientFactory]
    F --> C[Cliente LLM]
    I -->|stream con prompt técnico| C
    C -->|chunks incrementales| I
    I -->|escribir cada chunk una vez| U
    C -->|respuesta final y usage| I
    I -->|métricas de llamada| U
```

## ▶️ Ejemplo de ejecución

```txt
--------------------------------------------------
╔══════════════════╗
║        IA Agents         ║
╚══════════════════╝
Selecciona una opción: 4

--------------------------------------------------
╔════════════════════╗
║ Streaming Response ║
╚════════════════════╝

⚡ Asistente de documentación técnica, programación y análisis de código; rechaza temas fuera de ese alcance. La respuesta depende del LLM y modelo seleccionados.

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

Ingresa tu pregunta: Cual es la ventaja de usar javascript con typescript?

agente:
La ventaja de usar JavaScript con TypeScript es que TypeScript es un superset de JavaScript que añade tipos estáticos y otras características de programación moderna. Esto significa que TypeScript proporciona la flexibilidad de JavaScript con la seguridad y autodocumentación de otros lenguajes de programación como Java, C#, o Python. Además, TypeScript es un lenguaje tipado que puede ser utilizado en entornos de desarrollo que requieren una mayor seguridad y un código más robusto, como aplicaciones web grandes o aplicaciones backend con bases de datos.

Aquí hay algunos puntos clave de la ventaja de usar TypeScript:

1. Tipos estáticos: TypeScript proporciona tipos estáticos, lo que significa que el código se compila y verifica antes de ser ejecutado. Esto ayuda a prevenir errores de tipado y a mejorar la calidad del código.

2. Autodocumentación: TypeScript puede generar documentación HTML y JavaScript, lo que facilita la comprensión del código y la colaboración entre equipos.

3. Extensibilidad: TypeScript puede ser integrado con otras herramientas de desarrollo y plataformas, lo que facilita la colaboración entre desarrolladores y aumenta la productividad.

4. Compatibilidad: TypeScript es compatible con JavaScript, lo que significa que puede utilizar bibliotecas y frameworks escritas en JavaScript.

5. Fomenta la programación orientada a objetos: TypeScript proporciona estructuras de datos como clases e interfaces que pueden ser útiles para el desarrollo de aplicaciones.

6. Linting y refactorización: TypeScript puede ser integrado con herramientas de lenguaje como ESLint y Prettier para mejorar la calidad del código y facilitar la refactorización.

En resumen, TypeScript proporciona una combinación de las ventajas de JavaScript con la seguridad y autodocumentación de otros lenguajes de programación, lo que puede mejorar la calidad y la productividad del desarrollo de software.

────────────────────────────────────────
--------------------------------------------------
🧾 Tokens Entrada: 214
🧾 Tokens Salida: 406
🏢 Proveedor: ollama
🤖 Modelo: qwen2.5-coder:3b
📡 Requests físicos: 1
--------------------------------------------------

📊 Requests
   • Requests sesión: 3
   • Requests últimos 10m: 3
   • Requests disponibles: 17

🧠 Consumo acumulado
   • Tokens entrada: 765
   • Tokens salida: 970
   • Tokens totales: 1735

💰 Costo estimado
   • Total sesión: $0.000000 USD

🤖 Consumo por modelo
   • ollama / qwen2.5-coder:3b
     Requests sesión: 3
     Tokens: 765 entrada / 970 salida
     Costo: $0.000000 USD
--------------------------------------------------
```

> Las comparaciones técnicas son texto generado por el modelo y pueden simplificar
> diferencias; evalúalas según los requisitos concretos del proyecto.

## ⚙️ Decisiones técnicas

- Validar la pregunta antes de crear el cliente.
- Ejecutar exactamente una llamada `stream()` sin historial ni tools.
- Escribir cada chunk una sola vez y conservar la salida parcial si el proveedor
  falla después de iniciar el stream.

## 🧭 Navegación

- [← Casos de uso](../README.md)
- [↑ README principal](../../../../README.md)
- Siguiente: [Read File](../read-file/README.md)
