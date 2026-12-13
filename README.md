# Recupera tu Centro · Landing para Meta Ads

Landing de captación para los anuncios de Meta de **Recupera tu Centro**, el programa de
**Lorena Ibáñez** para mujeres que quieren dejar de repetir los patrones heredados de su familia.
Dominio: **recuperatucentro.com**. Regalo: su taller de 12 minutos, gratis por tiempo limitado.

Una sola conversión: un formulario de cinco preguntas. Al enviarlo, el lead se guarda en Google
Sheets (con aviso por email a `aaswebmarketing@gmail.com`), se registra el `Lead` en Meta (píxel y
API de conversiones, con el mismo `event_id`) y se abre WhatsApp con un mensaje escrito para Lorena.
No hay ningún enlace de salida antes de enviar (ni WhatsApp, ni redes, ni teléfono).

Lo que falta para lanzar está en [`PENDIENTES.md`](PENDIENTES.md).

## Stack

- **Astro 5** (salida estática) + **TypeScript strict** + **Tailwind CSS 4** (tokens en
  `src/styles/global.css`), adaptador `@astrojs/vercel`. JavaScript de cliente sin framework
  (≈ 13 KB gzip en total).
- Funciones de Vercel: `/api/lead`, `/api/lead-capi`, `/api/event-capi` y la página `/gracias`
  (solo para el envío sin JavaScript).
- Google Apps Script + Google Sheets para los leads (`apps-script/`).
- Vercel Web Analytics y Speed Insights (sin cookies).
- Fuentes autoalojadas con `@fontsource`: **Cormorant Garamond 600** (titulares) y **Lato 400/700**.
- QA: ESLint, Prettier, `astro check`, `html-validate`, Playwright (Chromium, WebKit y Firefox),
  `@axe-core/playwright`, Lighthouse.

## Arrancar

```bash
npm install
npm run dev          # desarrollo en http://localhost:4321 (el formulario funciona en modo mock)
npm run build        # build de producción para Vercel
npm run preview      # build con @astrojs/node servido con las cabeceras y la CSP de vercel.json
```

Node 20.3 o superior. Sin variables de entorno la web funciona: el formulario responde bien, pero
el lead **no se guarda** y queda un aviso en los logs.

## Variables de entorno (Vercel → Settings → Environment Variables)

| Variable               | Dónde                | Para qué                                                                                       |
| ---------------------- | -------------------- | ---------------------------------------------------------------------------------------------- |
| `SITE_URL`             | Production y Preview | URL pública sin barra final: `https://www.recuperatucentro.com`. Canonical, OG y sitemap.      |
| `GOOGLE_SCRIPT_URL`    | Production y Preview | URL de la aplicación web del Apps Script (acaba en `/exec`). Nunca llega al navegador.         |
| `LEAD_SECRET`          | Production y Preview | Cadena larga y aleatoria; la misma que la propiedad `LEAD_SECRET` del Apps Script.             |
| `PUBLIC_META_PIXEL_ID` | Production           | ID del píxel (alternativa a ponerlo en `src/config/site.ts`). Sin él no se carga nada de Meta. |
| `META_CAPI_TOKEN`      | Production           | Token de la API de conversiones. Sin él no se envía nada a Meta desde el servidor.             |
| `META_TEST_EVENT_CODE` | **Solo Preview**     | Código de "Probar eventos". En producción se ignora.                                           |
| `CAPI_SIGNING_SECRET`  | Opcional             | Firma del lead para `/api/lead-capi`. Si no existe se usa `LEAD_SECRET`.                       |
| `LEAD_MOCK`            | Solo local           | `1` = no envía nada a Google (registra el lead en consola, teléfono enmascarado).              |

Ejemplo en [`.env.example`](.env.example). Tras cambiar una variable hay que volver a desplegar.

## Dominio y DNS

**Hoy `recuperatucentro.com` apunta a GoHighLevel** (la página del taller gratuito y la raíz, que da
404). Al cambiar los DNS a Vercel, la página antigua deja de verse; `/taller-recupera-tu-centro-org`
redirige a la home nueva.

