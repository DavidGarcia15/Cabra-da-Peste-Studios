/* =====================================================================
   DIÁRIO DE DESENVOLVIMENTO: cards, lista com filtros e publicação.
   Os textos podem ficar no JSON ("texto") ou em arquivos .md
   (conteudo/noticias/) — publicar não exige reconstruir o site.
   ===================================================================== */
import { esc, formatarData } from '../nucleo/dom.js';
import { url, PASTAS } from '../nucleo/config.js';
import { caminho } from '../nucleo/midia.js';
import { carregarTexto } from '../nucleo/dados.js';
import { icone } from '../nucleo/icones.js';
import { markdown } from './markdown.js';

export function normalizarNoticias(dados, site) {
  const mostrarReservados = !site || site.exibirEspacosReservados !== false;
  const lista = ((dados && dados.publicacoes) || [])
    .filter((p) => p && p.id && p.titulo && (mostrarReservados || !p.reservado))
    .map((p, i) => ({ ...p, _i: i }));
  // mais recentes primeiro; sem data vão para o fim, na ordem do arquivo
  return lista.sort((a, b) => {
    if (a.data && b.data) return b.data.localeCompare(a.data) || a._i - b._i;
    if (a.data) return -1;
    if (b.data) return 1;
    return a._i - b._i;
  });
}

export const urlNoticia = (p) => url(`noticias/?id=${encodeURIComponent(p.id)}`);
export const nomeCategoriaNoticia = (dados, id) => ((dados && dados.categorias) || []).find((c) => c.id === id)?.nome || '';

export function imagemNoticiaHTML(post, { classe = '' } = {}) {
  if (post.imagem) return `<img class="${classe}" src="${esc(caminho(post.imagem, PASTAS.noticias))}" alt="${esc(post.imagemAlt || '')}" loading="lazy" decoding="async" data-img-noticia>`;
  return `<span class="reservado-arte reservado-arte--claro">${icone(post.reservado ? 'newspaper' : 'estrela')}<span class="reservado-arte__rotulo">${post.reservado ? 'Espaço reservado' : 'Diário de desenvolvimento'}</span></span>`;
}

export function protegerImagensNoticia(raiz) {
  raiz.querySelectorAll('img[data-img-noticia]').forEach((img) => img.addEventListener('error', () => {
    img.outerHTML = `<span class="reservado-arte reservado-arte--claro">${icone('triangle-alert')}<span class="reservado-arte__rotulo">Imagem não encontrada</span><span class="reservado-arte__detalhe">Confira o arquivo em assets/images/noticias/</span></span>`;
  }, { once: true }));
}

export function metaHTML(post, dados, jogos = []) {
  const cat = nomeCategoriaNoticia(dados, post.categoria);
  const jogo = jogos.find((j) => j.id === post.projeto);
  const data = formatarData(post.data);
  return [
    cat ? `<span class="cat">${esc(cat)}</span>` : '',
    jogo ? `<span>${esc(jogo.nome)}</span>` : '',
    data ? `<time datetime="${esc(post.data)}">${esc(data)}</time>` : (post.reservado ? '<span>Exemplo</span>' : ''),
  ].filter(Boolean).join('<span aria-hidden="true">·</span>');
}

export function cardNoticiaHTML(post, dados, jogos) {
  return `
    <article class="card-noticia revelar">
      <div class="card-noticia__img">${imagemNoticiaHTML(post)}</div>
      <div class="card-noticia__corpo">
        <p class="card-noticia__meta">${metaHTML(post, dados, jogos)}</p>
        <h3 class="card-noticia__titulo"><a href="${esc(urlNoticia(post))}">${esc(post.titulo)}</a></h3>
        ${post.resumo ? `<p class="card-noticia__resumo">${esc(post.resumo)}</p>` : ''}
        <span class="card-noticia__mais" aria-hidden="true">Ler publicação${icone('arrow-right')}</span>
      </div>
    </article>`;
}

/** Carrega o texto da publicação (arquivo .md ou campo "texto") e converte em HTML */
export async function corpoNoticia(post) {
  if (post.arquivo) {
    const arq = /^(conteudo|assets)\//.test(post.arquivo) ? post.arquivo : `${PASTAS.textosNoticias}${post.arquivo}`;
    return markdown(await carregarTexto(arq));
  }
  const t = Array.isArray(post.texto) ? post.texto.join('\n\n') : (post.texto || post.resumo || '');
  return markdown(t);
}
