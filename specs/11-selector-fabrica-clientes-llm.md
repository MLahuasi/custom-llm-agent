# SPEC 11 — Selector y fábrica de clientes LLM

> **Estado:** Implementado
> **Depende de:** SPEC 10
> **Fecha:** 2026-12-08
> **Objetivo:** Crear un componente reutilizable que seleccione un proveedor y modelo activos y devuelva una nueva instancia del cliente LLM neutral correspondiente.

## Alcance

**Incluye:**

- Puerto `LlmClientFactory` bajo `src/application/ports/llm/client-factory.ts`.
- Servicio `LlmSelectorService` bajo `src/application/services/llm-selection/`.
- Fábrica concreta bajo `src/infrastructure/adapters/llm/llm-client.factory.ts`.
- Adaptador de selección CLI bajo `src/presentation/cli/llm-selector.ts`.
- Consulta del catálogo de SPEC 10 para mostrar únicamente proveedores habilitados y modelos activos.
- Habilitación por credencial configurada; Ollama se habilita por URL y acepta `OLLAMA_API_KEY` opcional.
- Orden alfabético determinista de proveedores y orden ascendente por precio de entrada para los modelos.
- Presentación de precios de entrada y salida por millón de tokens; valores desconocidos como `N/D`.
- Creación de una nueva instancia por cada llamada, sin caché oculto.
- Retorno únicamente de `LlmClient` desde el componente reutilizable.
- Validación de proveedor, modelo, tipo `chat` y estado activo antes de crear el cliente.
- Construcción de Anthropic, OpenAI, Gemini, Groq y Ollama con sus SDKs aislados en infraestructura.
- Uso de `EMBEDDING_MODEL_NOT_CONFIGURED` si se solicita embeddings sobre un cliente OpenAI creado sin modelo de embeddings.
- Cancelación del selector CLI mediante `null`, sin error ni creación de cliente.
- Exportación del selector para que futuros casos de uso reciban un cliente ya creado.
- Pruebas sin red, credenciales reales ni conectividad con proveedores.
- Actualización de barrels, documentación, `AGENTS.md` y `ARCHITECTURE.md`.

**Fuera de alcance (para specs futuras):**

- Integración del selector en los diez placeholders de SPEC 09.
- Implementación de casos de uso funcionales.
- Creación de varios clientes en una sola operación `create`.
- Caché o singleton de clientes.
- Comprobaciones de salud o conectividad durante la selección.
- Selección de modelos de audio, imagen o tipos distintos de `chat` y `embedding`.
- Nuevos proveedores.
- Refactorización de los adaptadores existentes fuera de lo necesario para crear clientes.

## Modelo de datos

### Selección

```ts
interface LlmSelection {
  provider: string;
  model: string;
}
```

El selector consultará el catálogo activo de tipo `chat`, mantendrá los proveedores
en orden alfabético y ordenará los modelos de cada proveedor por precio de entrada
ascendente. Los precios de salida se usarán como desempate y luego se aplicará el
nombre del modelo. Los precios `null` se colocarán al final.

La CLI mostrará cada modelo con sus precios de entrada y salida por millón de tokens;
un precio ausente se representará como `N/D`.

### Puerto de fábrica

```ts
interface LlmClientFactory {
  create(selection: LlmSelection): LlmClient;
}
```

La fábrica no devolverá SDKs, metadatos de proveedor ni tipos específicos de infraestructura. El resultado será únicamente el contrato `LlmClient` de `src/application/ports/llm/`.

### Reglas de habilitación

- Anthropic requiere `ANTHROPIC_API_KEY` no vacía.
- OpenAI requiere `OPENAI_API_KEY` no vacía.
- Gemini requiere `GEMINI_API_KEY` no vacía.
- Groq requiere `GROQ_API_KEY` no vacía.
- Ollama requiere `OLLAMA_BASE_URL` no vacía y puede usar `OLLAMA_API_KEY` como Bearer opcional.
- La ausencia de la credencial impide que el proveedor aparezca en el selector.
- La ausencia del modelo en el catálogo o su estado inactivo impide su creación.

## Plan de implementación

1. Crear el contrato `LlmClientFactory`, el contrato de selección y sus exports explícitos.
2. Crear `LlmSelectorService` para consultar el catálogo, filtrar credenciales configuradas y ordenar opciones sin importar SDKs.
3. Definir errores seguros y estables para proveedor no habilitado, modelo no disponible, tipo inválido y configuración incompleta.
4. Crear `LlmClientFactory` concreta en infraestructura, leyendo credenciales mediante `environment.ts` inmediatamente antes de construir cada cliente.
5. Implementar la creación de Anthropic, OpenAI, Gemini, Groq y Ollama reutilizando los adaptadores actuales y el modelo seleccionado.
6. Hacer opcional el modelo de embeddings de OpenAI; un cliente de chat creado sin ese valor debe rechazar explícitamente una operación de embeddings con `EMBEDDING_MODEL_NOT_CONFIGURED`.
7. Añadir soporte para `OLLAMA_API_KEY` opcional como cabecera Bearer sin exponer su valor en errores o logs.
8. Crear `src/presentation/cli/llm-selector.ts` con proveedores alfabéticos, modelos ordenados por precio de entrada, precios visibles, cancelación con `null` y entrada/salida inyectables.
9. Mantener el selector exportado pero sin conectarlo a los diez placeholders de SPEC 09; los futuros casos de uso recibirán el `LlmClient` ya seleccionado.
10. Añadir pruebas para filtrado por credenciales, orden, modelos inactivos, creación de cada proveedor, instancias nuevas, cancelación y errores seguros.
11. Actualizar barrels y documentación de composición, límites y ciclo de vida.
12. Ejecutar `npm run typecheck`, `npm test` y `npm run build`.

