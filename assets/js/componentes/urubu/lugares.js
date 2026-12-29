/* =====================================================================
   O URUBU — Onde ele pode aparecer
   ---------------------------------------------------------------------
   Antes de cada aparição a tela é lida: onde há texto, botão, vídeo e
   onde está a cabra. Cada lugar possível recebe uma nota e ele vai para
   o mais livre. Se nenhum servir, a aparição fica para depois.

   Tipos de lugar (o campo "lugar" de cada aparição em data/urubu.json):
     chao      pisa no fim da janela, vindo de um dos lados
     inteiro   o fim da janela de ponta a ponta (corridas, perseguição)
     beirada   só um pedaço no canto, para ele se debruçar
     poleiro   em cima de um cartão, de um título ou do horizonte
     espia     atrás de um cartão, só a cabeça para fora
     teto      de cabeça para baixo, agarrado no menu
     ceu       faixa no alto, para atravessar voando

   Todo lugar devolve: esquerda, largura, altura e chao em pixels,
   `escala` (pixels por unidade), `lado` (+1 entra pela esquerda, -1 pela
   direita) e `posto` (a que distância da entrada ele para, em unidades).
   ===================================================================== */
import { $, $$ } from '../../nucleo/dom.js';

const INTERATIVO = 'a[href], button, input, select, textarea, video, iframe, summary, [role="button"]';
const TEXTO = 'h1, h2, h3, h4, p, li, dt, dd, figcaption, blockquote, .selo, .chip';
const FORA = '.cabecalho, .companheira, .palco-urubu, dialog, .visualmente-oculto, .intro, .pular, .aviso-local, [aria-hidden="true"]';
/* onde ele gosta de pousar; `desce` corrige quando o chão desenhado não é a borda de cima */
const POLEIROS = ['.cartaz', '.hero__destaque', '.videos-destaque .tela', '.card-video__botao', '.foto', '.card-jogo', '.card-noticia', '.canal', '.ficha', '.sobre__citacao', '.player-aviso', '.titulo-secao', '.hero__titulo-linha', '.rodape__horizonte'];
const DESCE = { rodape__horizonte: 0.52 };
const MEIO = 0.95, ALTO = 2.5, BALAO = { l: 262, a: 104 };              // tamanho dele em unidades e do balão em pixels

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

export function medidas() {
  const largura = document.documentElement.clientWidth, altura = window.innerHeight, celular = largura < 700, cab = $('#cabecalho');
  return { largura, altura, celular, escala: celular ? 46 : largura < 1100 ? 58 : 68, topo: cab ? Math.max(0, cab.getBoundingClientRect().bottom) : 0 };
}

/* ---------- leitura da tela ---------- */
export function lerTela() {
  const m = medidas(), textos = [], alvos = [], fechados = [], trecho = document.createRange();
  const naTela = (r) => r.width > 1 && r.height > 1 && r.bottom > 0 && r.top < m.altura && r.right > 0 && r.left < m.largura;
  for (const el of $$(TEXTO)) {
    if (!naTela(el.getBoundingClientRect()) || el.closest(FORA)) continue;
    trecho.selectNodeContents(el);
    for (const r of trecho.getClientRects()) if (naTela(r)) textos.push(r);
  }
  for (const el of $$(INTERATIVO)) {
    const r = el.getBoundingClientRect(); if (!naTela(r) || el.closest(FORA)) continue;
    alvos.push({ left: r.left, right: r.right, top: r.top, bottom: r.bottom, area: r.width * r.height, video: /^(VIDEO|IFRAME)$/.test(el.tagName) });
  }
  // as cabras da página: ele passa por perto, mas não para na frente da dona da casa
  const cabras = $$('.mascote-palco').filter((el) => !el.closest('.companheira')).map((el) => el.getBoundingClientRect()).filter(naTela).map((r) => ({ left: r.left + r.width * 0.1, right: r.right - r.width * 0.1, top: r.top, bottom: r.bottom }));
  const comp = $('.companheira.visivel');
  if (comp) { const r = comp.getBoundingClientRect(); fechados.push({ left: r.left - 230, right: r.right, top: r.top - 120, bottom: m.altura }); }
  return { ...m, textos, alvos, fechados, cabras };
}
const toca = (q, r) => Math.max(0, Math.min(q.x1, r.right) - Math.max(q.x0, r.left)) * Math.max(0, Math.min(q.y1, r.bottom) - Math.max(q.y0, r.top));
/** 0 = livre; perto de 1 já encosta em texto; 3 ou mais tapa um botão */
export function custo(q, tela) {
  const area = (q.x1 - q.x0) * (q.y1 - q.y0); let c = 0;
  for (const r of tela.textos) c += (2.6 * toca(q, r)) / area;
  for (const r of tela.alvos) { const t = toca(q, r); if (t) c += r.video ? 20 : (3.4 * t) / r.area; }   // tapar um botão custa caro; um canto de cartão grande, quase nada
  for (const r of tela.cabras) c += (2.8 * toca(q, r)) / area;
  for (const r of tela.fechados) if (toca(q, r)) c += 20;
  return c;
}

