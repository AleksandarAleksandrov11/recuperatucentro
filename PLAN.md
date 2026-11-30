# Plan · Landing Recupera tu Centro

Landing de captación para los anuncios de Meta de Lorena Ibáñez. Una sola conversión: el
formulario de cuatro preguntas, que guarda el lead, dispara el `Lead` (píxel y API de conversiones)
y abre WhatsApp con el mensaje escrito para Lorena.

## Material de partida

- **Base técnica:** `vsl-rehabilitywod` (Astro 5 + Tailwind 4 + `@astrojs/vercel`, `/api/lead`,
  `/api/lead-capi`, `/api/event-capi`, consentimiento, píxel, `qa-server`, scripts de QA).
- **Pomposo y Peligroso:** tarjeta que anima su alto, gracias en la tarjeta, WhatsApp automático,
  reintento de leads en `localStorage`, test de fugas, tests del Apps Script con servicios simulados.
- **Vytal:** legales sencillos y configuración centralizada (`src/config/site.ts`).
- **VDN:** ritmo de secciones con fotos grandes.
- **Contenido:** no hay PDF del webinar en `source/webinar/`, así que los textos salen del Anexo A
  del brief. Las capturas de Amaia, Yolanda y Gloria no existen todavía: sus casos van como tarjetas
  de texto escritas por Lorena (con el resumen del webinar, sin inventar citas) y, aparte, se usan
  tres capturas reales de WhatsApp sin nombre que Lorena ya publicaba en su web anterior.

## Secciones (en este orden)

1. **Header** sticky: logotipo tipográfico + botón "Hablar con Lorena". Sin menú.
2. **Hero:** titular "Deja de repetir lo que no es tuyo.", subtítulo, CTA y una línea pequeña.
   - Móvil: foto horizontal 4:3 a sangre arriba (texto siempre sobre crema, sin velos), después
     el texto. El formulario empieza antes de 844 px en un iPhone 14.
   - Escritorio: texto a la izquierda y foto 4:5 con esquinas suaves a la derecha (media pantalla).
3. **Formulario:** "Cuéntame en un minuto qué te está pasando" + tres líneas de cómo funciona.
   Tarjeta blanca sobre lino, una pregunta cada vez.
4. **¿Te suena?** (lino): seis situaciones con un trazo fino en oro + foto de la libreta y el té.
   Cierre: "No estás rota. Estás siendo leal a algo que no es tuyo."
5. **Saber no es liberar** (petróleo): por qué entender no basta, los dos pilares, qué incluye el
   proceso, foto del bosque con luz.
6. **Lo que dicen ellas** (crema): Amaia, Yolanda, Gloria y Laura en tarjetas de texto + tres
   capturas reales de WhatsApp (ampliables con `<dialog>`). Carrusel con `scroll-snap` en móvil,
   rejilla en escritorio.
7. **Quién soy** (lino): imagen vertical sin persona (hueco del retrato de Lorena) + texto corto.
8. **Para ti si / No es para ti** (crema): dos columnas.
9. **Preguntas frecuentes** (lino): `<details>` con una abierta como máximo.
10. **Cierre** (petróleo): foto del campo de trigo, preguntas del final del webinar, guía de regalo,
    CTA en oro con texto petróleo y la línea de plazas limitadas.
11. **Footer** (petróleo oscuro): logo, quién es Lorena, aviso sanitario, legales, © año.
12. **Barra fija móvil** con el CTA, que se oculta con el formulario a la vista, con teclado o con
    el banner de cookies abierto.

## Tipografía

- **Titulares: Cormorant Garamond 600.** Es la serif más tranquila y elegante de las dos y casa
  con el tono del webinar (que usa una serif clásica). Su punto débil es el ojo medio pequeño:
  se compensa con tamaños algo mayores (34 px en el hero móvil, 30 px en titulares de sección) y
  peso 600, no 500. Fraunces se lee algo mejor en tamaños pequeños, pero tiene un carácter más
  "editorial moderno" que no encaja con la marca.
- **Texto: Lato 400/700**, continuidad con la web actual.
- Autoalojadas con `@fontsource`, solo latín, `font-display: swap`, precarga de Cormorant 600 y
  Lato 400, y fuentes de reserva con `size-adjust` (Georgia y Arial) para que no salte nada.

## Colores

Los del brief (`--petroleo` #023B45, `--oro` #C0A058, `--arena` #DED0A9, `--crema` #F6F1EA,
`--lino` #EBE1D8, `--tinta` #1F2A2C...). Botón principal petróleo con texto blanco sobre claro; oro
con texto petróleo sobre petróleo. El oro solo en líneas finas, el progreso y el botón del cierre.

## Fotos (Pexels, ver `source/fotos/README.md`)

| Archivo               | Foto                                                           | Encuadre                          |
| --------------------- | -------------------------------------------------------------- | --------------------------------- |
| `hero-movil.jpg`      | Mujer junto a la ventana con una taza, de perfil, jersey crema | 4:3, cabeza en el tercio superior |
| `hero-escritorio.jpg` | La misma                                                       | 4:5, de la cabeza a la taza       |
| `te-suena.jpg`        | Manos, libreta y té                                            | 3:2                               |
| `metodo.jpg`          | Camino entre árboles con rayos de luz                          | 4:5                               |
| `quien-soy.jpg`       | Butaca y plantas junto a una ventana                           | 4:5 (retrato futuro)              |
| `cierre.jpg`          | Mujer de espaldas en un campo de trigo                         | 4:5                               |

## Datos y medición

- `/api/lead` valida, limpia y reenvía al Apps Script con el secreto. Sin JS: `<form>` nativo y
  redirección a `/gracias`, que abre WhatsApp sola con `meta refresh`.
- Hoja **Leads** sin IDs de Meta; idempotencia en el Apps Script con `CacheService` por `event_id`
  (sin guardarlo en la hoja).
- Píxel solo con consentimiento de marketing; CAPI con el mismo `event_id`. `Lead` antes de salir a
  WhatsApp, `Contact` justo antes de abrirlo.

## Orden de trabajo

1. Referencias, fotos y este plan.
2. Base del proyecto.
3. Secciones.
4. Formulario, API y Apps Script.
5. Cookies, píxel, CAPI y analítica.
6. Legales, 404, gracias, SEO y favicons.
7. QA y revisión crítica.
8. README y PENDIENTES.
