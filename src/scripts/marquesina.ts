/**
 * Carrusel infinito de testimonios: la animación es CSS (Testimonials.astro). Aquí solo se para
 * con el botón de pausa (WCAG 2.2.2) y mientras se toca en móvil.
 */
const root = document.querySelector<HTMLElement>('[data-marquesina]');
const boton = document.querySelector<HTMLButtonElement>('[data-marquesina-pausa]');

if (root) {
  // Con "reducir movimiento" se desliza a mano: entonces tiene que poder enfocarse con teclado.
  const sync = () => {
    if (root.scrollWidth > root.clientWidth + 1 && getComputedStyle(root).overflowX === 'auto') {
      root.tabIndex = 0;
    } else root.removeAttribute('tabindex');
  };
  sync();
  window.addEventListener('resize', sync, { passive: true });

  let pausadaPorBoton = false;
  let toqueTimer = 0;
  const pintar = (pausada: boolean) => root.classList.toggle('is-pausada', pausada);

  boton?.addEventListener('click', () => {
    pausadaPorBoton = !pausadaPorBoton;
    boton.setAttribute('aria-pressed', String(pausadaPorBoton));
    boton.setAttribute(
      'aria-label',
      pausadaPorBoton ? 'Reanudar el carrusel de testimonios' : 'Pausar el carrusel de testimonios',
    );
    pintar(pausadaPorBoton);
  });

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
      toqueTimer = window.setTimeout(() => pintar(pausadaPorBoton), 2500);
    },
    { passive: true },
  );
}

export {};
