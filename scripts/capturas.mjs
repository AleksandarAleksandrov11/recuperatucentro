/**
 * npm run qa:capturas  [-- --out=dir --only=390x844,1440x900 --banner --engine=webkit]
 * Capturas de página completa de la home (y la primera pantalla) en todos los dispositivos del
 * brief. Por defecto con las cookies ya decididas (rechazadas) para ver la página limpia; con
 * --banner, tal y como la ve alguien que llega por primera vez.
 * Necesita el servidor de QA en marcha (npm run qa:server) o QA_URL.
 */
import { chromium, webkit, firefox } from '@playwright/test';
import { mkdir } from 'node:fs/promises';

const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [k, v] = a.replace(/^--/, '').split('=');
    return [k, v ?? true];
  }),
);
const BASE = process.env.QA_URL ?? 'http://127.0.0.1:4321';
const OUT = args.out ?? 'source/qa/capturas';
const PATH = args.path ?? '/';
export const DEVICES = [
  ['iphone-se-1', 320, 568, true],
  ['android-pequeno', 360, 740, true],
  ['iphone-se', 375, 667, true],
  ['iphone-14', 390, 844, true],
  ['pixel-8', 393, 852, true],
  ['galaxy', 412, 915, true],
  ['iphone-pro-max', 430, 932, true],
  ['movil-horizontal', 844, 390, true],
  ['android-horizontal', 915, 412, true],
  ['ipad', 768, 1024, true],
  ['ipad-air', 820, 1180, true],
  ['ipad-horizontal', 1024, 768, true],
  ['ipad-air-horizontal', 1180, 820, true],
  ['portatil', 1280, 800, false],
  ['escritorio', 1440, 900, false],
  ['full-hd', 1920, 1080, false],
  ['2k', 2560, 1440, false],
];

const only = args.only ? String(args.only).split(',') : null;
const engines = { chromium, webkit, firefox };
const engine = engines[args.engine ?? 'chromium'];
const browser = await engine.launch();
await mkdir(OUT, { recursive: true });

for (const [name, width, height, touch] of DEVICES) {
  if (only && !only.includes(`${width}x${height}`) && !only.includes(name)) continue;
  const ctx = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: args.dpr ? Number(args.dpr) : 1,
    hasTouch: touch && engine !== firefox,
    isMobile: touch && engine === chromium,
    locale: 'es-ES',
    reducedMotion: 'reduce',
  });
  if (!args.banner) {
    await ctx.addInitScript(() => {
      localStorage.setItem(
        'rtc_consent',
        JSON.stringify({ v: 1, analytics: false, marketing: false, ts: Date.now() }),
      );
    });
  }
  const page = await ctx.newPage();
  await page.goto(`${BASE}${PATH}`, { waitUntil: 'networkidle' });
  await page.evaluate(async () => {
    // Fuerza la carga de las fotos lazy recorriendo la página.
    for (let y = 0; y < document.body.scrollHeight; y += 600) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 60));
    }
    window.scrollTo(0, 0);
    await new Promise((r) => setTimeout(r, 300));
  });
  const suffix = `${args.engine && args.engine !== 'chromium' ? `-${args.engine}` : ''}${args.banner ? '-banner' : ''}`;
  await page.screenshot({ path: `${OUT}/${name}-${width}x${height}${suffix}-inicio.png` });
  if (!args['solo-inicio']) {
    await page.screenshot({
      path: `${OUT}/${name}-${width}x${height}${suffix}-completa.png`,
      fullPage: true,
    });
  }
  await ctx.close();
  console.log(`${name} ${width}x${height}`);
}
await browser.close();
