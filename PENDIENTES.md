# Pendientes

Todo lo que falta para lanzar los anuncios, y quién lo tiene que hacer. La web funciona igual
mientras tanto (ver README): sin píxel no se carga nada de Meta, sin token no se usa la API de
conversiones y sin Apps Script la usuaria ve la gracias y WhatsApp se abre, pero el lead **no se
guarda** (queda un aviso en los logs de Vercel).

## Aleks: conectar y publicar

- [ ] **Apps Script y hoja de leads.** Seguir `apps-script/README-apps-script.md`: crear la hoja,
      pegar `Code.gs`, poner `LEAD_SECRET` y `NOTIFY_EMAIL`, ejecutar `testLead` (y borrar la fila
      PRUEBA), publicar como aplicación web y poner `GOOGLE_SCRIPT_URL` y `LEAD_SECRET` en Vercel.
- [ ] **ID del Meta Pixel.** Pegarlo en `metaPixelId` de `src/config/site.ts` (o en la variable
      `PUBLIC_META_PIXEL_ID` de Vercel) y volver a desplegar. Ahora: `PENDIENTE_PIXEL_ID`.
- [ ] **Token de la API de conversiones.** `META_CAPI_TOKEN` en Vercel (Production). Se genera en
      el Administrador de eventos: el píxel → Configuración → API de conversiones → Generar token.
      Para probar: `META_TEST_EVENT_CODE` solo en Preview. Nunca en el repo ni en el chat.
- [ ] **Dominio.** Añadir `recuperatucentro.com` y `www.recuperatucentro.com` al proyecto de Vercel
      y cambiar los DNS (ver README, "Dominio y DNS"). **Hoy el dominio apunta a GoHighLevel**: al
      cambiar los DNS deja de verse la página antigua del taller
      (`/taller-recupera-tu-centro-org` redirige a la home nueva). Si el taller tiene que seguir
      vivo, hay que moverlo antes a otro subdominio.
- [ ] **Prueba real en producción** (cuando estén el Apps Script y el despliegue): un único envío
      con el nombre **PRUEBA** y el teléfono `600000000`. Comprobar que llega la fila a la hoja y el
      email a `aaswebmarketing@gmail.com`.
- [ ] **Borrar la fila PRUEBA** de la hoja después de esa prueba (y la de `testLead`).
- [ ] Con el token y `META_TEST_EVENT_CODE` puestos en Preview, comprobar en **Administrador de
      eventos → Probar eventos** que el `Lead` llega del navegador y del servidor con el mismo
      `event_id` (deduplicado).
- [ ] Abrir la web desde un anuncio real en un iPhone (Instagram) y un Android (Facebook) y
      comprobar que al enviar se abre WhatsApp solo. Aquí se ha probado con WebKit y Chromium
      emulando esos navegadores (`npm run qa:browsers`), no en dispositivos reales.
- [ ] Pegar la plantilla de parámetros de URL en cada anuncio (README, "Plantilla UTM").

## Lorena: datos y material

- [ ] **Datos legales** para el aviso legal y la privacidad (`src/config/site.ts`, `legal`):
      **NIF** (`PENDIENTE_NIF`), **domicilio** (`PENDIENTE_DOMICILIO`) y **email de contacto**
      (`PENDIENTE_EMAIL_CONTACTO`). Ahora las páginas legales muestran "[NIF pendiente]", etc. La
      web anterior no tenía ningún dato legal que aprovechar.
- [ ] **Retrato de Lorena para "Quién soy".** Ahora hay una butaca junto a una ventana (Pexels), sin
      ninguna persona. Formato vertical 4:5. En su web anterior hay un retrato suyo
      (`source/web-anterior/retrato-lorena-web-anterior.jpg`); si se puede usar, basta con
      recortarlo a 4:5 y guardarlo como `src/assets/fotos/quien-soy.jpg` (ver
      `source/fotos/README.md`).
