/**
 * CTA: todos llevan a #formulario. Con JS: scroll suave (salvo que el formulario ya esté a la
 * vista), foco en la pregunta pendiente (evento rtc:enfocar-formulario, form.ts) y cta_click.
 */
import { trackEvent } from './tracking';

const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

document.addEventListener('click', (event) => {
  const target = event.target instanceof Element ? event.target : null;
  const cta = target?.closest<HTMLAnchorElement>('a[data-cta]');
  if (!cta) return;
  trackEvent('cta_click', { location: cta.dataset.cta ?? '' });
  const card = document.querySelector<HTMLElement>('[data-form-root]');
  if (!card) return;
  event.preventDefault();

  const headerH = document.querySelector<HTMLElement>('[data-header]')?.offsetHeight ?? 0;
  const rect = card.getBoundingClientRect();
  const inView = rect.top >= headerH - 4 && rect.top < window.innerHeight * 0.55;
  const focus = () => document.dispatchEvent(new CustomEvent('rtc:enfocar-formulario'));

  if (inView) {
    focus();
    return;
  }
  const section = document.getElementById('formulario');
  // En móvil el formulario va directamente a la tarjeta; en escritorio, al título de la sección.
  const anchor = window.innerWidth < 1024 ? card : (section ?? card);
  const top = anchor.getBoundingClientRect().top + window.scrollY - headerH - 16;
  // Distancias largas (desde el cierre o el footer): salto casi hasta el formulario y el último
  // tramo suave. Así llega en menos de medio segundo y sigue sintiéndose como un desplazamiento.
  const distance = top - window.scrollY;
  if (!reduceMotion() && Math.abs(distance) > window.innerHeight * 2) {
    window.scrollTo({
      top: top - Math.sign(distance) * window.innerHeight * 0.6,
      behavior: 'auto',
    });
  }
  window.scrollTo({ top, behavior: reduceMotion() ? 'auto' : 'smooth' });
  history.replaceState(null, '', '#formulario');
  // El foco llega cuando termina el scroll (sin mover la página).
  let done = false;
  const finish = () => {
    if (done) return;
    done = true;
    focus();
  };
  if ('onscrollend' in window) window.addEventListener('scrollend', finish, { once: true });
  window.setTimeout(finish, reduceMotion() ? 0 : 900);
});
