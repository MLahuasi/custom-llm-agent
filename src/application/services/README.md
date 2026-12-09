# Servicios de aplicación

Esta carpeta contiene políticas neutrales que pueden ser reutilizadas por los
casos de uso y por los adaptadores sin depender de SDKs de proveedores.

La protección básica de prompts está agrupada en
[`security/README.md`](security/README.md). Los casos de uso que procesen
entradas de usuario deben recibir Guardrails por inyección de dependencias antes
de ejecutar el flujo LLM.

## Ejecución LLM

`llm-execution/` centraliza las reglas comunes de los clientes LLM:

- valida límites positivos de iteraciones y llamadas a tools;
- ejecuta llamadas independientes en paralelo y conserva el orden original;
- rechaza tools desconocidas, argumentos inválidos y llamadas duplicadas;
- convierte errores de ejecución en resultados seguros para el modelo;
- serializa resultados sin filtrar excepciones internas;
- acumula requests físicos y tokens de una ejecución lógica.

Los clientes de Anthropic, Gemini, Groq, Ollama y OpenAI reutilizan esta política.
Los SDKs permanecen aislados en `src/infrastructure/adapters/llm/`.

## Selección de modelos

`LlmSelectorService` consulta el `LlmCatalogReader`, conserva únicamente modelos
activos de tipo `chat` y filtra los proveedores cuya configuración no está
disponible. Devuelve selecciones ordenadas por proveedor y modelo sin importar
ningún SDK. Las credenciales se comprueban mediante `optionalEnv` y nunca se
incluyen en resultados o errores.

El servicio no crea clientes. Un futuro caso de uso compone ambas piezas mediante
inyección: obtiene una selección con `LlmSelectorService` y solicita cada cliente
por separado a `LlmClientFactory`.