1. Vercel → proyecto → Settings → Domains: añadir `recuperatucentro.com` y `www.recuperatucentro.com`.
   `www.recuperatucentro.com` es el principal (Connect to an environment: Production) y
   `recuperatucentro.com` se marca como redirección (308) a `www.recuperatucentro.com` (dominio
   canónico, con www). La redirección solo se configura ahí: si `vercel.json` también la tuviera y
   en Vercel estuviera al revés, se formaría un bucle y la web no cargaría.
2. En el registrador del dominio, quitar los registros que apuntan a GoHighLevel y poner los que
   muestra Vercel en esa pantalla. Normalmente:
   - `recuperatucentro.com` → registro **A** a `76.76.21.21`
   - `www` → **CNAME** a `cname.vercel-dns.com`
     (Usa siempre los valores exactos que indique Vercel para el proyecto.)
3. Si el correo del dominio usa registros MX o TXT, **no tocarlos**: solo cambian A y CNAME.
4. Esperar a que Vercel marque el dominio como válido (HTTPS automático).

## Conectar el Apps Script

Paso a paso en [`apps-script/README-apps-script.md`](apps-script/README-apps-script.md). Resumen:
hoja nueva → Extensiones → Apps Script → pegar `apps-script/Code.gs` → propiedad `LEAD_SECRET`
→ ejecutar `testLead` (crea las pestañas **Leads** y **Resumen** y una fila PRUEBA que
hay que borrar) → Implementar como aplicación web (Ejecutar como: yo; acceso: cualquier usuario) →
`GOOGLE_SCRIPT_URL` y `LEAD_SECRET` en Vercel.

La hoja **Leads** tiene, en este orden: Fecha y hora · Nombre · WhatsApp · Qué se repite · En sus
palabras (lo que cuenta si elige «Otra cosa») · En su familia · Terapia previa · utm_source · utm_medium · utm_campaign · utm_content · utm_term ·
Estado. **Ningún ID de Meta** (ni fbclid, fbc, fbp, event_id ni IDs de anuncio).

## Meta: píxel y API de conversiones

- Píxel **Impulso 360 - Recupera tu centro** (`955889623455481`, en `src/config/site.ts`), el mismo
  de los anuncios anteriores.
- El píxel se carga **solo tras aceptar las cookies de marketing** y solo si hay ID. Al retirar el
  consentimiento: `fbq('consent','revoke')` y se borran `_fbp` y `_fbc`. Sin `<noscript>`.
- Eventos: `PageView` (al aceptar o al cargar con consentimiento), `ViewContent` (primera vez que
  se ve el formulario), `FormStart` y `FormStep` (custom, con `step` y `step_name`), `Lead` (solo
  cuando el servidor confirma que lo ha guardado, nunca con el campo trampa relleno ni dos veces por
  envío, con `content_name: 'Taller gratuito'`, `eventID` y sin nombre ni teléfono) y `Contact` (justo antes de abrir
  WhatsApp). PageView y ViewContent van también por la API de conversiones con el mismo `event_id`.
- API de conversiones: **inactiva** mientras no haya `META_CAPI_TOKEN` (ver PENDIENTES antes de
  activarla). Si se activa, manda el `Lead` de todos los envíos con `fn`, `ph` y `country` en
  SHA-256 y el mismo `event_id` que el píxel (Meta deduplica). Nunca las respuestas.
- El `Lead` sale siempre **antes** de abrir WhatsApp (unos 700 ms entre el Lead y la navegación,
  con `sendBeacon` o `fetch` con `keepalive`). Comprobado también con red 3G lenta.
- Otros píxeles (TikTok, Google): hueco preparado en `loadMarketingTags()` de
  `src/scripts/pixel.ts`, con el mismo consentimiento (y su dominio en la CSP de `vercel.json`).

**Cómo probarlo:** con el ID y el token puestos, desplegar en Preview con `META_TEST_EVENT_CODE`,
abrir el Administrador de eventos → Probar eventos, aceptar cookies, rellenar el formulario y
comprobar `PageView`, `ViewContent`, `FormStart`, `FormStep`, `Lead` (navegador y servidor,
deduplicado) y `Contact`. En local, `npm run qa:pixel` hace lo mismo con la librería real de Meta
interceptada (no llega nada a Meta).

## Plantilla UTM para cada anuncio

En el anuncio → Parámetros de URL:

