// Mantiene los menús contextuales (.ctx) dentro de la ventana: los sube o los mueve a la izquierda si se salen
let on = false;
export function installCtxFit() {
  if (on || typeof MutationObserver === 'undefined') return; on = true;
  const fit = (e: HTMLElement) => {
    const r = e.getBoundingClientRect(), H = window.innerHeight, W = window.innerWidth;
    if (r.bottom > H - 6) e.style.top = `${Math.max(6, H - 6 - r.height)}px`;
    if (r.right > W - 6) e.style.left = `${Math.max(6, W - 6 - r.width)}px`;
  };
  new MutationObserver((ms) => {
    for (const m of ms) {
      if (m.type === 'attributes' && m.target instanceof HTMLElement && m.target.classList.contains('ctx')) fit(m.target);
      m.addedNodes.forEach((n) => { if (n instanceof HTMLElement) { if (n.classList.contains('ctx')) fit(n); n.querySelectorAll?.('.ctx').forEach((c) => fit(c as HTMLElement)); } });
    }
  }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['style'] });
}
