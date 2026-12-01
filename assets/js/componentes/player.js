/* =====================================================================
   Player de vídeo universal. Monta o elemento certo para cada origem
   (arquivo local, YouTube, Vimeo, TikTok, Drive, iframe) e trata erros
   e espaços reservados com mensagens claras.
   Nada é carregado antes de o visitante pedir para assistir.
   ===================================================================== */
import { analisarVideo, miniaturaVideo } from '../nucleo/midia.js';
import { esc, criar } from '../nucleo/dom.js';
import { icone } from '../nucleo/icones.js';
import { url } from '../nucleo/config.js';

function aviso({ icone: ic = 'film', titulo, texto, detalhe = '', cabra = false }) {
  return criar(`
    <div class="player-aviso">
      ${cabra ? `<img src="${url('assets/mascote/renders/cabra-surpresa-p.webp')}" alt="" width="320" height="400">` : icone(ic)}
      <strong>${esc(titulo)}</strong>
      <p>${texto}</p>
      ${detalhe ? `<p><code>${esc(detalhe)}</code></p>` : ''}
    </div>`);
}

export function avisoReservado(video) {
  return aviso({
    icone: 'clapperboard',
    titulo: 'Espaço reservado',
    texto: `${esc(video.titulo || 'Vídeo')} — ${esc(video.descricao || 'em breve por aqui.')}<br><span class="texto-mudo">Quando o vídeo for publicado, ele aparece neste lugar.</span>`,
  });
}

/**
 * Cria o player dentro de "palco" (elemento com proporção definida).
 * Retorna uma função para destruir o player (parar a reprodução).
 */
export function montarPlayer(palco, video, { autoplay = true } = {}) {
  palco.replaceChildren();
  const info = analisarVideo(video);
  const titulo = video.titulo || 'Vídeo';

  if (info.tipo === 'reservado') {
    palco.appendChild(avisoReservado(video));
    return () => palco.replaceChildren();
  }
  if (info.tipo === 'vazio') {
    palco.appendChild(aviso({ icone: 'triangle-alert', titulo: 'Vídeo sem arquivo', texto: 'Este vídeo ainda não tem <strong>arquivo</strong> nem <strong>url</strong> em <code>data/videos.json</code>.' }));
    return () => palco.replaceChildren();
  }

  if (info.tipo === 'arquivo') {
    const el = document.createElement('video');
    el.controls = true;
    el.playsInline = true;
    el.preload = 'metadata';
    el.setAttribute('aria-label', titulo);
    const poster = miniaturaVideo(video, info);
    if (poster) el.poster = poster;
    info.fontes.forEach((f, i) => {
      const s = document.createElement('source');
      s.src = f.src;
      if (f.type) s.type = f.type;
      if (i === info.fontes.length - 1) {
        s.addEventListener('error', () => falhou(f.nome));
      }
      el.appendChild(s);
    });
    [].concat(video.legendas || []).filter((l) => l && l.arquivo).forEach((l, i) => {
      const t = document.createElement('track');
      t.kind = 'subtitles';
      t.src = l.arquivo.includes('/') ? url(l.arquivo) : url(`assets/videos/${l.arquivo}`);
      t.srclang = l.idioma || 'pt-BR';
      t.label = l.rotulo || 'Português';
      if (i === 0) t.default = true;
      el.appendChild(t);
    });
    let encerrado = false;
    function falhou(nome) {
      if (encerrado) return;
      encerrado = true;
      el.remove();
      palco.appendChild(aviso({
        cabra: true,
        titulo: 'O vídeo não quis aparecer',
        texto: 'Não foi possível carregar este vídeo agora. A cabra já foi avisada. Se você cuida do site, confira se o arquivo existe:',
        detalhe: String(nome || '').includes('/') ? nome : `assets/videos/${nome}`,
      }));
    }
    el.addEventListener('error', () => falhou(info.fontes[info.fontes.length - 1].nome));
    palco.appendChild(el);
    if (autoplay) {
      const p = el.play();
      if (p && p.catch) p.catch(() => { /* o navegador pediu um clique — os controles ficam visíveis */ });
    }
    return () => { encerrado = true; el.pause(); el.removeAttribute('src'); el.replaceChildren(); el.load(); palco.replaceChildren(); };
  }

  // incorporados (YouTube, Vimeo, TikTok, Drive, iframe)
  const iframe = document.createElement('iframe');
  let src = info.embed;
  if (!autoplay) src = src.replace(/([?&])autoplay=1&?/, '$1').replace(/[?&]$/, '');
  iframe.src = src;
  iframe.title = titulo;
  iframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen';
  iframe.allowFullscreen = true;
  iframe.referrerPolicy = 'strict-origin-when-cross-origin';
  palco.appendChild(iframe);
  return () => { iframe.src = 'about:blank'; palco.replaceChildren(); };
}