```
utm_source={{site_source_name}}&utm_medium=paid_social&utm_campaign={{campaign.name}}&utm_content={{ad.name}}&utm_term={{adset.name}}
```

La pestaña **Resumen** de la hoja cuenta los leads por campaña (`utm_campaign`) y por anuncio
(`utm_content`).

## Dónde se edita cada cosa

| Qué                                                                                       | Dónde                                                                                |
| ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| Píxel, WhatsApp, dominio, datos legales, regalo, plazo de respuesta, modalidad, `noindex` | `src/config/site.ts`                                                                 |
| Preguntas y opciones del formulario, validación del teléfono, mensaje de WhatsApp         | `src/lib/lead.ts` (el Apps Script acepta cualquier opción: no hay que tocarlo)       |
| Preguntas frecuentes                                                                      | `src/data/faq.ts`                                                                    |
| Testimonios (carrusel)                                                                    | `src/data/testimonials.ts` (capturas originales recortadas en `source/testimonios/`) |
| Fotos (y su encuadre y texto alternativo)                                                 | `src/assets/fotos/` y `src/data/fotos.ts` · guía en `source/fotos/README.md`         |
| Textos de cada sección                                                                    | `src/components/*.astro` (un componente por sección)                                 |
| Colores, tipografía, espaciados                                                           | `src/styles/global.css`                                                              |
| Legales                                                                                   | `src/pages/aviso-legal.astro`, `privacidad.astro`, `cookies.astro`                   |
| Cabeceras, CSP, redirecciones                                                             | `vercel.json`                                                                        |
| Logo y favicons                                                                           | `src/components/Logo.astro`, `public/favicon.svg` y `node scripts/favicons.mjs`      |

## Decisiones de diseño

- **Tipografía.** Titulares en **Cormorant Garamond 600**: la serif más serena de las dos
  propuestas y la más cercana a la serif clásica del webinar. Su ojo medio es pequeño, así que va
  en peso 600 (no 500) y algo más grande en móvil (34 px en el hero, 30 px en titulares de sección),
  donde se lee bien. Fraunces se lee un poco mejor en tamaños pequeños, pero su aire editorial
  moderno encaja peor con la marca. Texto en **Lato** (continuidad con su web), 17 px en móvil y
  18 px en escritorio, interlineado 1,6 y líneas de unos 62 caracteres como máximo.
- **Colores** de su web y del webinar: fondo crema, secciones alternas en lino y tres bloques en
  petróleo (método, cierre y footer). El oro solo en líneas finas, la barra de progreso y el botón
  sobre petróleo.
- **Botones**: petróleo con texto blanco sobre fondos claros; oro con texto petróleo sobre petróleo.
  Blanco sobre oro **no se usa** (2,5:1, no pasa AA).
- **Hero**: Lorena en el jardín; en móvil la foto va arriba a sangre, centrada en ella, y el texto siempre sobre crema (se lee perfecto, sin
  velos); la sección del formulario empieza a 750 px del inicio en un iPhone 14 (menos de una pantalla). En escritorio, texto a la
  izquierda y foto a la derecha.
- **Sin badges, eyebrows, emojis ni guiones largos** (un test lo comprueba sobre `dist/`).

## Contraste (`npm run qa:contrast`)

Todos los pares de color en uso cumplen WCAG AA:

| Texto                 | Fondo           | Contraste | Uso                          |
| --------------------- | --------------- | --------- | ---------------------------- |
| tinta `#1F2A2C`       | crema `#F6F1EA` | 13,11     | Texto                        |
| tinta                 | lino `#EBE1D8`  | 11,43     | Texto en lino                |
| tinta-suave `#5B6365` | crema           | 5,47      | Texto secundario             |
| tinta-suave           | lino            | 4,77      | Texto secundario en lino     |
| petróleo `#023B45`    | crema           | 10,90     | Titulares y enlaces          |
| blanco                | petróleo        | 12,25     | Botón principal              |
| petróleo              | oro `#C0A058`   | 4,91      | Botón sobre petróleo         |
| crema                 | petróleo        | 10,90     | Texto en secciones petróleo  |
| claro-suave `#C9D3D2` | petróleo        | 8,01      | Texto secundario en petróleo |
| arena `#DED0A9`       | petróleo        | 7,99      | Guía de regalo               |
| error `#A23A1A`       | blanco          | 6,65      | Errores del formulario       |
| blanco                | oro             | 2,50      | **No se usa**                |

