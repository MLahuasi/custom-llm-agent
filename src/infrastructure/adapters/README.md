# Adaptadores de infraestructura

Esta carpeta contiene implementaciones de puertos para sistemas externos.

## Módulos

- [`llm/README.md`](llm/README.md): adaptadores de Anthropic, Gemini, Groq,
  Ollama y OpenAI.
- [`persistence/README.md`](persistence/README.md): adaptadores de SQLite y
  almacenamiento vectorial previsto.
- [`tools/filesystem/`](tools/filesystem/): acciones de custom tools de archivos,
  acotadas por una raíz y límites inyectados.

Cada módulo mantiene aislados los tipos del SDK o de la tecnología externa y
expone únicamente los contratos definidos por la aplicación.
