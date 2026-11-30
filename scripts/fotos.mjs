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
  // Mujer sentada junto a la ventana, con una taza (Pexels 11012771).
  { file: 'pexels-11012771.jpg', out: 'hero-movil.jpg', crop: [0, 0.25, 1, 0.5], width: 1600 },
  {
    file: 'pexels-11012771.jpg',
    out: 'hero-escritorio.jpg',
    crop: [0, 0.1, 1, 0.8333],
    width: 1800,
  },
  // Libreta y taza de té (Pexels 3363111).
  { file: 'pexels-3363111.jpg', out: 'te-suena.jpg', crop: [0, 0, 1, 1], width: 2000 },
  // Luz entre los árboles (Pexels 7512583).
  { file: 'pexels-7512583.jpg', out: 'metodo.jpg', crop: [0, 0.08, 1, 0.8333], width: 1600 },
  // Butaca junto a la ventana (Pexels 16269026). Hueco para el retrato vertical de Lorena.
  { file: 'pexels-16269026.jpg', out: 'quien-soy.jpg', crop: [0, 0.04, 1, 0.96], width: 1600 },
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

// Capturas reales de testimonios (WhatsApp) de la web anterior de Lorena.
const CAPTURAS = [
  'testimonio-whatsapp-1.jpg',
  'testimonio-whatsapp-2.jpg',
  'testimonio-whatsapp-3.jpg',
];
await mkdir('src/assets/testimonios', { recursive: true });
for (const c of CAPTURAS) {
  await sharp(`source/web-anterior/${c}`)
    .jpeg({ quality: 88, mozjpeg: true })
    .toFile(`src/assets/testimonios/${c}`);
  console.log(c);
}
