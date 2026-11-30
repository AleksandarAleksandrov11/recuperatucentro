/**
 * node scripts/favicons.mjs
 * Genera los iconos de public/ a partir de public/favicon.svg (logotipo provisional: un círculo
 * con un punto en el centro). Si llega el logo oficial, se sustituye favicon.svg y se vuelve a
 * ejecutar.
 */
import sharp from 'sharp';
import { readFile, writeFile } from 'node:fs/promises';

const svg = await readFile('public/favicon.svg');
const png = (size) => sharp(svg, { density: 512 }).resize(size, size).png().toBuffer();

// apple-touch-icon: sin esquinas redondeadas (iOS ya las aplica) y con algo de margen.
const square = Buffer.from(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="#023B45"/><circle cx="32" cy="32" r="17" fill="none" stroke="#F6F1EA" stroke-width="2.8"/><circle cx="32" cy="32" r="5.8" fill="#C0A058"/></svg>',
);
const squarePng = (size) => sharp(square, { density: 512 }).resize(size, size).png().toBuffer();

await writeFile('public/apple-touch-icon.png', await squarePng(180));
await writeFile('public/icon-192.png', await squarePng(192));
await writeFile('public/icon-512.png', await squarePng(512));

// favicon.ico con una imagen PNG de 32 px (formato ICO con PNG embebido).
const ico32 = await png(32);
const header = Buffer.alloc(6);
header.writeUInt16LE(0, 0);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(1, 4);
const entry = Buffer.alloc(16);
entry.writeUInt8(32, 0);
entry.writeUInt8(32, 1);
entry.writeUInt8(0, 2);
entry.writeUInt8(0, 3);
entry.writeUInt16LE(1, 4);
entry.writeUInt16LE(32, 6);
entry.writeUInt32LE(ico32.length, 8);
entry.writeUInt32LE(22, 12);
await writeFile('public/favicon.ico', Buffer.concat([header, entry, ico32]));
console.log('Iconos generados en public/');
