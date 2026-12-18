# Dev Assistant

`11. Dev Assistant` agrupa cuatro escenarios de una sola tarea: exploración de
código, búsqueda documental, investigación multi-tool y registro de issues. Cada
escenario selecciona su propio modelo de chat, valida la pregunta con Guardrails,
crea una conversación nueva y transmite la respuesta en streaming. No comparte
historial entre escenarios.

## Entrada y sesión RAG

Al entrar, la CLI valida la configuración RAG y las credenciales OpenAI, y solicita
un modelo de embeddings desde el selector compartido. El índice solo admite el
modelo configurado `text-embedding-3-small`; una selección incompatible se rechaza
de forma segura. Después se abre el mismo índice que utiliza `8. Agentic Loop with
RAG`, y se comparten `RagContextService`, `IngestRagUseCase`, corpus, configuración,
limiter y tracker.

```text
11. Dev Assistant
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
configuración y las credenciales RAG se validan al entrar a las opciones 8 u 11,
no durante el arranque del menú.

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

Cada escenario recibe las mismas seis tools:

- `list_files`, `find_file`, `read_file` y `search_file_content`: solo lectura,
  limitadas a la raíz absoluta `src/` de esta aplicación. Conservan los límites de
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

## Issues locales

Los issues confirmados se escriben en `data/dev-assistant/issues/` como archivos
Markdown `issue-NNN.md`. El modelo no controla la ruta. Los títulos, descripciones,
etiquetas y prioridades se validan; cada confirmación se serializa sobre el
readline compartido. La persistencia verifica la contención de directorios y crea
archivos de forma exclusiva, avanzando al siguiente número si hay una colisión.
Una cancelación no escribe archivos. Un issue guardado permanece aunque falle una
llamada LLM posterior.

## Presentación y ciclo de vida

La subinterfaz reutiliza selector, readline, salida, Guardrails, limiter, tracker y
helpers de presentación del CLI. El encabezado de la opción principal muestra el
nombre del caso de uso activo en morado. En TTY, los encabezados de escenario son
amarillos, los números del submenú verdes, `yo:` verde y `agente:` rojo; la salida
redirigida no incluye secuencias ANSI. Los chunks se muestran una vez y las
métricas por llamada solo después de completar el escenario.

La especificación funcional es
[`specs/26-caso-de-uso-dev-assistant.md`](../../../../specs/26-caso-de-uso-dev-assistant.md).
