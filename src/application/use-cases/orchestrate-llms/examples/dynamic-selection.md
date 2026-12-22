# Ejemplo: selección dinámica de modelos

<a id="caso-seleccion-dinamica"></a>

[← Anterior: evaluación automática](evaluation.md#caso-evaluacion) ·
[Volver al índice](../README.md#indice-de-casos) ·
[README principal](../../../../../README.md)

Transcript con una pregunta general, una consulta de código y una petición de
razonamiento. El router elige la categoría y solo se llama al respondedor elegido.
Las salidas pueden variar según los modelos seleccionados.

La salida de una versión anterior se conserva tal como se capturó; no garantiza
los mismos textos o métricas en otra ejecución.

## Cómo funciona

Antes de recibir preguntas se selecciona un router y un respondedor para cada
categoría: `general`, `code` y `reasoning`. En cada turno, la aplicación envía la
solicitud al router; este devuelve únicamente la categoría en JSON. La aplicación
valida esa categoría y llama solo al respondedor asociado, presentando su respuesta.
El router no redacta la respuesta final y los respondedores no reciben ni consultan
a los demás. Cada turno es independiente y no mantiene historial.

## Flujo de comunicación

```mermaid
flowchart TD
    U[Usuario] -->|pregunta| O[DynamicModelSelectionUseCase]
    O -->|solicitud para clasificar| R[Router]
    R -->|categoría JSON| O
    O --> V{Validar categoría}
    V -->|general| G[Respondedor general]
    V -->|code| C[Respondedor code]
    V -->|reasoning| T[Respondedor reasoning]
    V -->|inválida| X[Mostrar error seguro<br/>sin llamar respondedor]
    G -->|respuesta| O
    C -->|respuesta| O
    T -->|respuesta| O
    O -->|categoría, modelo y respuesta| U
```

## ▶️ Ejemplo de ejecución

```txt
__________________________________________________
╔══════════════════════════════════╗
║ 3. Selección dinámica de modelos ║
╚══════════════════════════════════╝

🧭 Un router clasifica cada consulta como general, de código o de razonamiento y la envía al modelo correspondiente.

Comandos:
/usage: muestra el consumo global
/exit o /salida: regresa al submenú.


Seleccionando proveedor y modelo para: router dinámico.

Selecciona un proveedor:

1. anthropic
2. gemini
3. groq
4. ollama
5. openai
0. Cancelar

Opción: 4

Selecciona un modelo:

1. granite3.3:2b — entrada: $0.000000/M tokens, salida: $0.000000/M tokens, tool_calling=yes
2. hermes3:3b — entrada: $0.000000/M tokens, salida: $0.000000/M tokens, tool_calling=no
3. llama3.2:3b — entrada: $0.000000/M tokens, salida: $0.000000/M tokens, tool_calling=yes
4. qwen2.5-coder:3b — entrada: $0.000000/M tokens, salida: $0.000000/M tokens, tool_calling=yes
5. qwen2.5-coder:7b — entrada: $0.000000/M tokens, salida: $0.000000/M tokens, tool_calling=yes
6. qwen3.5 — entrada: $0.000000/M tokens, salida: $0.000000/M tokens, tool_calling=yes
0. Cancelar

Opción: 4

Seleccionando proveedor y modelo para: respondedor general.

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

Seleccionando proveedor y modelo para: respondedor code.

Selecciona un proveedor:

1. anthropic
2. gemini
3. groq
4. ollama
5. openai
0. Cancelar

Opción: 5

Selecciona un modelo:

1. gpt-6-luna — entrada: $0.100000/M tokens, salida: $0.500000/M tokens, tool_calling=yes
2. gpt-5.6-luna — entrada: $0.200000/M tokens, salida: $1.200000/M tokens, tool_calling=yes
0. Cancelar

Opción: 2

Seleccionando proveedor y modelo para: respondedor reasoning.

Selecciona un proveedor:

1. anthropic
2. gemini
3. groq
4. ollama
5. openai
0. Cancelar

Opción: 1

Selecciona un modelo:

1. claude-haiku-5-5 — entrada: $0.100000/M tokens, salida: $0.500000/M tokens, tool_calling=yes
0. Cancelar

Opción: 1
yo: ¿Qué es la fotosíntesis?

Consumo de la llamada: router dinámico
--------------------------------------------------
🧾 Tokens Entrada: 139
🧾 Tokens Salida: 6
🏢 Proveedor: ollama
🤖 Modelo: qwen2.5-coder:3b
📡 Requests físicos: 1
--------------------------------------------------

Consumo de la llamada: respondedor general
--------------------------------------------------
🧾 Tokens Entrada: 79
🧾 Tokens Salida: 429
🏢 Proveedor: groq
🤖 Modelo: openai/gpt-oss-20b
📡 Requests físicos: 1
--------------------------------------------------

Categoría: general
Modelo: groq / openai/gpt-oss-20b
agente: La fotosíntesis es el proceso biológico mediante el cual las plantas, algunas algas y ciertas bacterias convierten la energía luminosa del sol en energía química utilizable. En términos simples, usan la luz solar, el dióxido de carbono (CO₂) del aire y el agua (H₂O) para producir glucosa (un azúcar que sirve de alimento) y oxígeno (O₂) como subproducto. **Pasos principales** 1. **Reacción dependiente de la luz** - Ocurre en los tilacoides de los cloroplastos. - La energía luminosa excita electrones que se trasladan a través de la cadena de transporte de electrones, generando ATP y NADPH, dos moléculas portadoras de energía. 2. **Reacción independiente de la luz (ciclo de Calvin)** - Acontece en el estroma del cloroplasto. - El ATP y el NADPH producidos en el paso anterior se usan para fijar CO₂ en moléculas de glucosa mediante una serie de enzimas, principalmente la Rubisco. **Resultado final** \(6\,CO_2 + 6\,H_2O + luz \; \longrightarrow \; C_6H_{12}O_6 + 6\,O_2\) El oxígeno liberado es esencial para la respiración de la mayoría de los seres vivos, y la glucosa es la base de la cadena alimentaria y del almacenamiento de energía. La fotosíntesis, por tanto, es el motor que mantiene la vida en la Tierra.
yo: ¿Por qué esta función de TypeScript devuelve undefined?

Consumo de la llamada: router dinámico
--------------------------------------------------
🧾 Tokens Entrada: 140
🧾 Tokens Salida: 6
🏢 Proveedor: ollama
🤖 Modelo: qwen2.5-coder:3b
📡 Requests físicos: 1
--------------------------------------------------

Consumo de la llamada: respondedor code
--------------------------------------------------
🧾 Tokens Entrada: 16
🧾 Tokens Salida: 283
🏢 Proveedor: openai
🤖 Modelo: gpt-5.6-luna
📡 Requests físicos: 1
--------------------------------------------------

Categoría: code
Modelo: openai / gpt-5.6-luna
agente: Necesito ver el código de la función y cómo la estás llamando para decirte la causa exacta. En TypeScript/JavaScript, una función devuelve `undefined` normalmente porque: ```ts function sumar(a: number, b: number) { const resultado = a + b; } console.log(sumar(2, 3)); // undefined ``` Otros casos comunes: ```ts const resultado = elementos.map(x => { x * 2; // Falta return }); ``` Debe ser: ```ts const resultado = elementos.map(x => { return x * 2; }); ``` También puede ocurrir con funciones de flecha con llaves `{}` porque pierden el retorno implícito. Hay rutas de código incompletas (condicionales) si no se retorna un valor en todos los casos. En funciones asíncronas (`async`) sin esperar el resultado, se obtiene una `Promise`, no el valor resuelto. Intentar acceder a una propiedad que no existe también produce `undefined`. --- **¿Cómo obtener ayuda rápida?** Por favor, responde con: 1. El código de la función. 2. Cómo estás llamando a esa función. 3. Qué valor esperabas obtener y qué valor estás viendo exactamente.
yo: ¿Qué ventajas y desventajas tiene comprar frente a alquilar?

Consumo de la llamada: router dinámico
--------------------------------------------------
🧾 Tokens Entrada: 146
🧾 Tokens Salida: 6
🏢 Proveedor: ollama
🤖 Modelo: qwen2.5-coder:3b
📡 Requests físicos: 1
--------------------------------------------------

Consumo de la llamada: respondedor general
--------------------------------------------------
🧾 Tokens Entrada: 84
🧾 Tokens Salida: 1024
🏢 Proveedor: groq
🤖 Modelo: openai/gpt-oss-20b
📡 Requests físicos: 1
--------------------------------------------------

Categoría: general
Modelo: groq / openai/gpt-oss-20b
agente: **Comprar vs. Alquilar: Ventajas y Desventajas** | Aspecto | Comprar (Propiedad) | Alquilar (Inquilino) | |--------|---------------------|----------------------| | **Costo inicial** | • Pago de entrada (fondo de reserva, pago inicial, impuestos de transferencia).<br>• Gastos de cierre (notario, registro, tasación). | • Depósito (usualmente 1‑3 meses de renta).<br>• Menor desembolso inmediato. | | **Gastos recurrentes** | • Hipoteca (principal + intereses).<br>• Impuesto predial, seguros (propietario), mantenimiento general.<br>• Posible HOA o comunidad. | • Renta mensual fija. <br>• Gastos de servicios (agua, luz, gas) suelen ser responsabilidad del inquilino. <br>• Seguros de inquilino (opcional). | | **Apreciación** | • Capital potencial de revalorización si el mercado sube. <br>• Posibilidad de vender con ganancia. | • No acumula valor propio; el inquilino no se beneficia de la apreciación. | | **Control y personalización** | • Libertad para remodelar, pintar, instalar sistemas (p. ej., paneles solares).<br>• No depender de aprobación del dueño. | • Limitaciones para hacer cambios significativos (pintar, perforar paredes, etc.).<br>• Necesidad de permiso del propietario. | | **Estabilidad a largo plazo** | • Si pagas la hipoteca, tu vivienda es tuya; no hay riesgo de desalojo por decisión del dueño.<br>• Ideal para familias que planean quedarse ≥5‑7 años. | • Flexibilidad para mudarse con poca preaviso (generalmente 3‑6 meses).<br>• Ideal para personas que valoran la movilidad o no están seguras de su futuro a largo plazo. | | **Responsabilidad de mantenimiento** | • Eres responsable de reparaciones, pintura, techos, sistemas eléctricos, etc. (puedes ahorrar o gastar). | • El propietario suele encargarse de reparaciones mayores (costo de mantenimiento mayor que el inquilino). | | **Impuestos y deducciones** | • Deducción de intereses hipotecarios y, en algunos países, de impuestos a la propiedad. | • No hay deducciones por la renta. | | **Seguridad financiera** | • Construcción de patrimonio neto (equity).<br>• Protección frente a aumentos de la renta. | • Riesgo de aumentos de renta cada año o cada renovación de contrato. | | **Liquidez** | • Los bienes raíces son menos líquidos; vender puede tardar meses o años. | • Dinero de la renta se mantiene disponible, aunque sin generar capital. | | **Flexibilidad ante cambios de empleo** | • Si cambias de trabajo o de ciudad, vender puede ser complicado, y la hipoteca sigue. | • Puedes mudarte sin preocuparte por la venta, pero tendrás que pagar renta en la nueva ubicación. | | **Impacto ambiental** | • Posibilidad de mejorar eficiencia energética (instalar paneles solares, aislamiento).<br>• Menos mudanzas, reduciendo huella de carbono. | • Cambiar de vivienda implica mudanza frecuente, generando mayor huella de carbono. | | **Implicaciones legales** | • Contrato de compra-venta y registro de propiedad. <br>• Obligación de respetar regulaciones de zonificación y construcción. | • Contrato de arrendamiento, que detalla derechos y obligaciones. | ### Factores personales que pueden inclinar la decisión 1. **Duración prevista de la estancia** - ≥ 5‑7 años: Comprar suele ser más rentable a largo plazo. - 1‑4 años: Alquilar evita gastos de compra y venta. 2. **Situación financiera** - Disponibilidad de un fondo de reserva suficiente y buen acceso a créditos hipotecarios. - Preferencia por mantener liquidez y evitar compromisos a largo plazo. 3. **Preferencia por la estabilidad** - Propietario: no dependes de la voluntad de un arrendador. - Inquilino: mayor libertad de moverse según oportunidades laborales o personales.
yo: /usage

📊 Requests
   • Requests sesión: 15
   • Requests últimos 10m: 15
   • Requests disponibles: 5

🧠 Consumo acumulado
   • Tokens entrada: 2420
   • Tokens salida: 3780
   • Tokens totales: 6200

💰 Costo estimado
   • Total sesión: $0.002407 USD

🤖 Consumo por modelo
   • ollama / qwen2.5-coder:3b
     Requests sesión: 4
     Tokens: 541 entrada / 106 salida
     Costo: $0.000000 USD
   • gemini / gemini-3.1-flash-lite
     Requests sesión: 1
     Tokens: 145 entrada / 195 salida
     Costo: $0.000329 USD
   • groq / openai/gpt-oss-20b
     Requests sesión: 3
     Tokens: 368 entrada / 2477 salida
     Costo: $0.000954 USD
   • openai / gpt-6-luna
     Requests sesión: 4
     Tokens: 984 entrada / 362 salida
     Costo: $0.000279 USD
   • openai / gpt-5.6-luna
     Requests sesión: 3
     Tokens: 382 entrada / 640 salida
     Costo: $0.000844 USD

yo: /exit
```

[← Anterior: evaluación automática](evaluation.md#caso-evaluacion) ·
[Volver al índice](../README.md#indice-de-casos) ·
[README principal](../../../../../README.md)
