/* Utilitários de DOM, texto e datas */

export const $ = (seletor, ctx = document) => ctx.querySelector(seletor);
export const $$ = (seletor, ctx = document) => Array.from(ctx.querySelectorAll(seletor));

const ENTIDADES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
/** Escapa texto para inserir com segurança em HTML */
export const esc = (texto) => String(texto ?? '').replace(/[&<>"']/g, (c) => ENTIDADES[c]);

/** Cria um elemento a partir de uma string HTML */
export function criar(html) {
  const t = document.createElement('template');
  t.innerHTML = String(html).trim();
  return t.content.firstElementChild;
}

/** Ordena por "ordem" (menor primeiro), mantendo a ordem original nos empates */
export const ordenar = (lista) => (lista || [])
  .map((item, i) => [item, i])
  .sort((a, b) => ((a[0].ordem ?? 9999) - (b[0].ordem ?? 9999)) || (a[1] - b[1]))
  .map(([item]) => item);

export const sortear = (lista) => (lista && lista.length ? lista[Math.floor(Math.random() * lista.length)] : '');

/** "2026-12-01" → "1 de dezembro de 2026" (vazio se a data for inválida) */
export function formatarData(iso, curta = false) {
  if (!iso || !/^\d{4}-\d{2}-\d{2}/.test(iso)) return '';
  const [a, m, d] = iso.slice(0, 10).split('-').map(Number);
  const data = new Date(Date.UTC(a, m - 1, d));
  if (Number.isNaN(data.getTime())) return '';
  return new Intl.DateTimeFormat('pt-BR', curta
    ? { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' }
    : { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(data);
}

/** "16:9" → "16 / 9" (para aspect-ratio) e valor numérico */
export function proporcao(valor, padrao = '16:9') {
  const m = /^\s*(\d+(?:\.\d+)?)\s*[:/x]\s*(\d+(?:\.\d+)?)\s*$/i.exec(String(valor || padrao)) || /^(\d+):(\d+)$/.exec(padrao);
  const l = +m[1], a = +m[2];
  return { css: `${l} / ${a}`, numero: l / a };
}

export const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

export function quandoOcioso(fn, limite = 2000) {
  if ('requestIdleCallback' in window) window.requestIdleCallback(fn, { timeout: limite });
  else setTimeout(fn, Math.min(limite, 600));
}

/** Guarda/lê preferências sem quebrar em navegação privada */
export const memoria = {
  ler(chave, sessao = false) { try { return (sessao ? sessionStorage : localStorage).getItem(chave); } catch { return null; } },
  gravar(chave, valor, sessao = false) { try { (sessao ? sessionStorage : localStorage).setItem(chave, valor); } catch { /* sem armazenamento */ } },
  apagar(chave, sessao = false) { try { (sessao ? sessionStorage : localStorage).removeItem(chave); } catch { /* sem armazenamento */ } },
};

/** Copia texto para a área de transferência (com alternativa antiga) */
export async function copiar(texto) {
  try {
    await navigator.clipboard.writeText(texto);
    return true;
  } catch {
    const campo = document.createElement('textarea');
    campo.value = texto;
    campo.setAttribute('readonly', '');
    campo.style.cssText = 'position:fixed;opacity:0;top:0;left:0';
    document.body.appendChild(campo);
    campo.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch { ok = false; }
    campo.remove();
    return ok;
  }
}
