# Read File and call LLM

## 🎯 Objetivo

La opción `5. Read file and call LLM` lee el archivo fijo
`data/code-review/rest-api.service.cs`. Muestra `Analiza el siguiente archivo:`
en verde, el código completo con números de línea y los chunks bajo `agente:` en
rojo (los colores se usan solo en TTY). La numeración es solo visual; el modelo
recibe el contenido íntegro, `CODE_REVIEWER_PROMPT` y `maxTokens: 4096`, sin tools
ni historial.

## 📝 Descripción y flujo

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

## ▶️ Ejemplo de ejecución

La siguiente captura real conserva la cabecera, las opciones seleccionadas y el
resultado. La CLI imprime el archivo fijo completo (354 líneas numeradas); su
contenido está disponible en
[`data/code-review/rest-api.service.cs`](../../../../data/code-review/rest-api.service.cs).

````txt
╔════════════════════════╗
║ Read file and call LLM ║
╚════════════════════════╝


📄 Code review sénior del archivo: busca bugs, riesgos de seguridad y mejoras relevantes, con respuesta en streaming. El resultado depende del LLM y modelo seleccionados.

Selecciona un proveedor:

1. anthropic
2. gemini
3. groq
4. ollama
5. openai
0. Cancelar

Opción: 3

Selecciona un modelo:

1. openai/gpt-oss-20b — entrada: $0.170000/M tokens, salida: $0.360000/M tokens, tool_calling=yes
2. openai/gpt-oss-safeguard-20b — entrada: $0.170000/M tokens, salida: $0.360000/M tokens, tool_calling=yes
3. openai/gpt-oss-120b — entrada: $0.330000/M tokens, salida: $0.710000/M tokens, tool_calling=yes
4. qwen/qwen3.8-27b — entrada: $0.800000/M tokens, salida: $4.000000/M tokens, tool_calling=yes
0. Cancelar

Opción: 1

Analiza el siguiente archivo: data/code-review/rest-api.service.cs

agente:
**Resumen**
El servicio funciona, pero presenta duplicaciones y código muerto que dificultan su mantenimiento.

✅ Bien hecho
- Uso correcto de `async/await` y soporte para `CancellationToken`.
- Encapsulamiento de la lógica de construcción de URL.

⚠️ Sugerencias
- [Alta] Centralizar la configuración de la cabecera de autorización.
- [Media] Eliminar campos y variables no utilizados (`_unusedRetryCount`, `x`, `totalItems`, `resultUrl`, `ConfigureHeaders`).
- [Alta] Unificar el manejo de errores: lanzar excepciones en `UpdateItemAsync` y en `DeleteItemAsync` en lugar de devolver `false`/escribir en consola.
- [Media] Mejorar `BuildUrl` para validar `endpoint` y eliminar código redundante.
- [Media] Usar `HttpClientExtensions` (`PostAsJsonAsync`, `PutAsJsonAsync`) en lugar de serializar manualmente.

🐛 Bugs
- `GetItemByIdAsync` acepta cualquier `id`, incluso valores negativos.

🔒 Seguridad
- No hay riesgos directos; la token se envía en cada solicitud.

💡 Código sugerido
```csharp
private void AddAuthHeader(HttpRequestMessage request)
{
    if (!string.IsNullOrWhiteSpace(_token))
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", _token);
}

public async Task<bool> UpdateItemAsync(
    string endpoint, int id, UpdateApiItemRequest input, CancellationToken cancellationToken = default)
{
    var uri = BuildUrl($"{endpoint}/{id}");
    var request = new HttpRequestMessage(HttpMethod.Put, uri) { Content = JsonContent.Create(input) };
    AddAuthHeader(request);

    var response = await _httpClient.SendAsync(request, cancellationToken);
    if (!response.IsSuccessStatusCode)
        throw new HttpRequestException($"Error actualizando el elemento: {await response.Content.ReadAsStringAsync(cancellationToken)}");
    return true;
}

private string BuildUrl(string endpoint)
{
    if (string.IsNullOrWhiteSpace(endpoint))
        throw new ArgumentException("Endpoint cannot be empty.", nameof(endpoint));

    return $"{_url.TrimEnd('/')}/{endpoint.TrimStart('/')}";
}
```

⭐ Puntuación
8/10

🚀 Comentario
Con unas pequeñas refactorizaciones, el servicio quedará limpio, seguro y consistente. ¡Buen trabajo!

────────────────────────────────────────
Archivo: data/code-review/rest-api.service.cs
Líneas: 354
Caracteres: 10052
--------------------------------------------------
🧾 Tokens Entrada: 2333
🧾 Tokens Salida: 1043
🏢 Proveedor: groq
🤖 Modelo: openai/gpt-oss-20b
📡 Requests físicos: 1
--------------------------------------------------
````

La respuesta y la puntuación son salida del modelo, no una revisión validada.
El presupuesto de 4096 tokens es específico de este caso de uso y no cambia los
valores predeterminados de otros flujos.

## ⚙️ Decisiones técnicas

- Leer únicamente el archivo fijo mediante `FixedSourceFileReader`.
- Validar el prompt completo y rechazar el exceso de longitud sin truncarlo.
- Numerar líneas solo para presentación y ejecutar una llamada `stream()` sin
  tools ni historial.

## 🧭 Navegación

- [← Casos de uso](../README.md)
- [↑ README principal](../../../../README.md)
- Siguiente: [Chat](../chat/README.md)
