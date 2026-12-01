/**
 * Barra fija móvil (< 768 px). Visible cuando el CTA del hero ya ha salido de pantalla, salvo:
 * - con el formulario a la vista (su propio botón ya está ahí),
 * - con un campo enfocado (teclado abierto),
 * - con el banner de cookies abierto,
 * - con el footer a la vista.
 */
const bar = document.querySelector<HTMLElement>('[data-sticky]');
const link = bar?.querySelector<HTMLAnchorElement>('a');
const heroCta = document.querySelector<HTMLElement>('[data-hero-cta]');
const form = document.getElementById('formulario');
const footer = document.querySelector<HTMLElement>('.pie');
const mobile = window.matchMedia('(max-width: 767.98px)');

const state = {
  heroVisible: true,
  formVisible: false,
  footerVisible: false,
  typing: false,
  banner: document.documentElement.dataset.cookies === 'abierto',
};

const isField = (el: Element | null) =>
  el instanceof HTMLInputElement
    ? !['radio', 'checkbox', 'button', 'submit'].includes(el.type)
    : el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement;

function update(): void {
  const show =
    mobile.matches &&
    !state.heroVisible &&
    !state.formVisible &&
    !state.footerVisible &&
    !state.typing &&
    !state.banner;
  if (!bar) return;
  bar.classList.toggle('is-visible', show);
  bar.setAttribute('aria-hidden', String(!show));
  if (link) link.tabIndex = show ? 0 : -1;
  document.documentElement.dataset.barra = show ? 'visible' : 'oculta';
}

if (bar && 'IntersectionObserver' in window) {
  const headerH = document.querySelector<HTMLElement>('[data-header]')?.offsetHeight ?? 0;
  if (heroCta) {
    // Pasado el CTA del hero = su parte de abajo ya está por encima del header. Se calcula al hacer
    // scroll (un IntersectionObserver no avisa si la página salta de golpe del final al principio).
    let ticking = false;
    const check = () => {
      ticking = false;
      const passed = heroCta.getBoundingClientRect().bottom <= headerH;
      if (state.heroVisible === !passed) return;
      state.heroVisible = !passed;
      update();
    };
    window.addEventListener(
      'scroll',
      () => {
        if (!ticking) {
          ticking = true;
          requestAnimationFrame(check);
        }
      },
      { passive: true },
    );
    check();
  }
  if (form) {
    new IntersectionObserver(([entry]) => {
      state.formVisible = !!entry?.isIntersecting;
      update();
    }).observe(form);
  }
  if (footer) {
    new IntersectionObserver(([entry]) => {
      state.footerVisible = !!entry?.isIntersecting;
      update();
    }).observe(footer);
  }
  document.addEventListener('focusin', (event) => {
    state.typing = isField(event.target as Element);
    update();
  });
  document.addEventListener('focusout', () => {
    // El foco puede pasar de un campo a otro: se comprueba en el siguiente frame.
    requestAnimationFrame(() => {
      state.typing = isField(document.activeElement);
      update();
    });
  });
  document.addEventListener('rtc:banner', (event) => {
    state.banner = Boolean((event as CustomEvent<{ open: boolean }>).detail?.open);
    update();
  });
  mobile.addEventListener('change', update);
  update();
}

export {};
