/**
 * Carruseles de testimonios: scroll horizontal nativo (scroll-snap), sin autoplay. Aquí solo se
 * actualiza el indicador de puntos y se hace enfocable con teclado cuando hay scroll. También abre
 * el <dialog> de cada captura.
 */
document.querySelectorAll<HTMLElement>('[data-carrusel]').forEach((root) => {
  const track = root.querySelector<HTMLElement>('[data-carrusel-pista]');
  const dots = [...root.querySelectorAll<HTMLElement>('[data-carrusel-puntos] > *')];
  if (!track) return;
  const items = [...track.children] as HTMLElement[];
  let ticking = false;
  const paint = () => {
    ticking = false;
    const left = track.scrollLeft;
    let active = 0;
    let best = Infinity;
    items.forEach((item, i) => {
      const d = Math.abs(
        item.offsetLeft - track.offsetLeft - left - parseFloat(getComputedStyle(track).paddingLeft),
      );
      if (d < best) {
        best = d;
        active = i;
      }
    });
    dots.forEach((dot, i) => dot.classList.toggle('is-activo', i === active));
  };
  track.addEventListener(
    'scroll',
    () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(paint);
      }
    },
    { passive: true },
  );
  const sync = () => {
    if (track.scrollWidth > track.clientWidth + 1) track.tabIndex = 0;
    else track.removeAttribute('tabindex');
  };
  sync();
  window.addEventListener('resize', sync, { passive: true });
});

document.addEventListener('click', (event) => {
  const target = event.target instanceof Element ? event.target : null;
  const button = target?.closest<HTMLButtonElement>('[data-zoom]');
  if (button) {
    const dialog = document.getElementById(button.dataset.zoom ?? '');
    if (dialog instanceof HTMLDialogElement) dialog.showModal();
    return;
  }
  // Tocar fuera de la captura (en el fondo) cierra.
  if (target instanceof HTMLDialogElement && target.open) target.close();
});

export {};
