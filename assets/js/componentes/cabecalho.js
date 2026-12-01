/* =====================================================================
   Cabeçalho: menu principal (gerado a partir de data/site.json),
   destaque da seção visível, fundo ao rolar e menu do celular.
   ===================================================================== */
import { $, $$, esc, criar } from '../nucleo/dom.js';
import { RAIZ, url, pagina, reduzMovimento } from '../nucleo/config.js';
import { icone } from '../nucleo/icones.js';
import { prepararModal } from './modal.js';

/** Link para uma seção da página inicial, funcionando em qualquer página */
export const linkSecao = (secao) => (pagina === 'inicio' ? `#${secao}` : `${RAIZ}#${secao}`);

/** Rola até uma seção da própria página (respeitando "reduzir movimento") */
export function irParaSecao(id, empurrarHistorico = true) {
  const alvo = document.getElementById(id);
  if (!alvo) return false;
  alvo.scrollIntoView({ behavior: reduzMovimento.matches ? 'auto' : 'smooth', block: 'start' });
  if (empurrarHistorico) history.pushState(null, '', `#${id}`);
  const foco = alvo.querySelector('h1, h2') || alvo;
  if (!foco.hasAttribute('tabindex')) foco.setAttribute('tabindex', '-1');
  setTimeout(() => foco.focus({ preventScroll: true }), reduzMovimento.matches ? 0 : 500);
  return true;
}

export function linksRedes(site, classe = 'rede-icone', soConfiguradas = false) {
  return (site.redes || [])
    .filter((r) => !soConfiguradas || r.url)
    .map((r) => (r.url
      ? `<a class="${classe}" href="${esc(r.url)}" target="_blank" rel="noopener me" aria-label="${esc(r.nome)}${r.usuario ? ` (${esc(r.usuario)})` : ''} — abre em nova aba">${icone(r.id)}</a>`
      : `<span class="${classe}" title="${esc(r.nome)}: em breve" aria-label="${esc(r.nome)}: em breve" role="img">${icone(r.id)}</span>`))
    .join('');
}

export function iniciarCabecalho(site) {
  const cab = $('#cabecalho');
  if (!cab) return;
  const itens = site.navegacao || [];
  const atual = document.body.dataset.navAtual || '';
  const linkItem = (item, classe, i) => `<a class="${classe}" href="${esc(linkSecao(item.secao))}" data-secao="${esc(item.secao)}"${item.secao === atual ? ' aria-current="page"' : ''}${i !== undefined ? ` style="--i:${i}"` : ''}>${esc(item.rotulo)}</a>`;

  const lista = $('[data-nav]', cab);
  if (lista) lista.innerHTML = itens.map((it) => `<li>${linkItem(it, 'nav__link')}</li>`).join('');

  /* ---------- menu do celular ---------- */
  const botao = $('[data-abrir-menu]', cab);
  const temRedes = (site.redes || []).some((r) => r.url);
  const menu = criar(`
    <dialog class="menu-movel" id="menu-movel" aria-label="Menu principal">
      <div class="menu-movel__topo">
        <a class="marca" href="${esc(RAIZ)}" aria-label="Cabra da Peste Studios — página inicial">
          <img class="marca__emblema" src="${url('assets/images/marca/emblema-ouro.svg')}" alt="" width="42" height="42">
          <span class="marca__nome"><span class="marca__linha1">Cabra da Peste</span><span class="marca__linha2">Studios</span></span>
        </a>
        <button class="botao-icone" type="button" data-fechar-modal aria-label="Fechar menu">${icone('fechar')}</button>
      </div>
      <nav class="menu-movel__corpo" aria-label="Menu principal">
        <ul class="menu-movel__lista">
          ${itens.map((it, i) => `<li>${linkItem(it, 'menu-movel__link', i).replace(/>([^<]*)<\/a>$/, `><span>${String(i + 1).padStart(2, '0')}</span>$1</a>`)}</li>`).join('')}
        </ul>
      </nav>
      <div class="menu-movel__rodape">
        ${temRedes ? `<div class="menu-movel__redes">${linksRedes(site, 'rede-icone', true)}</div>` : '<p class="menu-movel__fala">Pra onde vamos, visitante?</p>'}
        <img class="menu-movel__cabra" src="${url('assets/mascote/renders/cabra-curiosa-p.webp')}" alt="" width="320" height="400" loading="lazy">
      </div>
    </dialog>`);
  document.body.appendChild(menu);
  const modal = prepararModal(menu, {
    fecharNoFundo: false,
    aoFechar: () => botao && botao.setAttribute('aria-expanded', 'false'),
  });
  if (botao) {
    botao.addEventListener('click', () => {
      botao.setAttribute('aria-expanded', 'true');
      modal.abrir(botao);
    });
  }
  $$('.menu-movel__link', menu).forEach((a) => {
    a.addEventListener('click', (ev) => {
      const href = a.getAttribute('href');
      if (href.startsWith('#')) {
        ev.preventDefault();
        modal.fechar();
        requestAnimationFrame(() => irParaSecao(href.slice(1)));
      } else {
        modal.fechar();
      }
    });
  });

  /* ---------- links do menu desktop (rolagem suave com foco) ---------- */
  $$('.nav__link', cab).forEach((a) => {
    a.addEventListener('click', (ev) => {
      const href = a.getAttribute('href');
      if (href.startsWith('#') && irParaSecao(href.slice(1))) ev.preventDefault();
    });
  });

  /* ---------- fundo ao rolar ---------- */
  let pendente = false;
  const atualizar = () => {
    pendente = false;
    cab.classList.toggle('cabecalho--rolado', window.scrollY > 24 || pagina !== 'inicio');
  };
  window.addEventListener('scroll', () => { if (!pendente) { pendente = true; requestAnimationFrame(atualizar); } }, { passive: true });
  atualizar();

  /* ---------- seção visível (só na página inicial) ---------- */
  if (pagina === 'inicio' && 'IntersectionObserver' in window) {
    const links = $$('[data-secao]');
    const marcar = (id) => links.forEach((l) => {
      if (l.dataset.secao === id) l.setAttribute('aria-current', 'true');
      else l.removeAttribute('aria-current');
    });
    const obs = new IntersectionObserver((ents) => {
      ents.forEach((e) => { if (e.isIntersecting) marcar(e.target.id); });
    }, { rootMargin: '-42% 0px -52% 0px' });
    itens.forEach((it) => { const s = document.getElementById(it.secao); if (s) obs.observe(s); });
  }
}
