# SPEC 24 — Centralización de variables de entorno

> **Estado:** Aprobado
> **Depende de:** SPEC 01, SPEC 07, SPEC 10, SPEC 11, SPEC 12, SPEC 19 y SPEC 23
> **Fecha:** 2026-12-17
> **Objetivo:** Centralizar la lectura, carga y validación de las variables de entorno de producción en `src/shared/config/environment.ts`, agrupándolas por responsabilidad sin alterar su comportamiento vigente.

## Alcance

**Incluye:**

- Crear `src/shared/config/environment.ts` como único componente autorizado para leer variables de entorno en código de producción.
- Exponer una API tipada `envs` organizada en los grupos `app`, `providers`, `llm.execution`, `llm.usage`, `guardrails`, `database.catalog`, `database.rag` y `rag`.
- Implementar propiedades diferidas que lean y validen la configuración al acceder, sin leer variables al importar el módulo ni mantener caché permanente.
- Agrupar las variables existentes por responsabilidad, incluyendo las credenciales y ajustes de Anthropic, Gemini, OpenAI, Groq y Ollama.
- Centralizar defaults, conversiones y validaciones existentes, conservando los códigos de error y sin exponer secretos ni valores inválidos.
- Mantener la validación de credenciales en el momento de uso de cada proveedor y la validación de configuración RAG únicamente al ejecutar funcionalidades RAG.
- Cargar `.env` explícitamente e idempotentemente desde cada entrada de la aplicación, resolviendo su ubicación desde la raíz estable del proyecto y preservando la prioridad de las variables ya definidas en el proceso.
- Incorporar `env-var` como dependencia para la lectura y validación centralizadas, conservando los formatos numéricos que la aplicación acepta actualmente.
- Migrar `src/main.ts`, los scripts de importación e ingesta, los adaptadores, servicios y manejador de errores para consumir `envs`.
- Retirar `src/shared/utils/environment.ts` y las APIs genéricas de lectura `optionalEnv` y `requiredEnv` cuando los consumidores hayan migrado.
- Conservar fuera del nuevo módulo únicamente contratos y constantes de configuración que tengan una responsabilidad independiente de leer el entorno.
- Actualizar los barrels explícitos, pruebas arquitectónicas y documentación afectada.

**Fuera de alcance (para specs futuras):**

- Añadir variables de entorno, cambiar sus nombres o modificar sus valores por defecto.
- Cambiar políticas de credenciales, límites, rutas de bases de datos, configuración RAG u otros comportamientos funcionales existentes.
- Añadir grupos para funcionalidades que esta aplicación no tiene, como CORS.
- Gestionar `CONTEXT7_API_KEY` para OpenCode, cuya configuración externa queda fuera del entorno de ejecución de la aplicación.
- Prohibir que las pruebas preparen y restauren variables del entorno para configurar sus escenarios.

## Modelo de datos y organización

No se introducen estructuras persistentes ni variables de entorno nuevas. El nuevo módulo expone una vista tipada de la configuración existente:

```ts
envs.app;
envs.providers.anthropic;
envs.providers.gemini;
envs.providers.openai;
envs.providers.groq;
envs.providers.ollama;
envs.llm.execution;
envs.llm.usage;
envs.guardrails;
envs.database.catalog;
envs.database.rag;
envs.rag;
```

Las propiedades se resuelven al consultarse. La carga de `.env` es una operación explícita de inicialización y no un efecto secundario de importar el módulo. Las configuraciones específicas de proveedores y RAG mantienen su validación diferida.

## Plan de implementación

1. Crear `src/shared/config/environment.ts` con la carga explícita e idempotente de `.env`, resolución de ruta desde la raíz del proyecto y API tipada de propiedades diferidas; añadir su barrel y actualizar los barrels públicos de `src/shared/`.
2. Incorporar `env-var` como dependencia y encapsular en el nuevo módulo las lecturas, defaults, conversiones y errores existentes, con pruebas unitarias que verifiquen precedencia, valores ausentes, valores inválidos y formatos numéricos aceptados.
3. Migrar la composición de `src/main.ts` y los scripts `src/scripts/llm-catalog/import.ts` y `src/scripts/rag/ingest.cli.ts` a la carga y configuración centralizadas; verificar que cada entrada encuentre `.env` desde la raíz estable.
4. Migrar los lectores de LLM, Guardrails, uso LLM y RAG, además de la selección, la fábrica y los accesos de diagnóstico, para que consuman el grupo correspondiente de `envs`; retirar los lectores redundantes cuando no tengan otra responsabilidad.
5. Eliminar `src/shared/utils/environment.ts` y sus exports genéricos una vez migrados todos los consumidores; verificar por búsqueda y prueba arquitectónica que el resto del código de producción no acceda al entorno directamente ni use una API alternativa.
6. Actualizar `.env.template`, documentación y referencias de arquitectura necesarias para reflejar la centralización y los grupos; ejecutar build, typecheck y pruebas para verificar los flujos afectados.

## Criterios de aceptación

