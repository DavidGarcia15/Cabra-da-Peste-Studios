/* Elementos que aparecem suavemente ao entrar na tela (.revelar e .revelar--cortina) */
import { reduzMovimento } from '../nucleo/config.js';

let observador = null;

export function observarRevelar(raiz = document) {
  const alvos = raiz.querySelectorAll('.revelar:not(.visivel), .revelar--cortina:not(.visivel)');
  if (!alvos.length) return;
  if (reduzMovimento.matches || !('IntersectionObserver' in window)) {
    alvos.forEach((el) => el.classList.add('visivel'));
    return;
  }
  if (!observador) {
    observador = new IntersectionObserver((entradas) => {
      for (const e of entradas) {
        if (e.isIntersecting) {
          e.target.classList.add('visivel');
          observador.unobserve(e.target);
        }
      }
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
  }
  alvos.forEach((el) => observador.observe(el));
}

/** Aplica atraso escalonado (efeito cascata) aos filhos */
export function escalonar(elementos, passo = 70, inicio = 0) {
  Array.from(elementos).forEach((el, i) => el.style.setProperty('--atraso', `${inicio + Math.min(i, 8) * passo}ms`));
}
