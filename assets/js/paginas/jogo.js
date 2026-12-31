/* =====================================================================
   PÁGINA DE JOGO — jogos/terra-de-brasa/ (endereço próprio) ou
   jogos/?id=id-do-jogo (funciona para qualquer jogo cadastrado).
   ===================================================================== */
import { $, esc, ordenar } from '../nucleo/dom.js';
import { url, RAIZ } from '../nucleo/config.js';
import { carregarJSON, carregarTexto, mostrarErro } from '../nucleo/dados.js';
import { icone } from '../nucleo/icones.js';
import { capaJogo, seloStatus, tituloJogoHTML, pilaresHTML, fichaHTML, linksJogoHTML, trailerDoJogo, renderOutros } from '../componentes/jogos.js';
import { iniciarSecaoVideos, abrirVideo } from '../componentes/videos.js';
import { iniciarSecaoGaleria } from '../componentes/galeria.js';
import { normalizarNoticias, cardNoticiaHTML, protegerImagensNoticia } from '../componentes/noticias.js';
import { observarRevelar } from '../componentes/revelar.js';
import { linksRedes } from '../componentes/cabecalho.js';
import { markdown } from '../componentes/markdown.js';

const tentar = (p) => p.then((v) => ({ ok: true, v }), (e) => ({ ok: false, e }));

function definirMeta(jogo) {
  document.title = `${jogo.nome} — Cabra da Peste Studios`;
  const d = document.querySelector('meta[name="description"]');
  if (d && jogo.resumo) d.setAttribute('content', jogo.resumo);
}

