/**
 * npm run qa:contrast
 * Contraste WCAG 2.1 de todos los pares de color de texto (y de interfaz) que usa la web. Lee los
 * tokens de src/styles/global.css. Sale con error si un par en uso no llega a su mínimo:
 * 4,5:1 texto normal, 3:1 texto grande (titulares) y elementos de interfaz (bordes de campos).
 */
import { readFileSync } from 'node:fs';

const css = readFileSync('src/styles/global.css', 'utf8');
const token = (name) => {
  const m = css.match(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`));
  if (!m) throw new Error(`Falta el token --${name}`);
  return m[1];
};
const T = Object.fromEntries(
  [
    'petroleo',
    'petroleo-2',
    'petroleo-3',
    'oro',
    'oro-claro',
    'arena',
    'crema',
    'lino',
    'tinta',
    'tinta-suave',
    'blanco',
    'claro-suave',
  ].map((n) => [n, token(n)]),
);
const ERROR = '#a23a1a';
const ERROR_BOX_BG = '#fbefe9';
const ERROR_BOX_TEXT = '#7a2e12';
const CAMPO_BORDE = '#7d8384'; // borde de los campos de texto y del prefijo
const SWITCH_OFF = '#c4c9c9';

const lum = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const f = (c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
};
const ratio = (a, b) => {
  const [l1, l2] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
};

// [texto, fondo, mínimo, dónde]
const PAIRS = [
  ['tinta', 'crema', 4.5, 'Texto de cuerpo'],
  ['tinta', 'lino', 4.5, 'Texto en secciones lino'],
  ['tinta', 'blanco', 4.5, 'Texto en tarjetas'],
  ['tinta-suave', 'crema', 4.5, 'Texto secundario'],
  ['tinta-suave', 'lino', 4.5, 'Texto secundario en lino'],
  ['tinta-suave', 'blanco', 4.5, 'Primera capa legal, progreso'],
  ['petroleo', 'crema', 4.5, 'Titulares y enlaces'],
  ['petroleo', 'lino', 4.5, 'Titulares en lino'],
  ['petroleo', 'blanco', 4.5, 'Opciones y enlaces en la tarjeta'],
  ['blanco', 'petroleo', 4.5, 'Botón principal'],
  ['blanco', 'petroleo-2', 4.5, 'Botón principal (hover)'],
  ['petroleo', 'oro', 4.5, 'Botón oro sobre petróleo'],
  ['petroleo', 'oro-claro', 4.5, 'Botón oro (hover)'],
  ['crema', 'petroleo', 4.5, 'Texto en secciones petróleo'],
  ['claro-suave', 'petroleo', 4.5, 'Texto secundario en petróleo'],
  ['crema', 'petroleo-2', 4.5, 'Caja "Qué incluye"'],
  ['arena', 'petroleo-2', 4.5, 'Subtítulo de "Qué incluye"'],
  ['arena', 'petroleo', 4.5, 'Guía de regalo en el cierre'],
  ['crema', 'petroleo-3', 4.5, 'Enlaces del footer'],
  ['claro-suave', 'petroleo-3', 4.5, 'Texto del footer'],
];
const RAW = [
  [ERROR, T.blanco, 4.5, 'Errores del formulario'],
  [ERROR_BOX_TEXT, ERROR_BOX_BG, 4.5, 'Aviso de error de envío'],
  [CAMPO_BORDE, T.blanco, 3, 'Borde de los campos (interfaz)'],
  [T['tinta-suave'], T.crema, 3, 'Borde de las opciones (marca del radio)'],
  [T.petroleo, SWITCH_OFF, 3, 'Interruptor de cookies (borde visible)'],
];
// Pares que NO se usan para texto (documentados): blanco sobre oro.
const INFO = [['blanco', 'oro', 'Blanco sobre oro: NO se usa (no pasa AA)']];

let failed = 0;
const rows = [];
for (const [fg, bg, min, where] of PAIRS) {
  const r = ratio(T[fg], T[bg]);
  const ok = r >= min;
  if (!ok) failed += 1;
  rows.push([`--${fg}`, `--${bg}`, r.toFixed(2), min, ok ? 'OK' : 'FALLA', where]);
}
for (const [fg, bg, min, where] of RAW) {
  const r = ratio(fg, bg);
  const ok = r >= min;
  if (!ok) failed += 1;
  rows.push([fg, bg, r.toFixed(2), min, ok ? 'OK' : 'FALLA', where]);
}
for (const [fg, bg, where] of INFO) {
  rows.push([`--${fg}`, `--${bg}`, ratio(T[fg], T[bg]).toFixed(2), '-', 'NO SE USA', where]);
}

console.log('| Texto | Fondo | Contraste | Mínimo | Resultado | Dónde |');
console.log('|---|---|---|---|---|---|');
for (const r of rows) console.log(`| ${r.join(' | ')} |`);
if (failed) {
  console.error(`\n${failed} pares no llegan al mínimo.`);
  process.exit(1);
}
console.log('\nTodos los pares en uso cumplen WCAG AA.');
