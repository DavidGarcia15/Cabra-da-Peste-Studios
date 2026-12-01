/* =====================================================================
   PÁGINA INICIAL — monta cada seção a partir dos arquivos de dados.
   Se um arquivo tiver problema, só a seção correspondente mostra o
   aviso; o resto do site continua funcionando.
   ===================================================================== */
import { $, esc, ordenar } from '../nucleo/dom.js';
import { icone } from '../nucleo/icones.js';
import { url } from '../nucleo/config.js';
import { carregarJSON, mostrarErro } from '../nucleo/dados.js';
import { iniciarHero } from '../componentes/hero.js';
import { renderDestaque, renderOutros } from '../componentes/jogos.js';
import { iniciarSecaoVideos } from '../componentes/videos.js';
import { iniciarSecaoGaleria } from '../componentes/galeria.js';
import { normalizarNoticias, cardNoticiaHTML, protegerImagensNoticia } from '../componentes/noticias.js';
import { renderCanais } from '../componentes/contato.js';
import { observarRevelar, escalonar } from '../componentes/revelar.js';
import { irParaSecao } from '../componentes/cabecalho.js';

const tentar = (p) => p.then((v) => ({ ok: true, v }), (e) => ({ ok: false, e }));

/* Faixa de frases (ticker) a partir de data/site.json */
function renderFaixa(site) {
  const el = $('[data-faixa]');
  if (!el) return;
  const frases = (site.faixa || []).filter(Boolean);
  if (!frases.length) { el.closest('.faixa-envoltorio').hidden = true; return; }
  const grupo = `<div class="faixa__grupo">${frases.concat(frases).map((f) => `<span class="faixa__item">${esc(f)}${icone('estrela')}</span>`).join('')}</div>`;
  el.innerHTML = grupo + grupo;
}

export async function iniciar({ site }) {
  renderFaixa(site);
  const [rJogos, rVideos, rGaleria, rNoticias] = await Promise.all(['jogos', 'videos', 'galeria', 'noticias'].map((n) => tentar(carregarJSON(n))));
  const jogos = rJogos.ok ? ordenar(rJogos.v.jogos || []) : [];
  const principal = jogos.find((j) => j.destaque) || jogos[0];
  const cabraVazia = url('assets/mascote/renders/cabra-debochada-p.webp');

  /* ---------- vídeos ---------- */
  const secVideos = $('#videos');
  let videos = null;
  if (rVideos.ok) {
    videos = iniciarSecaoVideos(secVideos, { dados: rVideos.v, site, limite: 6, imagemVazio: cabraVazia });
  } else mostrarErro($('[data-videos-grade]', secVideos), rVideos.e);

  /* ---------- hero ---------- */
  iniciarHero({
    jogo: principal,
    aoVerTrailers: () => {
      if (videos) videos.filtrar('trailers');
      irParaSecao('videos');
    },
  });

  /* ---------- jogos ---------- */
  const elDestaque = $('[data-jogo-destaque]');
  if (!rJogos.ok) mostrarErro(elDestaque, rJogos.e);
  else if (principal) {
    renderDestaque(elDestaque, principal, { videosDados: rVideos.ok ? rVideos.v : null, galeriaDados: rGaleria.ok ? rGaleria.v : null, site, jogos });
    renderOutros($('[data-outros-jogos]'), jogos.filter((j) => j !== principal), { exibirPasto: true });
  } else {
    elDestaque.innerHTML = '<div class="vazio"><p class="vazio__titulo">Os jogos estão a caminho.</p></div>';
  }

  /* ---------- galeria ---------- */
  const secGaleria = $('#galeria');
  if (rGaleria.ok) iniciarSecaoGaleria(secGaleria, { dados: rGaleria.v, site, jogos, limite: 9, imagemVazio: cabraVazia });
  else mostrarErro($('[data-galeria-grade]', secGaleria), rGaleria.e);

  /* ---------- notícias ---------- */
  const elNoticias = $('[data-noticias]');
  if (rNoticias.ok) {
    const lista = normalizarNoticias(rNoticias.v, site).slice(0, 3);
    elNoticias.innerHTML = lista.length
      ? `<div class="grade-noticias">${lista.map((p) => cardNoticiaHTML(p, rNoticias.v, jogos)).join('')}</div>`
      : `<div class="vazio"><img src="${url('assets/mascote/renders/cabra-piscando-p.webp')}" alt="" width="320" height="400" loading="lazy"><p class="vazio__titulo">A cabra informa: seguimos trabalhando.</p><p>As primeiras atualizações do diário aparecem aqui em breve.</p></div>`;
    escalonar(elNoticias.querySelectorAll('.revelar'), 90);
    protegerImagensNoticia(elNoticias);
  } else mostrarErro(elNoticias, rNoticias.e);

  /* ---------- contato ---------- */
  renderCanais($('[data-canais]'), site);

  observarRevelar();

  /* ---------- link direto para um vídeo: ?video=id ---------- */
  const id = new URLSearchParams(location.search).get('video');
  if (id && videos) {
    secVideos.scrollIntoView({ block: 'start' });
    setTimeout(() => videos.abrirPorId(id), 300);
  } else if (location.hash) {
    // conteúdo montado depois do carregamento: reposiciona na âncora pedida
    const alvo = document.getElementById(location.hash.slice(1));
    if (alvo) setTimeout(() => alvo.scrollIntoView({ block: 'start' }), 60);
  }
}
