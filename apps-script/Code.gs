/**
 * Recupera tu Centro · Recepción de leads en Google Sheets.
 *
 * La web (/api/lead en Vercel) envía cada solicitud a esta aplicación web. El script comprueba el
 * secreto, guarda el lead en la hoja "Leads" (una sola vez por solicitud) y avisa por email.
 * La pestaña "Resumen" cuenta los leads de hoy, de los últimos 7 días, los pendientes de contactar
 * y los totales por respuesta del paso 1, por campaña y por anuncio.
 *
 * La hoja es solo para Aleks: no se guarda ningún ID de Meta (ni fbclid, fbc, fbp, event_id ni IDs
 * de anuncio). Los UTM con nombres de campaña sí.
 *
 * Propiedades del script (Configuración del proyecto > Propiedades del script):
 *   LEAD_SECRET   Cadena larga y aleatoria. La misma que la variable LEAD_SECRET de Vercel.
 *   NOTIFY_EMAIL  Correo de los avisos. Si no existe: aaswebmarketing@gmail.com
 *
 * Instrucciones completas en README-apps-script.md.
 */

var SHEET_NAME = 'Leads';
var SUMMARY_NAME = 'Resumen';
var DEFAULT_NOTIFY_EMAIL = 'aaswebmarketing@gmail.com';
var TIMEZONE = 'Europe/Madrid';
var DATE_FORMAT = 'dd/MM/yyyy HH:mm';

// Columnas de la hoja "Leads", en este orden (A → N).
var HEADERS = [
  'Fecha y hora', // A
  'Nombre', // B
  'WhatsApp', // C
  'Qué se repite', // D
  'Terapia previa', // E
  'utm_source', // F
  'utm_medium', // G
  'utm_campaign', // H
  'utm_content', // I
  'utm_term', // J
  'Estado', // K
  'Notas', // L
  'Dispositivo', // M
  'Landing', // N
];

var COL = { fecha: 1, whatsapp: 3, repite: 4, terapia: 5, estado: 11, notas: 12 };
var COLUMN_WIDTHS = [130, 140, 150, 300, 260, 110, 110, 180, 180, 160, 160, 260, 100, 220];

var ESTADOS = ['Nuevo', 'Contactada', 'Conversación hecha', 'Clienta', 'Descartada'];
var ESTADO_COLORES = {
  Nuevo: '#FBF0D9',
  Contactada: '#DDEBEE',
  'Conversación hecha': '#E6E0F2',
  Clienta: '#DCEFE0',
  Descartada: '#ECECEC',
};

// Valores válidos de las preguntas (los mismos que src/lib/lead.ts).
var REPITE = [
  'Acabo haciendo de madre de mi pareja',
  'Me atraen hombres que no están disponibles',
  'Repetimos las mismas discusiones una y otra vez',
  'Cuando todo va bien, me entra miedo y lo boicoteo',
  'Otra cosa',
];
var TERAPIA = [
  'Sí, varios, y sigo repitiendo lo mismo',
  'Sí, alguno',
  'No, sería mi primer proceso',
];
var DISPOSITIVOS = { mobile: 'Móvil', tablet: 'Tablet', desktop: 'Ordenador' };

// Límites de longitud de cada campo.
var MAX = { nombre: 40, utm: 200, landing: 300 };

// Una misma solicitud (request_id) solo se guarda una vez durante 6 horas.
var DEDUP_SECONDS = 6 * 60 * 60;

/* ------------------------------------------------------------------ */
/* Entrada                                                            */
/* ------------------------------------------------------------------ */

