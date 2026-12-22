# 🧰 Tools disponibles para LLMs

## 🎯 Objetivo

Consulta esta guía para entender cómo se componen las tools de infraestructura
que cada caso de uso expone explícitamente al modelo.

## 🏗️ Arquitectura

```mermaid
sequenceDiagram
    participant UC as Caso de uso
    participant Client as Cliente LLM
    participant Model as Modelo
    participant Policy as Política neutral
    participant Registry as Registro y binding
    participant Action as Acción
    UC->>Client: prompt + definitions + executor
    Client->>Model: request con tools del proveedor
    Model-->>Client: texto o tool call
    loop Mientras el modelo solicite tools y se permitan iteraciones
        Client->>Policy: tool calls neutrales
        Policy->>Policy: comprobar definición, límite y duplicados
        Policy->>Registry: despachar llamadas válidas
        Registry->>Registry: validar argumentos no confiables
        Registry->>Action: ejecutar acción tipada
        Action-->>Registry: resultado tipado o fallo seguro
        Registry-->>Policy: resultado serializado
        Policy-->>Client: resultados en orden original
        Client->>Model: continuar con resultados
        Model-->>Client: respuesta final o nuevas tool calls
    end
    Client-->>UC: respuesta neutral y chunks emitidos
```

Si la respuesta no solicita tools, el cliente termina el ciclo. Si hay argumentos
inválidos, duplicados, errores o se alcanza un límite, la política produce un
resultado seguro o un error normalizado; los detalles internos no se envían al
modelo. El cliente consume el limiter antes de cada llamada física y registra el
uso agregado al finalizar.

Esta carpeta organiza explícitamente las capacidades que se pueden registrar
ante un modelo:

- `actions/` contiene las acciones de infraestructura; actualmente, las cuatro
  acciones read-only de `actions/filesystem/`.
- `definitions/` contiene los esquemas LLM y bindings de filesystem que validan
  argumentos e inyectan acciones tipadas.
- `executor/` contiene los compositores hermanos de los catálogos: el registro de
  filesystem (cuatro tools) y el registro de Dev Assistant (seis tools).

El executor neutral, `ToolBinding` y el registro genérico pertenecen a aplicación
en `src/application/services/tools/executor/`. Las capacidades internas que no
son tools LLM, como la contención de rutas, viven en
`src/infrastructure/adapters/filesystem/`; no se registran automáticamente.

Consulta [`actions/filesystem/README.md`](actions/filesystem/README.md) para
detalles de seguridad y límites de filesystem. No se incluyen tools de escritura,
comandos, red o bases de datos.

Los resultados de error serializables usan códigos centrales de
`custom-tool-errors.ts`; no incluyen stacks, mensajes de excepción, rutas
absolutas ni detalles internos. Consulta
[`src/shared/errors/README.md`](../../../shared/errors/README.md).

## ⚙️ Decisiones técnicas

- Componer los catálogos explícitamente para cada consumidor.
- Mantener el executor genérico en aplicación y las acciones que acceden al disco
  en infraestructura.
- No exponer capacidades internas como tools sin registrarlas de forma explícita.

## 📚 Guías de módulos

- [Acciones](actions/README.md)
- [Definiciones](definitions/README.md)
- [Composición de catálogos](executor/README.md)

## 🧭 Navegación

- [← Adaptadores](../README.md)
- [↑ README principal](../../../../README.md)
- Siguiente: [Acciones filesystem](actions/filesystem/README.md)