- [ ] **Fotos reales de Lorena** para sustituir las de banco (hero, ¿Te suena?, método, cierre).
      Mismo nombre de archivo y formato: `source/fotos/README.md`.
- [ ] **Logo oficial.** Ahora hay un logotipo tipográfico provisional (círculo con un punto). En sus
      materiales usa un árbol de colores (`source/web-anterior/logo-bioneuroconsteladora.png`); si
      tiene un vector (SVG o PDF), se sustituye `src/components/Logo.astro`, `public/favicon.svg` y
      se ejecuta `node scripts/favicons.mjs`.
- [ ] **Permisos de los testimonios.** Confirmar que **Amaia, Yolanda, Gloria y Laura** dan permiso
      para aparecer con su nombre en una web pública con anuncios, y que las autoras de las **tres
      capturas de WhatsApp** (sin nombre, sacadas de su web anterior) también. Si alguna no quiere,
      se quita de `src/data/testimonials.ts`.
- [ ] **Capturas de WhatsApp del webinar** (Amaia, Yolanda y Gloria). No estaba el PDF
      (`source/webinar/WEBINAR_PLANTILLA.pdf`): sus casos van en texto, con la línea de contexto de
      Lorena. Cuando llegue el PDF, extraerlas (`pdfimages -png` o `pdftoppm -r 200`), guardarlas
      en `src/assets/testimonios/` y añadirlas a `MENSAJES` en `src/data/testimonials.ts`.
- [ ] **Modalidad de las sesiones** (online, presencial o ambas): `modalidad` en
      `src/config/site.ts`. Ahora la FAQ dice que se ve en la conversación por WhatsApp.
- [ ] **Plazo de respuesta.** Ahora: "normalmente en menos de 24 horas" (`plazoRespuesta` en
      `src/config/site.ts`). Confirmar.
- [ ] **Precio**: no se muestra en la web (como pide el brief). La FAQ dice que depende de lo que
      necesite cada mujer y se ve en la conversación.

## Textos legales (revisión profesional)

- [ ] `TODO (legal)` en `src/pages/privacidad.astro`: base legal del envío del `Lead` a Meta por la
      API de conversiones (nombre y teléfono cifrados, sin respuestas) y si debe ir en una casilla
      aparte.
- [ ] `TODO (legal)` en `src/pages/privacidad.astro`: plazo de conservación (ahora, como máximo 12
      meses desde la solicitud si no empieza el proceso).
- [ ] `TODO (legal)` en `src/pages/aviso-legal.astro`: datos de la titular.
- [ ] Revisar la primera capa de protección de datos bajo la casilla del formulario
      (`src/components/LeadForm.astro`).
- [ ] Revisión general de aviso legal, privacidad y cookies por un profesional.

## Decisiones y supuestos

- **WhatsApp**: el número no aparece en ningún botón ni enlace. Solo se usa en el JavaScript que
  abre WhatsApp tras el envío y como texto normal en la gracias ("Si no se ha abierto WhatsApp,
  escríbeme al +34 661 86 41 20").
- **Lead de la API de conversiones**: sale para todos los envíos (es la única conversión), también
  si se rechazan las cookies, pero en ese caso sin `fbp` ni la cookie `_fbc` (solo el `fbc` formado
  con el `fbclid` de la URL). Las visitas (PageView, ViewContent) solo se mandan con consentimiento.
  Pendiente de la revisión legal de arriba.
- **Analítica de Vercel**: no usa cookies, así que se carga salvo que se desactive en "Configurar".
- **/gracias sin JavaScript** abre WhatsApp con `meta refresh` al cabo de 1 segundo, como pide el
  brief. axe marca ese retardo (`meta-refresh`); es la única regla excluida y solo en esa página.
- **Validación del móvil español**: 6 o 7 y ocho cifras (como pide el brief). Se acepta
  `600000000` para poder hacer la prueba real.
- **Cuatro preguntas**, sin pregunta de filtro extra.
- **Hero**: titular "Deja de repetir lo que no es tuyo." (la propuesta del brief).
