var EMAIL = 'aaswebmarketing@gmail.com';
var HOJA = 'Leads';
var RESUMEN = 'Resumen';
var ZONA = 'Europe/Madrid';

var HEADERS = [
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
var ANCHOS = [130, 140, 150, 320, 300, 270, 270, 110, 110, 180, 180, 160, 170];
var COL_WHATSAPP = 3;
var COL_ESTADO = 13;

var ESTADOS = ['Nuevo', 'Contactada', 'Conversación hecha', 'Clienta', 'Descartada'];
var COLORES = {
  Nuevo: '#FBF0D9',
  Contactada: '#DDEBEE',
  'Conversación hecha': '#E6E0F2',
  Clienta: '#DCEFE0',
  Descartada: '#ECECEC',
};

function doPost(e) {
  var data;
  try {
    data = JSON.parse((e && e.postData && e.postData.contents) || '{}');
  } catch (err) {
    return json_({ ok: false, error: 'invalid_json' });
  }

  var secret = PropertiesService.getScriptProperties().getProperty('LEAD_SECRET');
  if (!secret || !data || data.secret !== secret)
    return json_({ ok: false, error: 'unauthorized' });

  var check = validateLead_(data);
  if (!check.ok) return json_({ ok: false, error: check.error });
  var lead = check.lead;

  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
  } catch (err) {
    return json_({ ok: false, error: 'busy' });
  }

  var duplicado = false;
  try {
    duplicado = yaGuardado_(lead.request_id);
    if (!duplicado) {
      appendLead_(lead, new Date());
      marcarGuardado_(lead.request_id);
    }
  } catch (err) {
    console.error('Error guardando el lead: ' + (err && err.message));
    return json_({ ok: false, error: 'server_error' });
  } finally {
    lock.releaseLock();
  }

  if (!duplicado) {
    try {
      notify_(lead);
    } catch (err) {
      console.error('Lead guardado, pero el email falló: ' + (err && err.message));
    }
  }
  return json_({ ok: true });
}

function doGet() {
  return json_({ ok: true, status: 'up' });
}

function str_(value, max) {
  var s = value === null || value === undefined ? '' : String(value);
  s = s
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return max ? s.slice(0, max) : s;
}

function sanitize_(value, max) {
  if (value === null || value === undefined) return '';
  if (typeof value !== 'string') return value;
  var s = max ? value.slice(0, max) : value;
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}

function validPhone_(phone) {
  if (typeof phone !== 'string' || !/^\+\d{8,15}$/.test(phone)) return false;
  if (phone.indexOf('+34') === 0) return /^\+34[67]\d{8}$/.test(phone);
  return true;
}

function validateLead_(d) {
  if (!d || typeof d !== 'object') return { ok: false, error: 'invalid_payload' };
  var nombre = str_(d.nombre, 40);
  if (nombre.length < 2 || !/\p{L}/u.test(nombre)) return { ok: false, error: 'invalid_name' };
  var telefono = str_(d.telefono, 20);
  if (!validPhone_(telefono)) return { ok: false, error: 'invalid_phone' };
  var repite = str_(d.repite, 100);
  if (!repite) return { ok: false, error: 'invalid_repite' };
  var repiteOtro = str_(d.repite_otro, 300);
  var origen = str_(d.origen, 100);
  if (!origen) return { ok: false, error: 'invalid_origen' };
  var terapia = str_(d.terapia, 100);
  if (!terapia) return { ok: false, error: 'invalid_terapia' };
  return {
    ok: true,
    lead: {
      request_id: str_(d.request_id, 64),
      nombre: nombre,
      telefono: telefono,
      repite: repite,
      repite_otro: repiteOtro,
      origen: origen,
      terapia: terapia,
      utm_source: str_(d.utm_source, 200),
      utm_medium: str_(d.utm_medium, 200),
      utm_campaign: str_(d.utm_campaign, 200),
      utm_content: str_(d.utm_content, 200),
      utm_term: str_(d.utm_term, 200),
    },
  };
}

