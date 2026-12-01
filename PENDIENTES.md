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

- [x] **Datos legales**: Lorena Ibáñez Lacalle, NIF 44634658F, Calle Iturchipia, 17, 31250 Oteiza
      (Navarra), recuperatucentro@gmail.com (`src/config/site.ts`). El email solo aparece como texto
      en los legales, nunca como enlace.
- [x] **Fotos de Lorena**: la del jardín en el hero y la del bosque en "Quién soy".
- [ ] **Más fotos de Lorena** para sustituir las de banco que quedan (¿Te suena?, método y cierre):
      por ejemplo, Lorena en una sesión, sus manos con un cuaderno o un espacio suyo. Y una del jardín
      en más resolución (la actual mide 1448 px): en móviles grandes el hero se ve algo blando.
- [x] **Logo**: el árbol del logo oficial, recortado y sin fondo, junto a "Recupera tu Centro"
      (también en los favicons). Si hay un vector (SVG o PDF) se ve aún más nítido.
- [ ] **Taller gratuito.** La web lo ofrece al enviar el formulario ("Cómo dejar de repetir los
      mismos patrones en el amor") y el mensaje de WhatsApp dice "quiero ver el taller gratuito":
      **Lorena tiene que responder con el enlace al vídeo**. Si se prefiere que la web lo muestre
      directamente, pasadme el enlace y lo pongo en `taller.url` de `src/config/site.ts`.
- [ ] **Permisos de los testimonios** (carrusel, `src/data/testimonials.ts`): confirmar que
      **Belén, Mónica, María Isabel, Manuela y Javiera** dan permiso para salir con su nombre de pila
      en una web pública con anuncios, y las autoras de los cuatro mensajes sin nombre también. Si
      alguna no quiere, se quita su entrada. Los textos están reescritos a partir de sus mensajes y
      de los casos del webinar: conviene que Lorena les dé el visto bueno.
- [ ] **Modalidad de las sesiones** (online, presencial o ambas). Ahora la web no lo dice.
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
- **Enfoque**: la web vende **Recupera tu centro de pareja** (el programa nuevo de Lorena), con los
  textos de sus webinars de 7 y 10 minutos y de la presentación: hero "Deja de repetir la misma
  historia en el amor", las tres claves y el plan de tres meses. No se mencionan la edad (+40) ni
  el precio, los bonos o la garantía: Meta revisa la landing y no conviene afirmar atributos
  personales de quien la lee.
- **Cuatro preguntas**. Las opciones del paso 1 son ahora las del programa de pareja. **El Apps
  Script valida esas opciones: hay que pegar el `Code.gs` actual** (si ya estaba pegado el
  anterior, rechazaría los leads nuevos).
- **Testimonios**: un solo carrusel infinito que se mueve solo hacia la izquierda (como se pidió).
  Se para al pasar el ratón, al tocarlo y con un botón de pausa (accesibilidad); con "reducir
  movimiento" activado no se mueve y se desliza a mano.
