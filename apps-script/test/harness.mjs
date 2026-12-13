// Simulación de los servicios de Google para cargar apps-script/Code.gs en Node.
// La usan los tests (code.test.mjs) y la prueba de extremo a extremo (scripts/sheets-e2e.mjs).
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
export const code = fs.readFileSync(path.join(here, '..', 'Code.gs'), 'utf8');

export const HEADERS = [
  'Fecha y hora',
  'Nombre',
  'WhatsApp',
  'Qué se repite',
  'En sus palabras',
  'En su familia',
  'Terapia previa',
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_content',
  'utm_term',
  'Estado',
];
export const META_IDS = /fbclid|fbc|fbp|event_?id|ad_?id|adset_?id|campaign_?id|request_?id/i;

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
  insertColumnBefore(col) {
    const moved = new Map();
    for (const [k, v] of this.cells) {
      const [r, c] = k.split(',').map(Number);
      moved.set(`${r},${c >= col ? c + 1 : c}`, v);
    }
    this.cells = moved;
  }
}

const chain = () =>
  new Proxy(function () {}, {
    get: (_t, prop) => (prop === 'then' ? undefined : () => chain()),
  });

export function makeContext({ secret = 'secreto-de-prueba', notify = null } = {}) {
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
