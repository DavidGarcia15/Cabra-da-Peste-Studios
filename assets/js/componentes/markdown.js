/* =====================================================================
   Markdown simples e seguro para os textos do diário.
   Suporta: ## subtítulos, parágrafos, **negrito**, *itálico*, `código`,
   [links](https://...), listas (- e 1.), > citações, ---, imagens
   ![descrição](caminho "legenda") e vídeos [[video:id-do-video]].
   Todo HTML digitado no texto é exibido como texto (sem riscos).
   ===================================================================== */
import { esc } from '../nucleo/dom.js';
import { caminho } from '../nucleo/midia.js';
import { PASTAS } from '../nucleo/config.js';

function linkSeguro(href) {
  const h = String(href || '').trim();
  if (/^(https?:|mailto:|#|\.{0,2}\/|[\w-]+[/.])/i.test(h) && !/^(javascript|data|vbscript):/i.test(h)) return h;
  return '#';
}

function inline(texto) {
  const codigos = [];
  let s = String(texto).replace(/`([^`]+)`/g, (_, c) => { codigos.push(c); return `\u0000${codigos.length - 1}\u0000`; });
  s = esc(s);
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)(?:\s+&quot;([^&]*)&quot;)?\)/g, (_, rotulo, href, titulo) => {
    const destino = linkSeguro(href.replace(/&amp;/g, '&'));
    const externo = /^https?:/i.test(destino);
    return `<a href="${esc(destino)}"${titulo ? ` title="${titulo}"` : ''}${externo ? ' target="_blank" rel="noopener"' : ''}>${rotulo}</a>`;
  });
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/__([^_]+)__/g, '<strong>$1</strong>');
  s = s.replace(/(^|[^*\w])\*([^*\s][^*]*?)\*(?!\*)/g, '$1<em>$2</em>').replace(/(^|[^_\w])_([^_\s][^_]*?)_(?!\w)/g, '$1<em>$2</em>');
  s = s.replace(/ {2,}\n|\\\n/g, '<br>');
  return s.replace(/\u0000(\d+)\u0000/g, (_, i) => `<code>${esc(codigos[+i])}</code>`);
}

export function markdown(texto) {
  const linhas = String(texto || '').replace(/\r\n?/g, '\n').split('\n');
  const html = [];
  let i = 0;
  const paragrafo = [];
  const fecharParagrafo = () => {
    if (paragrafo.length) html.push(`<p>${inline(paragrafo.join('\n'))}</p>`);
    paragrafo.length = 0;
  };
  while (i < linhas.length) {
    const l = linhas[i];
    let m;
    if (!l.trim()) { fecharParagrafo(); i++; continue; }
    if (/^```/.test(l)) {
      fecharParagrafo();
      const bloco = [];
      i++;
      while (i < linhas.length && !/^```/.test(linhas[i])) bloco.push(linhas[i++]);
      i++;
      html.push(`<pre><code>${esc(bloco.join('\n'))}</code></pre>`);
      continue;
    }
    if ((m = /^(#{1,4})\s+(.+?)\s*#*$/.exec(l))) {
      fecharParagrafo();
      const nivel = Math.min(4, Math.max(2, m[1].length));
      html.push(`<h${nivel}>${inline(m[2])}</h${nivel}>`);
      i++; continue;
    }
    if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(l)) { fecharParagrafo(); html.push('<hr>'); i++; continue; }
    if ((m = /^\[\[video:([\w-]+)\]\]\s*$/i.exec(l.trim()))) {
      fecharParagrafo();
      html.push(`<div class="video-incorporado" data-video-embed="${esc(m[1])}"></div>`);
      i++; continue;
    }
    if ((m = /^!\[([^\]]*)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)\s*$/.exec(l.trim()))) {
      fecharParagrafo();
      const src = caminho(m[2], PASTAS.noticias);
      html.push(`<figure><img src="${esc(src)}" alt="${esc(m[1])}" loading="lazy" decoding="async">${m[3] ? `<figcaption>${esc(m[3])}</figcaption>` : ''}</figure>`);
      i++; continue;
    }
    if (/^>\s?/.test(l)) {
      fecharParagrafo();
      const cit = [];
      while (i < linhas.length && /^>\s?/.test(linhas[i])) cit.push(linhas[i++].replace(/^>\s?/, ''));
      html.push(`<blockquote><p>${inline(cit.join('\n'))}</p></blockquote>`);
      continue;
    }
    if (/^\s*[-*+]\s+/.test(l)) {
      fecharParagrafo();
      const itens = [];
      while (i < linhas.length && /^\s*[-*+]\s+/.test(linhas[i])) itens.push(linhas[i++].replace(/^\s*[-*+]\s+/, ''));
      html.push(`<ul>${itens.map((t) => `<li>${inline(t)}</li>`).join('')}</ul>`);
      continue;
    }
    if (/^\s*\d+[.)]\s+/.test(l)) {
      fecharParagrafo();
      const itens = [];
      while (i < linhas.length && /^\s*\d+[.)]\s+/.test(linhas[i])) itens.push(linhas[i++].replace(/^\s*\d+[.)]\s+/, ''));
      html.push(`<ol>${itens.map((t) => `<li>${inline(t)}</li>`).join('')}</ol>`);
      continue;
    }
    paragrafo.push(l);
    i++;
  }
  fecharParagrafo();
  return html.join('\n');
}