La tabla completa (25 pares, también bordes de campos e interruptores) la imprime el script.

## Rendimiento (Lighthouse, `npm run qa:lighthouse`, mediana de 3)

|                           | Performance | Accesibilidad | Buenas prácticas | SEO | LCP   | CLS    |
| ------------------------- | ----------- | ------------- | ---------------- | --- | ----- | ------ |
| Móvil (4G lenta simulada) | 100         | 100           | 100              | 100 | 1,8 s | 0      |
| Escritorio                | 100         | 100           | 100              | 100 | 0,4 s | 0,0001 |

Foto del hero en móvil: AVIF de 70 KB (a 3x). JS de cliente: ≈ 13 KB gzip. Informes en
`source/qa/lighthouse/`.

## QA

`npm run qa:todo` ejecuta todo (tarda unos 30 minutos). Por partes:

| Script                                          | Qué comprueba                                                                                                                                                                                                                        |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `npm test`                                      | Reglas del formulario (`tests/unit`) y Apps Script con los servicios de Google simulados (`apps-script/test`).                                                                                                                       |
| `npm run qa:build`                              | Build de QA (adaptador node y un ID de píxel de prueba). Lo necesitan los demás.                                                                                                                                                     |
| `npm run test:static`                           | Test de fugas sobre `dist/`: ningún enlace externo salvo legales y referencias en los legales, sin `wa.me` ni `tel:` en ningún `href`, todos los CTA al formulario, sin guiones largos, emojis, menciones a IA, ni scripts en línea. |
| `npm run validate:html`                         | `html-validate` en todas las páginas.                                                                                                                                                                                                |
| `npm run qa` (`-- --engine=webkit` / `firefox`) | 17 tamaños de pantalla: sin scroll horizontal, nada fuera de pantalla, botones en una línea, header sin solapes, fotos cargadas, formulario a menos de una pantalla, barra fija, banner de cookies y axe en todas las páginas.       |
| `npm run qa:nav`                                | Todos los CTA llevan al formulario, enfocan la pregunta pendiente y registran `cta_click`.                                                                                                                                           |
| `npm run qa:pixel`                              | Píxel con la librería real de Meta interceptada: consentimiento, eventos, `eventID`, Lead antes de WhatsApp (también con 3G lenta), revocación y reintento de leads fallidos.                                                        |
| `npm run qa:sheets`                             | La web real contra `Code.gs` ejecutado en local: campos, fila, email, sin IDs de Meta, saneado, duplicados, envío sin JS y errores de configuración.                                                                                 |
| `npm run qa:browsers`                           | Navegadores internos de Instagram y Facebook (iOS con WebKit, Android con Chromium): flujo completo hasta WhatsApp.                                                                                                                  |
| `npm run qa:contrast`                           | Contraste de todos los pares de color.                                                                                                                                                                                               |
| `npm run qa:capturas`                           | Capturas de cada dispositivo en `source/qa/capturas/`.                                                                                                                                                                               |

Las capturas finales están en `source/qa/capturas/` (por dispositivo) y
`source/qa/capturas/navegadores/` (Instagram y Facebook).

## Estructura

```
apps-script/        Code.gs, README-apps-script.md y tests
public/             favicons y manifest
scripts/            QA (qa, nav-audit, pixel-check, sheets-e2e, mobile-browsers, lighthouse, contrast,
                    capturas), servidor local de QA y utilidades (fotos, favicons)
source/             fotos originales, material de la web anterior, capturas e informes de QA
src/assets/fotos/   fotos recortadas (sustituibles por las de Lorena con el mismo nombre)
src/components/     una sección por componente
src/config/site.ts  todo lo editable
src/data/           FAQ, testimonios y fotos
src/lib/            reglas del lead, API de conversiones, utilidades del servidor
src/pages/          home, legales, 404, gracias, og.jpg, robots, sitemap y /api
src/scripts/        formulario, consentimiento, píxel, CTA, barra fija, atribución, analítica
tests/              unitarios y test de fugas
```
