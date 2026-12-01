/* =====================================================================
   JOGOS: destaque em formato de cartaz, pilares, ficha técnica,
   trailer, mini galeria e cards dos demais projetos.
   Tudo vem de data/jogos.json — nada é inventado aqui.
   ===================================================================== */
import { esc, ordenar } from '../nucleo/dom.js';
import { url, PASTAS } from '../nucleo/config.js';
import { caminho } from '../nucleo/midia.js';
import { icone, temIcone } from '../nucleo/icones.js';
import { normalizarVideos, destaqueHTML, ativarDestaque, abrirVideo } from './videos.js';
import { normalizarImagens, fotoHTML, prepararFotos, abrirLightbox } from './galeria.js';

export const STATUS = {
  'em-desenvolvimento': { texto: 'Em desenvolvimento', classe: 'selo--brasa', pulso: true },
  'em-breve': { texto: 'Em breve', classe: 'selo--brasa', pulso: true },
  'lancado': { texto: 'Disponível', classe: 'selo--verde', pulso: false },
  'pausado': { texto: 'Pausado', classe: '', pulso: false },
  'conceito': { texto: 'Conceito', classe: '', pulso: false },
};

export const seloStatus = (jogo) => {
  const s = STATUS[jogo.status] || { texto: jogo.statusTexto || jogo.status || 'Em desenvolvimento', classe: '' };
  return `<span class="selo ${s.classe}">${s.pulso ? '<span class="selo__ponto" aria-hidden="true"></span>' : ''}${esc(jogo.statusTexto || s.texto)}</span>`;
};

export const urlJogo = (jogo) => (jogo.pagina ? url(jogo.pagina) : url(`jogos/?id=${encodeURIComponent(jogo.id)}`));

/** Capa do jogo; sem imagem oficial, usa a arte provisória do site (identificada) */
export function capaJogo(jogo) {
  if (jogo.capa) return { src: caminho(jogo.capa, `${PASTAS.jogos}${jogo.id}/`), alt: jogo.capaAlt || `Arte de ${jogo.nome}`, provisoria: false };
  return { src: url('assets/images/texturas/chao-rachado.webp'), alt: '', provisoria: true };
}

export function tituloJogoHTML(jogo, tag = 'h3', id = '') {
  const atr = id ? ` id="${id}"` : '';
  if (jogo.logo) return `<${tag} class="titulo-jogo titulo-jogo--logo"${atr}><img src="${esc(caminho(jogo.logo, `${PASTAS.jogos}${jogo.id}/`))}" alt="${esc(jogo.nome)}"></${tag}>`;
  return `<${tag} class="titulo-jogo"${atr}>${esc(jogo.nome)}</${tag}>`;
}

export const pilaresHTML = (jogo) => (jogo.pilares || []).map((p) => `
  <div class="pilar revelar">
    <span class="pilar__icone">${icone(temIcone(p.icone) ? p.icone : 'sparkles')}</span>
    <h4 class="pilar__titulo">${esc(p.titulo)}</h4>
    <p class="pilar__texto">${esc(p.texto)}</p>
  </div>`).join('');

export function fichaHTML(jogo, { nota = true } = {}) {
  const linhas = (jogo.ficha || []).filter((l) => l && l.rotulo && l.valor);
  if (!linhas.length) return '';
  const aAnunciar = linhas.some((l) => /a anunciar/i.test(l.valor));
  return `
    <div class="ficha revelar">
      <p class="ficha__titulo"><span>Ficha técnica</span>${icone('estrela', '', '')}</p>
      <dl class="ficha__lista">
        ${linhas.map((l) => `<div class="ficha__linha"><dt>${esc(l.rotulo)}</dt><dd>${esc(l.valor)}</dd></div>`).join('')}
      </dl>
      ${nota && aAnunciar ? '<p class="ficha__nota">O que está "a anunciar" será anunciado aqui primeiro. Nem a cabra sabe a data — e ela sabe de tudo.</p>' : ''}
    </div>`;
}

export const linksJogoHTML = (jogo) => {
  const links = (jogo.links || []).filter((l) => l && l.url && l.rotulo);
  return links.length ? `<div class="jogo-links">${links.map((l) => `<a class="botao botao--fantasma botao--pequeno" href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.rotulo)}${icone('arrow-up-right')}</a>`).join('')}</div>` : '';
};

export function cartazHTML(jogo, { tituloTag = 'h3', idTitulo = '', comLink = true, rotulo = 'Projeto em destaque', temTrailer = false } = {}) {
  const capa = capaJogo(jogo);
  return `
    <div class="cartaz revelar--cortina">
      <div class="cartaz__arte">
        <img src="${esc(capa.src)}" alt="${esc(capa.alt)}" loading="lazy" decoding="async">
      </div>
      <div class="cartaz__conteudo">
        <div class="cartaz__selos"><span class="selo">${esc(rotulo)}</span>${seloStatus(jogo)}</div>
        ${tituloJogoHTML(jogo, tituloTag, idTitulo)}
        ${jogo.slogan ? `<p class="cartaz__slogan">${esc(jogo.slogan)}</p>` : ''}
        <div class="cartaz__acoes">
          ${comLink ? `<a class="botao botao--brasa" href="${esc(urlJogo(jogo))}">Conhecer o jogo${icone('arrow-right')}</a>` : ''}
          ${temTrailer ? `<button class="botao botao--fantasma" type="button" data-ver-trailer>${icone('play')}Assistir ao trailer</button>` : ''}
        </div>
      </div>
      ${capa.provisoria ? '<p class="cartaz__credito">Arte provisória do site · imagem oficial em breve</p>' : ''}
    </div>`;
}

