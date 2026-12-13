// Pruebas de apps-script/Code.gs en Node (npm run test:apps-script).
// Code.gs se carga en un contexto aislado con los servicios de Google simulados.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { HEADERS, META_IDS, code, makeContext } from './harness.mjs';

const valid = (extra = {}) => ({
  secret: 'secreto-de-prueba',
  request_id: '0f8fad5b-d9cb-469f-a165-70867728950e',
  nombre: 'PRUEBA',
  telefono: '+34600000000',
  repite: 'Reacciono con mis hijos o mi pareja como no quiero',
  origen: 'Creo que sí, pero no sé de dónde viene',
  terapia: 'Sí, alguno',
  utm_source: 'fb',
  utm_medium: 'paid_social',
  utm_campaign: 'Captación invierno',
  utm_content: 'Anuncio 1',
  utm_term: 'Mujeres 35-55',
  device: 'mobile',
  landing: 'https://recuperatucentro.com/',
  ...extra,
});
const post = (ctx, body) =>
  JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify(body) } }).content);

test('la hoja tiene las columnas del brief, en orden y sin IDs de Meta', () => {
  const { ctx } = makeContext();
  assert.deepEqual([...ctx.HEADERS], HEADERS);
  for (const h of ctx.HEADERS) assert.ok(!META_IDS.test(h), h);
});

test('sanitize_ neutraliza fórmulas y limita la longitud', () => {
  const { ctx } = makeContext();
  assert.equal(ctx.sanitize_('=HYPERLINK("x")'), `'=HYPERLINK("x")`);
  assert.equal(ctx.sanitize_('+34 hola'), `'+34 hola`);
  assert.equal(ctx.sanitize_('-1'), `'-1`);
  assert.equal(ctx.sanitize_('@cmd'), `'@cmd`);
  assert.equal(ctx.sanitize_('normal'), 'normal');
  assert.equal(ctx.sanitize_('abcdef', 3), 'abc');
  assert.equal(ctx.sanitize_(null), '');
});

test('validPhone_ acepta móviles españoles y números internacionales en E.164', () => {
  const { ctx } = makeContext();
  for (const p of [
    '+34612345678',
    '+34712345678',
    '+34600000000',
    '+5215512345678',
    '+447911123456',
  ])
    assert.ok(ctx.validPhone_(p), p);
  for (const p of ['+34912345678', '+3461234567', '612345678', '+34 612345678', ''])
    assert.ok(!ctx.validPhone_(p), p);
});

test('validateLead_ rechaza datos vacíos o no válidos', () => {
  const { ctx } = makeContext();
  assert.equal(ctx.validateLead_(valid()).ok, true);
  assert.equal(ctx.validateLead_(valid({ nombre: 'A' })).error, 'invalid_name');
  assert.equal(ctx.validateLead_(valid({ telefono: '+34512345678' })).error, 'invalid_phone');
  assert.equal(ctx.validateLead_(valid({ repite: ' ' })).error, 'invalid_repite');
  assert.equal(ctx.validateLead_(valid({ origen: '' })).error, 'invalid_origen');
  assert.equal(ctx.validateLead_(valid({ terapia: undefined })).error, 'invalid_terapia');
  assert.equal(
    ctx.validateLead_(valid({ repite: 'Una opción nueva de la web' })).ok,
    true,
    'una opción nueva en la web no obliga a cambiar el Apps Script',
  );
  assert.equal(ctx.validateLead_(null).error, 'invalid_payload');
});

test('sin el secreto correcto no se guarda nada', () => {
  const { ctx, leads, mails } = makeContext();
  assert.equal(post(ctx, valid({ secret: 'otro' })).ok, false);
  assert.equal(leads.getLastRow(), 1);
  assert.equal(mails.length, 0);
});

test('sin LEAD_SECRET configurado no se guarda nada', () => {
  const { ctx, leads } = makeContext({ secret: null });
  assert.equal(post(ctx, valid()).ok, false);
  assert.equal(leads.getLastRow(), 1);
});

test('un lead válido se guarda en el orden de la hoja y avisa por email', () => {
  const { ctx, leads, mails } = makeContext();
  assert.deepEqual(post(ctx, valid()), { ok: true });
  const row = leads.row(2);
  assert.equal(Object.prototype.toString.call(row[0]), '[object Date]', 'fecha');
  assert.deepEqual(row.slice(1), [
    'PRUEBA',
    '+34600000000',
    'Reacciono con mis hijos o mi pareja como no quiero',
    '',
    'Creo que sí, pero no sé de dónde viene',
    'Sí, alguno',
    'fb',
    'paid_social',
    'Captación invierno',
    'Anuncio 1',
    'Mujeres 35-55',
    'Nuevo',
  ]);
  assert.equal(leads.cell(2, 3).fmt, '@', 'el WhatsApp va como texto');
  assert.ok(!row.some((v) => String(v).includes('0f8fad5b')), 'el request_id no va a la hoja');
  assert.equal(mails.length, 1);
  assert.equal(mails[0].to, 'aaswebmarketing@gmail.com');
  assert.equal(mails[0].subject, 'Nuevo lead Recupera tu Centro: PRUEBA');
  assert.match(mails[0].htmlBody, /https:\/\/wa\.me\/34600000000/);
  assert.ok(!/0f8fad5b/.test(mails[0].body + mails[0].htmlBody), 'el email no lleva el request_id');
});

test('el código no tiene comentarios (se copia y pega tal cual)', () => {
  assert.ok(!/^\s*\/\/|\/\*/m.test(code));
});