function clave_(id) {
  return (
    'lead_' +
    String(id)
      .replace(/[^\w-]/g, '')
      .slice(0, 64)
  );
}

function yaGuardado_(id) {
  if (!id) return false;
  return CacheService.getScriptCache().get(clave_(id)) !== null;
}

function marcarGuardado_(id) {
  if (!id) return;
  CacheService.getScriptCache().put(clave_(id), '1', 21600);
}

function getSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(HOJA);
  if (!sheet) {
    sheet = ss.insertSheet(HOJA, 0);
    setupSheet_(sheet);
    setupResumen_(ss);
  } else if (sheet.getLastRow() === 0) {
    setupSheet_(sheet);
  } else {
    var col5 = sheet.getRange(1, 5).getValue();
    if (col5 === 'Terapia previa') sheet.insertColumnBefore(5);
    if (col5 === 'Terapia previa' || col5 === 'En su familia') {
      sheet.insertColumnBefore(5);
      setupSheet_(sheet);
      setupResumen_(ss);
    }
  }
  return sheet;
}

function setupSheet_(sheet) {
  var ss = sheet.getParent();
  ss.setSpreadsheetTimeZone(ZONA);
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
  for (var i = 0; i < ANCHOS.length; i++) sheet.setColumnWidth(i + 1, ANCHOS[i]);
  applyFormats_(sheet);
}

function columna_(sheet, col) {
  return sheet.getRange(2, col, Math.max(sheet.getMaxRows() - 1, 1), 1);
}

function applyFormats_(sheet) {
  columna_(sheet, 1).setNumberFormat('dd/MM/yyyy HH:mm');
  columna_(sheet, COL_WHATSAPP).setNumberFormat('@');
  columna_(sheet, 4).setWrap(true);
  columna_(sheet, 5).setWrap(true);
  columna_(sheet, 6).setWrap(true);
  columna_(sheet, 7).setWrap(true);
  sheet.getRange(1, 1, sheet.getMaxRows(), HEADERS.length).setVerticalAlignment('top');
  var regla = SpreadsheetApp.newDataValidation()
    .requireValueInList(ESTADOS, true)
    .setAllowInvalid(false)
    .build();
  columna_(sheet, COL_ESTADO).setDataValidation(regla);
  var rango = columna_(sheet, COL_ESTADO);
  sheet.setConditionalFormatRules(
    ESTADOS.map(function (estado) {
      return SpreadsheetApp.newConditionalFormatRule()
        .whenTextEqualTo(estado)
        .setBackground(COLORES[estado])
        .setRanges([rango])
        .build();
    }),
  );
}

