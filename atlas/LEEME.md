# Atlas académico

Proyecto local para practicar y defender pruebas de calidad y seguridad con código real. Integrantes: Michael Giraldo y Anthony Esquerre. Docente: Erwin Enrique. ISY1102.

## Inicio en Windows con PowerShell

1. Instala Node.js 24 desde https://nodejs.org/ y vuelve a abrir PowerShell.
2. Extrae este ZIP con **Extraer todo**. Abre la carpeta `atlas` que contiene `package.json`.
3. En la barra de dirección del explorador escribe `powershell` y presiona Enter.
4. Ejecuta:

```powershell
node --version
node src/server.mjs
```

5. Abre http://localhost:3000 en tu navegador. Mantén PowerShell abierto.
6. Usa **Crear empresa** para registrar una empresa ficticia y tu cuenta de administrador. Elige una contraseña de al menos 12 caracteres. No uses datos ni contraseñas reales.
7. Inicia sesión con esa cuenta. Crea un cliente, luego un contrato y finalmente carga un PDF de demostración.
8. Para detener el servidor usa Ctrl+C. Los datos permanecen en la carpeta `data`.

No necesitas instalar una base de datos ni paquetes para iniciar la aplicación: usa módulos incluidos en Node. Si el puerto 3000 está ocupado, en esa misma consola ejecuta `$env:PORT=3001` antes de iniciar y abre http://localhost:3001.

## Pruebas y análisis

Abre una segunda consola dentro de la misma carpeta. Las pruebas usan su propia base temporal: no borran la empresa que registraste en la interfaz.

```powershell
node --test tests/atlas.test.mjs
```

Para ejecutar también el análisis estático e instalar sus herramientas, necesitas Internet:

```powershell
npm.cmd ci
npm.cmd run evidencias
```

Se guardan `evidencias/pruebas.tap`, `evidencias/eslint.json` y `evidencias/resumen.json`. El resumen conserva la fecha, versión de Node y hashes SHA-256 de los archivos analizados. Si una prueba falla, el comando termina con error; no cambies su resultado manualmente.

Usamos `npm.cmd` para que Windows no bloquee el archivo `npm.ps1` por su política de PowerShell. No necesitas cambiar esa política.

Para ver las alertas en la consola:

```powershell
npm.cmd exec -- eslint src public scripts tests
```

Para ejecutar las pruebas de interfaz opcionales:

```powershell
npx.cmd playwright install chromium
node scripts/ui-test.mjs
```

## Demostración ante el profesor

1. Mostrar la pantalla y explicar que Atlas gestiona clientes, contratos y documentos por empresa.
2. Crear un cliente y editar su correo. Crear un contrato con fechas válidas.
3. Intentar un contrato con término anterior al inicio. Explicar la validación del servidor.
4. En Usuarios crear un editor. Cerrar sesión e ingresar como editor: puede consultar, pero no crear ni editar.
5. Ejecutar `node --test tests/atlas.test.mjs`. Explicar T06 y T07: también intentan saltarse la interfaz mediante HTTP y verifican 403/404.
6. Mostrar el análisis estático y explicar una alerta revisada. Una alerta automática no equivale a un defecto confirmado.
7. Exponer las limitaciones pendientes del informe. No afirmar que 20 pruebas aprueban todos los requisitos originales.

## Dónde está cada parte

- `src/server.mjs`: rutas HTTP, autorización y validaciones.
- `src/database.mjs`: tablas, relaciones y protección básica de auditoría.
- `src/security.mjs`: hash de contraseña, cifrado de PDF y estado contractual.
- `public/`: interfaz HTML, CSS y JavaScript.
- `tests/atlas.test.mjs`: escenarios automáticos con aserciones.
- `scripts/evidence.mjs`: ejecuta pruebas y análisis y registra evidencia.
- `docs/ALCANCE.md`: requisitos de esta implementación y diferencias con EP1.
- `docs/DEFENSA.md`: preguntas y explicación en palabras simples.

## Docker opcional

Con Docker Desktop iniciado y desde esta carpeta:

```powershell
docker compose up --build -d
docker compose logs atlas
docker compose down
```

Abre http://localhost:3000. `docker compose down` conserva el volumen. La configuración Docker está incluida, pero no se ejecutó en el entorno donde se preparó esta entrega. La ejecución verificada usa Node directamente.

## Límites de uso

Es un proyecto académico para uso local, no un servicio listo para publicar. HTTP local no prueba TLS. Los PDF se cifran con AES-256-GCM, pero los metadatos SQLite no están cifrados y la llave está en `data/documents.key`. No se verificó antivirus, enlaces temporales, envío de correos, respaldo/restauración, carga de 200 usuarios ni disponibilidad mensual. No subas la carpeta `data` a GitHub ni compartas tus credenciales.

El editor tiene solo lectura según el plan previo de Atlas. El administrador no puede desactivarse ni cambiar su propio rol. Un cambio de rol invalida las sesiones del usuario afectado. La sesión expira a los 30 minutos.

La comprobación de firma `%PDF-` y extensión reduce errores de carga, pero no demuestra que un PDF sea seguro. Los archivos se descargan como adjuntos y deben provenir de una fuente de prueba conocida.

## Autoría y preparación

Código preparado con asistencia de IA para este trabajo. Ambos integrantes deben revisarlo, ejecutarlo en su equipo y entender las funciones y pruebas antes de defenderlo. No es una copia descargada de un repositorio externo. El uso de esta versión simplificada debe contrastarse con el alcance que confirme el docente.
