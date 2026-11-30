# Apps Script: guardar los leads en Google Sheets

La web no escribe directamente en la hoja. Cada solicitud va así:

```
navegador → /api/lead (Vercel: valida, limpia y añade el secreto) → Apps Script (doPost) → hoja "Leads" + email
```

La URL del Apps Script y el secreto **solo** están en las variables de entorno de Vercel. Nunca llegan
al navegador ni están en el código.

## Qué hace el script

- Comprueba el secreto (`LEAD_SECRET`). Sin él, no guarda nada.
- Valida y limpia los datos (longitudes, valores permitidos, fórmulas: un texto que empiece por
  `=`, `+`, `-` o `@` se guarda como texto).
- Guarda una fila en la hoja **Leads**, una sola vez por solicitud (si la web reintenta el envío, no
  se duplica). Usa `LockService` para que dos envíos a la vez no se pisen.
- Envía un email a `NOTIFY_EMAIL` (por defecto `aaswebmarketing@gmail.com`) con el asunto
  "Nuevo lead Recupera tu Centro: {nombre}", los datos y un botón para escribirle por WhatsApp.
- Responde `{ "ok": true }` o `{ "ok": false, "error": "..." }`.

**La hoja no guarda ningún ID de Meta** (ni `fbclid`, `fbc`, `fbp`, `event_id`, ni IDs de anuncio,
conjunto o campaña). Los UTM con los nombres de campaña, anuncio y conjunto sí.

### Columnas de la hoja Leads

|     | Columna                                                     | Qué contiene                                                                      |
| --- | ----------------------------------------------------------- | --------------------------------------------------------------------------------- |
| A   | Fecha y hora                                                | `dd/MM/yyyy HH:mm`, hora de Madrid                                                |
| B   | Nombre                                                      | Solo el nombre                                                                    |
| C   | WhatsApp                                                    | En formato internacional (+34...), como texto                                     |
| D   | Qué se repite                                               | Respuesta del paso 1                                                              |
| E   | Terapia previa                                              | Respuesta del paso 2                                                              |
| F-J | utm_source, utm_medium, utm_campaign, utm_content, utm_term | De qué anuncio viene                                                              |
| K   | Estado                                                      | Desplegable con color: Nuevo, Contactada, Conversación hecha, Clienta, Descartada |
| L   | Notas                                                       | Para escribir lo que quieras                                                      |
| M   | Dispositivo                                                 | Móvil, Tablet u Ordenador                                                         |
| N   | Landing                                                     | Página desde la que se envió (sin parámetros)                                     |

La pestaña **Resumen** muestra los leads de hoy, de los últimos 7 días, los pendientes de contactar
(Estado = Nuevo), el total, y los totales por respuesta del paso 1, por campaña (`utm_campaign`), por
anuncio (`utm_content`) y por terapia previa. Son fórmulas: se actualizan solas.

## Instalación paso a paso (una sola vez)

1. **Crea la hoja.** En Google Drive (con la cuenta de Aleks): Nuevo → Hojas de cálculo de Google.
   Llámala, por ejemplo, "Leads Recupera tu Centro". No hace falta crear pestañas: el script las crea.
2. **Abre el editor.** En la hoja: Extensiones → Apps Script.
3. **Pega el código.** Borra lo que haya en `Código.gs` y pega todo el contenido de
   `apps-script/Code.gs` de este repositorio. Guarda (icono del disquete).
4. **Crea el secreto.** Genera una cadena larga y aleatoria, por ejemplo en un terminal:
   `openssl rand -hex 32` (o cualquier generador de contraseñas, 40 caracteres o más, sin espacios).
5. **Pon las propiedades.** En el editor: Configuración del proyecto (rueda dentada) → Propiedades
   del script → Añadir propiedad:
   - `LEAD_SECRET` = la cadena del paso 4.
   - `NOTIFY_EMAIL` = `aaswebmarketing@gmail.com` (opcional: es el valor por defecto).
6. **Da permisos y prueba.** Vuelve al editor, elige la función `testLead` en el desplegable de
   arriba y pulsa **Ejecutar**. Google pedirá permisos (hoja, email y caché): acéptalos con la cuenta
   de Aleks. Se crean las pestañas **Leads** y **Resumen**, aparece una fila con el nombre
   **PRUEBA** y llega un email a `aaswebmarketing@gmail.com`. **Borra esa fila** después.
7. **Publica la aplicación web.** Implementar → Nueva implementación → tipo **Aplicación web**:
   - Descripción: "Leads landing".
   - Ejecutar como: **Yo** (la cuenta de Aleks).
   - Quién tiene acceso: **Cualquier usuario** (la protección es el secreto, no el acceso).
   - Implementar y copia la **URL de la aplicación web** (acaba en `/exec`).
8. **Conecta Vercel.** En el proyecto de Vercel → Settings → Environment Variables (Production y
   Preview):
   - `GOOGLE_SCRIPT_URL` = la URL del paso 7.
   - `LEAD_SECRET` = la misma cadena del paso 4.
     Vuelve a desplegar (Deployments → los tres puntos del último → Redeploy).
9. **Comprueba.** Abre la URL del paso 7 en el navegador: debe responder `{"ok":true,"status":"up"}`.
   Después haz un envío real desde la web con el nombre **PRUEBA** y el teléfono `600000000`, mira
   que llega a la hoja y el email, y borra la fila.

## Si cambias el código

Pega el nuevo `Code.gs`, guarda y ve a **Implementar → Gestionar implementaciones → lápiz →
Versión: Nueva versión → Implementar**. La URL no cambia, así que no hay que tocar Vercel.

## Funciones que puedes ejecutar desde el editor

- `testLead`: inserta una fila **PRUEBA** y manda el aviso (bórrala después).
- `rebuildSummary`: vuelve a crear la pestaña **Resumen** si se ha borrado o estropeado.

## Si algo falla

- **No llegan leads y en Vercel (Logs) aparece "falta GOOGLE_SCRIPT_URL" o "falta LEAD_SECRET":**
  falta esa variable en Vercel. La web responde bien a la usuaria, pero el lead no se guarda: ponla y
  vuelve a desplegar.
- **En Vercel aparece "El Apps Script no confirmó el guardado ... unauthorized":** el `LEAD_SECRET`
  de Vercel y el del script no son iguales.
- **"invalid_phone", "invalid_name"...:** el dato no ha pasado la validación (la web valida lo
  mismo, así que no debería ocurrir).
- **No llega el email pero sí la fila:** revisa la carpeta de spam y que `NOTIFY_EMAIL` está bien
  escrito. El límite diario de emails de Apps Script (100 en cuentas gratuitas) sobra para esta web.

## Pruebas

`npm run test:apps-script` ejecuta `apps-script/test/code.test.mjs`: carga `Code.gs` con los
servicios de Google simulados y comprueba columnas, saneado, secreto, duplicados, email y `testLead`.
