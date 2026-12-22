# 📄 Puertos de Read File

## 🎯 Objetivo

Consulta los contratos que permiten analizar un archivo fijo y transmitir la
respuesta sin acoplar aplicación a disco o CLI.

## 📝 Descripción

`SourceFileReader` describe la lectura neutral; `ReadFileInteractionPort`
selecciona el modelo, presenta el archivo y recibe chunks.

## 🏗️ Arquitectura

```mermaid
flowchart LR
    UseCase["ReadFileUseCase"] --> Reader["SourceFileReader"]
    Adapter["Lector fijo"] --> Reader
    UseCase --> Interaction["Puerto de interacción"]
    CLI["CLI"] --> Interaction
```

## ⚙️ Decisiones técnicas

- Mantener fijo el recurso; no aceptar rutas proporcionadas por el usuario.
- Validar el prompt íntegro antes de crear el cliente.
- Numerar líneas solo para presentación.

## 🧭 Navegación

- [← Puertos](../README.md)
- [↑ README principal](../../../../README.md)
- Siguiente: [Simple Call](../simple-call/README.md)