function doPost(e) {
  var data;
  try {
    data = JSON.parse((e && e.postData && e.postData.contents) || '{}');
  } catch (err) {
    return json_({ ok: false, error: 'invalid_json' });
  }

  var props = PropertiesService.getScriptProperties();
  var secret = props.getProperty('LEAD_SECRET');
  if (!secret || !data || data.secret !== secret) {
    return json_({ ok: false, error: 'unauthorized' });
  }

  var check = validateLead_(data);
  if (!check.ok) return json_({ ok: false, error: check.error });
  var lead = check.lead;

  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
  } catch (err) {
    return json_({ ok: false, error: 'busy' });
  }

  var duplicate = false;
  try {
    duplicate = alreadySaved_(lead.request_id);
    if (!duplicate) {
      appendLead_(lead, new Date());
      markSaved_(lead.request_id);
    }
  } catch (err) {
    console.error('Error guardando el lead: ' + (err && err.message));
    return json_({ ok: false, error: 'server_error' });
  } finally {
    lock.releaseLock();
  }

  if (!duplicate) {
    try {
      notify_(lead, props.getProperty('NOTIFY_EMAIL') || DEFAULT_NOTIFY_EMAIL);
    } catch (err) {
      console.error('Lead guardado, pero el aviso por email falló: ' + (err && err.message));
    }
  }
  return json_({ ok: true });
}

/** Comprueba que el despliegue responde: abre la URL en el navegador. */
function doGet() {
  return json_({ ok: true, status: 'up' });
}

/* ------------------------------------------------------------------ */
/* Validación y saneado                                               */
/* ------------------------------------------------------------------ */

function str_(value, max) {
  var s = value === null || value === undefined ? '' : String(value);
  s = s
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return max ? s.slice(0, max) : s;
}

/**
 * Evita la inyección de fórmulas: si un texto empieza por =, +, - o @ se antepone un apóstrofo
 * (la celda lo muestra como texto). También limita la longitud.
 */
function sanitize_(value, max) {
  if (value === null || value === undefined) return '';
  if (typeof value !== 'string') return value;
  var s = max ? value.slice(0, max) : value;
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}

/** WhatsApp en E.164: +34 seguido de un móvil (6/7 + 8 cifras) o +prefijo y de 8 a 15 cifras. */
function validPhone_(phone) {
  if (typeof phone !== 'string' || !/^\+\d{8,15}$/.test(phone)) return false;
  if (phone.indexOf('+34') === 0) return /^\+34[67]\d{8}$/.test(phone);
  return true;
}

function validateLead_(d) {
  if (!d || typeof d !== 'object') return { ok: false, error: 'invalid_payload' };
  var nombre = str_(d.nombre, MAX.nombre);
  if (nombre.length < 2 || !/\p{L}/u.test(nombre)) return { ok: false, error: 'invalid_name' };
  var telefono = str_(d.telefono, 20);
  if (!validPhone_(telefono)) return { ok: false, error: 'invalid_phone' };
  var repite = str_(d.repite, 80);
  if (REPITE.indexOf(repite) === -1) return { ok: false, error: 'invalid_repite' };
  var terapia = str_(d.terapia, 80);
  if (TERAPIA.indexOf(terapia) === -1) return { ok: false, error: 'invalid_terapia' };
  var device = str_(d.device, 10);
  return {
    ok: true,
    lead: {
      request_id: str_(d.request_id, 64),
      nombre: nombre,
      telefono: telefono,
      repite: repite,
      terapia: terapia,
      utm_source: str_(d.utm_source, MAX.utm),
      utm_medium: str_(d.utm_medium, MAX.utm),
      utm_campaign: str_(d.utm_campaign, MAX.utm),
      utm_content: str_(d.utm_content, MAX.utm),
      utm_term: str_(d.utm_term, MAX.utm),
      dispositivo: DISPOSITIVOS[device] || '',
      landing: str_(d.landing, MAX.landing),
    },
  };
}

/* ------------------------------------------------------------------ */
/* Una sola fila por solicitud (sin guardar el identificador en la hoja) */
/* ------------------------------------------------------------------ */

function dedupKey_(id) {
  return (
    'lead_' +
    String(id)
      .replace(/[^\w-]/g, '')
      .slice(0, 64)
  );
}

function alreadySaved_(id) {
  if (!id) return false;
  return CacheService.getScriptCache().get(dedupKey_(id)) !== null;
}

