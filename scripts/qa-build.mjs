/**
 * npm run qa:build
 * Build de QA: el mismo código compilado con @astrojs/node (para servirlo con qa-server.mjs, que
 * aplica vercel.json) y un ID de píxel de prueba (QA_PIXEL_ID) para poder comprobar los eventos
 * con la librería real de Meta interceptada (pixel-check.mjs). Nunca se despliega.
 */
import { spawnSync } from 'node:child_process';

export const QA_PIXEL_ID = process.env.QA_PIXEL_ID ?? '1234567890123456';
const PORT = process.env.PORT ?? '4321';
const res = spawnSync('npx', ['astro', 'build'], {
  stdio: 'inherit',
  env: {
    ...process.env,
    ASTRO_ADAPTER: 'node',
    SITE_URL: process.env.SITE_URL ?? `http://127.0.0.1:${PORT}`,
    PUBLIC_META_PIXEL_ID: process.argv.includes('--sin-pixel') ? '' : QA_PIXEL_ID,
  },
});
process.exit(res.status ?? 1);
