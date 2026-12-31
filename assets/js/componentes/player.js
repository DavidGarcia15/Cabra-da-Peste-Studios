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

/* avisa o resto do site que um vídeo começou (o urubu reage aos que falam dele) */
const avisarInicio = (video, tipo) => document.dispatchEvent(new CustomEvent('video:tocou', { detail: { id: video.id, tipo } }));

function adicionarAlternativas(palco, video) {
  const alternativas = (video.alternativas || []).filter((a) => a && a.url);
  if (!alternativas.length) return;
  const area = document.createElement('div');
  area.style.cssText = 'display:flex;flex-wrap:wrap;gap:.65rem;justify-content:center;padding:1rem;';
  alternativas.forEach((a) => {
    const link = document.createElement('a');
    link.href = a.url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = `Assistir também no ${a.nome || 'Instagram'} ↗`;
    link.style.cssText = 'display:inline-flex;align-items:center;justify-content:center;padding:.75rem 1.1rem;border:1px solid currentColor;border-radius:999px;color:inherit;font-weight:700;text-decoration:none;';
    area.appendChild(link);
  });
  palco.appendChild(area);
}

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

  if (info.tipo === 'externo') {
    const painel = aviso({
      icone: 'play-circle',
      titulo: 'Assista no TikTok',
      texto: 'O TikTok não permite a reprodução incorporada em alguns navegadores. O vídeo abre diretamente no TikTok, sem aquela tela de conexão recusada.',
    });
    const link = document.createElement('a');
    link.href = info.url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = 'Abrir vídeo no TikTok ↗';
    link.setAttribute('aria-label', `Assistir ${titulo} no TikTok (abre em nova aba)`);
    link.style.cssText = 'display:inline-flex;align-items:center;justify-content:center;gap:.5rem;margin-top:1rem;padding:.85rem 1.25rem;border-radius:999px;background:var(--cor-destaque, #c58b45);color:#17130f;font-weight:700;text-decoration:none;max-width:100%;';
    painel.appendChild(link);
    palco.appendChild(painel);
    adicionarAlternativas(palco, video);
    avisarInicio(video, info.tipo);
    return () => palco.replaceChildren();
  }

  if (info.tipo === 'partes') {
    let encerrado = false;
    let endereco = '';
    let el = null;
    const controlador = new AbortController();
    const carregando = aviso({
      icone: 'film',
      titulo: 'Preparando o vídeo',
      texto: 'Carregando as partes do arquivo. A projeção começa logo em seguida.',
    });
    palco.appendChild(carregando);

    (async () => {
      try {
        const partes = await Promise.all(info.partes.map(async (src) => {
          const resposta = await fetch(src, { signal: controlador.signal });
          if (!resposta.ok) throw new Error(`Falha ao carregar uma parte (HTTP ${resposta.status}).`);
          return resposta.arrayBuffer();
        }));
        if (encerrado) return;
        endereco = URL.createObjectURL(new Blob(partes, { type: 'video/mp4' }));
        el = document.createElement('video');
        el.controls = true;
        el.playsInline = true;
        el.preload = 'metadata';
        el.setAttribute('aria-label', titulo);
        const poster = miniaturaVideo(video, info);
        if (poster) el.poster = poster;
        el.src = endereco;
        el.addEventListener('playing', () => avisarInicio(video, info.tipo), { once: true });
        el.addEventListener('error', () => {
          if (encerrado) return;
          palco.replaceChildren(aviso({
            cabra: true,
            titulo: 'O vídeo não quis aparecer',
            texto: 'As partes chegaram, mas o navegador não conseguiu montar a reprodução. Tente atualizar a página.',
          }));
        }, { once: true });
        palco.replaceChildren(el);
        adicionarAlternativas(palco, video);
        if (autoplay) {
          const p = el.play();
          if (p && p.catch) p.catch(() => { /* os controles continuam disponíveis */ });
        }
      } catch (erro) {
        if (encerrado || controlador.signal.aborted) return;
        palco.replaceChildren(aviso({
          cabra: true,
          titulo: 'Não foi possível carregar o vídeo',
          texto: 'Uma das partes não chegou corretamente. Tente novamente daqui a pouco.',
          detalhe: erro && erro.message ? erro.message : '',
        }));
      }
    })();

    return () => {
      encerrado = true;
      controlador.abort();
      if (el) {
        el.pause();
        el.removeAttribute('src');
        el.load();
        el.remove();
      }
      if (endereco) URL.revokeObjectURL(endereco);
      palco.replaceChildren();
    };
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
      if (i === info.fontes.length - 1) s.addEventListener('error', () => falhou(f.nome));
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
    el.addEventListener('playing', () => avisarInicio(video, info.tipo), { once: true });
    palco.appendChild(el);
    adicionarAlternativas(palco, video);
    if (autoplay) {
      const p = el.play();
      if (p && p.catch) p.catch(() => { /* o navegador pediu um clique — os controles ficam visíveis */ });
    }
    return () => { encerrado = true; el.pause(); el.removeAttribute('src'); el.replaceChildren(); el.load(); palco.replaceChildren(); };
  }

  // Incorporados (YouTube, Vimeo, Drive e outros provedores).
  const iframe = document.createElement('iframe');
  let src = info.embed;
  if (!autoplay) src = src.replace(/([?&])autoplay=1&?/, '$1').replace(/[?&]$/, '');
  iframe.src = src;
  iframe.title = titulo;
  iframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen';
  iframe.allowFullscreen = true;
  iframe.referrerPolicy = 'strict-origin-when-cross-origin';
  if (autoplay) iframe.addEventListener('load', () => { if (iframe.src !== 'about:blank') avisarInicio(video, info.tipo); }, { once: true });
  palco.appendChild(iframe);
  adicionarAlternativas(palco, video);
  return () => { iframe.src = 'about:blank'; palco.replaceChildren(); };
}
