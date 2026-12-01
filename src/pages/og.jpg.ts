/**
 * Imagen Open Graph 1200x630 generada en build a partir de la foto del hero de escritorio:
 * panel crema con el titular en Cormorant y la foto a la derecha. Si cambia hero-escritorio.jpg,
 * se regenera sola en el siguiente despliegue. Fuentes en src/og (OFL).
 */
import type { APIRoute } from 'astro';
import sharp from 'sharp';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

export const prerender = true;

const W = 1200;
const H = 630;
const PANEL = 660;
const root = (p: string) => join(process.cwd(), p);

async function text(markup: string, fontfile: string, font: string, width: number) {
  return sharp({
    text: { text: markup, font, fontfile, width, rgba: true, dpi: 72, wrap: 'word' },
  })
    .png()
    .toBuffer();
}

export const GET: APIRoute = async () => {
  const photo = await sharp(await readFile(root('src/assets/fotos/hero-escritorio.jpg')))
    .resize(W - PANEL, H, { fit: 'cover', position: 'attention' })
    .toBuffer();
  const serif = root('src/og/CormorantGaramond-600.ttf');
  const sans = root('src/og/Lato-400.ttf');

  const marca = await text(
    '<span foreground="#023B45">Recupera tu Centro</span>',
    serif,
    'Cormorant Garamond SemiBold, 34',
    520,
  );
  // Titular en dos líneas compuestas a mano (el interlineado de la serif en pango es enorme).
  const linea1 = await text(
    '<span foreground="#023B45">Deja de repetir</span>',
    serif,
    'Cormorant Garamond SemiBold, 76',
    560,
  );
  const linea2 = await text(
    '<span foreground="#023B45">la misma historia en el amor.</span>',
    serif,
    'Cormorant Garamond SemiBold, 76',
    560,
  );
  const firma = await text(
    '<span foreground="#5B6365">Con Lorena Ibáñez</span>',
    sans,
    'Lato 26',
    520,
  );
  const filete = Buffer.from(
    `<svg width="56" height="2" xmlns="http://www.w3.org/2000/svg"><rect width="56" height="2" fill="#C0A058"/></svg>`,
  );

  const image = await sharp({
    create: { width: W, height: H, channels: 3, background: '#F6F1EA' },
  })
    .composite([
      { input: photo, left: PANEL, top: 0 },
      { input: marca, left: 64, top: 64 },
      { input: linea1, left: 62, top: 206 },
      { input: linea2, left: 62, top: 290 },
      { input: filete, left: 66, top: 420 },
      { input: firma, left: 64, top: 446 },
    ])
    .jpeg({ quality: 84, mozjpeg: true })
    .toBuffer();

  return new Response(new Uint8Array(image), {
    headers: { 'content-type': 'image/jpeg', 'cache-control': 'public, max-age=86400' },
  });
};
