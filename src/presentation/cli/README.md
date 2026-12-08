# Presentación CLI

Esta capa contiene la interfaz de consola de la aplicación.

## Responsabilidades

- Interpretar argumentos y entradas del usuario.
- Invocar casos de uso mediante sus puertos de entrada.
- Formatear resultados y mensajes para la consola.
- Presentar errores sin exponer secretos ni detalles internos innecesarios.
- Mantener el menú provisional en `menu.ts` con una sola interfaz de
  `readline/promises` compartida por el menú principal y sus submenús.
- Mostrar el consumo de la sesión mediante `usage-utils.ts`, que recibe el
  limiter y tracker explícitamente.
- Ofrecer `runLlmSelector` como flujo independiente para escoger proveedor y
  modelo sin crear clientes ni conectarse al menú provisional.

## Reglas

- No contiene reglas de negocio.
- No accede directamente a SDKs LLM ni a bases de datos.
- El menú muestra diez casos provisionales y una opción separada de mantenimiento
  del catálogo; Enter vuelve al menú y `0`, Ctrl+C, EOF o el cierre de `readline`
  terminan la sesión limpiamente.
- Los casos de uso reales y las llamadas LLM desde el menú no pertenecen aún a
  esta capa.
- `runLlmSelector` recibe el servicio de selección y las dependencias de entrada
  y salida por inyección. Devuelve una selección neutral o `null` al cancelar con
  `0`, Ctrl+C, EOF o cierre de `readline`.