test('la misma solicitud enviada dos veces se guarda una sola vez', () => {
  const { ctx, leads, mails } = makeContext();
  assert.equal(post(ctx, valid()).ok, true);
  assert.equal(post(ctx, valid()).ok, true, 'el reintento recibe ok');
  assert.equal(leads.getLastRow(), 2);
  assert.equal(mails.length, 1);
  post(ctx, valid({ request_id: '1f8fad5b-d9cb-469f-a165-70867728950e' }));
  assert.equal(leads.getLastRow(), 3, 'otra solicitud sí se guarda');
});

test('los textos que parecen fórmulas se guardan como texto', () => {
  const { ctx, leads } = makeContext();
  post(ctx, valid({ nombre: '=Marta', utm_campaign: '=HYPERLINK("http://x")', utm_content: '@x' }));
  const row = leads.row(2);
  assert.equal(row[1], "'=Marta");
  assert.equal(row[9], `'=HYPERLINK("http://x")`);
  assert.equal(row[10], "'@x");
});

test('limita la longitud de los campos', () => {
  const { ctx, leads } = makeContext();
  post(ctx, valid({ utm_campaign: 'x'.repeat(500), utm_term: 'y'.repeat(500) }));
  const row = leads.row(2);
  assert.equal(row[9].length, 200);
  assert.equal(row[11].length, 200);
});

test('el email escapa el HTML', () => {
  const { ctx } = makeContext();
  const lead = ctx.validateLead_(valid({ utm_campaign: '<script>alert(1)</script>' })).lead;
  const email = ctx.buildEmail_(lead, 'https://docs.google.com/x');
  assert.ok(!email.htmlBody.includes('<script>'));
  assert.ok(email.htmlBody.includes('&lt;script&gt;'));
});

test('testLead inserta una fila con el nombre PRUEBA', () => {
  const { ctx, leads, mails } = makeContext();
  ctx.testLead();
  assert.equal(leads.row(2)[1], 'PRUEBA');
  assert.equal(leads.row(2)[2], '+34600000000');
  assert.equal(mails.length, 1);
});

test('el código no menciona IDs de Meta en las filas', () => {
  const body = code.slice(code.indexOf('function buildRow_'), code.indexOf('function appendLead_'));
  assert.ok(!/request_id|fbclid|fbc|fbp|event_id/.test(body));
});

test('«Otra cosa» guarda lo que cuenta en «En sus palabras» y lo manda en el email', () => {
  const { ctx, leads, mails } = makeContext();
  post(ctx, valid({ repite: 'Otra cosa', repite_otro: 'Me cuesta  decir que no a mi madre' }));
  const row = leads.row(2);
  assert.equal(row[3], 'Otra cosa');
  assert.equal(row[4], 'Me cuesta decir que no a mi madre');
  assert.match(mails[0].body, /En sus palabras: Me cuesta decir que no a mi madre/);
});

test('sin texto de «Otra cosa» el email no lleva la fila «En sus palabras»', () => {
  const { ctx, mails } = makeContext();
  post(ctx, valid());
  assert.ok(!mails[0].body.includes('En sus palabras'));
});

test('«En sus palabras» se limita a 300 caracteres y neutraliza fórmulas', () => {
  const { ctx, leads } = makeContext();
  post(ctx, valid({ repite: 'Otra cosa', repite_otro: '=' + 'x'.repeat(500) }));
  assert.equal(leads.row(2)[4], "'=" + 'x'.repeat(299));
});

const migrar = (quitar, vieja) => {
  const { ctx, leads } = makeContext();
  const antiguas = HEADERS.filter((h) => !quitar.includes(h));
  for (let c = 1; c <= HEADERS.length; c++) leads.cell(1, c).v = undefined;
  antiguas.forEach((h, i) => (leads.cell(1, i + 1).v = h));
  vieja.forEach((v, i) => (leads.cell(2, i + 1).v = v));
  assert.equal(post(ctx, valid()).ok, true);
  assert.deepEqual(
    HEADERS.map((_, i) => leads.cell(1, i + 1).v),
    HEADERS,
  );
  assert.equal(leads.row(2)[12], 'Clienta');
  assert.equal(leads.row(3)[5], 'Creo que sí, pero no sé de dónde viene');
  return leads;
};

test('una hoja de 11 columnas (sin «En su familia») se adapta sola sin perder los leads', () => {
  const leads = migrar(
    ['En sus palabras', 'En su familia'],
    ['x', 'Ana', '+34611111111', 'Otra cosa', 'Sí, alguno', 'fb', '', '', '', '', 'Clienta'],
  );
  assert.deepEqual(leads.row(2).slice(1, 7), [
    'Ana',
    '+34611111111',
    'Otra cosa',
    undefined,
    undefined,
    'Sí, alguno',
  ]);
});

test('una hoja de 12 columnas (sin «En sus palabras») se adapta sola sin perder los leads', () => {
  const leads = migrar(
    ['En sus palabras'],
    [
      'x',
      'Ana',
      '+34611111111',
      'Otra cosa',
      'No lo sé, nunca lo he mirado',
      'Sí, alguno',
      'fb',
      '',
      '',
      '',
      '',
      'Clienta',
    ],
  );
  assert.deepEqual(leads.row(2).slice(1, 7), [
    'Ana',
    '+34611111111',
    'Otra cosa',
    undefined,
    'No lo sé, nunca lo he mirado',
    'Sí, alguno',
  ]);
});
