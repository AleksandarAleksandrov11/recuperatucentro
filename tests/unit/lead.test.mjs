// Reglas del formulario (src/lib/lead.ts), compartidas por el navegador y la API.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  REPITE_OPCIONES,
  TERAPIA_OPCIONES,
  normalizePhone,
  validateNombre,
  whatsappMessage,
  cleanText,
  isRepite,
  isTerapia,
} from '../../src/lib/lead.ts';

test('las opciones de los pasos 1 y 2', () => {
  assert.deepEqual(
    [...REPITE_OPCIONES],
    [
      'Acabo haciendo de madre de mi pareja',
      'Me atraen hombres que no están disponibles',
      'Repetimos las mismas discusiones una y otra vez',
      'Cuando todo va bien, me entra miedo y lo boicoteo',
      'Otra cosa',
    ],
  );
  assert.deepEqual(
    [...TERAPIA_OPCIONES],
    ['Sí, varios, y sigo repitiendo lo mismo', 'Sí, alguno', 'No, sería mi primer proceso'],
  );
  assert.ok(isRepite('Otra cosa'));
  assert.ok(!isRepite('otra cosa'));
  assert.ok(isTerapia('Sí, alguno'));
});

test('móvil español: 6 o 7 y ocho cifras', () => {
  assert.equal(normalizePhone('612 345 678'), '+34612345678');
  assert.equal(normalizePhone('712345678'), '+34712345678');
  assert.equal(normalizePhone('600000000'), '+34600000000');
  assert.equal(normalizePhone('+34 612-345-678'), '+34612345678');
  assert.equal(normalizePhone('0034612345678'), '+34612345678');
  assert.equal(normalizePhone('34612345678', '+34'), '+34612345678');
  assert.equal(normalizePhone('912345678'), null, 'fijo');
  assert.equal(normalizePhone('61234567'), null, 'corto');
  assert.equal(normalizePhone('6123456789'), null, 'largo');
  assert.equal(normalizePhone('abc'), null);
});

test('otros prefijos: longitud razonable', () => {
  assert.equal(normalizePhone('55 1234 5678', '+52'), '+525512345678');
  assert.equal(normalizePhone('011 1234 5678', '+54'), '+541112345678');
  assert.equal(normalizePhone('7911 123456', '+44'), '+447911123456');
  assert.equal(normalizePhone('12345', '+52'), null);
  assert.equal(normalizePhone('+5215512345678'), '+5215512345678');
  assert.equal(normalizePhone('1234567890123456', '+1'), null);
});

test('nombre: de 2 a 40 caracteres, con letras', () => {
  assert.ok(validateNombre('Ana'));
  assert.ok(validateNombre('María José'));
  assert.ok(validateNombre("O'Neill"));
  assert.ok(validateNombre('PRUEBA'));
  assert.ok(!validateNombre('A'));
  assert.ok(!validateNombre('1234'));
  assert.ok(!validateNombre('x'.repeat(41)));
  assert.ok(!validateNombre('<script>'));
});

test('cleanText quita caracteres de control y espacios de más', () => {
  assert.equal(cleanText('  hola\u0000   mundo  '), 'hola mundo');
  assert.equal(cleanText('abcdef', 3), 'abc');
  assert.equal(cleanText(null), '');
});

test('mensaje de WhatsApp tras enviar', () => {
  assert.equal(
    whatsappMessage('Marta', 'Repetimos las mismas discusiones una y otra vez'),
    'Hola Lorena, soy Marta. Acabo de rellenar el formulario de tu web y quiero ver el taller gratuito. Lo que más se repite en mis relaciones: Repetimos las mismas discusiones una y otra vez.',
  );
});
