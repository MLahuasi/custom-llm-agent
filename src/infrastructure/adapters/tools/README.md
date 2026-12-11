# Custom tools de infraestructura

Este módulo contiene adaptadores concretos para las custom tools neutrales de
`src/application/services/tools/`. La infraestructura puede acceder a sistemas
externos o locales, pero solo expone handlers compatibles con los contratos de
la aplicación.

Actualmente solo existe [`filesystem/README.md`](filesystem/README.md). No se
incluyen tools de escritura, comandos, red o bases de datos.
