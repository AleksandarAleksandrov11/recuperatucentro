/**
 * Vercel Web Analytics y Speed Insights (sin cookies). Se cargan desde boot.ts cuando la página
 * ya ha cargado, para no competir con el hero, y solo si la analítica no está desactivada.
 */
import { inject } from '@vercel/analytics';
import { injectSpeedInsights } from '@vercel/speed-insights';

inject({ framework: 'astro' });
injectSpeedInsights({ framework: 'astro', route: window.location.pathname });
