# SPEC 10 — Catálogo de modelos y precios LLM

> **Estado:** Aprobado
> **Depende de:** SPEC 09
> **Fecha:** 2026-12-08
> **Objetivo:** Incorporar un catálogo CSV versionado de modelos LLM y embeddings, persistirlo de forma atómica en SQLite y utilizarlo como fuente única de disponibilidad y precios.

## Alcance

**Incluye:**

- Plantilla y catálogo consolidado en CSV bajo `data/`.
- Migración de todos los registros actuales de `src/application/services/llm-usage/pricing.ts` al catálogo inicial.
- Clasificación de cada registro por proveedor y tipo (`chat` o `embedding`).
- Persistencia SQLite en `data/llm-catalog.sqlite` o en la ruta definida por `LLM_CATALOG_DB_PATH`.
- Tablas `llm_models` y `llm_catalog_state` con versionado mediante `PRAGMA user_version`.
- Caso de uso para validar, previsualizar y aplicar un snapshot completo del CSV.
- Desactivación de modelos omitidos del snapshot, sin borrado físico.
- Precios de entrada y salida opcionales; un precio ausente se representa como `null`.
- Importación explícita desde el menú de mantenimiento de SPEC 09.
- Subcomando `npm run catalog:import -- <ruta>` para importaciones no interactivas.
- Vista previa de altas, cambios y desactivaciones antes de confirmar.
- Rollback completo cuando el CSV o una fila no es válida.
- Inicialización automática del esquema y carga del seed versionado únicamente cuando la base aún no existe.
- Consulta del catálogo desde `LlmUsageTrackerService` para calcular costos.
- Congelación del precio usado en cada registro de consumo al momento de registrarlo.
- Pruebas unitarias de parsing, validación, planificación, persistencia, rollback y cálculo de costos.
- Actualización de barrels, documentación, `README.md`, `AGENTS.md` y `ARCHITECTURE.md`.

**Fuera de alcance (para specs futuras):**

- Sincronización automática con APIs externas de proveedores.
- Obtención automática de precios desde terceros.
- Historial completo de versiones de precios.
- Eliminación física de modelos retirados.
- Nuevos proveedores o nuevos adaptadores LLM.
- Selección interactiva de proveedor y modelo para crear clientes.
- Integración de clientes seleccionados en casos de uso funcionales.

## Modelo de datos

### Archivos CSV

Se crearán:

- `data/llm-model-catalog.csv`: snapshot consolidado versionado y fuente de verdad.
- `data/llm-model-catalog.template.csv`: plantilla para incorporar o actualizar modelos.

La plantilla utilizará estas columnas mínimas:

```text
provider,model,type,input_price_per_million,output_price_per_million
```

Reglas de las columnas:

- `provider`: uno de los proveedores soportados por la aplicación.
- `model`: identificador exacto usado por el adaptador.
- `type`: `chat` o `embedding`.
- `input_price_per_million`: número decimal no negativo o vacío.
- `output_price_per_million`: número decimal no negativo o vacío.
- No se permiten filas duplicadas por `provider`, `model` y `type`.
- El archivo puede contener cabecera, valores entre comillas y líneas vacías.

### SQLite

La tabla `llm_models` contendrá como mínimo:

```sql
provider TEXT NOT NULL,
model TEXT NOT NULL,
type TEXT NOT NULL CHECK (type IN ('chat', 'embedding')),
input_price_per_million REAL,
output_price_per_million REAL,
is_active INTEGER NOT NULL,
updated_at TEXT NOT NULL,
PRIMARY KEY (provider, model, type)
```

La tabla `llm_catalog_state` contendrá una única fila con:

- versión del snapshot aplicado;
- fecha de importación;
- ruta de origen;
- hash del contenido importado.

Los modelos ausentes en una importación completa pasarán a `is_active = 0` y conservarán sus precios y datos para permitir el cálculo de consumos históricos.

### Contratos de aplicación

Se crearán puertos bajo `src/application/ports/llm-catalog/` para:

- leer el catálogo activo por proveedor, modelo y tipo;
- consultar precios por proveedor y modelo;
- validar y planificar un snapshot;
- aplicar el plan de forma transaccional.

El costo congelado de un consumo incluirá los valores de precio usados, además de los tokens y costos calculados. Si falta cualquiera de los precios necesarios, el costo correspondiente y el total serán `null`.

## Plan de implementación

1. Crear `data/llm-model-catalog.template.csv` y `data/llm-model-catalog.csv` a partir de todos los registros actuales de `pricing.ts`, asignando proveedor y tipo.
2. Añadir `LLM_CATALOG_DB_PATH` a `environment.ts` y `.env.template`, con `data/llm-catalog.sqlite` como valor predeterminado documentado.
3. Añadir `csv-parse` y crear el lector CSV en `src/infrastructure/adapters/persistence/llm-catalog/`, con cabeceras estrictas, trimming, BOM, validación de tipos y errores seguros.
4. Crear los contratos de catálogo en `src/application/ports/llm-catalog/` y actualizar los barrels explícitos de aplicación.
5. Crear el adaptador SQLite con migración de esquema, consultas preparadas, cierre explícito y transacciones síncronas de `better-sqlite3`.
6. Crear el caso de uso de importación en `src/application/use-cases/llm-catalog/`, incluyendo validación completa, resumen de cambios, confirmación y aplicación atómica.
7. Implementar la inicialización de una base nueva con el seed CSV solamente cuando no exista un catálogo persistido.
8. Cambiar `LlmUsageTrackerService` para consultar el puerto de precios y conservar el precio aplicado al registrar cada consumo, sin depender de `PRICING`.
9. Añadir la opción de mantenimiento al menú y crear `src/presentation/cli/llm-catalog.ts`, con ruta predeterminada editable, vista previa, confirmación y cancelación.
10. Añadir el script `catalog:import` a `package.json`, reutilizando el mismo caso de uso y el mismo flujo de validación.
11. Añadir pruebas sin red ni credenciales para CSV válido, CSV inválido, duplicados, rollback, desactivación, seed, precios nulos y costos congelados.
12. Actualizar documentación y ejecutar `npm run typecheck`, `npm test` y `npm run build`.