function buildRow_(lead, fecha) {
  return [
    fecha,
    sanitize_(lead.nombre, 40),
    lead.telefono,
    sanitize_(lead.repite, 100),
    sanitize_(lead.repite_otro, 300),
    sanitize_(lead.origen, 100),
    sanitize_(lead.terapia, 100),
    sanitize_(lead.utm_source, 200),
    sanitize_(lead.utm_medium, 200),
    sanitize_(lead.utm_campaign, 200),
    sanitize_(lead.utm_content, 200),
    sanitize_(lead.utm_term, 200),
    'Nuevo',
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
  sheet.getRange(next, COL_WHATSAPP).setNumberFormat('@');
  sheet.getRange(next, 1, 1, row.length).setValues([row]);
}

function separador_(sheet) {
  var cell = sheet.getRange('Z1');
  cell.setFormula('=SUM(1,2)');
  SpreadsheetApp.flush();
  var ok = cell.getValue() === 3;
  cell.clear();
  return ok ? ',' : ';';
}

function setupResumen_(ss) {
  var sheet = ss.getSheetByName(RESUMEN) || ss.insertSheet(RESUMEN);
  sheet.clear();
  var sep = separador_(sheet);
  var f = function (t) {
    return t.split('|').join(sep);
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
    return f('=IFERROR(QUERY(Leads!A2:M|"' + q + '"|0)|"Sin datos todavía")');
  };

  sheet.getRange('A1').setValue('Contador de leads').setFontWeight('bold').setFontSize(14);
  [
    ['A3', 'Leads totales', '=COUNTA(Leads!A2:A)'],
    ['A4', 'Leads hoy', '=COUNTIFS(Leads!A2:A|">="&TODAY()|Leads!A2:A|"<"&(TODAY()+1))'],
    ['A5', 'Últimos 7 días', '=COUNTIFS(Leads!A2:A|">="&(TODAY()-6))'],
    ['A6', 'Este mes', '=COUNTIFS(Leads!A2:A|">="&EOMONTH(TODAY()|-1)+1)'],
    ['A7', 'Pendientes de contactar', '=COUNTIF(Leads!M2:M|"Nuevo")'],
    ['A8', 'Clientas', '=COUNTIF(Leads!M2:M|"Clienta")'],
  ].forEach(function (t) {
    var cell = sheet.getRange(t[0]);
    cell.setValue(t[1]).setFontWeight('bold');
    cell.offset(0, 1).setFormula(f(t[2])).setFontSize(13);
  });

  [
    ['A10', 'Por lo que más se repite', 'D', 'Qué se repite'],
    ['D10', 'Por lo que ve en su familia', 'F', 'En su familia'],
    ['G10', 'Por campaña', 'J', 'Campaña'],
    ['J10', 'Por anuncio', 'K', 'Anuncio'],
    ['M10', 'Por estado', 'M', 'Estado'],
  ].forEach(function (b) {
    var head = sheet.getRange(b[0]);
    head.setValue(b[1]).setFontWeight('bold');
    head.offset(1, 0).setFormula(query(b[2], b[3]));
  });
  [1, 4, 7, 10, 13].forEach(function (col) {
    sheet.setColumnWidth(col, 260);
    sheet.setColumnWidth(col + 1, 70);
  });
}

function rebuildSummary() {
  setupResumen_(SpreadsheetApp.getActiveSpreadsheet());
}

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
    ['En sus palabras', lead.repite_otro],
    ['En su familia', lead.origen],
    ['Terapia previa', lead.terapia],
    ['Campaña', lead.utm_campaign || '(sin campaña)'],
    ['Anuncio', lead.utm_content || '(sin anuncio)'],
    ['Conjunto', lead.utm_term],
    ['Origen', [lead.utm_source, lead.utm_medium].filter(String).join(' / ')],
  ];
  rows = rows.filter(function (r) {
    return r[0] !== 'En sus palabras' || r[1];
  });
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

function notify_(lead) {
  var email = buildEmail_(lead, SpreadsheetApp.getActiveSpreadsheet().getUrl());
  MailApp.sendEmail({
    to: EMAIL,
    subject: email.subject,
    body: email.body,
    htmlBody: email.htmlBody,
    name: 'Landing Recupera tu Centro',
  });
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON,
  );
}

function testLead() {
  var check = validateLead_({
    request_id: Utilities.getUuid(),
    nombre: 'PRUEBA',
    telefono: '+34600000000',
    repite: 'Repito la historia de mi madre o de mi familia',
    origen: 'Sí, lo veo claramente en mi familia',
    terapia: 'Sí, alguno',
    utm_source: 'prueba',
    utm_medium: 'paid_social',
    utm_campaign: 'PRUEBA campaña',
    utm_content: 'PRUEBA anuncio',
    utm_term: 'PRUEBA conjunto',
  });
  appendLead_(check.lead, new Date());
  if (!SpreadsheetApp.getActiveSpreadsheet().getSheetByName(RESUMEN)) rebuildSummary();
  notify_(check.lead);
  Logger.log('Fila PRUEBA añadida y email enviado a ' + EMAIL + '. Bórrala después.');
  if (!PropertiesService.getScriptProperties().getProperty('LEAD_SECRET')) {
    Logger.log('AVISO: falta la propiedad LEAD_SECRET. Sin ella, la web no podrá guardar leads.');
  }
}
