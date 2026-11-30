# Guion y preguntas para la defensa

## Explicación inicial

“Atlas permite gestionar los clientes, contratos y documentos de una empresa. Tenemos dos roles: administrador y editor. El administrador modifica la información; el editor solamente la consulta. Probamos especialmente que una empresa no vea datos de otra.”

## Cómo explicar una prueba

“En T06 iniciamos sesión como editor e intentamos crear, editar y eliminar un cliente directamente por la API. Esperamos un código 403, que significa acceso prohibido. Después comprobamos que el cliente no cambió. Así verificamos que la seguridad está en el servidor y no solo en los botones.”

## Preguntas probables

**¿Qué es una API?** Es la parte del servidor que recibe solicitudes de la pantalla y devuelve datos. También podemos enviar solicitudes desde las pruebas para comprobar permisos.

**¿Dónde se guardan los datos?** En una base SQLite, en `data/atlas.sqlite`. Los PDF se guardan cifrados dentro de esa base.

**¿Qué es un hash?** Una transformación que nos permite comprobar una contraseña sin guardar su texto. Cada contraseña tiene una sal aleatoria; dos contraseñas iguales no generan el mismo valor almacenado.

**¿Por qué cifrar los PDF?** Para que no puedan leerse directamente al mirar su contenido en la base. La llave sigue necesitando protección y los otros campos aún no están cifrados.

**¿Qué pasa al cerrar sesión?** Eliminamos la sesión del servidor. Copiar y volver a usar la cookie ya no permite entrar.

**¿Qué es una prueba de límite?** Revisar justo antes, justo en y justo después de un límite. En contratos probamos inicio y término; en archivos probamos 1 MiB y 1 MiB más un byte.

**¿Qué diferencia hay entre análisis estático y prueba dinámica?** El estático lee el código buscando patrones. La dinámica ejecuta el programa y comprueba lo que responde.

**¿Una alerta de ESLint es una vulnerabilidad?** No necesariamente. Revisamos si el dato viene del usuario y si hay controles. Documentamos por qué se confirma o se descarta; no borramos el reporte original.

**¿Por qué cambiaron las tecnologías de EP1?** Se implementó una versión local más pequeña para ejecutar pruebas reales. La EP1 era un plan sobre otra arquitectura. El informe declara esta diferencia y no afirma cumplir todo el ERS original.

**¿20 pruebas aprobadas significa que el sistema es seguro?** No. Significa que esas 20 verificaciones pasaron en el entorno registrado. Faltan pruebas de carga, usabilidad, compatibilidad completa y despliegue.

**¿Quién escribió el código?** Fue preparado con asistencia de IA. Nuestra responsabilidad es estudiarlo, ejecutarlo, validar los resultados y explicar cada parte, de acuerdo con las reglas del curso.