function avaliar(x, base, tela, alto = ALTO) {
  const E = tela.escala, topoDele = base - alto * E, meia = BALAO.l / 2, bx = clamp(x, meia + 6, tela.largura - meia - 6);
  const corpo = custo({ x0: x - MEIO * E, x1: x + MEIO * E, y0: topoDele, y1: base }, tela), balao = custo({ x0: bx - meia, x1: bx + meia, y0: topoDele - BALAO.a, y1: topoDele }, tela);
  return corpo + 0.3 * balao;
}
/** o melhor de uma lista, com um pouco de acaso para ele não escolher sempre o mesmo */
function melhor(lista, limite) {
  let m = null;
  for (const c of lista) { if (c.custo > limite) continue; const nota = c.custo + Math.random() * 0.45; if (!m || nota < m.nota) m = { ...c, nota }; }
  return m;
}

/* ---------- lugares ---------- */
const noChao = (tela, extra) => ({ el: null, altura: Math.round(Math.min(tela.altura * 0.72, 4.8 * tela.escala)), chao: 0, escala: tela.escala, ...extra });

function chao(tela, limite) {
  const E = tela.escala, lista = [], L = tela.largura, max = Math.min(5.2 * E, L * (tela.celular ? 0.72 : 0.46));
  for (const lado of [1, -1]) for (let d = 1.7 * E; d <= max; d += 0.45 * E) { const x = lado > 0 ? d : L - d; lista.push({ lado, d, custo: avaliar(x, tela.altura, tela) + d / E * 0.03 }); }
  const m = melhor(lista, limite); if (!m) return null;
  const largura = Math.round(Math.min(L, m.d + 3.2 * E));
  return noChao(tela, { tipo: 'chao', lado: m.lado, posto: m.d / E, largura, esquerda: m.lado > 0 ? 0 : L - largura });
}
/** de ponta a ponta; entra pelo lado oposto ao da cabra, para a correria não começar em cima dela */
function inteiro(tela) { const cabra = tela.fechados[0] || tela.cabras[0], lado = cabra ? ((cabra.left + cabra.right) / 2 > tela.largura / 2 ? 1 : -1) : Math.random() < 0.6 ? 1 : -1; return noChao(tela, { tipo: 'inteiro', lado, posto: clamp((tela.largura / tela.escala) * 0.36, 2.7, 6.6), largura: tela.largura, esquerda: 0, altura: Math.round(Math.min(tela.altura * 0.85, 6.7 * tela.escala)) }); }      // mais alto: a labareda da Mula precisa de espaço
function beirada(tela, limite) {
  const E = tela.escala, m = melhor([1, -1].map((lado) => ({ lado, custo: avaliar(lado > 0 ? 0.9 * E : tela.largura - 0.9 * E, tela.altura, tela) })), limite); if (!m) return null;
  const largura = Math.round(Math.min(tela.largura, 4.6 * E));
  return noChao(tela, { tipo: 'beirada', lado: m.lado, posto: 0, largura, esquerda: m.lado > 0 ? 0 : tela.largura - largura });
}