- [ ] Las variables de entorno de producción se leen únicamente mediante `src/shared/config/environment.ts`.
- [ ] Ningún módulo consumidor lee `process.env` ni utiliza otra API para acceder al entorno.
- [ ] La importación de `environment.ts` no carga `.env` ni valida variables; la inicialización de cada entrada realiza la carga explícita.
- [ ] La carga de `.env` se resuelve desde la raíz estable del proyecto y no reemplaza variables definidas en el entorno del proceso.
- [ ] La carga repetida desde una entrada no altera los valores ya resueltos.
- [ ] La API `envs` está organizada en los grupos acordados y sus propiedades leen la configuración de manera diferida, sin caché permanente.
- [ ] Las credenciales de cada proveedor se validan cuando se necesita ese proveedor, no durante el inicio general de la aplicación.
- [ ] La configuración RAG solo se valida al utilizar las funcionalidades RAG.
- [ ] Se conservan los nombres, defaults, códigos de error, límites y comportamiento observable de la configuración actual.
- [ ] Los formatos numéricos previamente aceptados continúan siendo aceptados; la integración de `env-var` no introduce restricciones adicionales.
- [ ] Los mensajes y errores no revelan valores de secretos ni contenido de variables.
- [ ] `src/shared/utils/environment.ts` y sus exports genéricos `optionalEnv` y `requiredEnv` no permanecen como rutas alternativas de lectura.
- [ ] Las pruebas pueden configurar y restaurar variables de entorno sin vulnerar la restricción aplicable a código de producción.
- [ ] Las entradas del menú, importación del catálogo e ingesta conservan su comportamiento con `.env` localizado desde la raíz del proyecto.
- [ ] Los barrels de `src/shared/` exportan explícitamente solo la superficie pública prevista.
- [ ] `npm run build`, `npm run typecheck` y `npm test` finalizan correctamente.

## Decisiones

- **Sí:** usar `src/shared/config/environment.ts` como único punto de lectura de entorno, con nombre correctamente escrito y agrupación por responsabilidad.
- **No:** conservar la ruta propuesta `src/shared/config/enviroment.ts`; se corrige la grafía a `environment.ts`.
- **Sí:** usar propiedades diferidas para preservar la validación por uso y evitar efectos secundarios al importar módulos.
- **No:** validar todas las variables al inicio; impediría usar funcionalidades independientes cuando falta configuración específica de otro caso.
- **Sí:** cargar `.env` explícitamente desde cada entrada, con ruta estable y precedencia de valores definidos en el proceso.
- **No:** cargar `.env` automáticamente al importar el módulo; acoplaría imports y pruebas a efectos secundarios.
- **Sí:** incorporar `env-var` y mantener los formatos numéricos existentes mediante reglas compatibles.
- **No:** adoptar conversiones enteras más estrictas que alteren el comportamiento aceptado actualmente.
- **Sí:** retirar los lectores genéricos después de migrar consumidores.
- **No:** dejar wrappers temporales de `optionalEnv` o `requiredEnv`, pues mantendrían una segunda API pública para leer configuración.
- **Sí:** permitir que las pruebas manipulen el entorno para preparar escenarios.
- **No:** incluir en esta centralización la configuración externa de OpenCode ni grupos de aplicación no existentes.

## Riesgos

| Riesgo                                                                                                         | Mitigación                                                                                                                |
| -------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Una carga basada en el directorio actual encuentra un `.env` distinto al ejecutar la app desde otra ubicación. | Resolver `.env` desde la raíz estable del proyecto y probar las entradas relevantes desde otro directorio de trabajo.     |
| La validación eager rompe el inicio cuando falta una credencial opcional para un flujo no utilizado.           | Usar propiedades diferidas y probar que las credenciales solo se requieren al invocar el proveedor correspondiente.       |
| Las conversiones de `env-var` rechazan valores que el código actual acepta.                                    | Cubrir los formatos actuales con pruebas y conservar explícitamente la semántica numérica vigente.                        |
| La migración deja accesos directos residuales en módulos de infraestructura o scripts.                         | Añadir una verificación arquitectónica que cubra todo `src/` de producción, además de pruebas específicas del componente. |

## Qué **no** incluye esta spec

- Variables de entorno nuevas, renombradas o con defaults modificados.
- Validación global eager de credenciales o configuración RAG.
- Grupos CORS u otras funcionalidades ajenas a la aplicación.
- Administración de la configuración del proceso de OpenCode.
- Prohibir que las pruebas configuren variables de entorno para sus escenarios.

---

Plan:

1. Crear el componente central, su barrel y actualizar los barrels de shared.
2. Incorporar env-var y pruebas para precedencia, valores ausentes/inválidos y formatos numéricos.
3. Migrar main.ts y las entradas de importación e ingesta.
4. Migrar lectores y consumidores al grupo correspondiente de envs.
5. Retirar APIs antiguas y verificar que no haya accesos alternativos al entorno.
6. Actualizar documentación y ejecutar build, typecheck y pruebas.
