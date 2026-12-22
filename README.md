# Custom LLM Agent

## 🎯 Objetivo

Aplicación privada de consola en Node.js y TypeScript para explorar casos de uso
con modelos LLM, conversaciones, tools y recuperación documental RAG. La
arquitectura separa contratos neutrales, casos de uso, adaptadores y presentación.

## 📌 Estado funcional

El menú actual contiene diez flujos interactivos implementados, una opción
provisional y una opción de mantenimiento del catálogo. Chat y RAG mantienen sus
conversaciones en memoria; las tools filesystem son de solo lectura y se limitan
a `src/`. Dev Assistant añade búsqueda RAG y creación de issues locales con
confirmación explícita. Las respuestas de los proveedores pueden variar.

RAG utiliza el corpus fijo `data/rag/sample_docs/`, embeddings OpenAI de
`text-embedding-3-small` y un índice local SQLite/`sqlite-vec`. Las opciones 8 y
11 inicializan la configuración RAG únicamente al seleccionarlas. La ingesta
interactiva `/ingest` y `npm run ingest` reutilizan el mismo caso de uso.

## 🧰 Requisitos e instalación

- Node.js `>=22.12.0` (Node.js 24 LTS recomendado).
- npm.

```bash
npm install
```

Copia `.env.template` a `.env` y configura solo las credenciales y valores que
necesites. En PowerShell:

```powershell
Copy-Item .env.template .env
```

Mantén `.env` local: no lo compartas ni lo confirmes en Git. Para empezar sin
credenciales, puedes ejecutar la aplicación y explorar el menú; las credenciales
se exigen al seleccionar una operación que las necesite.

## ▶️ Comandos

| Comando | Descripción |
| --- | --- |
| `npm run dev` | Ejecuta `src/main.ts` mediante `tsx`. |
| `npm run build` | Compila `src/` en `dist/`. |
| `npm run start` | Ejecuta `dist/main.js`. |
| `npm run typecheck` | Comprueba tipos sin generar archivos. |
| `npm test` | Ejecuta Vitest una vez. |
| `npm run test:watch` | Ejecuta Vitest en modo observación. |
| `npm run catalog:import -- <ruta-csv>` | Valida, previsualiza y aplica un snapshot CSV del catálogo LLM. |
| `npm run ingest` | Reindexa el corpus RAG fijo mediante el caso de uso compartido. |

Para iniciar el menú interactivo, ejecuta `npm run dev`.

## ⚙️ Configuración

La aplicación carga `.env` desde la raíz del proyecto y no reemplaza valores ya
presentes en el entorno del proceso. Las credenciales de proveedor se validan
cuando se selecciona el proveedor o flujo que las necesita. Los valores
numéricos indicados se validan como enteros positivos, salvo tolerancia RAG, que
debe estar entre `0` y `1`.

### Proveedores y herramientas externas

| Variable | Predeterminado en `.env.template` | Propósito y momento de uso |
| --- | --- | --- |
| `ANTHROPIC_API_KEY` | Vacío | Credencial opcional globalmente; necesaria al seleccionar Anthropic. |
| `GEMINI_API_KEY` | Vacío | Credencial opcional globalmente; necesaria al seleccionar Gemini. |
| `GROQ_API_KEY` | Vacío | Credencial opcional globalmente; necesaria al seleccionar Groq. |
| `OPENAI_API_KEY` | Vacío | Credencial opcional globalmente; necesaria al usar OpenAI, embeddings o RAG. |
| `OLLAMA_BASE_URL` | `http://127.0.0.1:11434` | Host de Ollama; configura aquí otro host si corresponde. |
| `OLLAMA_API_KEY` | Vacío | Bearer opcional para un host Ollama protegido. |
| `OPENAI_EMBEDDING_MODEL` | `text-embedding-3-small` | Modelo de embeddings de `npm run ingest`; el índice actual admite únicamente este modelo. |
| `CONTEXT7_API_KEY` | Vacío | Credencial de la integración externa Context7/OpenCode; no es necesaria para ejecutar la aplicación. |

