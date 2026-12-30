/* =====================================================================
   VÍDEOS: destaque, filtros por categoria, grade com miniaturas,
   "mostrar mais", reprodução no próprio site (em linha ou em janela),
   navegação anterior/próximo e link direto (?video=id).
   Nenhum vídeo é carregado antes do clique.
   ===================================================================== */
import { $, esc, criar, ordenar, formatarData, copiar } from '../nucleo/dom.js';
import { analisarVideo, miniaturaVideo, videoVertical } from '../nucleo/midia.js';
import { icone } from '../nucleo/icones.js';
import { montarPlayer } from './player.js';
import { prepararModal } from './modal.js';
import { observarRevelar, escalonar } from './revelar.js';
import { mostrarToast } from './toast.js';

/* ---------- dados ---------- */
export function normalizarVideos(dados, site, jogo = '') {
  const mostrarReservados = !site || site.exibirEspacosReservados !== false;
  let lista = ordenar((dados && dados.videos) || []).filter((v) => v && v.id && (mostrarReservados || !v.reservado));
  if (jogo) lista = lista.filter((v) => v.jogo === jogo);
  return lista;
}
export const nomeCategoria = (dados, id) => ((dados && dados.categorias) || []).find((c) => c.id === id)?.nome || '';

export function linkVideo(video) {
  const u = new URL(location.href);
  u.hash = '';
  u.searchParams.set('video', video.id);
  return u.href;
}

/* ---------- capa (miniatura, espaço reservado ou capa padrão) ---------- */
export function capaVideoHTML(video, categoria = '', classeImg = 'card-video__img') {
  const info = analisarVideo(video);
  const mini = miniaturaVideo(video, info);
  const vertical = videoVertical(video, info);
  if (mini) {
    const alt = '';
    if (vertical) {
      return `<img class="${classeImg} card-video__img--fundo" src="${esc(mini)}" alt="" loading="lazy" decoding="async">`
        + `<img class="${classeImg} card-video__img--contido" src="${esc(mini)}" alt="${alt}" loading="lazy" decoding="async" data-capa>`;
    }
    return `<img class="${classeImg}" src="${esc(mini)}" alt="${alt}" loading="lazy" decoding="async" data-capa>`;
  }
  const reservado = video.reservado;
  const detalhe = [categoria, vertical ? 'vídeo vertical' : ''].filter(Boolean).join(' · ');
  return `<span class="reservado-arte">
      ${vertical ? `<span class="reservado-arte__vertical">${icone('play')}</span>` : icone(reservado ? 'clapperboard' : 'film')}
      <span class="reservado-arte__rotulo">${reservado ? 'Espaço reservado' : 'Cabra da Peste Studios'}</span>
      <span class="reservado-arte__detalhe">${esc(reservado ? detalhe || video.titulo : video.titulo)}</span>
    </span>`;
}

/** Se a miniatura falhar, troca pela capa padrão */
export function protegerCapas(raiz) {
  raiz.querySelectorAll('img[data-capa]').forEach((img) => {
    img.addEventListener('error', () => {
      const pai = img.parentElement;
      pai.querySelectorAll('img').forEach((i) => i.remove());
      pai.insertAdjacentHTML('afterbegin', `<span class="reservado-arte">${icone('film')}<span class="reservado-arte__rotulo">Miniatura não encontrada</span><span class="reservado-arte__detalhe">Confira o arquivo em assets/videos/thumbnails/</span></span>`);
    }, { once: true });
  });
}