## Criterios de aceptación

- [x] Existe el puerto `LlmClientFactory` en la capa de aplicación.
- [x] Existe `LlmSelectorService` sin dependencias directas de SDKs.
- [x] La fábrica concreta está en infraestructura y exporta únicamente el contrato neutral hacia aplicación.
- [x] Un proveedor sin credencial configurada no aparece entre las opciones seleccionables.
- [x] Ollama aparece cuando tiene URL configurada, aunque no tenga API key.
- [x] Ollama utiliza `OLLAMA_API_KEY` como Bearer cuando la variable existe.
- [x] Solo aparecen modelos activos de tipo `chat` del catálogo.
- [x] Los proveedores se muestran en orden alfabético.
- [x] Los modelos de cada proveedor se muestran por precio de entrada ascendente.
- [x] Los precios de salida se muestran junto con los precios de entrada.
- [x] Los precios desconocidos se muestran como `N/D` y quedan al final.
- [x] Seleccionar un proveedor y modelo válido devuelve un `LlmClient` funcionalmente configurado.
- [x] Anthropic, OpenAI, Gemini, Groq y Ollama se pueden crear sin que sus tipos SDK crucen la capa de aplicación.
- [x] Cada llamada para la misma selección crea una nueva instancia.
- [x] La selección no realiza peticiones de salud ni comprueba conectividad.
- [x] Un proveedor no habilitado produce un error seguro y verificable.
- [x] Un modelo ausente o inactivo produce un error seguro y verificable.
- [x] Cancelar el flujo CLI devuelve `null` y permite regresar al menú sin error.
- [x] El selector CLI usa dependencias de entrada y salida inyectables en las pruebas.
- [x] Un OpenAI creado sin modelo de embeddings puede usarse para chat y rechaza embeddings con `EMBEDDING_MODEL_NOT_CONFIGURED`.
- [x] El selector no se conecta a los diez placeholders de SPEC 09.
- [x] Las pruebas no requieren credenciales reales, red ni proveedores ejecutándose.
- [x] `npm run typecheck`, `npm test` y `npm run build` finalizan correctamente.
- [x] La documentación explica cómo un futuro caso de uso recibe uno o varios clientes mediante llamadas individuales.

## Decisiones tomadas y descartadas

- **Sí:** separar servicio de selección, fábrica de infraestructura y adaptador CLI.
- **Sí:** devolver únicamente `LlmClient` desde la fábrica.
- **Sí:** crear un cliente nuevo por llamada, sin caché implícito.
- **Sí:** permitir que un caso de uso solicite clientes uno por uno según sus necesidades.
- **Sí:** validar catálogo y credenciales antes de crear SDKs.
- **Sí:** ordenar proveedores alfabéticamente para producir una interfaz determinista.
- **Sí:** ordenar modelos por precio de entrada ascendente, usando salida y nombre como desempates.
- **Sí:** mostrar precios de entrada y salida para que el usuario pueda comparar el costo antes de elegir.
- **Sí:** colocar precios desconocidos al final y mostrarlos como `N/D`.
- **Sí:** usar `OLLAMA_API_KEY` de forma opcional para hosts Ollama autenticados.
- **Sí:** no comprobar conectividad durante la selección; la llamada real gestiona los errores de red.
- **Sí:** mantener el selector desacoplado de los placeholders de SPEC 09.
- **No:** mezclar preguntas CLI, reglas de selección y construcción de SDKs en una sola clase.
- **No:** devolver tipos específicos de Anthropic, OpenAI, Gemini, Groq u Ollama a aplicación.
- **No:** crear todos los clientes al iniciar la aplicación.
- **No:** reutilizar instancias mediante un singleton o caché.
- **No:** seleccionar modelos de embeddings dentro del flujo de selección de chat.
- **No:** implementar todavía los casos de uso funcionales.

## Riesgos

| Riesgo                                                             | Mitigación                                                                                                                      |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------- |
| El catálogo contiene un modelo que el proveedor ya no acepta       | Validar disponibilidad en el catálogo y dejar el error de la llamada real para el adaptador; no hacer red durante la selección. |
| Se expone una credencial al construir un error                     | Usar nombres de variables y códigos estables, nunca valores de entorno.                                                         |
| Un cliente OpenAI necesita configuración adicional para embeddings | Separar la configuración opcional y producir `EMBEDDING_MODEL_NOT_CONFIGURED`.                                                  |
| El selector se acopla al menú provisional                          | Exportarlo como componente independiente y probarlo sin invocarlo desde las diez opciones.                                      |
| La creación repetida consume recursos                              | Documentar el ciclo de vida y no ocultar caché; el caso de uso decide cuándo conservar o descartar cada cliente.                |

## Lo que **no** está incluido en este spec

- Conectar el selector a casos de uso inexistentes.
- Modificar el comportamiento funcional de las diez opciones provisionales.
- Crear clientes en lote.
- Comprobar conectividad durante la selección.
- Agregar proveedores o tipos de modelo nuevos.

---
