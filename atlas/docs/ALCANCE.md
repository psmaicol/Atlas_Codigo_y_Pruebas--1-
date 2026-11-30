# Alcance de Atlas académico 1.0

Implementación nueva basada en las funciones descritas en EP1. Este documento fija criterios verificables de la versión creada; **no sustituye el ERS original del docente ni acredita su cobertura completa**.

## Cambio de arquitectura

La EP1 describe React, Express, PostgreSQL, JWT y bcrypt. La versión ejecutable usa HTML/CSS/JavaScript, HTTP de Node.js, SQLite, sesiones opacas con cookies HttpOnly y scrypt con sal. El cambio reduce instalación y facilita la defensa. Mantiene las funciones centrales, pero implica adaptar los casos a la implementación y confirmar la aceptación del alcance con el docente. El código no se presenta como la arquitectura original implementada.

## Requisitos de esta versión y criterios

| ID local | Requisito verificable | Pruebas |
|---|---|---|
| A01 | Registrar empresa y administrador de manera atómica; correo único sin distinguir mayúsculas | T01 |
| A02 | Autenticar con error genérico; hash con sal; limitar intentos fallidos | T02, T03, T18 |
| A03 | Sesión de 30 min; revocar al cerrar sesión o cambiar permisos | T15, T16, T17 |
| A04 | Editor solo consulta; administrador escribe; aislamiento por empresa | T06, T07, T10 |
| A05 | Crear, editar, buscar y paginar clientes; baja lógica sin contratos | T04, T05 |
| A06 | Contrato de un solo cliente activo de la misma empresa; fechas coherentes; fin inclusivo | T07, T08, T09 |
| A07 | PDF de hasta 1 MiB, firma y nombre válidos; cifrado AES-GCM; descarga íntegra autorizada | T10, T11 |
| A08 | Auditoría por empresa sin contraseñas ni tokens; impedir UPDATE/DELETE ordinarios | T06, T14 |
| A09 | SQL parametrizado, rechazo de etiquetas, CSP y token CSRF | T12, T13 |
| A10 | Crear usuarios y cambiar rol o estado con revocación | T06, T15 |
| A11 | Respuestas JSON controladas e integridad referencial | T19, T20 |

Las pruebas verifican los escenarios indicados, no todos los valores posibles. T20 verifica la integridad de la base; no acredita restauración desde respaldo.

## Correspondencia con los 18 casos previos

| Caso previo | Evidencia nueva | Alcance restante |
|---|---|---|
| CP-01 login | T02,T03,T18 | Sesión opaca/scrypt reemplazan JWT/bcrypt |
| CP-02 logout | T16,T17 | HTTPS y cookies Secure en despliegue |
| CP-03 registro | T01 | Sin confirmación real de correo |
| CP-04 permisos | T06,T07 | Ampliar exploración y variantes |
| CP-05 clientes | T04,T05 | Validación manual de todos los flujos UI |
| CP-06 contratos | T08,T09 | Contrastar regla con ERS original |
| CP-07 documentos | T10,T11 | Antivirus, enlaces temporales y carga <=10 s |
| CP-08 auditoría | T14 | Registro de origen y protección frente a administrador de BD |
| CP-09 seguridad | T12,T13 | ZAP/exploración y revisión ampliada |
| CP-10 rendimiento | No ejecutado | 200 usuarios, mezcla de carga y latencias |
| CP-11 usabilidad | No ejecutado | Cinco usuarios, SUS y WCAG completa |
| CP-12 compatibilidad | Ver evidencia UI si está disponible | Matriz completa de navegadores |
| CP-13 recuperación | No ejecutado | Backup cifrado, restauración y rollback |
| CP-14 TLS y cifrado | Solo cifrado PDF T10 | TLS, BD y respaldos cifrados |
| CP-15 usuarios | T06,T15 | Sin invitación por correo |
| CP-16 disponibilidad | No ejecutado | Medición mensual >=99,5% |
| CP-17 análisis estático | ESLint y revisión de alertas | Revisión adicional según riesgo |
| CP-18 privacidad | Datos ficticios y acceso restringido | Procedimiento de derechos, retención y eliminación |

## Riesgos abiertos

- Alto en un despliegue público: no hay TLS configurado y los metadatos están en claro. Mantener la demostración en loopback.
- Medio: validación de PDF sin antivirus. Usar archivos sintéticos conocidos.
- Medio: scrypt y SQLite síncronos bloquean el proceso durante operaciones; el límite de login es local al proceso y no cubre registro masivo. No se demuestra capacidad de 200 usuarios.
- Medio: un administrador de la base puede alterar la auditoría suprimiendo los triggers. No es un almacén WORM.
- Pendiente de evaluación: protección de derechos de titulares, retención y recuperación completa.

## Fuentes técnicas

- Node.js, módulos SQLite, crypto y test: https://nodejs.org/api/sqlite.html ; https://nodejs.org/api/crypto.html ; https://nodejs.org/api/test.html
- ESLint Security Plugin, reglas y necesidad de revisar falsos positivos: https://github.com/eslint-community/eslint-plugin-security
- Documentos EP1, EP3 y EP4 proporcionados para la asignatura.
