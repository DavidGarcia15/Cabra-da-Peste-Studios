/* =====================================================================
   DIÁRIO — lista com filtros (noticias/) e publicação (noticias/?id=...).
   ===================================================================== */
import { $, esc, ordenar, copiar } from '../nucleo/dom.js';
import { url } from '../nucleo/config.js';
import { carregarJSON, mostrarErro } from '../nucleo/dados.js';
import { icone } from '../nucleo/icones.js';
import { normalizarNoticias, cardNoticiaHTML, urlNoticia, metaHTML, imagemNoticiaHTML, corpoNoticia, protegerImagensNoticia } from '../componentes/noticias.js';
import { normalizarVideos } from '../componentes/videos.js';
import { montarPlayer } from '../componentes/player.js';
import { observarRevelar, escalonar } from '../componentes/revelar.js';
import { mostrarToast } from '../componentes/toast.js';

const tentar = (p) => p.then((v) => ({ ok: true, v }), (e) => ({ ok: false, e }));

export async function iniciar({ site }) {
  const alvo = $('[data-diario]');
  const params = new URLSearchParams(location.search);
  const [rNoticias, rJogos] = await Promise.all([tentar(carregarJSON('noticias')), tentar(carregarJSON('jogos'))]);
  if (!rNoticias.ok) { mostrarErro(alvo, rNoticias.e); return; }
  const jogos = rJogos.ok ? ordenar(rJogos.v.jogos || []) : [];
  const lista = normalizarNoticias(rNoticias.v, site);
  const id = params.get('id');
  if (id) await artigo(alvo, lista.find((p) => p.id === id), { lista, dados: rNoticias.v, jogos, site, id });
  else listagem(alvo, lista, { dados: rNoticias.v, jogos, params });
  observarRevelar();
}

/* ---------- lista com filtros ---------- */
function listagem(alvo, lista, { dados, jogos, params }) {
  let categoria = params.get('categoria') || 'todas';
  let projeto = params.get('projeto') || 'todos';
  const cats = ((dados && dados.categorias) || []).filter((c) => lista.some((p) => p.categoria === c.id));
  const projs = jogos.filter((j) => lista.some((p) => p.projeto === j.id));
  alvo.innerHTML = `
    <div class="filtros" ${cats.length < 2 && projs.length < 2 ? 'hidden' : ''}>
      ${cats.length > 1 ? '<p class="filtros__rotulo" id="rot-cat">Categoria</p><div class="chips" role="group" aria-labelledby="rot-cat" data-f-cat></div>' : ''}
      ${projs.length > 1 ? '<p class="filtros__rotulo" id="rot-proj">Projeto</p><div class="chips" role="group" aria-labelledby="rot-proj" data-f-proj></div>' : ''}
    </div>
    <h2 class="visualmente-oculto">Publicações</h2>
    <div data-lista></div>`;
  const pintar = () => {
    const fc = $('[data-f-cat]', alvo);
    if (fc) fc.innerHTML = [{ id: 'todas', nome: 'Todas' }, ...cats].map((c) => `<button class="chip" type="button" data-v="${esc(c.id)}" aria-pressed="${c.id === categoria}">${esc(c.nome)}</button>`).join('');
    const fp = $('[data-f-proj]', alvo);
    if (fp) fp.innerHTML = [{ id: 'todos', nome: 'Todos' }, ...projs].map((j) => `<button class="chip" type="button" data-v="${esc(j.id)}" aria-pressed="${j.id === projeto}">${esc(j.nome)}</button>`).join('');
    const f = lista.filter((p) => (categoria === 'todas' || p.categoria === categoria) && (projeto === 'todos' || p.projeto === projeto));
    const el = $('[data-lista]', alvo);
    el.innerHTML = f.length
      ? `<div class="grade-noticias">${f.map((p) => cardNoticiaHTML(p, dados, jogos)).join('')}</div>`
      : `<div class="vazio"><img src="${url('assets/mascote/renders/cabra-piscando-p.webp')}" alt="" width="320" height="400" loading="lazy"><p class="vazio__titulo">A cabra informa: seguimos trabalhando.</p><p>${lista.length ? 'Nenhuma publicação com esse filtro (ainda).' : 'As primeiras atualizações do diário aparecem aqui em breve.'}</p></div>`;
    escalonar(el.querySelectorAll('.revelar'), 70);
    protegerImagensNoticia(el);
    observarRevelar(el);
  };
  alvo.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-v]');
    if (!b) return;
    if (b.closest('[data-f-cat]')) categoria = b.dataset.v;
    if (b.closest('[data-f-proj]')) projeto = b.dataset.v;
    const u = new URL(location.href);
    u.searchParams.delete('categoria'); u.searchParams.delete('projeto');
    if (categoria !== 'todas') u.searchParams.set('categoria', categoria);
    if (projeto !== 'todos') u.searchParams.set('projeto', projeto);
    history.replaceState(null, '', u.href);
    pintar();
  });
  pintar();
}

