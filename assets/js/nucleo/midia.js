/* =====================================================================
   Resolução de caminhos de mídia e reconhecimento de vídeos.
   Aceita vídeos locais (assets/videos/) e externos (YouTube, Vimeo,
   TikTok, Google Drive, links diretos .mp4/.webm ou qualquer endereço
   de incorporação via iframe) — sem mudar a arquitetura do site.
   ===================================================================== */
import { url, PASTAS } from './config.js';

/**
 * Resolve um caminho vindo do JSON:
 *  - "https://..." → usado como está
 *  - "assets/..." ou "conteudo/..." → relativo à raiz do site
 *  - "nome.jpg" → procurado na pasta padrão informada
 */
export function caminho(valor, pastaPadrao = '') {
  if (!valor) return '';
  const v = String(valor).trim();
  if (/^(https?:)?\/\//i.test(v) || /^(data|blob):/i.test(v)) return v;
  if (/^\.?\/?(assets|conteudo|data)\//i.test(v)) return url(v);
  return url(pastaPadrao + v.replace(/^\.?\//, ''));
}

const MIME = { mp4: 'video/mp4', m4v: 'video/mp4', mov: 'video/mp4', webm: 'video/webm', ogv: 'video/ogg', ogg: 'video/ogg' };
const tipoMime = (nome) => MIME[(/\.([a-z0-9]+)(?:[?#].*)?$/i.exec(nome) || [])[1]?.toLowerCase()] || '';

function segundos(t) {
  if (!t) return 0;
  if (/^\d+$/.test(t)) return +t;
  const m = /(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?/.exec(t);
  return m ? (+m[1] || 0) * 3600 + (+m[2] || 0) * 60 + (+m[3] || 0) : 0;
}

/**
 * Analisa um item de data/videos.json e devolve como tocá-lo.
 * tipos: reservado | vazio | arquivo | youtube | vimeo | tiktok | drive | iframe
 */
export function analisarVideo(video = {}) {
  if (video.reservado) return { tipo: 'reservado' };
  const arquivos = [].concat(video.arquivo || []).filter(Boolean);
  if (arquivos.length) {
    return { tipo: 'arquivo', fontes: arquivos.map((a) => ({ src: caminho(a, PASTAS.videos), type: tipoMime(a), nome: a })) };
  }
  const u = String(video.url || '').trim();
  if (!u) return { tipo: 'vazio' };
  let m;
  if ((m = /(?:youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/|v\/)|youtu\.be\/)([\w-]{11})/i.exec(u))) {
    let inicio = 0;
    try { inicio = segundos(new URL(u).searchParams.get('t') || new URL(u).searchParams.get('start')); } catch { /* url sem parâmetros */ }
    return { tipo: 'youtube', id: m[1], vertical: /\/shorts\//i.test(u), embed: `https://www.youtube-nocookie.com/embed/${m[1]}?autoplay=1&rel=0&playsinline=1${inicio ? `&start=${inicio}` : ''}` };
  }
  if ((m = /vimeo\.com\/(?:video\/|channels\/[\w-]+\/|groups\/[\w-]+\/videos\/)?(\d+)(?:\/([\da-f]+))?/i.exec(u))) {
    const h = m[2] ? `&h=${m[2]}` : '';
    return { tipo: 'vimeo', id: m[1], embed: `https://player.vimeo.com/video/${m[1]}?autoplay=1&dnt=1${h}` };
  }
  if ((m = /tiktok\.com\/(?:@[\w.-]+\/video\/|embed(?:\/v2)?\/|player\/v1\/)(\d+)/i.exec(u))) {
    return { tipo: 'tiktok', id: m[1], vertical: true, embed: `https://www.tiktok.com/player/v1/${m[1]}?autoplay=1&rel=0` };
  }
  if ((m = /drive\.google\.com\/file\/d\/([\w-]+)/i.exec(u))) {
    return { tipo: 'drive', id: m[1], embed: `https://drive.google.com/file/d/${m[1]}/preview` };
  }
  if (tipoMime(u)) return { tipo: 'arquivo', fontes: [{ src: u, type: tipoMime(u), nome: u }] };
  return { tipo: 'iframe', embed: u };
}

/** Miniatura do vídeo: a informada no JSON ou, no YouTube, a automática */
export function miniaturaVideo(video, info = analisarVideo(video)) {
  if (video.miniatura) return caminho(video.miniatura, PASTAS.miniaturas);
  if (info.tipo === 'youtube') return `https://i.ytimg.com/vi/${info.id}/hqdefault.jpg`;
  return '';
}

/** O vídeo é vertical (9:16)? */
export function videoVertical(video, info = analisarVideo(video)) {
  const p = String(video.proporcao || '').replace(/\s/g, '');
  if (p) {
    const [l, a] = p.split(/[:/x]/).map(Number);
    if (l && a) return a > l;
  }
  return !!info.vertical;
}