function markSaved_(id) {
  if (!id) return;
  CacheService.getScriptCache().put(dedupKey_(id), '1', DEDUP_SECONDS);
}

/* ------------------------------------------------------------------ */
/* Hoja                                                               */
/* ------------------------------------------------------------------ */

function getSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME, 0);
    setupSheet_(sheet);
    setupSummary_(ss);
  } else if (sheet.getLastRow() === 0) {
    setupSheet_(sheet);
  }
  return sheet;
}

function setupSheet_(sheet) {
  var ss = sheet.getParent();
  ss.setSpreadsheetTimeZone(TIMEZONE);
  ss.setSpreadsheetLocale('es_ES');
  sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]);
  sheet.setFrozenRows(1);
  sheet
    .getRange(1, 1, 1, HEADERS.length)
    .setFontWeight('bold')
    .setBackground('#023B45')
    .setFontColor('#F6F1EA')
    .setVerticalAlignment('middle');
  sheet.setRowHeight(1, 34);
  for (var i = 0; i < COLUMN_WIDTHS.length; i++) {
    sheet.setColumnWidth(i + 1, COLUMN_WIDTHS[i]);
  }
  applyFormats_(sheet);
}

/** Formatos y validaciones de las filas de datos (al crear la hoja y al ampliarla). */
function applyFormats_(sheet) {
  columnRange_(sheet, COL.fecha).setNumberFormat(DATE_FORMAT);
  // WhatsApp como texto: no pierde el "+".
  columnRange_(sheet, COL.whatsapp).setNumberFormat('@');
  columnRange_(sheet, COL.repite).setWrap(true);
  columnRange_(sheet, COL.terapia).setWrap(true);
  columnRange_(sheet, COL.notas).setWrap(true);
  sheet.getRange(1, 1, sheet.getMaxRows(), HEADERS.length).setVerticalAlignment('top');
  applyEstadoValidation_(sheet);
  applyEstadoColors_(sheet);
}

function columnRange_(sheet, col) {
  return sheet.getRange(2, col, Math.max(sheet.getMaxRows() - 1, 1), 1);
}

/** Desplegable en la columna Estado. */
function applyEstadoValidation_(sheet) {
  var rule = SpreadsheetApp.newDataValidation()
    .requireValueInList(ESTADOS, true)
    .setAllowInvalid(false)
    .setHelpText('Estado del lead: ' + ESTADOS.join(', '))
    .build();
  columnRange_(sheet, COL.estado).setDataValidation(rule);
}

/** Color de fondo según el Estado. */
function applyEstadoColors_(sheet) {
  var range = columnRange_(sheet, COL.estado);
  var rules = ESTADOS.map(function (estado) {
    return SpreadsheetApp.newConditionalFormatRule()
      .whenTextEqualTo(estado)
      .setBackground(ESTADO_COLORES[estado])
      .setRanges([range])
      .build();
  });
  sheet.setConditionalFormatRules(rules);
}

/** Fila en el orden de HEADERS. Sin ningún identificador de Meta. */
function buildRow_(lead, fecha) {
  return [
    fecha,
    sanitize_(lead.nombre, MAX.nombre),
    lead.telefono, // texto (formato @): conserva el "+"
    sanitize_(lead.repite),
    sanitize_(lead.terapia),
    sanitize_(lead.utm_source, MAX.utm),
    sanitize_(lead.utm_medium, MAX.utm),
    sanitize_(lead.utm_campaign, MAX.utm),
    sanitize_(lead.utm_content, MAX.utm),
    sanitize_(lead.utm_term, MAX.utm),
    'Nuevo',
    '',
    sanitize_(lead.dispositivo),
    sanitize_(lead.landing, MAX.landing),
  ];
}

