/* =====================================================================
   Janelas modais com <dialog>: foco preso dentro, Esc fecha, foco volta
   para quem abriu, rolagem da página travada enquanto aberta.
   ===================================================================== */
let abertos = 0;

function travarRolagem(travar) {
  const html = document.documentElement;
  if (travar) {
    if (abertos === 0) {
      const largura = window.innerWidth - html.clientWidth;
      html.style.setProperty('--barra', `${largura}px`);
      html.style.overflow = 'hidden';
      if (largura > 0) html.style.paddingRight = `${largura}px`;
    }
    abertos += 1;
  } else {
    abertos = Math.max(0, abertos - 1);
    if (abertos === 0) {
      html.style.overflow = '';
      html.style.paddingRight = '';
    }
  }
}

/**
 * Prepara um <dialog>. Retorna { abrir(), fechar(), dialogo }.
 * fecharNoFundo: fecha ao clicar fora do conteúdo (no próprio dialog).
 */
export function prepararModal(dialogo, { aoFechar, fecharNoFundo = true } = {}) {
  let origem = null;
  let aberto = false;

  dialogo.addEventListener('close', () => {
    if (!aberto) return;
    aberto = false;
    travarRolagem(false);
    if (aoFechar) aoFechar();
    if (origem && document.contains(origem)) origem.focus({ preventScroll: true });
  });
  if (fecharNoFundo) {
    dialogo.addEventListener('click', (ev) => {
      if (ev.target === dialogo || ev.target.hasAttribute('data-fundo-modal')) dialogo.close();
    });
  }
  dialogo.querySelectorAll('[data-fechar-modal]').forEach((b) => b.addEventListener('click', () => dialogo.close()));

  return {
    dialogo,
    abrir(quem = document.activeElement) {
      origem = quem;
      if (aberto) return;
      aberto = true;
      travarRolagem(true);
      if (typeof dialogo.showModal === 'function') dialogo.showModal();
      else dialogo.setAttribute('open', '');
    },
    fechar() {
      if (typeof dialogo.close === 'function') dialogo.close();
      else { dialogo.removeAttribute('open'); dialogo.dispatchEvent(new Event('close')); }
    },
    get aberto() { return aberto; },
  };
}
