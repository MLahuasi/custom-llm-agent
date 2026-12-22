# Read File and call LLM

La opción `5. Read file and call LLM` lee el archivo fijo
`data/code-review/rest-api.service.cs`. Muestra `Analiza el siguiente archivo:`
en verde, el código completo con números de línea y los chunks bajo `agente:` en
rojo (los colores se usan solo en TTY). La numeración es solo visual; el modelo
recibe el contenido íntegro, `CODE_REVIEWER_PROMPT` y `maxTokens: 4096`, sin tools
ni historial.

## Cómo funciona

El usuario selecciona proveedor/modelo. La aplicación lee el archivo fijo y arma
el prompt con el contenido completo; Guardrails valida el prompt antes de crear
el cliente. Si se acepta, el modelo recibe una única solicitud en streaming con el
prompt de revisión de código. La CLI numera el archivo solo para mostrarlo, escribe
los chunks conforme llegan y presenta métricas al terminar. El modelo no recibe
acceso al sistema de archivos ni herramientas.

```mermaid
flowchart TD
    U[Usuario] -->|selecciona proveedor y modelo| I[ReadFileCliInteraction]
    I --> R[FixedSourceFileReader]
    R -->|archivo fijo completo| I
    I -->|pregunta + contenido| G[GuardrailsService]
    G -->|rechazo o exceso; sin truncar| X[Presentar rechazo]
    G -->|prompt validado| F[LlmClientFactory]
    F --> C[Cliente LLM]
    I -->|una solicitud stream + prompt de revisión| C
    C -->|chunks de respuesta| I
    I -->|respuesta y métricas| U
```

## Ejecución y respuesta observada

Entrada: `Analiza el siguiente archivo: data/code-review/rest-api.service.cs`.
La CLI imprime las **354 líneas completas** del archivo fijo con números de línea;
el contenido íntegro está disponible en
[`data/code-review/rest-api.service.cs`](../../../../data/code-review/rest-api.service.cs).
La salida observada de la ejecución es:

**Agente:**

**Resumen:** El cliente cubre las operaciones REST y propaga cancelaciones, pero
hay riesgo de enviar credenciales entre instancias y una diferencia de
serialización que puede causar fallos según la API.

✅ **Bien hecho**

- Se inyecta `HttpClient` y se liberan las solicitudes y respuestas.
- Los métodos aceptan `CancellationToken`.

⚠️ **Sugerencias**

- [Media] `UpdateItemAsync` lee y almacena el cuerpo de respuesta aunque no lo usa.
  Elimínalo o léelo solo cuando necesites incluirlo en un error.

🐛 **Bugs**

- [Media] `CreateItemAsync` serializa con las opciones predeterminadas, mientras
  `UpdateItemAsync` usa `JsonContent.Create`, que aplica valores web (por ejemplo,
  nombres camelCase). Si la API distingue mayúsculas, las operaciones enviarán
  formatos distintos.

🔒 **Seguridad**

- [Alta] El constructor modifica `DefaultRequestHeaders.Authorization` de un
  `HttpClient` compartido. Una instancia sin token puede enviar el token que dejó
  otra instancia, y el cambio también afecta a otros consumidores. Configura la
  autorización únicamente en cada solicitud.

💡 **Código sugerido**

```csharp
// Eliminar del constructor la asignación a DefaultRequestHeaders.Authorization.

// Aplicar el token por solicitud solo cuando exista.
if (!string.IsNullOrWhiteSpace(_token))
{
    request.Headers.Authorization =
        new AuthenticationHeaderValue("Bearer", _token);
}

// Usar las mismas opciones de serialización que en UpdateItemAsync.
using var request = new HttpRequestMessage(HttpMethod.Post, url)
{
    Content = JsonContent.Create(input)
};
```

⭐ **Puntuación:** 6/10

🚀 **Comentario:** La estructura es clara; centralizar la autenticación por
solicitud y unificar la serialización evitará los riesgos principales.

────────────────────────────────────────

```text
Archivo: data/code-review/rest-api.service.cs
Líneas: 354
Caracteres: 10052
Tokens Entrada: 2270
Tokens Salida: 1517
Proveedor: openai
Modelo: gpt-6-luna
Requests físicos: 1
```

La respuesta y la puntuación son salida del modelo, no una revisión validada.
El presupuesto de 4096 tokens es específico de este caso de uso y no cambia los
valores predeterminados de otros flujos.

## 🧭 Navegación

- [← Casos de uso](../README.md)
- [↑ README principal](../../../../README.md)
- Siguiente: [Chat](../chat/README.md)