/* ---------- publicação ---------- */
async function artigo(alvo, post, { lista, dados, jogos, site, id }) {
  const voltar = `<a class="link-seta artigo__voltar" href="${url('noticias/')}">${icone('arrow-left')}Todas as publicações</a>`;
  if (!post) {
    document.title = 'Publicação não encontrada — Cabra da Peste Studios';
    alvo.innerHTML = `<div class="artigo">${voltar}<div class="vazio"><img src="${url('assets/mascote/renders/cabra-surpresa-p.webp')}" alt="" width="320" height="400"><p class="vazio__titulo">Essa publicação não foi encontrada.</p><p>Talvez o endereço <code>${esc(id)}</code> esteja errado — ou a notícia ainda nem saiu do forno.</p></div></div>`;
    return;
  }
  document.title = `${post.titulo} — Diário — Cabra da Peste Studios`;
  const meta = document.querySelector('meta[name="description"]');
  if (meta && post.resumo) meta.setAttribute('content', post.resumo);
  // na publicação, o título dela é o único h1 da página
  const topo = document.querySelector('[data-topo-titulo]');
  if (topo && topo.tagName === 'H1') {
    const p = document.createElement('p');
    p.className = topo.className;
    p.textContent = topo.textContent;
    topo.replaceWith(p);
  }
  const i = lista.indexOf(post);
  const anterior = lista[i + 1];
  const proxima = lista[i - 1];
  alvo.innerHTML = `
    <article class="artigo" aria-labelledby="artigo-titulo">
      ${voltar}
      <p class="artigo__meta">${metaHTML(post, dados, jogos)}${post.reservado ? '<span class="selo selo--reservado">Espaço reservado</span>' : ''}</p>
      <h1 class="artigo__titulo" id="artigo-titulo">${esc(post.titulo)}</h1>
      ${post.resumo ? `<p class="artigo__resumo">${esc(post.resumo)}</p>` : ''}
      <div class="artigo__capa">${imagemNoticiaHTML(post)}</div>
      <div class="artigo__corpo prosa" data-corpo><p class="carregando">Consultando os sábios do sertão…</p></div>
      <div class="artigo__compartilhar">
        <button class="botao botao--fantasma botao--pequeno" type="button" data-copiar>${icone('link')}Copiar link da publicação</button>
      </div>
      <div class="artigo__assinatura">
        <img src="${url('assets/mascote/renders/cabra-piscando-p.webp')}" alt="" width="320" height="400" loading="lazy">
        <p>Revisado pela cabra. Aprovado com ressalvas.</p>
      </div>
      ${anterior || proxima ? `<nav class="artigo__navegacao" aria-label="Outras publicações">
        ${anterior ? `<a href="${esc(urlNoticia(anterior))}"><span>Anterior</span><strong>${esc(anterior.titulo)}</strong></a>` : '<span></span>'}
        ${proxima ? `<a href="${esc(urlNoticia(proxima))}"><span>Próxima</span><strong>${esc(proxima.titulo)}</strong></a>` : ''}
      </nav>` : ''}
    </article>`;
  protegerImagensNoticia(alvo);
  $('[data-copiar]', alvo).addEventListener('click', async () => {
    const ok = await copiar(location.href);
    mostrarToast(ok ? 'Link copiado. Notícia boa a gente espalha.' : 'Não foi possível copiar o link.');
  });

  const corpo = $('[data-corpo]', alvo);
  try {
    corpo.innerHTML = await corpoNoticia(post);
  } catch (e) {
    mostrarErro(corpo, e);
    return;
  }
  // vídeos incorporados com [[video:id]]
  const embeds = corpo.querySelectorAll('[data-video-embed]');
  if (embeds.length) {
    const rv = await carregarJSON('videos').catch(() => null);
    const videos = rv ? normalizarVideos(rv, site) : [];
    embeds.forEach((el) => {
      const v = videos.find((x) => x.id === el.dataset.videoEmbed);
      if (!v) { el.innerHTML = `<p class="erro-dados">Vídeo <code>${esc(el.dataset.videoEmbed)}</code> não encontrado em data/videos.json.</p>`; return; }
      el.innerHTML = `<div class="tela" style="aspect-ratio:16/9"><button class="tela__botao" type="button" aria-label="Assistir: ${esc(v.titulo)}"><span class="tela__play">${icone('play')}</span></button><span class="reservado-arte">${icone('film')}<span class="reservado-arte__rotulo">${v.reservado ? 'Espaço reservado' : 'Vídeo'}</span><span class="reservado-arte__detalhe">${esc(v.titulo)}</span></span></div>`;
      const tela = el.querySelector('.tela');
      el.querySelector('.tela__botao').addEventListener('click', () => montarPlayer(tela, v, { autoplay: true }), { once: true });
    });
  }
}
