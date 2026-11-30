/** FAQ: una pregunta abierta como máximo (para navegadores sin <details name>). */
const list = document.querySelector<HTMLElement>('[data-faq]');
list?.addEventListener(
  'toggle',
  (event) => {
    const opened = event.target;
    if (!(opened instanceof HTMLDetailsElement) || !opened.open) return;
    list.querySelectorAll<HTMLDetailsElement>('details[open]').forEach((d) => {
      if (d !== opened) d.open = false;
    });
  },
  true,
);

export {};
