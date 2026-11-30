/**
 * Banner de cookies: primera visita, Aceptar / Rechazar / Configurar con el mismo peso, Esc cierra
 * sin decidir y "Configurar cookies" (footer y política de cookies) lo reabre con el panel.
 * Avisa a la barra fija (html[data-cookies="abierto"] y evento rtc:banner) para que se oculte
 * mientras el banner está abierto.
 */
import { getConsent, saveConsent } from './consent';

const banner = document.getElementById('cookies-banner');
const panel = document.getElementById('cookies-panel');
const analitica = document.getElementById('cookies-analitica') as HTMLInputElement | null;
const marketing = document.getElementById('cookies-marketing') as HTMLInputElement | null;
const configurar = banner?.querySelector<HTMLButtonElement>('[data-consent="configure"]');
const guardar = banner?.querySelector<HTMLButtonElement>('[data-consent="save"]');
let returnFocus: HTMLElement | null = null;

function announce(open: boolean): void {
  const root = document.documentElement;
  root.dataset.cookies = open ? 'abierto' : 'cerrado';
  const height = open && banner ? Math.ceil(banner.offsetHeight + 24) : 0;
  root.style.scrollPaddingBottom = height ? `${height}px` : '';
  document.dispatchEvent(new CustomEvent('rtc:banner', { detail: { open } }));
}

function setPanel(open: boolean): void {
  if (!panel || !configurar) return;
  panel.hidden = !open;
  if (guardar) guardar.hidden = !open;
  configurar.setAttribute('aria-expanded', String(open));
  if (open) {
    const consent = getConsent();
    if (analitica) analitica.checked = consent ? consent.analytics : true;
    if (marketing) marketing.checked = consent?.marketing === true;
  }
}

function show({ withPanel = false, focus = false } = {}): void {
  if (!banner) return;
  returnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  banner.hidden = false;
  banner.classList.add('is-entering');
  setPanel(withPanel);
  if (focus) banner.focus({ preventScroll: true });
  announce(true);
}

function hide(): void {
  if (!banner || banner.hidden) return;
  const hadFocus = banner.contains(document.activeElement);
  banner.hidden = true;
  banner.classList.remove('is-entering');
  announce(false);
  if (hadFocus && returnFocus && returnFocus !== document.body && document.contains(returnFocus)) {
    returnFocus.focus({ preventScroll: true });
  }
}

banner?.addEventListener('click', (event) => {
  const target = event.target instanceof Element ? event.target : null;
  const action = target?.closest<HTMLElement>('[data-consent]')?.dataset.consent;
  if (!action) return;
  if (action === 'accept') {
    saveConsent({ analytics: true, marketing: true });
    hide();
  } else if (action === 'reject') {
    saveConsent({ analytics: false, marketing: false });
    hide();
  } else if (action === 'configure') {
    setPanel(panel?.hidden ?? false);
    announce(true);
  } else if (action === 'save') {
    saveConsent({ analytics: analitica?.checked === true, marketing: marketing?.checked === true });
    hide();
  }
});

document.addEventListener('keydown', (event) => {
  if (
    event.key === 'Escape' &&
    banner &&
    !banner.hidden &&
    banner.contains(document.activeElement)
  ) {
    hide();
  }
});

document.addEventListener('click', (event) => {
  const target = event.target instanceof Element ? event.target : null;
  if (!target?.closest('[data-abrir-cookies]')) return;
  event.preventDefault();
  show({ withPanel: true, focus: true });
});

if (!getConsent()) show();
else announce(false);

window.addEventListener(
  'resize',
  () => {
    if (banner && !banner.hidden) announce(true);
  },
  { passive: true },
);