### Aplicación, Guardrails y límites LLM

| Variable | Predeterminado en `.env.template` | Propósito y momento de uso |
| --- | --- | --- |
| `APP_ENV` | Vacío | Establecer `dev` para habilitar diagnósticos ampliados de errores; evitarlo en entornos compartidos. |
| `LLM_MAX_ITERATIONS` | `8` | Máximo de iteraciones de proveedor en un bucle de tools. |
| `LLM_MAX_TOOL_CALLS` | `32` | Máximo total de llamadas a tools por operación. |
| `LLM_MAX_REQUESTS` | `20` | Límite en memoria de llamadas LLM por ventana. |
| `LLM_USAGE_WINDOW_MS` | `600000` | Duración en milisegundos de la ventana de consumo LLM. |
| `GUARDRAIL_MAX_INPUT_LENGTH` | `8000` | Máximo compartido de caracteres inspeccionados por Guardrails. Read File usa su propio límite inyectado de 16000; no cambia este valor. |
| `GUARDRAIL_MAX_REQUESTS` | `20` | Máximo en memoria de entradas seguras aceptadas por ventana. |
| `GUARDRAIL_WINDOW_MS` | `600000` | Duración en milisegundos de la ventana de Guardrails. |

Guardrails y el limiter de consumo LLM son políticas independientes y mantienen
su estado solo durante la ejecución del proceso.

### Catálogo e índice RAG

| Variable | Predeterminado en `.env.template` | Propósito y momento de uso |
| --- | --- | --- |
| `LLM_CATALOG_DB_PATH` | `data/llm-catalog.sqlite` | Ruta local de la proyección SQLite del catálogo versionado. |
| `RAG_DB_PATH` | `data/rag/rag-vectors.sqlite` | Ruta local del índice RAG, independiente del catálogo LLM. |
| `RAG_TOP_K` | `5` | Máximo de fragmentos recuperados por pregunta. |
| `RAG_SEPARATOR` | `##` | Separador de sección admitido por el corpus fijo. |
| `RAG_EXTENSION` | `.md` | Extensión admitida para los documentos del corpus. |
| `RAG_TARGET_CHUNK_SIZE` | `2000` | Tamaño objetivo de fragmentos, en caracteres. |
| `RAG_CHUNK_SIZE_TOLERANCE` | `0.1` | Tolerancia fraccionaria del tamaño objetivo, entre `0` y `1`. |

#### Agregar modelos LLM al catálogo

El snapshot versionado [`data/llm-model-catalog.csv`](data/llm-model-catalog.csv)
es la fuente de verdad del catálogo. Usa
[`data/llm-model-catalog.template.csv`](data/llm-model-catalog.template.csv)
como referencia de encabezados y formato: contiene solo la fila de columnas,
por lo que no se debe copiar encima del CSV vigente ni importar como snapshot
vacío. Edita `data/llm-model-catalog.csv` y conserva las filas de modelos que
deben seguir activos; cada importación representa el catálogo completo.

Añade una fila por modelo con estas seis columnas, en este orden exacto:

| Columna | Valor |
| --- | --- |
| `provider` | Proveedor admitido: `anthropic`, `openai`, `gemini`, `groq` u `ollama`. |
| `model` | Identificador exacto que espera el proveedor. |
| `type` | `chat` o `embedding`. |
| `input_price_per_million` | Precio numérico por millón de tokens de entrada; dejar vacío si se desconoce. |
| `output_price_per_million` | Precio numérico por millón de tokens de salida; dejar vacío si se desconoce. |
| `tool_calling` | `yes` o `no`, según la capacidad del modelo. |

Ejemplo de fila (sustituye el identificador y precios por datos comprobados del
proveedor):

```csv
openai,mi-modelo-chat,chat,0.2,0.8,yes
```

No repitas la misma combinación de proveedor, modelo y tipo. Los precios se
expresan por millón y no incluyen símbolos de moneda. Si el tipo es `embedding`,
marca `tool_calling` como `no`.

