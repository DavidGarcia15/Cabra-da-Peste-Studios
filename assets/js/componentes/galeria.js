/* =====================================================================
   GALERIA: mosaico em diferentes proporções, filtro por jogo,
   "mostrar mais", ampliação com navegação (setas, teclado e gesto de
   deslizar no celular), legendas e tratamento de imagens ausentes.
   ===================================================================== */
import { $, esc, criar, ordenar, proporcao } from '../nucleo/dom.js';
import { caminho } from '../nucleo/midia.js';
import { PASTAS } from '../nucleo/config.js';
import { icone } from '../nucleo/icones.js';
import { prepararModal } from './modal.js';
import { observarRevelar, escalonar } from './revelar.js';

export function normalizarImagens(dados, site, jogo = '') {
  const mostrarReservados = !site || site.exibirEspacosReservados !== false;
  let lista = ordenar((dados && dados.imagens) || []).filter((im) => im && (im.arquivo || im.reservado) && (mostrarReservados || !im.reservado));
  if (jogo) lista = lista.filter((im) => im.jogo === jogo);
  return lista.map((im, i) => ({
    ...im,
    _id: im.id || `img-${i}`,
    _src: im.arquivo ? caminho(im.arquivo, PASTAS.galeria) : '',
    _mini: im.miniatura ? caminho(im.miniatura, PASTAS.galeria) : (im.arquivo ? caminho(im.arquivo, PASTAS.galeria) : ''),
    _alt: im.alt || im.legenda || 'Imagem da galeria',
  }));
}

function arteReservada(im, nomeJogo = '') {
  return `<span class="reservado-arte">${icone('image')}<span class="reservado-arte__rotulo">Espaço reservado</span><span class="reservado-arte__detalhe">${esc([nomeJogo, im.proporcao ? `imagem ${im.proporcao}` : ''].filter(Boolean).join(' · ') || im.legenda || '')}</span></span>`;
}

export function fotoHTML(im, nomeJogo = '', classeExtra = 'revelar') {
  const p = proporcao(im.proporcao || '16:9');
  const rotulo = im.reservado ? `Espaço reservado para imagem${nomeJogo ? ` de ${nomeJogo}` : ''}` : `Ampliar: ${im._alt}`;
  return `
    <button class="foto ${classeExtra}" type="button" data-foto="${esc(im._id)}" style="aspect-ratio:${p.css}" aria-label="${esc(rotulo)}"${im.proporcao ? '' : ' data-auto-proporcao'}>
      ${im.reservado ? arteReservada(im, nomeJogo) : `<img src="${esc(im._mini)}" alt="${esc(im._alt)}" loading="lazy" decoding="async">`}
      ${im.legenda ? `<span class="foto__legenda"><span>${esc(im.legenda)}</span>${icone('maximize')}</span>` : ''}
    </button>`;
}

/** Ajusta proporção automática e trata imagens que não carregam */
export function prepararFotos(raiz) {
  raiz.querySelectorAll('.foto img').forEach((img) => {
    const foto = img.closest('.foto');
    const ajustar = () => {
      if (foto.hasAttribute('data-auto-proporcao') && img.naturalWidth) foto.style.aspectRatio = `${img.naturalWidth} / ${img.naturalHeight}`;
    };
    if (img.complete && img.naturalWidth) ajustar();
    else img.addEventListener('load', ajustar, { once: true });
    img.addEventListener('error', () => {
      const src = img.getAttribute('src');
      img.remove();
      foto.insertAdjacentHTML('afterbegin', `<span class="reservado-arte">${icone('triangle-alert')}<span class="reservado-arte__rotulo">Imagem não encontrada</span><span class="reservado-arte__detalhe">${esc(decodeURI(new URL(src, location.href).pathname.split('/').slice(-2).join('/')))}</span></span>`);
    }, { once: true });
  });
}

