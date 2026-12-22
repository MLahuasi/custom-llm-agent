# 🔁 Política de ejecución LLM

## 🎯 Objetivo

Usa esta política para aplicar reglas compartidas a los bucles de ejecución LLM y
tools.

## 📝 Descripción

El módulo valida límites, procesa llamadas de tools y agrega uso sin depender de
un SDK concreto. Los adaptadores de proveedor consumen estas funciones.

## 🏗️ Arquitectura

```mermaid
flowchart LR
    Adapter["Adaptador LLM"] --> Policy["Política neutral"]
    Policy --> Registry["Executor de tools"]
    Policy --> Usage["Métricas normalizadas"]
```

## ⚙️ Decisiones técnicas

- Usar `envs.llm.execution` para los límites compartidos.
- Conservar el orden de resultados y evitar llamadas duplicadas.
- Serializa resultados seguros sin exponer excepciones internas.
- No duplicar políticas multi-call en proveedores individuales.

## 🧭 Navegación

- [← Servicios LLM](../README.md)
- [↑ README principal](../../../../../README.md)
- Siguiente: [Selección LLM](../selection/README.md)
