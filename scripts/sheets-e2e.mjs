/**
 * npm run qa:sheets   (antes: npm run qa:build)
 * Prueba de extremo a extremo de la hoja: la web real (qa-server con /api/lead) hablando con
 * apps-script/Code.gs ejecutado en local con los servicios de Google simulados
 * (apps-script/test/harness.mjs). No toca la hoja real ni envía emails.
 *
 * Comprueba: el payload que llega al Apps Script (campos exactos, secreto, sin IDs de Meta), la fila
 * de la hoja y el email; formulario con JS y sin JS; reintento del mismo envío (una sola fila);
 * saneado de fórmulas en los UTM; secreto equivocado (error y nada guardado) y servidor sin
 * GOOGLE_SCRIPT_URL / LEAD_SECRET (la usuaria ve ok y el log avisa).
 */
import http from 'node:http';
import { spawn } from 'node:child_process';
import { chromium } from '@playwright/test';
import { HEADERS, makeContext } from '../apps-script/test/harness.mjs';

const SECRET = 'qa-secreto-sheets';
const GAS_PORT = 4395;
const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok });
  console.log(`${ok ? 'OK   ' : 'FALLA'} ${name}${detail ? ` · ${detail}` : ''}`);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- Apps Script simulado ----------
const gas = makeContext({ secret: SECRET });
const received = [];
const gasServer = http.createServer((req, res) => {
  let body = '';
  req.on('data', (c) => (body += c));
  req.on('end', () => {
    received.push(JSON.parse(body || '{}'));
    const out = gas.ctx.doPost({ postData: { contents: body } });
    res.setHeader('content-type', 'application/json');
    res.end(out.content);
  });
});
await new Promise((r) => gasServer.listen(GAS_PORT, '127.0.0.1', r));

