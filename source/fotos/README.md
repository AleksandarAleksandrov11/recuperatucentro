# Fotos

Las fotos de **Lorena** (facilitadas por ella el 1 de diciembre de 2026) van en el hero y en
"Quién soy". Las de ambiente son de **Pexels** (licencia Pexels: uso comercial gratuito, sin
atribución obligatoria, se pueden recortar y modificar; no se pueden vender tal cual ni dar a
entender que la persona que aparece respalda la marca). Se irán sustituyendo por fotos de Lorena.

Los originales están en `source/fotos/originales/`. El script `npm run fotos`
(`scripts/fotos.mjs`) los recorta al encuadre de cada sección y los guarda en `src/assets/fotos/`
con un nombre por función.

| Archivo en `src/assets/fotos/` | Sección | Origen | Autor | Licencia |
|---|---|---|---|---|
| `hero-movil.jpg` (4:3, centrada en ella), `hero-escritorio.jpg` (4:5) | Hero | `originales/lorena-jardin.jpg` | Lorena Ibáñez | Propia |
| `quien-soy.jpg` (4:5) | Quién soy | `originales/lorena-bosque.jpg` | Lorena Ibáñez | Propia |
| `te-suena.jpg` | ¿Te suena? | https://www.pexels.com/photo/photo-of-person-holding-cup-3363111/ | Alina Vilchenko (Pexels) | Pexels |
| `metodo.jpg` | Saber no es liberar | https://www.pexels.com/photo/pathway-between-overgrown-trees-in-sun-rays-in-forest-7512583/ | Mathias Reding (Pexels) | Pexels |
| `cierre.jpg` | Cierre | https://www.pexels.com/photo/woman-in-white-t-shirt-and-skirt-walking-in-golden-field-26997897/ | Ruxanda Scutelnic (Pexels) | Pexels |

Licencia de Pexels: https://www.pexels.com/license/

Las fotos de banco solo muestran ambientes o mujeres anónimas: nunca se presentan como Lorena ni
como clientas.

## Logo

`src/assets/marca/arbol.png` es el árbol del logo oficial de Lorena
(`source/marca/logo-bioneuroconsteladora.jpg`), recortado y con el fondo transparente. Se usa en el
logotipo junto a "Recupera tu Centro" y en los favicons (`node scripts/favicons.mjs`).

## Testimonios

En la web van como texto (carrusel), reescritos a partir de mensajes reales y de los casos del
webinar (`src/data/testimonials.ts`). Las capturas de WhatsApp, recortadas al bocadillo del mensaje
y sin nombres, números ni fotos de perfil, están en `source/testimonios/capturas/` por si se quieren
usar en anuncios. **Los originales no se suben**: el repositorio es público y varias capturas
muestran la foto de perfil de una clienta o restos de nombres tachados.

## Cómo poner las fotos de Lorena

1. Recorta la foto con el mismo formato que la que sustituye:
   - `hero-movil.jpg`: horizontal 4:3 (por ejemplo 1600 x 1200), con la persona centrada.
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

- `retrato-lorena-web-anterior.jpg`: el mismo retrato del bosque que ahora se usa en "Quién soy"
  (la versión buena es `originales/lorena-bosque.jpg`).
- `logo-bioneuroconsteladora.png`: el logo de árbol (la versión buena está en `source/marca/`).
- `portada-guia-3-senales.jpg`: la portada de la guía de la landing anterior (ya no se usa).
- `testimonio-whatsapp-1..3.jpg`: capturas de testimonios de la web anterior.
