# 📄 Lector fijo para Read File

## 🎯 Objetivo

Usa este módulo para proporcionar al caso Read File el archivo de código
predefinido sin permitir rutas arbitrarias.

## 📝 Descripción

`FixedSourceFileReader` implementa `SourceFileReader` y entrega el contenido de
`data/code-review/rest-api.service.cs`. Resuelve el recurso relativo al módulo y
normaliza errores sin exponer rutas absolutas.

## 🏗️ Arquitectura

```mermaid
flowchart LR
    UseCase["ReadFileUseCase"] --> Port["SourceFileReader"]
    Reader["FixedSourceFileReader"] --> Port
    Reader --> Asset["Archivo C# fijo"]
```

## ⚙️ Decisiones técnicas

- No aceptar una ruta arbitraria desde la CLI o el modelo.
- Mantener la numeración de líneas en presentación, no en el contenido enviado al
  proveedor.
- Conservar la resolución estable para desarrollo y ejecución compilada.

## 🧭 Navegación

- [← Adaptadores](../../README.md)
- [↑ README principal](../../../../../README.md)
- Siguiente: [Tools filesystem](../../tools/actions/filesystem/README.md)