export async function iniciar({ site }) {
  const main = $('#conteudo');
  const id = document.body.dataset.jogo || new URLSearchParams(location.search).get('id') || '';
  const [rJogos, rVideos, rGaleria, rNoticias, rAudios] = await Promise.all(['jogos', 'videos', 'galeria', 'noticias', 'audios'].map((n) => tentar(carregarJSON(n))));
  if (!rJogos.ok) { mostrarErro(main, rJogos.e); return; }
  const jogos = ordenar(rJogos.v.jogos || []);
  const jogo = jogos.find((j) => j.id === id);

  if (!jogo) {
    document.title = id ? 'Jogo não encontrado — Cabra da Peste Studios' : 'Jogos — Cabra da Peste Studios';
    main.innerHTML = `
      <section class="jogo-nao-encontrado">
        <div>
          <img src="${url('assets/mascote/renders/cabra-surpresa-p.webp')}" alt="" width="320" height="400">
          <h1 class="titulo-secao">${id ? 'Esse jogo não está no pasto' : 'Nossos jogos'}</h1>
          <p class="lead">${id ? `Não encontramos nenhum jogo com o endereço <code>${esc(id)}</code>. Talvez ele ainda esteja em segredo — ou a cabra comeu a placa.` : 'Escolha um dos projetos do estúdio:'}</p>
          <div class="grade-jogos" data-lista-jogos style="width:100%;text-align:left"></div>
          <a class="botao botao--fantasma" href="${RAIZ}#jogos">${icone('arrow-left')}Ver todos os jogos</a>
        </div>
      </section>`;
    renderOutros($('[data-lista-jogos]', main), jogos, { exibirPasto: false });
    observarRevelar(main);
    return;
  }

  definirMeta(jogo);
  const capa = capaJogo(jogo);
  const trailer = rVideos.ok ? trailerDoJogo(jogo, rVideos.v, site) : null;
  const noticias = rNoticias.ok ? normalizarNoticias(rNoticias.v, site).filter((p) => p.projeto === jogo.id).slice(0, 3) : [];
  const audios = rAudios.ok ? ordenar(rAudios.v.audios || []).filter((a) => a.jogo === jogo.id) : [];
  const secaoAudiosHTML = audios.length ? `
    <section class="secao secao--escura secao-audios" id="audios-jogo" aria-labelledby="audios-jogo-titulo">
      <div class="container">
        <header class="secao__cabeca revelar">
          <p class="kicker">Paisagem sonora</p>
          <h2 class="titulo-secao" id="audios-jogo-titulo">Ouça o sertão</h2>
          <p class="secao__humor voz">Amostras de ambiente e efeitos sonoros presentes em Terra de Brasa.</p>
        </header>
        <div class="grade-audios">
          ${audios.map((a) => `
            <article class="audio-cartao revelar">
              <div>
                <p class="audio-cartao__categoria">${esc(a.categoria || 'Som do jogo')}</p>
                <h3 class="audio-cartao__titulo">${esc(a.titulo)}</h3>
                <p class="audio-cartao__descricao">${esc(a.descricao || '')}</p>
              </div>
              <audio controls preload="none" src="${url(a.arquivo)}" aria-label="Ouvir ${esc(a.titulo)}"></audio>
            </article>`).join('')}
        </div>
      </div>
    </section>` : '';
  const paragrafos = [].concat(jogo.descricao || jogo.resumo || []).filter(Boolean);

  main.innerHTML = `
    <section class="jogo-hero" aria-labelledby="jogo-titulo">
      <div class="jogo-hero__arte"><img src="${esc(capa.src)}" alt="${esc(capa.alt)}" fetchpriority="high"></div>
      <div class="container">
        <div class="jogo-hero__conteudo">
          <nav aria-label="Você está em"><ol class="trilha"><li><a href="${RAIZ}">Início</a></li><li><a href="${RAIZ}#jogos">Jogos</a></li><li aria-current="page">${esc(jogo.nome)}</li></ol></nav>
          <div class="cartaz__selos">${seloStatus(jogo)}</div>
          ${tituloJogoHTML(jogo, 'h1', 'jogo-titulo')}
          ${jogo.slogan ? `<p class="cartaz__slogan">${esc(jogo.slogan)}</p>` : ''}
          <div class="cartaz__acoes">
            ${trailer ? `<button class="botao botao--brasa" type="button" data-ver-trailer>${icone('play')}Assistir ao trailer</button>` : ''}
            <a class="botao botao--fantasma" href="#galeria-jogo">${icone('image')}Ver galeria</a>
          </div>
        </div>
      </div>
      ${capa.provisoria ? '<p class="cartaz__credito">Arte provisória do site · imagem oficial em breve</p>' : ''}
    </section>

    <section class="secao secao--escura" aria-labelledby="sobre-jogo">
      <div class="container jogo-secao__grade">
        <div style="display:grid;gap:2.2rem">
          <header class="secao__cabeca revelar" style="margin-bottom:0">
            <p class="kicker">O jogo</p>
            <h2 class="titulo-secao" id="sobre-jogo">Sobre ${esc(jogo.nome)}</h2>
          </header>
          <div class="prosa revelar" data-descricao>${paragrafos.map((p) => `<p>${esc(p)}</p>`).join('')}</div>
          ${(jogo.pilares || []).length ? `<div><h3 class="subtitulo revelar" style="margin-bottom:1.6rem">O que estamos construindo</h3><div class="pilares">${pilaresHTML(jogo)}</div></div>` : ''}
        </div>
        <div class="destaque-jogo__lado">
          ${fichaHTML(jogo)}
          ${linksJogoHTML(jogo)}
        </div>
      </div>
    </section>

    <section class="secao secao--cinema" id="videos-jogo" data-cabra-fala="videos" aria-labelledby="videos-jogo-titulo">
      <div class="container">
        <header class="secao__cabeca revelar">
          <p class="kicker">Trailers e vídeos</p>
          <h2 class="titulo-secao" id="videos-jogo-titulo">${esc(jogo.nome)} em movimento</h2>
          <p class="secao__humor voz">Imagens reais. Alguns acontecimentos continuam sem explicação.</p>
        </header>
        <div data-videos-destaque></div>
        <div class="videos__barra" data-videos-barra><div class="chips" data-videos-chips role="group" aria-label="Filtrar vídeos por categoria"></div></div>
        <p class="videos__descricao-cat" data-videos-desc aria-live="polite"></p>
        <div class="grade-videos" data-videos-grade></div>
        <div class="mais" data-videos-mais></div>
      </div>
    </section>

    <section class="secao secao--escura galeria" id="galeria-jogo" data-cabra-fala="galeria" aria-labelledby="galeria-jogo-titulo">
      <div class="container">
        <header class="secao__cabeca revelar">
          <p class="kicker">Galeria</p>
          <h2 class="titulo-secao" id="galeria-jogo-titulo">Imagens de ${esc(jogo.nome)}</h2>
        </header>
        <div class="chips" data-galeria-chips hidden></div>
        <div class="grade-galeria" data-galeria-grade></div>
        <div class="mais" data-galeria-mais></div>
      </div>
    </section>

    ${secaoAudiosHTML}

    <section class="secao secao--areia borda-rasgada" aria-labelledby="diario-jogo-titulo" data-cabra-fala="noticias">
      <div class="container">
        <div class="noticias__cabeca">
          <header class="secao__cabeca revelar">
            <p class="kicker">Diário de desenvolvimento</p>
            <h2 class="titulo-secao" id="diario-jogo-titulo">Notícias de ${esc(jogo.nome)}</h2>
            <p class="secao__humor voz">O desenvolvimento está avançando. Segundo fontes não muito confiáveis.</p>
          </header>
          <a class="link-seta revelar" href="${url(`noticias/?projeto=${encodeURIComponent(jogo.id)}`)}">Ver todo o diário${icone('arrow-right')}</a>
        </div>
        <div class="noticias__conteudo" data-noticias-jogo>
          ${noticias.length ? `<div class="grade-noticias">${noticias.map((p) => cardNoticiaHTML(p, rNoticias.v, jogos)).join('')}</div>` : `<div class="vazio"><img src="${url('assets/mascote/renders/cabra-piscando-p.webp')}" alt="" width="320" height="400" loading="lazy"><p class="vazio__titulo">A cabra informa: seguimos trabalhando.</p><p>As atualizações de ${esc(jogo.nome)} aparecem aqui assim que publicadas.</p></div>`}
        </div>
        ${(site.redes || []).some((r) => r.url) ? `<div class="revelar" style="margin-top:3rem;display:flex;flex-wrap:wrap;align-items:center;gap:1rem"><p class="voz" style="font-size:var(--t-md)">Acompanhe o desenvolvimento:</p><div class="redes-icones">${linksRedes(site, 'rede-icone', true)}</div></div>` : ''}
      </div>
    </section>`;

  // descrição longa opcional (conteudo/jogos/<arquivo>.md)
  if (jogo.descricaoArquivo) {
    const arq = /^(conteudo|assets)\//.test(jogo.descricaoArquivo) ? jogo.descricaoArquivo : `conteudo/jogos/${jogo.descricaoArquivo}`;
    carregarTexto(arq).then((t) => { $('[data-descricao]', main).innerHTML = markdown(t); }).catch((e) => console.error(e));
  }

  if (trailer) {
    const b = $('[data-ver-trailer]', main);
    b.addEventListener('click', () => abrirVideo(trailer, [trailer], rVideos.v, b));
  }
  const cabra = url('assets/mascote/renders/cabra-debochada-p.webp');
  const secVideos = $('#videos-jogo', main);
  let videos = null;
  if (rVideos.ok) videos = iniciarSecaoVideos(secVideos, { dados: rVideos.v, site, jogo: jogo.id, limite: 6, imagemVazio: cabra });
  else mostrarErro($('[data-videos-grade]', secVideos), rVideos.e);
  const secGaleria = $('#galeria-jogo', main);
  if (rGaleria.ok) iniciarSecaoGaleria(secGaleria, { dados: rGaleria.v, site, jogos, jogo: jogo.id, limite: 12, imagemVazio: cabra });
  else mostrarErro($('[data-galeria-grade]', secGaleria), rGaleria.e);
  protegerImagensNoticia(main);
  observarRevelar(main);

  const idVideo = new URLSearchParams(location.search).get('video');
  if (idVideo && videos) setTimeout(() => videos.abrirPorId(idVideo), 300);
}
