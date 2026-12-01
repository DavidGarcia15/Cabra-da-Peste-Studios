/* =====================================================================
   Pequenas surpresas (discretas, nunca no caminho do visitante):
   - recado no console para os curiosos de plantão
   - digite "bug" em qualquer lugar da página: um bug atravessa a tela
     (e é tratado como recurso surpresa, claro)
   ===================================================================== */
import { reduzMovimento } from '../nucleo/config.js';
import { mostrarToast } from './toast.js';

const BESOURO = '<svg viewBox="0 0 40 30" width="34" height="26" aria-hidden="true"><g fill="#2a1d14" stroke="#2a1d14" stroke-width="1.6" stroke-linecap="round"><path d="M8 9 3 5M8 15H2M8 21l-5 4M32 9l5-4M32 15h6M32 21l5 4" fill="none"/><ellipse cx="20" cy="15" rx="12" ry="10" fill="#6e4427"/><path d="M20 5v20" stroke="#3b2616"/><circle cx="20" cy="4" r="4"/></g><circle cx="15" cy="11" r="1.6" fill="#ddb963"/><circle cx="25" cy="18" r="1.6" fill="#ddb963"/></svg>';

export function iniciarSurpresas() {
  try {
    console.log('%c🐐 Cabra da Peste Studios', 'font: 800 20px/1.4 "Big Shoulders Display", sans-serif; color:#d9622b');
    console.log('%cOlhando o código, é? Se achar um bug, saiba que ele é um recurso surpresa.\nDo sertão para o mundo.', 'color:#a39276; font-style: italic');
  } catch { /* console indisponível */ }

  let digitado = '';
  window.addEventListener('keydown', (ev) => {
    if (ev.target && /input|textarea|select/i.test(ev.target.tagName)) return;
    if (ev.key.length !== 1) return;
    digitado = (digitado + ev.key.toLowerCase()).slice(-6);
    if (digitado.endsWith('bug')) { digitado = ''; soltarBug(); }
  });
}

function soltarBug() {
  mostrarToast('Bug detectado. Classificação oficial: recurso surpresa.');
  if (reduzMovimento.matches) return;
  const bug = document.createElement('div');
  bug.innerHTML = BESOURO;
  bug.style.cssText = 'position:fixed;left:-40px;bottom:14px;z-index:140;pointer-events:none;filter:drop-shadow(0 2px 2px rgba(0,0,0,.4))';
  document.body.appendChild(bug);
  const w = window.innerWidth + 80;
  bug.animate([
    { transform: 'translate(0,0) rotate(90deg)' },
    { transform: `translate(${w * 0.3}px,-6px) rotate(84deg)` },
    { transform: `translate(${w * 0.55}px,4px) rotate(98deg)` },
    { transform: `translate(${w}px,0) rotate(90deg)` },
  ], { duration: 6500, easing: 'linear' }).finished.then(() => bug.remove()).catch(() => bug.remove());
}
