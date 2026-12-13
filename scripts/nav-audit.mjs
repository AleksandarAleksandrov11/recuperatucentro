/**
 * npm run qa:nav   (antes: npm run qa:build)
 * Todos los CTA llevan al formulario y enfocan la pregunta pendiente, en móvil y escritorio:
 * - cada CTA visible (header, hero, final de cada sección, cierre y barra fija) se pulsa y se
 *   comprueba que el formulario queda a la vista, que el foco está en el título de la pregunta
 *   pendiente y que se registra cta_click con su location;
 * - si el formulario ya está a la vista, no hay salto (la página no se mueve);
 * - con el formulario a medias (paso 3), el CTA enfoca el paso 3, no el 1;
 * - ningún clic en un CTA sale de la página.
 */
import { spawn } from 'node:child_process';
import { chromium } from '@playwright/test';

const PORT = 4399;
const SITE = `http://127.0.0.1:${PORT}`;
const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok });
  console.log(`${ok ? 'OK   ' : 'FALLA'} ${name}${detail ? ` · ${detail}` : ''}`);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const server = spawn('node', ['scripts/qa-server.mjs'], {
  env: { ...process.env, PORT: String(PORT), LEAD_MOCK: '1' },
  stdio: 'ignore',
});
for (let i = 0; i < 50; i++) {
  try {
    if ((await fetch(SITE)).ok) break;
  } catch {
    await sleep(150);
  }
}
const browser = await chromium.launch();

async function context(w, h, mobile) {
  const ctx = await browser.newContext({
    viewport: { width: w, height: h },
    isMobile: mobile,
    hasTouch: mobile,
    locale: 'es-ES',
  });
  await ctx.addInitScript(() => {
    localStorage.setItem(
      'rtc_consent',
      JSON.stringify({ v: 1, analytics: true, marketing: false, ts: Date.now() }),
    );
  });
  return ctx;
}

const focusInfo = (page) =>
  page.evaluate(() => {
    const el = document.activeElement;
    const card = document.querySelector('[data-form-root]').getBoundingClientRect();
    const header = document.querySelector('[data-header]').getBoundingClientRect();
    return {
      title: el?.matches('[data-paso-titulo]') ? el.textContent.trim() : `${el?.tagName}`,
      cardTop: Math.round(card.top),
      headerBottom: Math.round(header.bottom),
      vh: window.innerHeight,
      url: location.href,
      vaq: (window.vaq ?? []).filter((e) => e[0] === 'event').map((e) => e[1]),
    };
  });

try {
  for (const [w, h, mobile, name] of [
    [390, 844, true, 'móvil'],
    [1440, 900, false, 'escritorio'],
  ]) {
    const ctx = await context(w, h, mobile);
    const page = await ctx.newPage();
    let left = false;
    page.on('framenavigated', (f) => {
      if (f === page.mainFrame() && !f.url().startsWith(SITE)) left = true;
    });
    await page.goto(SITE, { waitUntil: 'networkidle' });
    const locations = await page
      .locator('a[data-cta]')
      .evaluateAll((as) => as.map((a) => a.dataset.cta));
    for (const loc of locations) {
      if (loc === 'sticky' && !mobile) continue;
      const link = page.locator(`a[data-cta="${loc}"]`);
      if (loc === 'sticky') {
        // La barra aparece tras el hero, lejos del formulario.
        await page.evaluate(() => window.scrollTo(0, document.querySelector('.metodo').offsetTop));
        await sleep(500);
      } else {
        await link.scrollIntoViewIfNeeded();
        await sleep(150);
      }
      if (!(await link.isVisible())) {
        check(`${name}: CTA ${loc} visible`, false);
        continue;
      }
      await link.click();
      await sleep(1600);
      const info = await focusInfo(page);
      const inView = info.cardTop >= info.headerBottom - 2 && info.cardTop < info.vh * 0.6;
      check(`${name}: CTA ${loc} lleva al formulario`, inView, `top ${info.cardTop}`);
      check(
        `${name}: CTA ${loc} enfoca la primera pregunta`,
        info.title.startsWith('¿Qué es lo que más se repite'),
        info.title,
      );
      check(
        `${name}: CTA ${loc} registra cta_click`,
        info.vaq.some((e) => e?.name === 'cta_click' && e?.data?.location === loc) ||
          JSON.stringify(info.vaq).includes(`"location":"${loc}"`),
      );
    }
    check(`${name}: ningún CTA sale de la página`, !left);

    // Formulario ya a la vista: sin salto.
    await page.evaluate(() =>
      document
        .querySelector('[data-form-root]')
        .scrollIntoView({ block: 'center', behavior: 'instant' }),
    );
    await sleep(300);
    const before = await page.evaluate(() => window.scrollY);
    // Clic directo (Playwright desplaza la página antes de pulsar un elemento fijo como el header).
    await page.evaluate(() => document.querySelector('a[data-cta="header"]').click());
    await sleep(1000);
    const after = await page.evaluate(() => window.scrollY);
    check(
      `${name}: con el formulario a la vista no hay salto`,
      Math.abs(after - before) < 4,
      `${before} → ${after}`,
    );

    // Formulario a medias: el CTA enfoca el paso pendiente.
    await page.getByText('Otra cosa', { exact: true }).click();
    await sleep(600);
    const otro = await page.evaluate(() => {
      const t = document.getElementById('repite-otro');
      return { visible: Boolean(t?.offsetParent), focused: document.activeElement === t };
    });
    check(
      `${name}: «Otra cosa» abre el campo de texto con el foco y no avanza`,
      otro.visible && otro.focused,
      JSON.stringify(otro),
    );
    await page.fill('#repite-otro', 'Me cuesta decir que no a mi madre');
    await page.getByRole('button', { name: 'Continuar' }).click();
    await sleep(600);
    await page.getByText('No lo sé, nunca lo he mirado', { exact: true }).click();
    await sleep(600);
    await page.getByText('Sí, alguno', { exact: true }).click();
    await sleep(600);
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await sleep(300);
    await page.locator('a[data-cta="closing"]').click();
    await sleep(1400);
    const pending = await focusInfo(page);
    check(
      `${name}: con el formulario a medias enfoca la pregunta pendiente`,
      pending.title === '¿Cómo te llamas?',
      pending.title,
    );
    await ctx.close();
  }
} catch (error) {
  check('El script terminó sin errores', false, String(error));
} finally {
  await browser.close();
  server.kill();
}
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} comprobaciones correctas.`);
process.exit(failed.length ? 1 : 0);
