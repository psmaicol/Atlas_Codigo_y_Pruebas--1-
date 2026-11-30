# Revisión del análisis estático

ESLint 9.39.5 + eslint-plugin-security 3.0.1. Perfil recomendado sin suprimir alertas. Se revisan rutas y claves de la versión analizada.

| Archivo y línea | Regla | Revisión |
|---|---|---|
| public/app.js:14 | security/detect-object-injection | La clave k recorre el arreglo literal id, name y email. No proviene de una entrada arbitraria. |
| public/app.js:14 | security/detect-object-injection | La clave k recorre el arreglo literal id, name y email. No proviene de una entrada arbitraria. |
| scripts/evidence.mjs:8 | security/detect-non-literal-fs-filename | Script local: rutas de proyecto o de evidencia definidas por el código. No recibe rutas desde la API. |
| scripts/evidence.mjs:9 | security/detect-non-literal-fs-filename | Script local: rutas de proyecto o de evidencia definidas por el código. No recibe rutas desde la API. |
| scripts/evidence.mjs:11 | security/detect-non-literal-fs-filename | Script local: rutas de proyecto o de evidencia definidas por el código. No recibe rutas desde la API. |
| scripts/ui-test.mjs:23 | security/detect-non-literal-fs-filename | Script local: rutas de proyecto o de evidencia definidas por el código. No recibe rutas desde la API. |
| scripts/ui-test.mjs:24 | security/detect-non-literal-fs-filename | Script local: rutas de proyecto o de evidencia definidas por el código. No recibe rutas desde la API. |
| src/server.mjs:16 | security/detect-non-literal-fs-filename | dataDir es configuración de arranque, no entrada HTTP. La llave tiene nombre fijo documents.key. |
| src/server.mjs:18 | security/detect-non-literal-fs-filename | dataDir es configuración de arranque, no entrada HTTP. La llave tiene nombre fijo documents.key. |
| src/server.mjs:18 | security/detect-non-literal-fs-filename | dataDir es configuración de arranque, no entrada HTTP. La llave tiene nombre fijo documents.key. |
| src/server.mjs:19 | security/detect-non-literal-fs-filename | dataDir es configuración de arranque, no entrada HTTP. La llave tiene nombre fijo documents.key. |
| src/server.mjs:55 | security/detect-object-injection | route ya se validó contra /, /app.js y /style.css. El nombre físico se obtiene del mapa fijo. |
| src/server.mjs:55 | security/detect-non-literal-fs-filename | route ya se validó contra /, /app.js y /style.css. El nombre físico se obtiene del mapa fijo. |

Resolución de esta revisión: no se confirmó explotación a partir de estas 13 alertas. No equivale a ausencia de vulnerabilidades. Repetir revisión si cambia el origen de rutas o propiedades. Los riesgos abiertos de TLS, metadatos, PDF, rendimiento y auditoría están en ALCANCE.md.
