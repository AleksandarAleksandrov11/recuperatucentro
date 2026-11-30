# Fotos

Todas las fotos de la web son, por ahora, de **Pexels** (licencia Pexels: uso comercial gratuito,
sin atribución obligatoria, se pueden recortar y modificar; no se pueden vender tal cual ni dar a
entender que la persona que aparece respalda la marca). Se sustituirán por fotos reales de Lorena.

Los originales están en `source/fotos/originales/` (descargados a 2600 px de ancho). El script
`npm run fotos` (`scripts/fotos.mjs`) los recorta al encuadre de cada sección y los guarda en
`src/assets/fotos/` con un nombre por función.

| Archivo en `src/assets/fotos/` | Sección | Origen | Autor | Licencia |
|---|---|---|---|---|
| `hero-movil.jpg`, `hero-escritorio.jpg` | Hero (móvil 4:3, escritorio 4:5) | https://www.pexels.com/photo/cross-legged-sitting-woman-holding-cup-of-tea-looking-through-window-11012771/ | Вальдемар (Pexels) | Pexels |
| `te-suena.jpg` | ¿Te suena? | https://www.pexels.com/photo/photo-of-person-holding-cup-3363111/ | Alina Vilchenko (Pexels) | Pexels |
| `metodo.jpg` | Saber no es liberar | https://www.pexels.com/photo/pathway-between-overgrown-trees-in-sun-rays-in-forest-7512583/ | Mathias Reding (Pexels) | Pexels |
| `quien-soy.jpg` | Quién soy (hueco del retrato) | https://www.pexels.com/photo/houseplants-by-the-window-and-next-to-an-armchair-in-a-room-16269026/ | Beyzaa (Pexels) | Pexels |
| `cierre.jpg` | Cierre | https://www.pexels.com/photo/woman-in-white-t-shirt-and-skirt-walking-in-golden-field-26997897/ | Ruxanda Scutelnic (Pexels) | Pexels |

Licencia de Pexels: https://www.pexels.com/license/

En ninguna foto aparece una persona presentada como Lorena. En "Quién soy" hay una butaca junto a
una ventana, sin persona, con el encuadre vertical preparado para su retrato.

## Capturas de testimonios

`src/assets/testimonios/testimonio-whatsapp-*.jpg` son capturas reales de mensajes de WhatsApp que
Lorena publicó en su web anterior (`source/web-anterior/`). No llevan nombre. Hay que confirmar con
Lorena que se pueden usar en una web con anuncios (ver `PENDIENTES.md`).

## Cómo poner las fotos de Lorena

1. Recorta la foto con el mismo formato que la que sustituye:
   - `hero-movil.jpg`: horizontal 4:3 (por ejemplo 1600 x 1200). Cara en el tercio superior.
   - `hero-escritorio.jpg`, `metodo.jpg`, `quien-soy.jpg`, `cierre.jpg`: vertical 4:5 (por ejemplo 1600 x 2000).
   - `te-suena.jpg`: horizontal 3:2 (por ejemplo 2000 x 1333).
2. Guárdala en `src/assets/fotos/` con **el mismo nombre**, en JPG, de al menos 1600 px de ancho.
3. Si la cara queda cortada en algún tamaño, ajusta su `position` (equivale a `object-position`)
   en `src/data/fotos.ts`.
4. Cambia el texto alternativo (`alt`) en `src/data/fotos.ts`. Para el retrato de "Quién soy",
   algo como "Lorena Ibáñez en su consulta".
5. `npm run build` y revisa las capturas.

## Material de la web anterior (`source/web-anterior/`)

Descargado de https://recuperatucentro.com/taller-recupera-tu-centro-org como referencia:

- `retrato-lorena-web-anterior.jpg`: retrato de Lorena que aparece en su web y en la portada del
  webinar. No se usa todavía (el brief pide esperar a las fotos nuevas); si Aleks lo aprueba, se
  puede recortar a 4:5 y guardar como `src/assets/fotos/quien-soy.jpg`.
- `logo-bioneuroconsteladora.png`: el logo de árbol de colores que usa en sus materiales.
- `portada-guia-3-senales.jpg`: la portada de la guía de regalo.
- `testimonio-whatsapp-1..3.jpg`: capturas de testimonios (ver arriba).