/** Trailer do jogo: o indicado em "trailer" ou o primeiro trailer do jogo */
export function trailerDoJogo(jogo, videosDados, site) {
  const todos = normalizarVideos(videosDados, site);
  return todos.find((v) => v.id === jogo.trailer) || todos.find((v) => v.jogo === jogo.id && v.categoria === 'trailers') || null;
}

/* =====================================================================
   Destaque na página inicial
   ===================================================================== */
export function renderDestaque(container, jogo, { videosDados, galeriaDados, site, jogos }) {
  const trailer = trailerDoJogo(jogo, videosDados, site);
  const imagens = normalizarImagens(galeriaDados, site, jogo.id);
  const nomes = Object.fromEntries((jogos || []).map((j) => [j.id, j.nome]));
  const paragrafos = [].concat(jogo.descricao || jogo.resumo || []).filter(Boolean);

  container.innerHTML = `
    <article class="destaque-jogo" aria-labelledby="destaque-${esc(jogo.id)}">
      ${cartazHTML(jogo, { idTitulo: `destaque-${esc(jogo.id)}`, temTrailer: !!trailer })}
      <div class="destaque-jogo__detalhes">
        <div class="destaque-jogo__texto">
          <div class="prosa revelar">${paragrafos.map((p) => `<p>${esc(p)}</p>`).join('')}</div>
          ${(jogo.pilares || []).length ? `<div><h4 class="subtitulo revelar" style="margin-bottom:1.6rem">O que estamos construindo</h4><div class="pilares">${pilaresHTML(jogo)}</div></div>` : ''}
        </div>
        <div class="destaque-jogo__lado">
          ${fichaHTML(jogo)}
          ${linksJogoHTML(jogo)}
        </div>
      </div>
      ${trailer || imagens.length ? `
      <div class="destaque-jogo__midia">
        ${trailer ? `<div class="destaque-jogo__bloco revelar"><h4 class="subtitulo">Trailer</h4>${destaqueHTML(trailer, videosDados, { comInfo: false })}</div>` : ''}
        ${imagens.length ? `<div class="destaque-jogo__bloco revelar"><h4 class="subtitulo">Galeria</h4><div class="mini-galeria">${imagens.slice(0, 3).map((im) => fotoHTML(im, nomes[im.jogo], '')).join('')}</div><a class="link-seta" href="#galeria">Ver galeria completa${icone('arrow-right')}</a></div>` : ''}
      </div>` : ''}
    </article>`;

  if (trailer) {
    ativarDestaque(container.querySelector('.destaque-jogo__midia') || container, trailer);
    const b = container.querySelector('[data-ver-trailer]');
    if (b) b.addEventListener('click', () => abrirVideo(trailer, [trailer], videosDados, b));
  }
  const mini = container.querySelector('.mini-galeria');
  if (mini) {
    prepararFotos(mini);
    mini.addEventListener('click', (ev) => {
      const f = ev.target.closest('[data-foto]');
      if (!f) return;
      abrirLightbox(imagens, Math.max(0, imagens.findIndex((im) => im._id === f.dataset.foto)), nomes, f);
    });
  }
}

/* ---------- demais projetos ---------- */
export function cardJogoHTML(jogo) {
  const capa = capaJogo(jogo);
  return `
    <article class="card-jogo revelar">
      <div class="card-jogo__capa"><img src="${esc(capa.src)}" alt="${esc(capa.alt)}" loading="lazy" decoding="async"></div>
      <div class="card-jogo__corpo">
        <div>${seloStatus(jogo)}</div>
        <h4 class="titulo-card"><a class="card-jogo__link" href="${esc(urlJogo(jogo))}">${esc(jogo.nome)}</a></h4>
        ${jogo.resumo ? `<p class="texto-suave" style="font-size:var(--t-sm)">${esc(jogo.resumo)}</p>` : ''}
        <span class="link-seta" aria-hidden="true">Conhecer${icone('arrow-right')}</span>
      </div>
    </article>`;
}

export function renderOutros(container, jogos, { exibirPasto = true } = {}) {
  const pasto = exibirPasto ? `
    <div class="card-jogo card-jogo--pasto revelar">
      <div class="pasto">
        <img src="${url('assets/mascote/renders/cabra-debochada-p.webp')}" alt="" width="320" height="400" loading="lazy">
        <p><strong>Espaço para os próximos jogos</strong>Este cantinho está guardado para os próximos projetos do estúdio. Por enquanto, ele serve de pasto para a cabra.</p>
      </div>
    </div>` : '';
  container.innerHTML = ordenar(jogos).map(cardJogoHTML).join('') + pasto;
}
