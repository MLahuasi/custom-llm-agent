# SPEC 29 — Actualización de la documentación de la aplicación

> **Estado:** Implementado
> **Depende de:** SPEC 27 y SPEC 28
> **Fecha:** 2026-12-22
> **Objetivo:** Organizar y actualizar la documentación de la aplicación mediante READMEs coherentes, navegables y alineados con las responsabilidades y el comportamiento actual del código.

## Alcance

**Incluye:**

- Reorganizar el `README.md` principal como punto de entrada.
- Actualizar los READMEs existentes dentro de `src/`.
- Crear READMEs de entrada para capas y módulos que carezcan de ellos.
- Documentar módulos con lógica o contratos públicos: puertos, servicios, adaptadores, casos de uso, items CLI, utilidades y scripts.
- Explicar las carpetas auxiliares desde el README del módulo correspondiente.
- Conservar y actualizar los documentos de ejemplos bajo `src/`, respetando las transcripciones literales.
- Simplificar `ARCHITECTURE.md` mediante referencias a documentación local.
- Actualizar `AGENTS.md` para mantener sus instrucciones coherentes y su referencia a `ARCHITECTURE.md`.

**Fuera de alcance:**

- Modificar código, pruebas, dependencias, configuración o comportamiento.
- Documentar carpetas de prompts mediante nuevos READMEs.
- Reescribir specs históricas, skills o documentación de herramientas.
- Modificar `data/`, incluidos corpus RAG e issues.
- Generar respuestas LLM o ejecutar operaciones con costos para obtener ejemplos.
- Añadir infraestructura permanente de validación documental.

## Modelo de datos

No se introducen estructuras de datos, contratos de aplicación ni persistencia.

## Estructura documental

### README principal

Organizar `README.md` con estas secciones:

1. Título.
2. Objetivo.
3. Descripción y estado funcional actual.
4. Instalación y comandos disponibles.
5. Configuración y variables de entorno.
6. Arquitectura resumida mediante un diagrama Mermaid simple.
7. Decisiones técnicas generales.
8. Casos de uso resumidos, enlazados a sus guías.

Incluir un índice que funcione como menú principal.

La configuración debe explicar cada variable documentada en `.env.template`: propósito, obligatoriedad, valor predeterminado cuando exista y momento de uso o validación. Diferenciar configuración de la aplicación y de herramientas externas, sin mostrar secretos.

### READMEs de arquitectura y módulos

Usar esta estructura común:

1. Título.
2. Objetivo.
3. Descripción y responsabilidades.
4. Arquitectura breve con Mermaid simple.
5. Decisiones técnicas.
6. Navegación.

Los READMEs de entrada deben explicar la función de sus subdirectorios y enlazar las guías existentes. Las carpetas auxiliares sin guía propia se explican desde su módulo.

Conservar los READMEs actuales, incluido `src/domain/README.md`, aunque el directorio no contenga lógica ejecutable.

### READMEs de casos de uso

Usar esta estructura:

1. Título.
2. Objetivo.
3. Descripción.
4. Flujo breve mediante Mermaid simple.
5. Ejemplo de ejecución.
6. Decisiones técnicas.
7. Navegación.

Documentar requisitos, estados relevantes, límites y fallos conforme al código actual. Distinguir funcionalidades implementadas de opciones provisionales.

Los READMEs de presentación CLI enlazan la guía del caso de uso para evitar duplicar su explicación funcional.

### Estilo y navegación

- Escribir los READMEs en español y con lenguaje técnico intermedio.
- Dirigirse al lector en segunda persona singular: «lee», «configura», «ejecuta».
- Separar claramente las secciones mediante encabezados y espaciado.
- Usar emojis como apoyo visual, especialmente en títulos.
- Mantener nombres de archivos, símbolos, comandos y variables exactos.
- Usar enlaces relativos.
- Incluir enlaces al menú principal del README raíz y al README padre.
- Enlazar el siguiente documento cuando exista según el índice local.
- Ordenar las guías funcionales según el menú CLI y situar los casos auxiliares al final.

### Ejemplos de ejecución

- Conservar literalmente las transcripciones reales.
- No corregir respuestas del modelo, métricas ni menús dentro de una captura.
- Etiquetar fuera del bloque las capturas históricas y explicar sus diferencias con la versión vigente.
- Indicar expresamente cuando no exista una captura actual disponible.
- No inventar resultados ni presentar ejemplos ilustrativos como ejecuciones reales.
- Mantener los ejemplos separados existentes y enlazarlos desde su guía.

### Documentos normativos

`ARCHITECTURE.md` permanece en inglés y conserva:

- Límites y dirección de dependencias.
- Reglas transversales.
- Protocolo de decisiones.
- Resumen de decisiones y enlaces a sus detalles locales.

Trasladar el detalle específico a los READMEs correspondientes sin perder restricciones, alternativas ni justificaciones vigentes.

`AGENTS.md` permanece en inglés y conserva su formato operativo. Debe referenciar `ARCHITECTURE.md` y mantener las instrucciones vigentes sin contradicciones.

## Archivos afectados