/* ---------- janela (modal) de vídeo, compartilhada pela página ---------- */
let janela = null;
function obterJanela() {
  if (janela) return janela;
  const d = criar(`
    <dialog class="modal" id="modal-video" aria-labelledby="modal-video-titulo">
      <div class="modal__topo">
        <div class="modal__titulos">
          <p class="modal__cat" data-cat></p>
          <h2 class="modal__titulo" id="modal-video-titulo" data-titulo></h2>
        </div>
        <button class="botao-icone" type="button" data-fechar-modal aria-label="Fechar vídeo">${icone('fechar')}</button>
      </div>
      <div class="modal__palco" data-fundo-modal><div class="modal__tela" data-tela></div></div>
      <div class="modal__rodape">
        <p class="modal__desc" data-desc></p>
        <div class="modal__acoes">
          <button class="botao-icone" type="button" data-ant aria-label="Vídeo anterior">${icone('chevron-left')}</button>
          <button class="botao-icone" type="button" data-prox aria-label="Próximo vídeo">${icone('chevron-right')}</button>
          <button class="botao botao--fantasma botao--pequeno" type="button" data-copiar>${icone('link')}Copiar link</button>
        </div>
      </div>
    </dialog>`);
  document.body.appendChild(d);
  const estado = { lista: [], i: 0, destruir: null, dados: null };
  const modal = prepararModal(d, {
    aoFechar: () => {
      if (estado.destruir) estado.destruir();
      estado.destruir = null;
      const u = new URL(location.href);
      if (u.searchParams.has('video')) { u.searchParams.delete('video'); history.replaceState(null, '', u.href); }
    },
  });
  const tela = $('[data-tela]', d);
  function mostrar(i) {
    estado.i = (i + estado.lista.length) % estado.lista.length;
    const v = estado.lista[estado.i];
    if (estado.destruir) estado.destruir();
    $('[data-cat]', d).textContent = [nomeCategoria(estado.dados, v.categoria), v.reservado ? 'Espaço reservado' : '', v.duracao].filter(Boolean).join(' · ');
    $('[data-titulo]', d).textContent = v.titulo || 'Vídeo';
    const data = formatarData(v.data);
    $('[data-desc]', d).textContent = [v.descricao, data ? `Publicado em ${data}.` : ''].filter(Boolean).join(' ');
    tela.classList.toggle('modal__tela--vertical', videoVertical(v));
    estado.destruir = montarPlayer(tela, v, { autoplay: true });
    const varios = estado.lista.length > 1;
    $('[data-ant]', d).hidden = !varios;
    $('[data-prox]', d).hidden = !varios;
    $('[data-copiar]', d).hidden = !!v.reservado;
  }
  $('[data-ant]', d).addEventListener('click', () => mostrar(estado.i - 1));
  $('[data-prox]', d).addEventListener('click', () => mostrar(estado.i + 1));
  $('[data-copiar]', d).addEventListener('click', async () => {
    const ok = await copiar(linkVideo(estado.lista[estado.i]));
    mostrarToast(ok ? 'Link copiado. Pode espalhar pelo sertão.' : 'Não foi possível copiar o link.');
  });
  janela = { modal, estado, mostrar };
  return janela;
}

/** Abre um vídeo na janela. lista = vídeos para navegar com anterior/próximo */
export function abrirVideo(video, lista = [video], dados = null, origem) {
  const j = obterJanela();
  j.estado.lista = lista.length ? lista : [video];
  j.estado.dados = dados;
  const i = Math.max(0, j.estado.lista.findIndex((v) => v.id === video.id));
  j.modal.abrir(origem);
  j.mostrar(i);
}

/* ---------- vídeo em destaque (toca na própria página) ---------- */
export function destaqueHTML(video, dados, { rotulo = 'Em destaque', comInfo = true, idTitulo = '' } = {}) {
  const cat = nomeCategoria(dados, video.categoria);
  const data = formatarData(video.data);
  const tela = `
    <div class="tela tela--cinema" data-tela-destaque data-video="${esc(video.id)}">
      ${capaVideoHTML(video, cat, 'tela__capa')}
      <button class="tela__botao" type="button" aria-label="Assistir: ${esc(video.titulo)}">
        <span class="tela__play">${icone('play')}</span>
      </button>
    </div>`;
  if (!comInfo) return tela;
  return `
    <div class="videos-destaque revelar">
      ${tela}
      <div class="videos-destaque__info">
        <p class="kicker">${esc(rotulo)}</p>
        <h3 class="videos-destaque__titulo"${idTitulo ? ` id="${idTitulo}"` : ''}>${esc(video.titulo)}</h3>
        <div class="videos-destaque__meta">
          ${cat ? `<span class="selo">${esc(cat)}</span>` : ''}
          ${video.reservado ? '<span class="selo selo--reservado">Espaço reservado</span>' : ''}
          ${video.duracao ? `<span class="selo">${esc(video.duracao)}</span>` : ''}
          ${data ? `<span class="selo">${esc(data)}</span>` : ''}
        </div>
        ${video.descricao ? `<p class="texto-suave">${esc(video.descricao)}</p>` : ''}
        ${video.reservado ? '' : `<div><button class="botao botao--fantasma botao--pequeno" type="button" data-copiar-destaque>${icone('link')}Copiar link</button></div>`}
      </div>
    </div>`;
}