## Criterios de aceptación

- [ ] Existen `data/llm-model-catalog.csv` y `data/llm-model-catalog.template.csv` con la cabecera definida.
- [ ] El catálogo inicial contiene todos los modelos definidos actualmente en `pricing.ts`.
- [ ] Cada fila inicial tiene proveedor y tipo correctos.
- [ ] Un CSV válido se puede validar y previsualizar sin modificar SQLite.
- [ ] La vista previa muestra altas, cambios y desactivaciones antes de confirmar.
- [ ] Cancelar una importación no modifica ninguna fila ni el estado del snapshot.
- [ ] Confirmar una importación aplica todos los cambios dentro de una transacción.
- [ ] Un error de parsing, columna, precio, tipo o duplicado produce rollback total.
- [ ] Los modelos omitidos en un snapshot completo quedan inactivos y no se borran físicamente.
- [ ] Los modelos inactivos no aparecen como seleccionables para futuras fábricas.
- [ ] Una base nueva crea el esquema y carga el seed una sola vez.
- [ ] `LLM_CATALOG_DB_PATH` permite cambiar la ubicación de SQLite sin modificar código.
- [ ] El tracker consulta SQLite y no mantiene una segunda tabla de precios equivalente a `PRICING`.
- [ ] Un precio faltante produce `null`, nunca cero implícito.
- [ ] Un consumo ya registrado conserva el precio usado aunque posteriormente se importe otro snapshot.
- [ ] El menú ofrece una opción explícita de mantenimiento sin alterar la numeración 1–10 de SPEC 09.
- [ ] `npm run catalog:import -- <ruta>` ejecuta la importación con la misma validación transaccional.
- [ ] Las pruebas no requieren red, proveedores, credenciales ni una base persistente del usuario.
- [ ] `npm run typecheck`, `npm test` y `npm run build` finalizan correctamente.
- [ ] La documentación describe el formato CSV, la ruta SQLite, el flujo de importación y el rollback.

## Decisiones tomadas y descartadas

- **Sí:** usar CSV versionado como fuente de verdad, porque permite revisión y cambios auditables mediante Git.
- **Sí:** conservar una plantilla CSV mínima para que el ingreso de modelos no dependa del código TypeScript.
- **Sí:** usar SQLite para consultas y persistencia local del catálogo.
- **Sí:** usar un snapshot completo; los modelos omitidos se desactivan.
- **Sí:** conservar modelos inactivos para mantener trazabilidad y costos históricos.
- **Sí:** permitir precios nulos y representarlos como costo desconocido.
- **Sí:** usar una transacción única para que una importación inválida no deje un estado parcial.
- **Sí:** cargar el seed solo al crear una base nueva.
- **Sí:** ofrecer menú interactivo y script `catalog:import`.
- **Sí:** congelar el precio al registrar el consumo.
- **No:** sincronizar automáticamente con proveedores o fuentes externas.
- **No:** usar SQLite como archivo de edición manual.
- **No:** borrar físicamente modelos retirados.
- **No:** mantener `PRICING` como fuente paralela después de migrar el tracker.
- **No:** introducir historial completo de precios en esta spec.

## Riesgos

| Riesgo                                                       | Mitigación                                                                                |
| ------------------------------------------------------------ | ----------------------------------------------------------------------------------------- |
| El CSV contiene un identificador que el adaptador no soporta | Validar proveedor y formato; la existencia operativa se verifica en la spec del selector. |
| Una importación interrumpida deja datos parciales            | Aplicar todas las escrituras dentro de una transacción SQLite.                            |
| Se pierde el precio usado por consumos previos               | Guardar el precio aplicado junto al registro de consumo en memoria.                       |
| La plantilla se interpreta de forma distinta por usuarios    | Documentar columnas, unidades y ejemplos en la plantilla y README.                        |
| La base local se incluye accidentalmente en Git              | Ignorar `data/llm-catalog.sqlite` y probar que solo los CSV versionados se rastrean.      |

## Lo que **no** está incluido en este spec

- Sincronización automática con APIs de modelos o precios.
- Historial de versiones de precios.
- Borrado físico de modelos.
- Selección de clientes LLM.
- Casos de uso funcionales que ejecuten llamadas LLM.

---

Plan:

1.  Crear los catálogos CSV iniciales.
2.  Añadir LLM_CATALOG_DB_PATH.
3.  Crear lector y validador CSV.
4.  Crear contratos de catálogo y barrels.
5.  Crear adaptador SQLite.
6.  Crear caso de uso de importación.
7.  Implementar seed inicial.
8.  Integrar catálogo con LlmUsageTrackerService.
9.  Añadir mantenimiento al menú.
10. Añadir catalog:import.
11. Añadir pruebas.
12. Actualizar documentación y ejecutar validaciones.
