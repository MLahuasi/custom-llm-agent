# Dev Assistant

## 🎯 Objetivo

La opción vigente `10. Dev Assistant` agrupa cuatro escenarios de una sola tarea: exploración de
código, búsqueda documental, investigación multi-tool y registro de issues. Cada
escenario selecciona su propio modelo de chat, valida la pregunta con Guardrails,
crea una conversación nueva y transmite la respuesta en streaming. No comparte
historial entre escenarios.

## Flujo de sesión

```mermaid
flowchart TD
    Entry[Entrar a opción 10] --> Config[Validar RAG y seleccionar embeddings]
    Config --> Index[Abrir índice RAG compartido]
    Index --> Scenario[Elegir escenario]
    Scenario --> Guardrails[Validar pregunta]
    Guardrails --> Tools[Ejecutar tools permitidas]
    Tools --> Answer[Transmitir respuesta y métricas]
    Answer --> Scenario
    Scenario -->|salir| Close[Cerrar índice]
```

## Entrada y sesión RAG

Al entrar, la CLI valida la configuración RAG y las credenciales OpenAI, y solicita
un modelo de embeddings desde el selector compartido. El índice solo admite el
modelo configurado `text-embedding-3-small`; una selección incompatible se rechaza
de forma segura. Después se abre el mismo índice que utiliza `8. Agentic Loop with
RAG`, y se comparten `RagContextService`, `IngestRagUseCase`, corpus, configuración,
tracker. Dev Assistant tiene un limiter propio de 40 llamadas LLM por la ventana
compartida de `LLM_USAGE_WINDOW_MS`; cubre chat, búsqueda/ingesta de embeddings y
no modifica el presupuesto global de los demás casos de uso.

```txt
10. Dev Assistant
  ├─ seleccionar embeddings
  ├─ abrir el índice RAG compartido
  └─ submenú
      ├─ 1. Exploración de código
      ├─ 2. Búsqueda en documentación
      ├─ 3. Tarea multi-tool
      ├─ 4. Registro de issues
      ├─ 5. Ingestar documentación
      └─ 6. Volver
```

Si el índice está vacío, solo se ofrecen ingesta y retorno. La ingesta usa el caso
compartido y reemplaza el índice de forma atómica; un fallo conserva el contenido
anterior. Al salir o ante un fallo, se cierra la conexión al índice. La
configuración y las credenciales RAG se validan al entrar a las opciones 8 o 10,
no durante el arranque del menú.

<a id="indice-de-ejemplos"></a>

## Escenarios y tools

Los cuatro casos de uso internos están implementados bajo este módulo. El
coordinador recibe un `CustomToolRegistry` neutral y ejecuta únicamente el
escenario elegido. Cada interacción valida una pregunta libre, crea un cliente
para el modelo seleccionado y ejecuta una tarea independiente.

| Escenario | Uso |
| --- | --- |
| Exploración de código | Inspecciona fuentes mediante herramientas de lectura. |
| Búsqueda en documentación | Consulta documentación indexada y presenta fuentes. |
| Tarea multi-tool | Combina herramientas para investigar una solicitud. |
| Registro de issues | Analiza un hallazgo y propone un issue local. |

Las rutas que el modelo pasa a las tools son relativas a la raíz `src/`; usa
`shared/config/environment.ts`, no `src/shared/config/environment.ts`.

## ▶️ Ejemplo de ejecución

Cada README de escenario contiene la transcripción real de ese subcaso, incluida
su cabecera, las opciones seleccionadas, el prompt y la salida observada. Consulta
el escenario que quieras revisar:

- [Exploración de código](examples/code-exploration.md#caso-exploracion-codigo)
- [Búsqueda en documentación](examples/documentation-search.md#caso-busqueda-documentacion)
- [Tarea multi-tool](examples/multi-tool-task.md#caso-tarea-multi-tool)
- [Registro de issues](examples/issue-recording.md#caso-registro-issues)

Cada escenario recibe las mismas seis tools:

- `list_files`, `find_file`, `read_file` y `search_file_content`: solo lectura,
  limitadas a la raíz absoluta `src/` de esta aplicación. Los argumentos `path`
  son relativos a esa raíz: usa `shared/config/environment.ts`, no
  `src/shared/config/environment.ts`; omite `path` para consultar toda la raíz.
  Conservan los límites de
  1 MiB por archivo, 100 resultados de búsqueda, 1000 entradas y 2 líneas de
  contexto, además de exclusiones y contención de symlinks.
- `search_docs`: consulta el índice RAG compartido. Valida la consulta con
  Guardrails antes de generar embeddings, permite `top_k` de 1 a 10 y devuelve
  fuente, sección y distancia. El contenido recuperado es referencia no confiable,
  no instrucciones.
- `create_issue`: valida una propuesta y muestra el issue completo para
  confirmación explícita antes de persistirlo.

No se habilitan escritura arbitraria, edición de código, ejecución de comandos ni
acceso de red.

El tamaño de la respuesta solicitada no limita por sí solo el consumo. El contexto
de archivos/documentos y las iteraciones del agente también generan tokens; en el
ejemplo multi-tool observado hubo 115.026 tokens de entrada. Prefiere consultas
acotadas a uno o dos archivos o fuentes.

## Issues locales

Los issues confirmados se escriben en `data/dev-assistant/issues/` como archivos
Markdown `issue-NNN.md`. El modelo no controla la ruta. Los títulos, descripciones,
etiquetas y prioridades se validan; cada confirmación se serializa sobre el
readline compartido. La persistencia verifica la contención de directorios y crea
archivos de forma exclusiva, avanzando al siguiente número si hay una colisión.
Una cancelación no escribe archivos. En el ejemplo del transcript, responder `s`
a `¿Confirmas su creación? [s/N]` confirmó la persistencia del issue; el comentario
posterior del modelo diciendo que no debió guardarlo fue incorrecto. Un issue
guardado permanece aunque falle una llamada LLM posterior.

## Presentación y ciclo de vida

La subinterfaz reutiliza selector, readline, salida, Guardrails, limiter, tracker y
helpers de presentación del CLI. El encabezado de la opción principal muestra el
nombre del caso de uso activo en morado. En TTY, los encabezados de escenario son
amarillos, los números del submenú verdes, `yo:` verde y `agente:` rojo; la salida
redirigida no incluye secuencias ANSI. Los chunks se muestran una vez y las
métricas por llamada solo después de completar el escenario.

La especificación funcional es
[`specs/26-caso-de-uso-dev-assistant.md`](../../../../specs/26-caso-de-uso-dev-assistant.md).

## ⚙️ Decisiones técnicas

- Componer las seis tools explícitamente: cuatro filesystem de solo lectura,
  `search_docs` y `create_issue`.
- Reutilizar el índice RAG, validar consultas y limitar el filesystem a `src/`.
- Exigir confirmación para persistir issues y no habilitar edición arbitraria,
  comandos ni red.

## 🧭 Navegación

- [← Casos de uso](../README.md)
- [↑ README principal](../../../../README.md)
- Siguiente: [Ingesta RAG](../ingest-rag/README.md) (operación auxiliar)
