/**
 * npm run fotos
 * Prepara las fotos de la web a partir de los originales de source/fotos/originales:
 * recorta cada una al encuadre de su sección y la guarda en src/assets/fotos con un nombre
 * por función. Astro genera después AVIF y WebP en varios tamaños.
 *
 * Para poner las fotos reales de Lorena basta con sustituir el archivo de src/assets/fotos
 * con el mismo nombre (y, si hace falta, ajustar su object-position en src/data/fotos.ts).
 * Este script solo hace falta para volver a recortar las fotos de banco.
 *
 * Recorte: fracciones del original (left, top, width, height), de 0 a 1.
 */
import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';

const SRC = 'source/fotos/originales';
const OUT = 'src/assets/fotos';

const FOTOS = [
  // Hero: Lorena en un jardín al atardecer (foto suya). Móvil 4:3 centrada en ella; escritorio 4:5.
  {
    file: 'lorena-jardin.jpg',
    out: 'hero-movil.jpg',
    crop: [0.2072, 0.0368, 0.6492, 0.6492],
    width: 1600,
  },
  {
    file: 'lorena-jardin.jpg',
    out: 'hero-escritorio.jpg',
    crop: [0.2935, 0.0368, 0.4751, 0.7919],
    width: 1600,
  },
  // Libreta y taza de té (Pexels 3363111).
  { file: 'pexels-3363111.jpg', out: 'te-suena.jpg', crop: [0, 0, 1, 1], width: 2000 },
  // Luz entre los árboles (Pexels 7512583).
  { file: 'pexels-7512583.jpg', out: 'metodo.jpg', crop: [0, 0.08, 1, 0.8333], width: 1600 },
  // Quién soy: retrato de Lorena en el bosque (foto suya), vertical 4:5.
  { file: 'lorena-bosque.jpg', out: 'quien-soy.jpg', crop: [0.0519, 0, 0.8962, 1], width: 1600 },
  // Mujer de espaldas en un campo de trigo (Pexels 26997897).
  { file: 'pexels-26997897.jpg', out: 'cierre.jpg', crop: [0, 0.1, 1, 0.8333], width: 1600 },
];

await mkdir(OUT, { recursive: true });
for (const f of FOTOS) {
  const img = sharp(`${SRC}/${f.file}`);
  const { width = 0, height = 0 } = await img.metadata();
  const [l, t, w, h] = f.crop;
  const region = {
    left: Math.round(l * width),
    top: Math.round(t * height),
    width: Math.min(Math.round(w * width), width - Math.round(l * width)),
    height: Math.min(Math.round(h * height), height - Math.round(t * height)),
  };
  await sharp(`${SRC}/${f.file}`)
    .extract(region)
    .resize({ width: f.width, withoutEnlargement: true })
    .jpeg({ quality: 88, mozjpeg: true })
    .toFile(`${OUT}/${f.out}`);
  console.log(`${f.out}: ${region.width}x${region.height}`);
}

// Las capturas de testimonios (src/assets/testimonios/) no se generan aquí: están ya recortadas al
// bocadillo del mensaje, sin nombres ni fotos de perfil. Los originales no se suben al repositorio
// (es público). Ver source/fotos/README.md.
