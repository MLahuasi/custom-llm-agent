# System Prompt

[← Volver al README principal](../../../../README.md)

La opción `3. System Prompt` selecciona proveedor/modelo y envía código fijo con
`CODE_REVIEWER_PROMPT`. Presenta el código una vez y después la respuesta completa;
el prompt de sistema no se imprime.

## Ejemplo de ejecución

Cabecera: “Code review sénior: busca bugs, riesgos de seguridad y mejoras
relevantes. La respuesta depende del LLM y modelo seleccionados.” En el ejemplo
se eligió Gemini y `gemini-3.1-flash-lite`.

**Usuario:**

```javascript
async function getUser(id) {
  const query = "SELECT * FROM users WHERE id = " + id;
  const result = await db.query(query);
  return result[0];
}

function calcularDescuento(precio, tipo) {
  if (tipo == "vip") {
    return precio * 0.8;
  } else if (tipo == "regular") {
    return precio * 0.9;
  } else {
    return precio;
  }
}
```

**Agente:**

**Resumen:** El código cumple su función lógica pero presenta una vulnerabilidad
crítica de seguridad y una oportunidad de mejora en la arquitectura de datos.

✅ **Bien hecho**
- Lógica de negocio clara y fácil de seguir.
- Uso correcto de `async/await` para operaciones asíncronas.

⚠️ **Sugerencias**
- [Media] La función `calcularDescuento` puede simplificarse usando un objeto de
  configuración (mapa de descuentos) en lugar de múltiples `if/else`, mejorando
  la extensibilidad.

🐛 **Bugs**
- El retorno de `result[0]` es arriesgado; si la consulta no devuelve registros,
  `result` podría ser `undefined` o lanzar error al acceder al índice 0. Se
  recomienda verificar si el registro existe.

🔒 **Seguridad**
- [Alta] **Inyección SQL**: La concatenación directa de la variable `id` en la
  query permite ataques de inyección SQL. Utiliza siempre sentencias preparadas
  (parameterized queries).

💡 **Código sugerido**

```javascript
// Seguridad: Uso de placeholders
async function getUser(id) {
  const query = "SELECT * FROM users WHERE id = ?";
  const [rows] = await db.query(query, [id]);
  return rows || null;
}

// Mantenibilidad: Diccionario de descuentos
function calcularDescuento(precio, tipo) {
  const descuentos = { vip: 0.8, regular: 0.9 };
  return precio * (descuentos[tipo] ?? 1);
}
```

⭐ **Puntuación:** 4/10

🚀 **Comentario:** Corrigiendo la inyección SQL, el código será profesional y
seguro para entornos de producción. ¡Buen trabajo!

```text
Tokens Entrada: 497
Tokens Salida: 369
Proveedor: gemini
Modelo: gemini-3.1-flash-lite
Requests físicos: 1
```

La respuesta es una salida observada del modelo, no una auditoría validada.