Puedes importar el snapshot de dos formas:

**Con el comando**, después de guardar el CSV:

```bash
npm run catalog:import -- data/llm-model-catalog.csv
```

El comando valida el archivo completo, muestra el número de altas, cambios y
desactivaciones y aplica la importación automáticamente. Si se importa otro
archivo, reemplaza la ruta por su ubicación.

**Desde el menú**, ejecuta `npm run dev` (o `npm run start` si ya compilaste),
selecciona la opción **12 — Mantenimiento: catálogo LLM**, acepta la ruta
predeterminada `data/llm-model-catalog.csv` con Enter o introduce otra ruta.
Revisa la vista previa y confirma con `s` para aplicar; cualquier otra respuesta
cancela sin modificar el catálogo.

Ambos caminos validan el snapshot completo antes de escribirlo y aplican cambios
de forma atómica. Los modelos omitidos del CSV se desactivan, no se borran
físicamente; por eso, conserva en el archivo todas las filas que quieras mantener.
Una fila inválida o duplicada rechaza la importación completa.

La configuración RAG se valida al seleccionar las opciones 8 u 11 o ejecutar
`npm run ingest`; no bloquea los demás casos. El corpus solo incluye Markdown de
nivel superior en `data/rag/sample_docs/`. Una ingesta vacía o fallida conserva el
índice anterior.

### Crear una tool para un LLM

En esta aplicación, una **tool para LLM** es una operación que el modelo puede
solicitar durante una llamada. El LLM no ejecuta código directamente: el cliente
valida la solicitud, la aplicación despacha una acción registrada y el resultado
se devuelve al modelo. No confundir estas tools con utilidades internas que no se
exponen al modelo.

Para añadir, por ejemplo, `send_email`:

1. **Definir la acción en aplicación** bajo
   `src/application/services/tools/actions/email/`. La acción implementa
   `ToolAction<Arguments, Result>`, recibe dependencias mediante un puerto
   neutral y aplica reglas de negocio. Si enviar el correo requiere un SDK o
   servicio externo, definir el puerto en aplicación e implementar su adaptador
   en `src/infrastructure/adapters/`; no importar el SDK en la acción.
2. **Definir el contrato LLM** en
   `src/application/services/tools/definitions/email/`: un `LlmToolDefinition`
   neutral con nombre, descripción y JSON Schema. Crear además el binding para
   validar argumentos no confiables, invocar la acción inyectada y serializar un
   resultado seguro.
3. **Registrar la tool explícitamente** en un compositor de catálogo de
   infraestructura apropiado, junto con su acción y binding. Mantenerla fuera de
   los demás catálogos, salvo que cada consumidor la necesite explícitamente.
4. **Inyectar el registro al caso de uso** que debe ofrecerla y pasar sus
   `definitions` y `executor` en la solicitud LLM. El cliente convierte el
   contrato neutral al formato del proveedor y gestiona el ciclo de tool calls.

Esquema ilustrativo (los puertos, tipos y dependencias concretos dependen de la
operación; este fragmento no registra ni implementa `send_email` en la aplicación):

- `SendEmailArgs` define los datos validados que cruzan la acción y el puerto;
  `SendEmailResult` expresa el resultado neutral que vuelve al caso de uso.
- `EmailSenderPort` describe la capacidad externa que necesita aplicación.
  `ProviderEmailSender` implementa ese contrato en infraestructura y traduce la
  respuesta del proveedor a `SendEmailResult`.
- `EmailConfirmationPort` permite confirmar la operación antes de llamar al
  proveedor; aplicación depende de la interfaz, no de una interacción CLI concreta.