function appendLead_(lead, fecha) {
  var sheet = getSheet_();
  var row = buildRow_(lead, fecha);
  var next = sheet.getLastRow() + 1;
  if (next > sheet.getMaxRows()) {
    sheet.insertRowsAfter(sheet.getMaxRows(), 1000);
    applyFormats_(sheet);
  }
  sheet.getRange(next, COL.whatsapp).setNumberFormat('@');
  sheet.getRange(next, 1, 1, row.length).setValues([row]);
}

/* ------------------------------------------------------------------ */
/* Resumen                                                            */
/* ------------------------------------------------------------------ */

/** Separador de argumentos de las fórmulas (coma o punto y coma según la configuración). */
function formulaSeparator_(sheet) {
  var cell = sheet.getRange('Z1');
  cell.setFormula('=SUM(1,2)');
  SpreadsheetApp.flush();
  var ok = cell.getValue() === 3;
  cell.clear();
  return ok ? ',' : ';';
}

function setupSummary_(ss) {
  var sheet = ss.getSheetByName(SUMMARY_NAME) || ss.insertSheet(SUMMARY_NAME);
  sheet.clear();
  var sep = formulaSeparator_(sheet);
  var f = function (template) {
    return template.split('|').join(sep);
  };
  var query = function (col, label) {
    var q =
      'select ' +
      col +
      ', count(A) where A is not null group by ' +
      col +
      ' order by count(A) desc label ' +
      col +
      " '" +
      label +
      "', count(A) 'Leads'";
    return f('=IFERROR(QUERY(Leads!A2:N|"' + q + '"|0)|"Sin datos todavía")');
  };

  sheet.getRange('A1').setValue('Resumen de leads').setFontWeight('bold').setFontSize(14);
  var totals = [
    ['A3', 'Leads hoy', '=COUNTIFS(Leads!A2:A|">="&TODAY()|Leads!A2:A|"<"&(TODAY()+1))'],
    ['A4', 'Últimos 7 días', '=COUNTIFS(Leads!A2:A|">="&(TODAY()-6))'],
    ['A5', 'Pendientes de contactar', '=COUNTIF(Leads!K2:K|"Nuevo")'],
    ['A6', 'Leads totales', '=COUNTA(Leads!A2:A)'],
  ];
  totals.forEach(function (t) {
    var cell = sheet.getRange(t[0]);
    cell.setValue(t[1]).setFontWeight('bold');
    cell.offset(0, 1).setFormula(f(t[2]));
  });

  var blocks = [
    ['A8', 'Por lo que más se repite', 'D', 'Qué se repite'],
    ['D8', 'Por campaña (utm_campaign)', 'H', 'Campaña'],
    ['G8', 'Por anuncio (utm_content)', 'I', 'Anuncio'],
    ['J8', 'Por terapia previa', 'E', 'Terapia previa'],
  ];
  blocks.forEach(function (b) {
    var head = sheet.getRange(b[0]);
    head.setValue(b[1]).setFontWeight('bold');
    head.offset(1, 0).setFormula(query(b[2], b[3]));
  });
  [1, 4, 7, 10].forEach(function (col) {
    sheet.setColumnWidth(col, 260);
    sheet.setColumnWidth(col + 1, 70);
  });
}

/** Ejecútala desde el editor para volver a crear la pestaña Resumen. */
function rebuildSummary() {
  setupSummary_(SpreadsheetApp.getActiveSpreadsheet());
}

/* ------------------------------------------------------------------ */
/* Aviso por email                                                    */
/* ------------------------------------------------------------------ */

