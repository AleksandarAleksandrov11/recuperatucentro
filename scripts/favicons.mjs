/**
 * node scripts/favicons.mjs
 * Genera los iconos de public/ a partir del árbol del logo de Lorena (src/assets/marca/arbol.png)
 * sobre fondo crema. Si llega un logo vectorial, se sustituye arbol.png y se vuelve a ejecutar.
 */
import sharp from 'sharp';
import { writeFile } from 'node:fs/promises';

const CREMA = { r: 246, g: 241, b: 234, alpha: 1 };
const arbol = 'src/assets/marca/arbol.png';

async function icon(size, pad) {
  const inner = Math.round(size * (1 - pad * 2));
  const tree = await sharp(arbol)
    .resize(inner, inner, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .toBuffer();
  return sharp({ create: { width: size, height: size, channels: 4, background: CREMA } })
    .composite([{ input: tree, gravity: 'center' }])
    .png()
    .toBuffer();
}

await writeFile('public/apple-touch-icon.png', await icon(180, 0.12));
await writeFile('public/icon-192.png', await icon(192, 0.12));
await writeFile('public/icon-512.png', await icon(512, 0.12));
const png32 = await icon(32, 0.04);
await writeFile('public/favicon-32.png', png32);

// favicon.ico con una imagen PNG de 32 px.
const header = Buffer.alloc(6);
header.writeUInt16LE(0, 0);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(1, 4);
const entry = Buffer.alloc(16);
entry.writeUInt8(32, 0);
entry.writeUInt8(32, 1);
entry.writeUInt16LE(1, 4);
entry.writeUInt16LE(32, 6);
entry.writeUInt32LE(png32.length, 8);
entry.writeUInt32LE(22, 12);
await writeFile('public/favicon.ico', Buffer.concat([header, entry, png32]));
console.log('Iconos generados en public/');