/** Ativa o botão de play de um destaque (troca a capa pelo player) */
export function ativarDestaque(raiz, video) {
  const tela = $('[data-tela-destaque]', raiz);
  if (!tela) return;
  protegerCapas(tela);
  const botao = $('.tela__botao', tela);
  botao.addEventListener('click', () => {
    tela.classList.add('tela--tocando');
    montarPlayer(tela, video, { autoplay: true });
    const foco = tela.querySelector('video, iframe, .player-aviso');
    if (foco) { foco.setAttribute('tabindex', '-1'); foco.focus({ preventScroll: true }); }
  }, { once: true });
  const copiarBtn = $('[data-copiar-destaque]', raiz);
  if (copiarBtn) copiarBtn.addEventListener('click', async () => {
    const ok = await copiar(linkVideo(video));
    mostrarToast(ok ? 'Link copiado. Pode espalhar pelo sertão.' : 'Não foi possível copiar o link.');
  });
}

/* ---------- card ---------- */
function cardHTML(video, dados) {
  const cat = nomeCategoria(dados, video.categoria);
  return `
    <article class="card-video revelar">
      <button class="card-video__botao" type="button" data-video="${esc(video.id)}" aria-label="Assistir: ${esc(video.titulo)}${cat ? ` (${esc(cat)})` : ''}${video.reservado ? ' — espaço reservado' : ''}">
        ${capaVideoHTML(video, cat)}
        <span class="card-video__selos">${cat ? `<span class="selo">${esc(cat)}</span>` : '<span></span>'}${video.reservado ? '<span class="selo selo--reservado">Reservado</span>' : ''}</span>
        <span class="card-video__play">${icone('play')}</span>
        ${video.duracao ? `<span class="card-video__duracao">${esc(video.duracao)}</span>` : ''}
      </button>
      <h3 class="card-video__titulo">${esc(video.titulo)}</h3>
      ${video.descricao ? `<p class="card-video__desc">${esc(video.descricao)}</p>` : ''}
      ${video.publicacao ? `<div class="card-video__acoes"><button class="botao botao--fantasma botao--pequeno" type="button" data-kit-postagem="${esc(video.id)}">Copiar material de postagem</button></div>` : ''}
    </article>`;
}

/* =====================================================================
   Seção completa de vídeos
   ===================================================================== */