function escapeHtml_(s) {
  return String(s === null || s === undefined ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildEmail_(lead, sheetUrl) {
  var wa =
    'https://wa.me/' +
    lead.telefono.replace(/\D/g, '') +
    '?text=' +
    encodeURIComponent('Hola ' + lead.nombre + ', soy Lorena. ');
  var rows = [
    ['Nombre', lead.nombre],
    ['WhatsApp', lead.telefono],
    ['Qué se repite', lead.repite],
    ['Terapia previa', lead.terapia],
    ['Campaña', lead.utm_campaign || '(sin campaña)'],
    ['Anuncio', lead.utm_content || '(sin anuncio)'],
    ['Conjunto', lead.utm_term || ''],
    ['Origen', [lead.utm_source, lead.utm_medium].filter(String).join(' / ')],
    ['Dispositivo', lead.dispositivo],
  ];
  var text = ['Nuevo lead desde la landing de Recupera tu Centro.', ''];
  rows.forEach(function (r) {
    text.push(r[0] + ': ' + (r[1] || ''));
  });
  text.push('', 'Escribirle por WhatsApp: ' + wa, '', 'Hoja: ' + sheetUrl);

  var html =
    '<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5;color:#1F2A2C;max-width:560px">' +
    '<p style="font-size:17px;margin:0 0 16px"><strong>Nuevo lead: ' +
    escapeHtml_(lead.nombre) +
    '</strong></p>' +
    '<p style="margin:0 0 20px"><a href="' +
    escapeHtml_(wa) +
    '" style="display:inline-block;padding:11px 20px;border-radius:999px;background:#023B45;color:#ffffff;text-decoration:none;font-weight:bold">Escribirle por WhatsApp</a></p>' +
    '<table cellpadding="6" style="border-collapse:collapse;width:100%">' +
    rows
      .map(function (r) {
        return (
          '<tr><td style="color:#5B6365;vertical-align:top;white-space:nowrap;border-bottom:1px solid #EBE1D8">' +
          escapeHtml_(r[0]) +
          '</td><td style="border-bottom:1px solid #EBE1D8">' +
          escapeHtml_(r[1] || '') +
          '</td></tr>'
        );
      })
      .join('') +
    '</table>' +
    '<p style="margin:20px 0 0"><a href="' +
    escapeHtml_(sheetUrl) +
    '" style="color:#023B45">Abrir la hoja de leads</a></p></div>';

  return {
    subject: 'Nuevo lead Recupera tu Centro: ' + lead.nombre,
    body: text.join('\n'),
    htmlBody: html,
  };
}

function notify_(lead, to) {
  var email = buildEmail_(lead, SpreadsheetApp.getActiveSpreadsheet().getUrl());
  MailApp.sendEmail({
    to: to,
    subject: email.subject,
    body: email.body,
    htmlBody: email.htmlBody,
    name: 'Landing Recupera tu Centro',
  });
}

/* ------------------------------------------------------------------ */
/* Utilidades                                                         */
/* ------------------------------------------------------------------ */

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON,
  );
}

/**
 * Ejecútala una vez desde el editor (botón "Ejecutar") para dar permisos y comprobar la
 * instalación: crea las hojas "Leads" y "Resumen" si no existen, inserta una fila de prueba con
 * el nombre PRUEBA y envía el aviso. Después, borra esa fila.
 */
function testLead() {
  var props = PropertiesService.getScriptProperties();
  var check = validateLead_({
    request_id: Utilities.getUuid(),
    nombre: 'PRUEBA',
    telefono: '+34600000000',
    repite: REPITE[2],
    terapia: TERAPIA[1],
    utm_source: 'prueba',
    utm_medium: 'paid_social',
    utm_campaign: 'PRUEBA campaña',
    utm_content: 'PRUEBA anuncio',
    utm_term: 'PRUEBA conjunto',
    device: 'desktop',
    landing: 'https://recuperatucentro.com/',
  });
  appendLead_(check.lead, new Date());
  if (!SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SUMMARY_NAME)) rebuildSummary();
  notify_(check.lead, props.getProperty('NOTIFY_EMAIL') || DEFAULT_NOTIFY_EMAIL);
  Logger.log('Fila PRUEBA añadida en "' + SHEET_NAME + '" y aviso enviado. Bórrala después.');
  if (!props.getProperty('LEAD_SECRET')) {
    Logger.log('AVISO: falta la propiedad LEAD_SECRET. Sin ella, la web no podrá guardar leads.');
  }
}