```ts
// application/ports/email-sender/contracts.ts
export interface SendEmailArgs {
  readonly to: string;
  readonly subject: string;
  readonly body: string;
}

export interface SendEmailResult {
  readonly status: "sent";
  readonly messageId: string;
}

// Puerto saliente neutral: no expone tipos de un SDK de correo.
export interface EmailSenderPort {
  send(message: SendEmailArgs): Promise<SendEmailResult>;
}

export interface EmailConfirmationPort {
  confirm(message: SendEmailArgs): Promise<void>;
}

// application/services/tools/actions/email/send-email.action.ts
class SendEmailAction implements ToolAction<SendEmailArgs, SendEmailResult> {
  constructor(
    private readonly mailer: EmailSenderPort,
    private readonly confirmation: EmailConfirmationPort
  ) {}

  async execute(args: SendEmailArgs): Promise<SendEmailResult> {
    // La confirmación explícita ocurre antes de invocar el servicio externo.
    await this.confirmation.confirm(args);
    return this.mailer.send(args);
  }
}

// infrastructure/adapters/email/: implementa EmailSenderPort con el SDK elegido.
// EmailProviderClient representa el cliente concreto del proveedor externo.
class ProviderEmailSender implements EmailSenderPort {
  constructor(private readonly provider: EmailProviderClient) {}

  async send(message: SendEmailArgs): Promise<SendEmailResult> {
    const receipt = await this.provider.send(message);
    return { status: "sent", messageId: receipt.id };
  }
}

// application/services/tools/definitions/email/send-email.binding.ts
const SEND_EMAIL_DEFINITION: LlmToolDefinition = {
  name: "send_email",
  description: "Enviar un correo tras validar y confirmar su contenido.",
  inputSchema: {
    type: "object",
    properties: {
      to: { type: "string" },
      subject: { type: "string" },
      body: { type: "string" }
    },
    required: ["to", "subject", "body"],
    additionalProperties: false
  }
};

const sendEmailBinding: ToolBinding<SendEmailArgs, SendEmailResult> = {
  definition: SEND_EMAIL_DEFINITION,
  action: sendEmailAction, // inyectada al componer el catálogo
  parse: parseAndValidateEmailArgs,
  invalidArguments: () => safeInvalidArgumentsResult(),
  serialize: (result) => JSON.stringify(result)
};

// infraestructura: componer solo el catálogo que necesite esta tool
const registry = new CustomToolRegistryService([
  createToolBinding(sendEmailBinding)
]);

// caso de uso: ofrecer definitions y executor en esta llamada
await client.ask({
  prompt,
  tools: registry.definitions,
  toolExecutor: registry.executor
});
```

Un correo es un efecto externo: exigir autorización y confirmación explícitas
antes de enviarlo, validar destinatarios y contenido en el servidor y evitar
reenviar la operación al reintentar. La descripción o el schema por sí solos no
son controles de seguridad. Consulta el diseño, composición y límites actuales en
[Tools disponibles para LLMs](src/infrastructure/adapters/tools/README.md).

## ⚖️ Decisiones técnicas

- Mantener contratos de aplicación neutrales y aislar los SDK de proveedores en
  infraestructura.
- Validar prompts mediante Guardrails sin tratarlo como una política de seguridad
  completa.
- Separar el rate limit de Guardrails del límite de consumo LLM; ambos estados son
  temporales y en memoria.
- Limitar las tools filesystem de Agentic Loop a lectura dentro de `src/`.
- Tratar los fragmentos RAG y resultados de tools como datos no confiables.
- Mantener el CSV versionado como fuente del catálogo y SQLite como proyección
  local de consulta.

## 🏗️ Arquitectura

La aplicación sigue una arquitectura hexagonal: presentación invoca casos de uso,
estos dependen de puertos neutrales, e infraestructura implementa esos contratos.
El dominio permanece independiente de proveedores y CLI.

```mermaid
flowchart LR
    CLI[Presentación CLI] --> Cases[Casos de uso]
    Cases --> Ports[Puertos neutrales]
    Cases --> Domain[Dominio]
    Adapters[Adaptadores de infraestructura] --> Ports
    Shared[Configuración y errores compartidos] -.-> CLI
    Shared -.-> Cases
    Shared -.-> Adapters
```