export function iniciarSecaoVideos(secao, { dados, site, jogo = '', limite = 6, comDestaque = true, imagemVazio = '' }) {
  const todos = normalizarVideos(dados, site, jogo);
  const elDestaque = $('[data-videos-destaque]', secao);
  const elChips = $('[data-videos-chips]', secao);
  const elDesc = $('[data-videos-desc]', secao);
  const elGrade = $('[data-videos-grade]', secao);
  const elMais = $('[data-videos-mais]', secao);

  if (!todos.length) {
    if (elDestaque) elDestaque.replaceChildren();
    if (elChips) elChips.closest('[data-videos-barra]')?.setAttribute('hidden', '');
    elGrade.innerHTML = `<div class="vazio">${imagemVazio ? `<img src="${esc(imagemVazio)}" alt="" width="320" height="400" loading="lazy">` : ''}<p class="vazio__titulo">A sala de projeção está sendo montada.</p><p>A cabra está editando os vídeos. Volte daqui a pouco.</p></div>`;
    return { abrirPorId: () => false, filtrar: () => {} };
  }

  const destaque = comDestaque ? (todos.find((v) => v.destaque) || todos[0]) : null;
  if (destaque && elDestaque) {
    elDestaque.innerHTML = destaqueHTML(destaque, dados);
    ativarDestaque(elDestaque, destaque);
  }

  const categorias = ((dados && dados.categorias) || []).filter((c) => todos.some((v) => v.categoria === c.id));
  let filtro = 'todos';
  let visiveis = limite;

  function listaFiltrada() {
    return filtro === 'todos' ? todos : todos.filter((v) => v.categoria === filtro);
  }

  function pintarChips() {
    if (!elChips) return;
    const botoes = [{ id: 'todos', nome: 'Todos', qtd: todos.length }].concat(categorias.map((c) => ({ id: c.id, nome: c.nome, qtd: todos.filter((v) => v.categoria === c.id).length })));
    elChips.innerHTML = botoes.map((b) => `<button class="chip" type="button" data-cat="${esc(b.id)}" aria-pressed="${b.id === filtro}">${esc(b.nome)}<span class="chip__qtd" aria-label="${b.qtd} vídeos">${b.qtd}</span></button>`).join('');
  }

  function pintarGrade() {
    const lista = listaFiltrada();
    const daGrade = filtro === 'todos' && destaque ? lista.filter((v) => v !== destaque) : lista;
    const parte = daGrade.slice(0, visiveis);
    elGrade.innerHTML = parte.length
      ? parte.map((v) => cardHTML(v, dados)).join('')
      : '<div class="vazio"><p class="vazio__titulo">Nada por aqui ainda.</p><p>A cabra está editando. Segundo fontes não muito confiáveis, falta pouco.</p></div>';
    escalonar(elGrade.querySelectorAll('.revelar'), 60);
    protegerCapas(elGrade);
    observarRevelar(elGrade);
    if (elMais) {
      const resta = daGrade.length - parte.length;
      elMais.innerHTML = resta > 0 ? `<button class="botao botao--fantasma" type="button">Mostrar mais vídeos <span class="chip__qtd">${resta}</span></button>` : '';
      const b = elMais.querySelector('button');
      if (b) b.addEventListener('click', () => { visiveis += limite; pintarGrade(); });
    }
    if (elDesc) {
      const c = categorias.find((x) => x.id === filtro);
      elDesc.textContent = c ? c.descricao || '' : '';
    }
  }

  function filtrar(id) {
    filtro = id === 'todos' || categorias.some((c) => c.id === id) ? id : 'todos';
    visiveis = limite;
    pintarChips();
    pintarGrade();
  }

  if (elChips) {
    elChips.addEventListener('click', (ev) => {
      const b = ev.target.closest('[data-cat]');
      if (b) filtrar(b.dataset.cat);
    });
  }
  elGrade.addEventListener('click', async (ev) => {
    const kit = ev.target.closest('[data-kit-postagem]');
    if (kit) {
      ev.preventDefault();
      ev.stopPropagation();
      const video = todos.find((x) => x.id === kit.dataset.kitPostagem);
      const p = video && video.publicacao;
      if (!p) return;
      const texto = [
        p.legenda ? `LEGENDA PARA TIKTOK / REELS\n${p.legenda}` : '',
        p.comentarioFixado ? `COMENTÁRIO PARA FIXAR\n${p.comentarioFixado}` : '',
        p.tituloShorts ? `TÍTULO PARA YOUTUBE SHORTS\n${p.tituloShorts}` : '',
        p.descricaoShorts ? `DESCRIÇÃO PARA YOUTUBE SHORTS\n${p.descricaoShorts}` : '',
      ].filter(Boolean).join('\n\n');
      const ok = await copiar(texto);
      mostrarToast(ok ? 'Material de postagem copiado.' : 'Não foi possível copiar o material.');
      return;
    }
    const b = ev.target.closest('[data-video]');
    if (!b) return;
    const v = todos.find((x) => x.id === b.dataset.video);
    if (v) abrirVideo(v, listaFiltrada(), dados, b);
  });

  filtrar('todos');

  return {
    filtrar,
    abrirPorId(id) {
      const v = todos.find((x) => x.id === id);
      if (!v) return false;
      abrirVideo(v, todos, dados);
      return true;
    },
  };
}
