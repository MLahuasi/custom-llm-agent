# 🧭 Código fuente

## 🎯 Objetivo

Usa esta guía para ubicar las capas y los puntos de entrada del código de la
aplicación.

## 📝 Descripción

`src/` contiene el arranque de la aplicación y sus capas de dominio, aplicación,
infraestructura, presentación y utilidades compartidas. También agrupa los
scripts operativos.

## 🏗️ Arquitectura

```mermaid
flowchart TD
    Main["main.ts<br/>composición y arranque"]
    Presentation["presentation/<br/>CLI"]
    Application["application/<br/>casos de uso, puertos y servicios"]
    Domain["domain/<br/>modelo de dominio"]
    Infrastructure["infrastructure/<br/>adaptadores"]
    Shared["shared/<br/>configuración, errores y utilidades"]
    Scripts["scripts/<br/>operaciones CLI"]

    Main --> Presentation
    Presentation --> Application
    Application --> Domain
    Infrastructure --> Application
    Main --> Infrastructure
    Shared -. "preocupaciones transversales" .-> Application
    Main --> Scripts
```

## ⚙️ Decisiones técnicas

- Mantener las reglas de negocio en aplicación o dominio, no en la presentación.
- Implementar los puertos de aplicación en infraestructura.
- Mantener los SDK de proveedores y las tecnologías de persistencia dentro de
  infraestructura.
- Usar `src/main.ts` para la composición del menú y `src/scripts/` para los
  comandos operativos.

## 📚 Secciones

- [Aplicación: casos de uso, puertos y servicios](application/README.md)
- [Dominio](domain/README.md)
- [Infraestructura: adaptadores](infrastructure/README.md)
- [Presentación: CLI](presentation/README.md)
- [Scripts operativos](scripts/README.md)
- [Shared: configuración y componentes transversales](shared/README.md)

## 🧭 Navegación

- [← README principal](../README.md)
- Siguiente: [Aplicación](application/README.md)
