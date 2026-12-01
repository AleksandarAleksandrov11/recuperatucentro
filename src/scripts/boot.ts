/**
 * Arranque común a todas las páginas: atribución, etiquetas de marketing según consentimiento,
 * header con borde al hacer scroll, aparición suave de secciones y, cuando la página ha cargado,
 * la analítica de Vercel (salvo que esté desactivada).
 */
import { captureAttribution } from './utm';
import { analyticsAllowed, getConsent, onConsentChange } from './consent';
import { loadMarketingTags, revokeMarketingTags } from './pixel';
import './cookie-banner';
import './cta';
import './sticky';
import './faq';
import './marquesina';

document.documentElement.classList.add('js');

captureAttribution();

if (getConsent()?.marketing) loadMarketingTags();
onConsentChange((consent) => {
  if (consent.marketing) loadMarketingTags();
  else revokeMarketingTags();
  if (consent.analytics) startInsights();
});

// Header: borde inferior en cuanto se hace scroll.
const header = document.querySelector<HTMLElement>('[data-header]');
const centinela = document.querySelector<HTMLElement>('[data-centinela]');
if (header && centinela && 'IntersectionObserver' in window) {
  new IntersectionObserver(([entry]) => {
    header.classList.toggle('is-scrolled', !entry?.isIntersecting);
  }).observe(centinela);
}

// Aparición suave de secciones: solo lo que aún no se ve (lo visible al cargar no se anima).
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const items = document.querySelectorAll<HTMLElement>('[data-aparecer]');
if (!reduceMotion && items.length && 'IntersectionObserver' in window) {
  const io = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add('is-visible');
        io.unobserve(entry.target);
      }
    },
    { threshold: 0.12, rootMargin: '0px 0px -40px 0px' },
  );
  const vh = window.innerHeight;
  items.forEach((el) => {
    const rect = el.getBoundingClientRect();
    if (rect.top < vh && rect.bottom > 0) el.classList.add('is-visible');
    else io.observe(el);
  });
} else {
  items.forEach((el) => el.classList.add('is-visible'));
}

let insightsStarted = false;
function startInsights(): void {
  if (insightsStarted || !analyticsAllowed()) return;
  insightsStarted = true;
  const run = () => void import('./insights');
  if ('requestIdleCallback' in window) window.requestIdleCallback(run, { timeout: 2000 });
  else setTimeout(run, 200);
}
if (document.readyState === 'complete') startInsights();
else window.addEventListener('load', startInsights, { once: true });