- `README.md`.
- `ARCHITECTURE.md`.
- `AGENTS.md`.
- READMEs existentes dentro de `src/`.
- Nuevos `README.md` en las entradas de capas y módulos definidos por esta spec.
- Markdown de ejemplos existentes en:
  - `src/application/use-cases/dev-assistant/examples/`.
  - `src/application/use-cases/orchestrate-llms/examples/`.

Entre las entradas actualmente ausentes que deben cubrirse están `src/README.md`, `src/application/README.md`, `src/infrastructure/README.md`, `src/presentation/README.md` y `src/scripts/README.md`.

No se crean READMEs indiscriminadamente en cada carpeta ni dentro de `prompt/` o `prompts/`.

## Plan de implementación

1. Inventariar módulos, documentación y enlaces; contrastar afirmaciones con el código y `.env.template`, identificando información vigente, obsoleta y transcripciones históricas.
2. Crear o actualizar los READMEs de entrada y sus índices, manteniendo válidos los enlaces incorporados.
3. Homogeneizar las guías de capas, puertos, servicios, adaptadores, utilidades y scripts; conservar reglas y decisiones vigentes.
4. Actualizar las guías funcionales, items CLI y ejemplos, respetando el orden del menú y la integridad de las capturas.
5. Reorganizar el README raíz con instalación, configuración completa, arquitectura resumida y catálogo de casos de uso.
6. Simplificar `ARCHITECTURE.md` mediante enlaces a detalles locales y alinear `AGENTS.md`, preservando las instrucciones normativas.

Cada paso debe dejar la documentación navegable y la aplicación sin cambios funcionales.

## Criterios de aceptación

- [x] El README raíz contiene todas las secciones acordadas.
- [x] Las variables de `.env.template` están explicadas sin exponer secretos.
- [x] Las capas y módulos con responsabilidad propia tienen una guía accesible desde su README padre.
- [x] Las carpetas auxiliares quedan explicadas desde su módulo.
- [x] Los READMEs mantienen la estructura correspondiente a arquitectura o caso de uso.
- [x] Las guías están en español, usan trato de tú y contienen apoyo visual con emojis.
- [ ] Los diagramas Mermaid se renderizan y corresponden al código actual.
- [x] Los enlaces relativos y destinos de navegación existen.
- [x] Las guías funcionales respetan el orden del menú CLI y distinguen opciones provisionales.
- [x] Las transcripciones conservadas permanecen literales y las antiguas están identificadas como históricas.
- [x] La ausencia de capturas actuales queda declarada, sin resultados inventados.
- [x] La información vigente se conserva o se traslada con un enlace válido.
- [x] `ARCHITECTURE.md` mantiene reglas globales y delega detalles en guías locales.
- [x] `AGENTS.md` referencia `ARCHITECTURE.md` sin perder instrucciones vigentes.
- [x] No se modifican archivos fuera del alcance ni carpetas de prompts.

## Decisiones

- **Sí:** una sola spec documental con ejecución por bloques; no cambia funcionalidades.
- **Sí:** READMEs por capas y módulos con responsabilidad propia; evita documentación mínima repetitiva.
- **No:** un README por cada carpeta auxiliar.
- **Sí:** documentación española orientada al lector; documentos normativos en inglés.
- **Sí:** navegación jerárquica con acceso al inicio y recorrido local.
- **Sí:** preservar capturas históricas sin alterarlas y explicar su antigüedad.
- **No:** ejecutar proveedores o inventar respuestas para completar ejemplos.
- **Sí:** arquitectura central ligera y detalles cerca del módulo.
- **No:** eliminar restricciones técnicas al reducir duplicaciones.

## Riesgos

| Riesgo                                                   | Mitigación                                                              |
| -------------------------------------------------------- | ----------------------------------------------------------------------- |
| Perder reglas al resumir documentos.                     | Comprobar cada traslado y conservar enlaces al destino.                 |
| Presentar capturas antiguas como comportamiento vigente. | Etiquetarlas y separar la explicación actual del bloque literal.        |
| Duplicar contenido y generar contradicciones futuras.    | Mantener el detalle en la guía responsable y enlazar desde los índices. |
| Cambiar accidentalmente el corpus RAG.                   | Excluir todos los archivos de `data/`.                                  |

## Qué **no** incluye esta spec

- Código, cambios funcionales o nuevas dependencias.
- Ejecución de proveedores para capturar ejemplos.
- Cambios en prompts, corpus RAG, issues, skills o specs históricas.

---

Plan de implementación

1. Inventariar módulos, documentación y enlaces; contrastar afirmaciones con el código y .env.template, identificando información vigente, obsoleta y transcripciones históricas.
2. Crear o actualizar los READMEs de entrada y sus índices, manteniendo válidos los enlaces incorporados.
3. Homogeneizar las guías de capas, puertos, servicios, adaptadores, utilidades y scripts; conservar reglas y decisiones vigentes.
4. Actualizar las guías funcionales, items CLI y ejemplos, respetando el orden del menú y la integridad de las capturas.
5. Reorganizar el README raíz con instalación, configuración completa, arquitectura resumida y catálogo de casos de uso.
6. Simplificar ARCHITECTURE.md mediante enlaces a detalles locales y alinear AGENTS.md, preservando las instrucciones normativas.
