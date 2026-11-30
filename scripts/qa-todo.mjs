/**
 * npm run qa:todo
 * Batería completa: build de QA, tests, test de fugas, html-validate, contraste, QA de
 * maquetación y axe en Chromium, WebKit y Firefox, CTA, píxel, hoja, navegadores internos y
 * Lighthouse. Para cada paso imprime OK o FALLA y al final un resumen.
 */
import { spawnSync } from 'node:child_process';

const STEPS = [
  ['Build de QA', 'node scripts/qa-build.mjs'],
  ['Tests (reglas y Apps Script)', 'npm test --silent'],
  ['Test de fugas sobre dist/', 'npm run test:static --silent'],
  ['html-validate', 'npm run validate:html --silent'],
  ['Contraste', 'node scripts/contrast.mjs'],
  ['QA Chromium', 'node scripts/qa.mjs'],
  ['QA WebKit', 'node scripts/qa.mjs --engine=webkit'],
  ['QA Firefox', 'node scripts/qa.mjs --engine=firefox'],
  ['CTA (nav-audit)', 'node scripts/nav-audit.mjs'],
  ['Píxel y CAPI', 'node scripts/pixel-check.mjs'],
  ['Hoja de extremo a extremo', 'node scripts/sheets-e2e.mjs'],
  ['Navegadores de Instagram y Facebook', 'node scripts/mobile-browsers.mjs'],
  ['Lighthouse', 'node scripts/lighthouse.mjs'],
];
const only = process.argv.slice(2);
const summary = [];
for (const [name, cmd] of STEPS) {
  if (only.length && !only.some((o) => name.toLowerCase().includes(o.toLowerCase()))) continue;
  const t = Date.now();
  const res = spawnSync(cmd, { shell: true, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  const ok = res.status === 0;
  const out = `${res.stdout}${res.stderr}`.trim().split('\n');
  summary.push([name, ok, out.at(-1)]);
  console.log(
    `${ok ? 'OK   ' : 'FALLA'} ${name} (${Math.round((Date.now() - t) / 1000)} s) · ${out.at(-1)}`,
  );
  if (!ok)
    console.log(
      out
        .filter((l) => /FALLA|not ok|error|✖/i.test(l))
        .slice(0, 15)
        .join('\n'),
    );
}
const failed = summary.filter((s) => !s[1]);
console.log(`\n${summary.length - failed.length}/${summary.length} pasos correctos.`);
process.exit(failed.length ? 1 : 0);