/* ---------- lightbox compartilhado ---------- */
let caixa = null;
function obterCaixa() {
  if (caixa) return caixa;
  const d = criar(`
    <dialog class="lightbox" aria-label="Imagem ampliada">
      <div class="lightbox__topo">
        <span class="lightbox__contador" data-contador></span>
        <button class="botao-icone" type="button" data-fechar-modal aria-label="Fechar imagem">${icone('fechar')}</button>
      </div>
      <div class="lightbox__palco" data-fundo-modal>
        <button class="botao-icone lightbox__nav lightbox__nav--ant" type="button" data-ant aria-label="Imagem anterior">${icone('chevron-left')}</button>
        <figure class="lightbox__figura" data-figura data-fundo-modal></figure>
        <button class="botao-icone lightbox__nav lightbox__nav--prox" type="button" data-prox aria-label="Próxima imagem">${icone('chevron-right')}</button>
      </div>
      <p class="lightbox__legenda" data-legenda aria-live="polite"></p>
    </dialog>`);
  document.body.appendChild(d);
  const estado = { lista: [], i: 0, nomes: {} };
  const modal = prepararModal(d);
  const figura = $('[data-figura]', d);

  function mostrar(i) {
    const n = estado.lista.length;
    estado.i = (i + n) % n;
    const im = estado.lista[estado.i];
    $('[data-contador]', d).textContent = `${String(estado.i + 1).padStart(2, '0')} / ${String(n).padStart(2, '0')}`;
    const nomeJogo = estado.nomes[im.jogo] || '';
    if (im.reservado) {
      figura.innerHTML = `<div class="lightbox__reservado" style="aspect-ratio:${proporcao(im.proporcao).css}">${arteReservada(im, nomeJogo)}</div>`;
    } else {
      figura.innerHTML = `<img class="lightbox__img" src="${esc(im._src)}" alt="${esc(im._alt)}" decoding="async">`;
      const img = figura.querySelector('img');
      img.addEventListener('error', () => { figura.innerHTML = `<div class="player-aviso" style="position:relative;inset:auto;border-radius:8px">${icone('triangle-alert')}<strong>Imagem não encontrada</strong><p>Confira o arquivo <code>${esc(im.arquivo || '')}</code> em <code>assets/images/galeria/</code>.</p></div>`; }, { once: true });
    }
    $('[data-legenda]', d).innerHTML = [im.legenda ? `<strong>${esc(im.legenda)}</strong>` : '', nomeJogo ? esc(nomeJogo) : ''].filter(Boolean).join('') || '&nbsp;';
    const varias = n > 1;
    $('[data-ant]', d).hidden = !varias;
    $('[data-prox]', d).hidden = !varias;
    // pré-carrega as vizinhas
    [estado.i + 1, estado.i - 1].forEach((k) => {
      const v = estado.lista[(k + n) % n];
      if (v && v._src) { const pre = new Image(); pre.src = v._src; }
    });
  }
  $('[data-ant]', d).addEventListener('click', () => mostrar(estado.i - 1));
  $('[data-prox]', d).addEventListener('click', () => mostrar(estado.i + 1));
  d.addEventListener('keydown', (ev) => {
    if (ev.key === 'ArrowLeft') { ev.preventDefault(); mostrar(estado.i - 1); }
    if (ev.key === 'ArrowRight') { ev.preventDefault(); mostrar(estado.i + 1); }
  });
  let x0 = null;
  const palco = $('.lightbox__palco', d);
  palco.addEventListener('pointerdown', (ev) => { if (ev.pointerType !== 'mouse') x0 = ev.clientX; });
  palco.addEventListener('pointerup', (ev) => {
    if (x0 === null) return;
    const dx = ev.clientX - x0;
    x0 = null;
    if (Math.abs(dx) > 50) mostrar(estado.i + (dx < 0 ? 1 : -1));
  });
  caixa = { modal, estado, mostrar };
  return caixa;
}

export function abrirLightbox(lista, indice, nomes = {}, origem) {
  const c = obterCaixa();
  c.estado.lista = lista;
  c.estado.nomes = nomes;
  c.modal.abrir(origem);
  c.mostrar(indice);
}

/* =====================================================================
   Seção de galeria
   ===================================================================== */
export function iniciarSecaoGaleria(secao, { dados, site, jogos = [], jogo = '', limite = 9, imagemVazio = '' }) {
  const todas = normalizarImagens(dados, site, jogo);
  const nomes = Object.fromEntries(jogos.map((j) => [j.id, j.nome]));
  const elChips = $('[data-galeria-chips]', secao);
  const elGrade = $('[data-galeria-grade]', secao);
  const elMais = $('[data-galeria-mais]', secao);

  if (!todas.length) {
    if (elChips) elChips.hidden = true;
    elGrade.innerHTML = `<div class="vazio">${imagemVazio ? `<img src="${esc(imagemVazio)}" alt="" width="320" height="400" loading="lazy">` : ''}<p class="vazio__titulo">A galeria está sendo pendurada na parede.</p><p>As primeiras imagens chegam em breve.</p></div>`;
    elGrade.style.columns = 'auto';
    return;
  }

  const grupos = [...new Set(todas.map((im) => im.jogo).filter(Boolean))];
  let filtro = 'todos';
  let visiveis = limite;
  const filtradas = () => (filtro === 'todos' ? todas : todas.filter((im) => im.jogo === filtro));

  function pintar() {
    const lista = filtradas();
    const parte = lista.slice(0, visiveis);
    elGrade.innerHTML = parte.map((im) => fotoHTML(im, nomes[im.jogo] || '')).join('');
    escalonar(elGrade.querySelectorAll('.revelar'), 50);
    prepararFotos(elGrade);
    observarRevelar(elGrade);
    if (elMais) {
      const resta = lista.length - parte.length;
      elMais.innerHTML = resta > 0 ? `<button class="botao botao--fantasma" type="button">Mostrar mais imagens <span class="chip__qtd">${resta}</span></button>` : '';
      const b = elMais.querySelector('button');
      if (b) b.addEventListener('click', () => { visiveis += limite; pintar(); });
    }
  }

  if (elChips) {
    if (jogo || grupos.length === 0) elChips.hidden = true;
    else {
      const botoes = [{ id: 'todos', nome: 'Todos', qtd: todas.length }].concat(grupos.map((g) => ({ id: g, nome: nomes[g] || g, qtd: todas.filter((im) => im.jogo === g).length })));
      const pintarChips = () => {
        elChips.innerHTML = botoes.map((b) => `<button class="chip" type="button" data-grupo="${esc(b.id)}" aria-pressed="${b.id === filtro}">${esc(b.nome)}<span class="chip__qtd" aria-label="${b.qtd} imagens">${b.qtd}</span></button>`).join('');
      };
      pintarChips();
      elChips.addEventListener('click', (ev) => {
        const b = ev.target.closest('[data-grupo]');
        if (!b) return;
        filtro = b.dataset.grupo;
        visiveis = limite;
        pintarChips();
        pintar();
      });
    }
  }

  elGrade.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-foto]');
    if (!b) return;
    const lista = filtradas();
    abrirLightbox(lista, Math.max(0, lista.findIndex((im) => im._id === b.dataset.foto)), nomes, b);
  });

  pintar();
}
