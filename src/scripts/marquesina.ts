/**
 * Carrusel infinito de testimonios: la animación es CSS (Testimonials.astro). Aquí solo se para
 * mientras se toca en móvil (al pasar el ratón lo para el CSS).
 */
const root = document.querySelector<HTMLElement>('[data-marquesina]');

if (root) {
  // Con "reducir movimiento" se desliza a mano: entonces tiene que poder enfocarse con teclado.
  const sync = () => {
    if (root.scrollWidth > root.clientWidth + 1 && getComputedStyle(root).overflowX === 'auto') {
      root.tabIndex = 0;
    } else root.removeAttribute('tabindex');
  };
  sync();
  window.addEventListener('resize', sync, { passive: true });

  let toqueTimer = 0;
  const pintar = (pausada: boolean) => root.classList.toggle('is-pausada', pausada);

  // Al tocar una tarjeta en el móvil se para para poder leerla; sigue al poco de soltar.
  root.addEventListener(
    'touchstart',
    () => {
      window.clearTimeout(toqueTimer);
      pintar(true);
    },
    { passive: true },
  );
  root.addEventListener(
    'touchend',
    () => {
      toqueTimer = window.setTimeout(() => pintar(false), 2500);
    },
    { passive: true },
  );
}

export {};