async function startSite(port, env) {
  const logs = [];
  const proc = spawn('node', ['scripts/qa-server.mjs'], {
    env: { ...process.env, PORT: String(port), LEAD_MOCK: '0', CAPI_SIGNING_SECRET: 'qa', ...env },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  proc.stdout.on('data', (d) => logs.push(String(d)));
  proc.stderr.on('data', (d) => logs.push(String(d)));
  for (let i = 0; i < 50; i++) {
    try {
      if ((await fetch(`http://127.0.0.1:${port}/`)).ok) break;
    } catch {
      await sleep(150);
    }
  }
  return { proc, logs, url: `http://127.0.0.1:${port}` };
}

const browser = await chromium.launch();
const row = (n) => gas.leads.row(n);

async function fillAndSend(page, { nombre = 'PRUEBA', telefono = '600000000' } = {}) {
  await page.getByRole('button', { name: 'Rechazar' }).click();
  await page.locator('#formulario').scrollIntoViewIfNeeded();
  await page.getByText('Repito la historia de mi madre o de mi familia').click();
  await page.waitForTimeout(500);
  await page.getByText('Sí, lo veo claramente en mi familia').click();
  await page.waitForTimeout(500);
  await page.getByText('No, sería mi primer proceso').click();
  await page.waitForTimeout(500);
  await page.fill('#nombre', nombre);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(500);
  await page.fill('#telefono', telefono);
  await page.locator('#privacidad').check();
  await page.waitForTimeout(3100);
  await page.getByRole('button', { name: 'Enviar y hablar con Lorena' }).click();
}

try {
  const site = await startSite(4396, {
    GOOGLE_SCRIPT_URL: `http://127.0.0.1:${GAS_PORT}/exec`,
    LEAD_SECRET: SECRET,
  });

  // 1) Con JS, desde un anuncio con UTM (y un UTM con aspecto de fórmula).
  {
    const ctx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
    });
    let wa = null;
    await ctx.route('https://wa.me/**', (r) => {
      wa = r.request().url();
      return r.fulfill({ body: 'wa' });
    });
    const page = await ctx.newPage();
    await page.goto(
      `${site.url}/?utm_source=ig&utm_medium=paid_social&utm_campaign=${encodeURIComponent('Invierno 2026')}&utm_content=${encodeURIComponent('=HYPERLINK("x")')}&utm_term=${encodeURIComponent('Mujeres 35-55')}&fbclid=IwAR0SheetsQa123`,
    );
    await fillAndSend(page);
    for (let i = 0; i < 40 && !wa; i++) await sleep(150);
    const body = received.at(-1);
    check('El Apps Script recibe el secreto correcto', body?.secret === SECRET);
    check(
      'El Apps Script recibe exactamente los campos previstos',
      JSON.stringify(Object.keys(body ?? {}).sort()) ===
        JSON.stringify(
          [
            'nombre',
            'origen',
            'repite',
            'repite_otro',
            'request_id',
            'secret',
            'telefono',
            'terapia',
            'utm_campaign',
            'utm_content',
            'utm_medium',
            'utm_source',
            'utm_term',
          ].sort(),
        ),
      Object.keys(body ?? {}).join(','),
    );
    check(
      'Sin fbclid, fbc ni fbp en lo que recibe el Apps Script',
      !/fbclid|IwAR|"fbc"|"fbp"/.test(JSON.stringify(body)),
    );
    const r = row(2);
    check(
      'Fila: nombre y WhatsApp en E.164 como texto',
      r[1] === 'PRUEBA' && r[2] === '+34600000000' && gas.leads.cell(2, 3).fmt === '@',
    );
    check(
      'Fila: respuestas de los pasos 1, 2 y 3',
      r[3] === 'Repito la historia de mi madre o de mi familia' &&
        r[4] === '' &&
        r[5] === 'Sí, lo veo claramente en mi familia' &&
        r[6] === 'No, sería mi primer proceso',
    );
    check(
      'Fila: UTM con nombres de campaña',
      r[7] === 'ig' &&
        r[8] === 'paid_social' &&
        r[9] === 'Invierno 2026' &&
        r[11] === 'Mujeres 35-55',
    );
    check(
      'Fila: UTM con aspecto de fórmula guardado como texto',
      r[10] === `'=HYPERLINK("x")`,
      r[10],
    );
    check(
      'Fila: Estado Nuevo y nada más después (13 columnas)',
      r[12] === 'Nuevo' && r.length === 13,
    );
    check(
      'La fila no lleva ningún ID',
      !r.some((v) => /[0-9a-f]{8}-[0-9a-f]{4}-|IwAR/.test(String(v))),
    );
    check('Cabecera de la hoja sin cambios', JSON.stringify(row(1)) === JSON.stringify(HEADERS));
    check(
      'Email de aviso enviado',
      gas.mails.length === 1 && gas.mails[0].subject === 'Nuevo lead Recupera tu Centro: PRUEBA',
    );
    check('Se abre WhatsApp tras guardar', Boolean(wa));

    // Reintento del mismo envío (misma solicitud): ok y una sola fila.
    const again = await fetch(`${site.url}/api/lead`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: site.url },
      body: JSON.stringify({
        repite: body.repite,
        origen: body.origen,
        terapia: body.terapia,
        nombre: 'PRUEBA',
        telefono: '+34600000000',
        prefijo: '+34',
        privacidad: true,
        event_id: body.request_id,
        started_at: Date.now() - 10000,
        submitted_at: Date.now(),
      }),
    });
    check(
      'Reintento del mismo envío: ok y sin fila duplicada',
      (await again.json()).ok === true && gas.leads.getLastRow() === 2,
    );
    await ctx.close();
  }

  // 2) Sin JavaScript: formulario nativo → /gracias con WhatsApp por meta refresh.
  {
    const ctx = await browser.newContext({
      javaScriptEnabled: false,
      viewport: { width: 390, height: 844 },
      reducedMotion: 'reduce',
    });
    const page = await ctx.newPage();
    await page.goto(`${site.url}/`);
    check(
      'Sin JS: el campo de «Otra cosa» está oculto hasta elegirla',
      !(await page.locator('#repite-otro').isVisible()),
    );
    await page.locator('label.opcion', { hasText: 'Otra cosa' }).click();
    check(
      'Sin JS: al elegir «Otra cosa» aparece el campo de texto',
      await page.locator('#repite-otro').isVisible(),
    );
    await page.fill('#repite-otro', 'Me cuesta decir que no a mi madre');
    await page.locator('label.opcion', { hasText: 'No lo sé, nunca lo he mirado' }).click();
    await page.locator('label.opcion', { hasText: 'Sí, alguno' }).click();
    await page.fill('#nombre', 'PRUEBA');
    await page.fill('#telefono', '600000000');
    await page.locator('#privacidad').check();
    await Promise.all([page.waitForURL(/\/gracias$/), page.locator('[data-enviar]').click()]);
    const refresh = await page.locator('meta[http-equiv="refresh"]').getAttribute('content');
    const r = row(3);
    check(
      'Sin JS: la fila se guarda',
      r[1] === 'PRUEBA' && r[3] === 'Otra cosa' && r[12] === 'Nuevo',
    );
    check(
      'Sin JS: lo que cuenta en «Otra cosa» se guarda en «En sus palabras»',
      r[4] === 'Me cuesta decir que no a mi madre',
      r[4],
    );
    check(
      'Sin JS: el mensaje de WhatsApp lleva lo que ha contado',
      decodeURIComponent(refresh ?? '').includes(
        'Lo que más se repite en mi vida: Me cuesta decir que no a mi madre.',
      ),
    );
    check(
      'Sin JS: /gracias abre WhatsApp sola con el mensaje (meta refresh, 1 s)',
      decodeURIComponent(refresh ?? '').startsWith(
        '1;url=https://wa.me/34661864120?text=Hola Lorena, soy PRUEBA.',
      ),
      refresh ?? '',
    );
    const links = await page.locator('a[href*="wa.me"], a[href^="tel:"]').count();
    check('Sin JS: la gracias no tiene botones ni enlaces a WhatsApp', links === 0);
    check(
      'Sin JS: el número aparece como texto',
      (await page.textContent('body')).includes('+34 661 86 41 20'),
    );
    await ctx.close();
  }
  site.proc.kill();

  // 3) Secreto equivocado: error para el navegador y nada guardado.
  {
    const bad = await startSite(4397, {
      GOOGLE_SCRIPT_URL: `http://127.0.0.1:${GAS_PORT}/exec`,
      LEAD_SECRET: 'otro',
    });
    const before = gas.leads.getLastRow();
    const res = await fetch(`${bad.url}/api/lead`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: bad.url },
      body: JSON.stringify({
        repite: 'Otra cosa',
        origen: 'No lo sé, nunca lo he mirado',
        terapia: 'Sí, alguno',
        nombre: 'PRUEBA',
        telefono: '600000000',
        prefijo: '+34',
        privacidad: true,
        started_at: Date.now() - 9000,
        submitted_at: Date.now(),
      }),
    });
    await sleep(300);
    check('Secreto equivocado: /api/lead responde error (502)', res.status === 502);
    check('Secreto equivocado: no se guarda nada', gas.leads.getLastRow() === before);
    check('Secreto equivocado: queda en el log', bad.logs.join('').includes('unauthorized'));
    bad.proc.kill();
  }

  // 4) Vercel sin configurar: la usuaria ve ok y el log avisa claramente.
  {
    const off = await startSite(4398, { GOOGLE_SCRIPT_URL: '', LEAD_SECRET: '' });
    const res = await fetch(`${off.url}/api/lead`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: off.url },
      body: JSON.stringify({
        repite: 'Otra cosa',
        origen: 'No lo sé, nunca lo he mirado',
        terapia: 'Sí, alguno',
        nombre: 'PRUEBA',
        telefono: '600000000',
        prefijo: '+34',
        privacidad: true,
        started_at: Date.now() - 9000,
        submitted_at: Date.now(),
      }),
    });
    await sleep(300);
    check('Sin GOOGLE_SCRIPT_URL: la usuaria recibe ok', (await res.json()).ok === true);
    check(
      'Sin GOOGLE_SCRIPT_URL: aviso claro en el log',
      /falta GOOGLE_SCRIPT_URL/.test(off.logs.join('')),
    );
    off.proc.kill();
  }
} catch (error) {
  check('El script terminó sin errores', false, String(error));
} finally {
  await browser.close();
  gasServer.close();
}

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} comprobaciones correctas.`);
process.exit(failed.length ? 1 : 0);
