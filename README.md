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

La configuración RAG se valida al seleccionar las opciones 8 u 11 o ejecutar
`npm run ingest`; no bloquea los demás casos. El corpus solo incluye Markdown de
nivel superior en `data/rag/sample_docs/`. Una ingesta vacía o fallida conserva el
índice anterior.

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
