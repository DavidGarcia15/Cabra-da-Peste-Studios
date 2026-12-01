/* =====================================================================
   HERO: profundidade suave (parallax leve só em computadores, sem
   "reduzir movimento"), cartão do jogo em destaque e atalho para os
   trailers.
   ===================================================================== */
import { $, esc } from '../nucleo/dom.js';
import { reduzMovimento, ehComputador } from '../nucleo/config.js';
import { urlJogo, capaJogo, STATUS } from './jogos.js';

export function iniciarHero({ jogo, aoVerTrailers } = {}) {
  const hero = $('#inicio');
  if (!hero) return;

  // cartão do jogo em destaque
  const card = $('[data-hero-destaque]', hero);
  if (card && jogo) {
    const capa = capaJogo(jogo);
    card.href = urlJogo(jogo);
    const s = STATUS[jogo.status];
    $('[data-hd-rotulo]', card).textContent = jogo.statusTexto || (s && s.texto) || 'Em desenvolvimento';
    $('[data-hd-nome]', card).textContent = jogo.nome;
    $('[data-hd-desc]', card).textContent = jogo.chamadaCurta || 'Mundo aberto no sertão de 1929.';
    const arte = $('[data-hd-arte]', card);
    if (arte) arte.innerHTML = `<img src="${esc(capa.src)}" alt="" loading="lazy" decoding="async">`;
    card.setAttribute('aria-label', `${jogo.nome}: ${$('[data-hd-rotulo]', card).textContent}. Conhecer o jogo`);
  }

  // atalho "Assista aos trailers"
  const btTrailers = $('[data-ver-trailers]', hero);
  if (btTrailers && aoVerTrailers) btTrailers.addEventListener('click', (ev) => { ev.preventDefault(); aoVerTrailers(); });

  // profundidade (camadas se movem levemente com o mouse e a rolagem)
  if (reduzMovimento.matches) return;
  let px = 0, alvoX = 0, sy = 0, rodando = false, visivel = true;
  const passo = () => {
    px += (alvoX - px) * 0.08;
    hero.style.setProperty('--px', px.toFixed(3));
    hero.style.setProperty('--sy', sy.toFixed(1));
    if (Math.abs(alvoX - px) > 0.002) requestAnimationFrame(passo);
    else rodando = false;
  };
  const agendar = () => { if (!rodando && visivel) { rodando = true; requestAnimationFrame(passo); } };
  if (ehComputador()) {
    hero.addEventListener('pointermove', (ev) => {
      alvoX = (ev.clientX / window.innerWidth - 0.5) * 2;
      agendar();
    }, { passive: true });
  }
  if ('IntersectionObserver' in window) new IntersectionObserver((e) => { visivel = e[0].isIntersecting; }).observe(hero);
  window.addEventListener('scroll', () => {
    if (!visivel) return;
    sy = Math.min(window.scrollY, window.innerHeight);
    hero.style.setProperty('--sy', sy.toFixed(1));
  }, { passive: true });
}