/** Onde estão as letras de um título: ele pisa em cima delas, não da caixa do texto */
function topoDasLetras(el) {
  const s = getComputedStyle(el), t = document.createRange(); t.selectNodeContents(el);
  const linhas = [...t.getClientRects()].filter((r) => r.width > 4); if (!linhas.length) return null;
  const alto = Math.min(...linhas.map((r) => r.top)), primeira = linhas.filter((r) => Math.abs(r.top - alto) < 4), r0 = primeira[0];
  const c = document.createElement('canvas').getContext('2d'); c.font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`; const w = c.measureText('H');
  const total = (w.fontBoundingBoxAscent || 0) + (w.fontBoundingBoxDescent || 0), desce = total ? (r0.height * w.fontBoundingBoxAscent) / total - w.actualBoundingBoxAscent : 0;
  return { left: Math.min(...primeira.map((r) => r.left)), right: Math.max(...primeira.map((r) => r.right)), top: r0.top + desce };
}
/** A borda de cima em que ele pisa (em pixels da janela), ou null se o elemento não serve agora */
export function bordaDe(el) {
  if (!el.isConnected) return null;
  if (el.matches('.titulo-secao, .hero__titulo-linha')) { const l = topoDasLetras(el); if (l) l.top -= 7; return l; }      // um pouco acima, para os pés claros não sumirem nas letras claras
  const r = el.getBoundingClientRect(), k = Object.keys(DESCE).find((n) => el.classList.contains(n));
  return r.width ? { left: r.left, right: r.right, top: r.top + (k ? r.height * DESCE[k] : 0) } : null;
}
function emElemento(tela, limite, tipo) {
  const E = tela.escala, lista = [], espia = tipo === 'espia', alto = espia ? 1.35 : ALTO, L = tela.largura;
  for (const el of $$(POLEIROS.join(','))) {
    if (espia && el.matches('.titulo-secao, .hero__titulo-linha, .rodape__horizonte')) continue;       // atrás de letra não dá para se esconder
    const caixa = el.getBoundingClientRect(); if (!caixa.width || caixa.bottom < 0 || caixa.top > tela.altura || el.closest('dialog, [hidden]')) continue;
    const b = bordaDe(el); if (!b || b.top < tela.topo + alto * E + 70 || b.top > tela.altura - (espia ? 60 : 24)) continue;
    const dono = el.closest('.revelar') || el; if (+getComputedStyle(dono).opacity < 0.95 || dono.getAnimations?.().length) continue;   // ainda entrando na tela
    const x0 = Math.max(b.left, 0) + 0.85 * E, x1 = Math.min(b.right, L) - 0.85 * E;
    for (let x = x0; x <= x1; x += 0.6 * E) lista.push({ el, x, base: b.top, custo: avaliar(x, b.top, tela, alto) });
  }
  const m = melhor(lista, limite); if (!m) return null;
  const perto = m.x < L / 2 ? 1 : -1, lado = Math.random() < 0.75 ? perto : -perto;
  if (espia) { const largura = Math.round(Math.min(L, 5 * E)), esquerda = Math.round(clamp(m.x - largura / 2, 0, L - largura)); return { tipo, el: m.el, lado, base: m.base, posto: (lado > 0 ? m.x - esquerda : esquerda + largura - m.x) / E, largura, esquerda, altura: Math.round(2.6 * E), chao: 0, escala: E }; }
  const largura = Math.round(Math.min(L, (lado > 0 ? m.x : L - m.x) + 3.4 * E)), esquerda = lado > 0 ? 0 : L - largura, folga = Math.round(0.6 * E);
  return { tipo, el: m.el, lado, base: m.base, posto: (lado > 0 ? m.x : L - m.x) / E, largura, esquerda, altura: Math.round(5.2 * E) + folga, chao: folga, escala: E };
}
function teto(tela, limite) {
  const E = tela.escala, L = tela.largura, lista = [];
  for (let x = 1.2 * E; x <= L - 1.2 * E; x += 0.6 * E) {
    const meia = BALAO.l / 2, bx = clamp(x, meia + 6, L - meia - 6), pe = tela.topo + ALTO * E;
    lista.push({ x, custo: custo({ x0: x - MEIO * E, x1: x + MEIO * E, y0: tela.topo, y1: pe }, tela) + 0.3 * custo({ x0: bx - meia, x1: bx + meia, y0: pe, y1: pe + BALAO.a }, tela) });
  }
  const m = melhor(lista, limite); if (!m) return null;
  const largura = Math.round(Math.min(L, 5 * E)), esquerda = Math.round(clamp(m.x - largura / 2, 0, L - largura));
  return { tipo: 'teto', el: null, lado: m.x < L / 2 ? 1 : -1, posto: (m.x < L / 2 ? m.x - esquerda : esquerda + largura - m.x) / E, largura, esquerda, topo: Math.round(tela.topo) - 2, altura: Math.round(3.4 * E), chao: 0, escala: E };
}
function ceu(tela) { const altura = Math.round(4.6 * tela.escala); return { tipo: 'ceu', el: null, lado: Math.random() < 0.5 ? 1 : -1, posto: 0, largura: tela.largura, esquerda: 0, topo: Math.round(tela.topo + tela.altura * 0.04), altura, chao: 0, escala: tela.escala }; }

const TIPOS = { chao, inteiro, beirada, teto, ceu, poleiro: (t, l) => emElemento(t, l, 'poleiro'), espia: (t, l) => emElemento(t, l, 'espia') };
/** Acha um lugar do tipo pedido, ou null. `limite` maior aceita lugar menos livre. */
export function acharLugar(tipo, { tela = lerTela(), limite = 1.1 } = {}) { return TIPOS[tipo] ? TIPOS[tipo](tela, limite * (tela.celular ? 1.5 : 1)) : null; }

/** Um lugar ao lado da cabra, para os dois conversarem: em cima do mesmo cartão em que ela está, ou no chão, onde tapar menos texto */
export function lugarPertoDe(cabra, { tela = lerTela(), longe = false, limite = 1.6 } = {}) {
  const rect = cabra.lugar(), E = tela.escala, meio = (rect.left + rect.right) / 2, L = tela.largura, aEsquerda = meio > L / 2;
  const d = tela.celular ? 1.7 : longe ? 4.7 : 3.6;                      // o balão dela abre para o lado (longe) ou, já na conversa, em cima da cabeça
  const cartao = cabra.el.closest(POLEIROS.join(',')), b = cartao && bordaDe(cartao);
  if (b && b.top > tela.topo + ALTO * E + 60 && b.top < tela.altura - 24) {
    const x = clamp(aEsquerda ? rect.left - d * E : rect.right + d * E, Math.max(b.left, 0) + 0.9 * E, Math.min(b.right, L) - 0.9 * E), folga = Math.round(0.6 * E);
    return { tipo: 'poleiro', el: cartao, lado: aEsquerda ? 1 : -1, base: b.top, posto: (aEsquerda ? x : L - x) / E, largura: L, esquerda: 0, altura: Math.round(5.2 * E) + folga, chao: folga, escala: E };
  }
  const semEla = { ...tela, fechados: [] }, lista = [];
  for (let k = 0; k <= (tela.celular ? 1.2 : 2.4); k += 0.4) { const x = clamp(aEsquerda ? rect.left - (d + k) * E : rect.right + (d + k) * E, 1.1 * E, L - 1.1 * E); lista.push({ x, custo: avaliar(x, tela.altura, semEla) + k * 0.12 }); }
  const m = melhor(lista, limite); if (!m) return null; const { x } = m;
  return noChao(tela, { tipo: 'chao', lado: x < L / 2 ? 1 : -1, posto: (x < L / 2 ? x : L - x) / E, largura: L, esquerda: 0 });
}