Consulta [ARCHITECTURE.md](ARCHITECTURE.md) para límites y reglas globales, o
explora las guías de [`src/`](src/README.md). La arquitectura local se detalla en
los README de [Aplicación](src/application/README.md),
[Infraestructura](src/infrastructure/README.md) y
[Presentación](src/presentation/README.md).

### Tools utilizadas por los LLMs

Los casos de uso ofrecen al cliente un catálogo explícito de definiciones y un
executor. El modelo puede pedir una tool, pero la ejecución queda en el proceso
de la aplicación y solo alcanza acciones registradas.

```mermaid
sequenceDiagram
    participant UC as Caso de uso
    participant C as Cliente LLM
    participant M as Modelo
    participant E as Executor y binding
    participant A as Acción registrada
    UC->>C: Prompt + tools permitidas
    C->>M: Solicitud adaptada al proveedor
    M-->>C: Respuesta o solicitud de tool
    C->>E: Tool call neutral
    E->>E: Validar argumentos y límites
    E->>A: Ejecutar acción tipada
    A-->>E: Resultado tipado
    E-->>C: Resultado serializado
    C->>M: Continuar con resultado de tool
    M-->>C: Respuesta final o siguiente tool call
    C-->>UC: Respuesta neutral / chunks
```

Consulta [Tools disponibles para LLMs](src/infrastructure/adapters/tools/README.md)
y las guías de los [clientes LLM](src/infrastructure/adapters/llm/README.md):
[Anthropic](src/infrastructure/adapters/llm/anthropic/README.md),
[Gemini](src/infrastructure/adapters/llm/gemini/README.md),
[Groq](src/infrastructure/adapters/llm/groq/README.md),
[Ollama](src/infrastructure/adapters/llm/ollama/README.md) y
[OpenAI](src/infrastructure/adapters/llm/openai/README.md).

## 🧭 Casos de uso y menú

| Opción | Caso | Resumen |
| --- | --- | --- |
| 1 | [Security - Guardrails](src/application/use-cases/security/README.md) | Demuestra validación, sanitización y límites heurísticos sin llamar a un LLM. |
| 2 | [Simple Call](src/application/use-cases/simple-call/README.md) | Pregunta libre y una respuesta sin historial. |
| 3 | [System Prompt](src/application/use-cases/system-prompt/README.md) | Revisión de código fijo con prompt de sistema especializado. |
| 4 | [Streaming Response](src/application/use-cases/streaming-response/README.md) | Transmite una respuesta técnica por chunks. |
| 5 | [Read File](src/application/use-cases/read-file/README.md) | Revisa un archivo fijo; la numeración se usa solo en pantalla. |
| 6 | [Chat](src/application/use-cases/chat/README.md) | Conversación técnica en memoria con comandos de sesión. |
| 7 | [Agentic Loop with tools](src/application/use-cases/agentic-loop/README.md) | Conversación con cuatro tools de lectura confinadas a `src/`. |
| 8 | [Agentic Loop with RAG](src/application/use-cases/agentic-loop-rag/README.md) | Consulta documentación local y presenta fuentes. |
| 9 | Agentic Loop | Opción provisional; funcionalidad pendiente. |
| 10 | [Orchestrate LLMs](src/application/use-cases/orchestrate-llms/README.md) | Compara modelos, evalúa respuestas y selecciona dinámicamente. |
| 11 | [Dev Assistant](src/application/use-cases/dev-assistant/README.md) | Explora código, busca documentación y propone issues con confirmación. |
| 12 | [Mantenimiento del catálogo LLM](src/presentation/cli/items/README.md) | Previsualiza e importa snapshots CSV del catálogo. |

La ingesta RAG es una operación auxiliar y reutilizable, no una opción de menú:
consulta la [guía de ingesta](src/application/use-cases/ingest-rag/README.md).

## 🔗 Documentación

- [README de casos de uso](src/application/use-cases/README.md)
- [Items CLI](src/presentation/cli/items/README.md)
- [Errores y mensajes seguros](src/shared/errors/README.md)
- [Instrucciones para agentes](AGENTS.md)
