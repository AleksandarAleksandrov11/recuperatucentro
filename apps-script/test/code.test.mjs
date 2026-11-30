// Pruebas de apps-script/Code.gs en Node (npm run test:apps-script).
// Code.gs se carga en un contexto aislado con los servicios de Google simulados.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const code = fs.readFileSync(path.join(here, '..', 'Code.gs'), 'utf8');

const HEADERS = [
  'Fecha y hora',
  'Nombre',
  'WhatsApp',
  'Qué se repite',
  'Terapia previa',
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_content',
  'utm_term',
  'Estado',
  'Notas',
  'Dispositivo',
  'Landing',
];
const META_IDS = /fbclid|fbc|fbp|event_?id|ad_?id|adset_?id|campaign_?id|request_?id/i;

/* ---------- Hoja en memoria ---------- */
class FakeRange {
  constructor(sheet, row, col, nr = 1, nc = 1) {
    Object.assign(this, { sheet, row, col, nr, nc });
  }
  setValues(vals) {
    vals.forEach((line, r) =>
      line.forEach((v, c) => {
        this.sheet.cell(this.row + r, this.col + c).v = v;
      }),
    );
    return this;
  }
  setNumberFormat(fmt) {
    for (let r = 0; r < this.nr; r++)
      for (let c = 0; c < this.nc; c++) this.sheet.cell(this.row + r, this.col + c).fmt = fmt;
    return this;
  }
  getValue() {
    return this.sheet.cell(this.row, this.col).v ?? '';
  }
}
// Cualquier otro método de rango (formato, validación...) se acepta y encadena.
const rangeProxy = (range) =>
  new Proxy(range, {
    get(target, prop) {
      if (prop in target) return target[prop];
      return () => rangeProxy(target);
    },
  });

class FakeSheet {
  constructor(name) {
    this.name = name;
    this.cells = new Map();
  }
  cell(r, c) {
    const k = `${r},${c}`;
    if (!this.cells.has(k)) this.cells.set(k, {});
    return this.cells.get(k);
  }
  getParent() {
    return { setSpreadsheetTimeZone() {}, setSpreadsheetLocale() {} };
  }
  getMaxRows() {
    return 1000;
  }
  getLastRow() {
    let m = 0;
    for (const [k, v] of this.cells)
      if (v.v !== undefined && v.v !== '') m = Math.max(m, +k.split(',')[0]);
    return m;
  }
  getRange(r, c, nr, nc) {
    return rangeProxy(new FakeRange(this, r, c, nr, nc));
  }
  row(r) {
    return HEADERS.map((_, i) => this.cell(r, i + 1).v);
  }
  setFrozenRows() {}
  setRowHeight() {}
  setColumnWidth() {}
  setConditionalFormatRules() {}
  insertRowsAfter() {}
}

const chain = () =>
  new Proxy(function () {}, {
    get: (_t, prop) => (prop === 'then' ? undefined : () => chain()),
  });

function makeContext({ secret = 'secreto-de-prueba', notify = null } = {}) {
  const leads = new FakeSheet('Leads');
  const sheets = { Leads: leads };
  const mails = [];
  const cache = new Map();
  const spreadsheet = {
    getSheetByName: (n) => sheets[n] ?? null,
    // Hojas nuevas (Resumen): cualquier método no simulado se acepta y encadena.
    insertSheet: (n) =>
      (sheets[n] = new Proxy(new FakeSheet(n), {
        get: (t, prop) => (prop in t ? t[prop] : () => chain()),
      })),
    getUrl: () => 'https://docs.google.com/spreadsheets/d/hoja',
  };
  const ctx = {
    console: { error() {}, log() {} },
    Logger: { log() {} },
    PropertiesService: {
      getScriptProperties: () => ({
        getProperty: (k) => (k === 'LEAD_SECRET' ? secret : k === 'NOTIFY_EMAIL' ? notify : null),
      }),
    },
    CacheService: {
      getScriptCache: () => ({
        get: (k) => (cache.has(k) ? cache.get(k) : null),
        put: (k, v) => cache.set(k, v),
      }),
    },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    ContentService: {
      MimeType: { JSON: 'JSON' },
      createTextOutput: (s) => ({
        content: s,
        setMimeType() {
          return this;
        },
      }),
    },
    MailApp: { sendEmail: (o) => mails.push(o) },
    Utilities: { getUuid: () => '00000000-0000-4000-8000-000000000000' },
    SpreadsheetApp: {
      getActiveSpreadsheet: () => spreadsheet,
      newDataValidation: () => chain(),
      newConditionalFormatRule: () => chain(),
      flush() {},
    },
  };
  vm.createContext(ctx);
  vm.runInContext(code, ctx);
  // La hoja ya existe con su cabecera (como tras el primer lead).
  HEADERS.forEach((h, i) => (leads.cell(1, i + 1).v = h));
  return { ctx, leads, mails, cache };
}

const valid = (extra = {}) => ({
  secret: 'secreto-de-prueba',
  request_id: '0f8fad5b-d9cb-469f-a165-70867728950e',
  nombre: 'PRUEBA',
  telefono: '+34600000000',
  repite: 'Me cuesta poner límites sin culpa',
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

test('validateLead_ rechaza lo que no es un valor permitido', () => {
  const { ctx } = makeContext();
  assert.equal(ctx.validateLead_(valid()).ok, true);
  assert.equal(ctx.validateLead_(valid({ nombre: 'A' })).error, 'invalid_name');
  assert.equal(ctx.validateLead_(valid({ telefono: '+34512345678' })).error, 'invalid_phone');
  assert.equal(ctx.validateLead_(valid({ repite: 'Algo' })).error, 'invalid_repite');
  assert.equal(ctx.validateLead_(valid({ terapia: 'Mucha' })).error, 'invalid_terapia');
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
    'Me cuesta poner límites sin culpa',
    'Sí, alguno',
    'fb',
    'paid_social',
    'Captación invierno',
    'Anuncio 1',
    'Mujeres 35-55',
    'Nuevo',
    '',
    'Móvil',
    'https://recuperatucentro.com/',
  ]);
  assert.equal(leads.cell(2, 3).fmt, '@', 'el WhatsApp va como texto');
  assert.ok(!row.some((v) => String(v).includes('0f8fad5b')), 'el request_id no va a la hoja');
  assert.equal(mails.length, 1);
  assert.equal(mails[0].to, 'aaswebmarketing@gmail.com');
  assert.equal(mails[0].subject, 'Nuevo lead Recupera tu Centro: PRUEBA');
  assert.match(mails[0].htmlBody, /https:\/\/wa\.me\/34600000000/);
  assert.ok(!/0f8fad5b/.test(mails[0].body + mails[0].htmlBody), 'el email no lleva el request_id');
});

test('NOTIFY_EMAIL cambia el destinatario del aviso', () => {
  const { ctx, mails } = makeContext({ notify: 'otro@example.com' });
  post(ctx, valid());
  assert.equal(mails[0].to, 'otro@example.com');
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
  assert.equal(row[7], `'=HYPERLINK("http://x")`);
  assert.equal(row[8], "'@x");
});

test('limita la longitud de los campos', () => {
  const { ctx, leads } = makeContext();
  post(
    ctx,
    valid({
      utm_campaign: 'x'.repeat(500),
      landing: 'https://recuperatucentro.com/' + 'a'.repeat(600),
    }),
  );
  const row = leads.row(2);
  assert.equal(row[7].length, 200);
  assert.equal(row[13].length, 300);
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
