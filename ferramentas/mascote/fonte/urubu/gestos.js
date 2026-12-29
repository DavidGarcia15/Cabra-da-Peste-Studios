/* =====================================================================
   O URUBU — Gestos
   ---------------------------------------------------------------------
   Ações curtas que se somam ao que ele já está fazendo. Cada gesto tem
   a duração e uma função f(g, p, a, dt):
     g  o gesto: g.t segundos, g.u de 0 a 1, g.k força, g.lado +1 ou -1,
        g.em(t) dá verdadeiro uma vez, quando o tempo passa por t
     p  a pose do quadro (some valores; os canais estão em ./ator.js)
     a  o animador (para soltar penas, avisar sons, trocar expressão)

   Para criar um gesto novo, copie um daqui, mude o nome e os números.
   Ele já pode ser usado nas cenas: await u.gesto('nome')
   ===================================================================== */
import { TAU, clamp, mix, suave, envelope, linha, trecho, curva } from '../comum/ritmo.js';

const DOIS = ['E', 'D'];
/** canal do lado escolhido: lado +1 = esquerda dele (direita da tela, de frente) */
const L = (g) => (g.lado > 0 ? 'E' : 'D');

export const GESTOS = {
  /* ---------- cabeça ---------- */
  negar: { dur: 1.25, f(g, p) { const e = envelope(g.t, g.dur, 0.12, 0.3); p.cabY += Math.sin(g.t * 11.5) * 0.42 * e * g.k; p.cabZ += Math.sin(g.t * 11.5 + 0.8) * 0.08 * e; p.cabX += 0.06 * e; p.sobE -= 0.3 * e; p.sobD -= 0.3 * e; } },
  concordar: { dur: 0.95, f(g, p) { const e = envelope(g.t, g.dur, 0.08, 0.25); p.cabX += Math.sin(g.t * 12) * 0.2 * e * g.k; p.pescoco -= 0.08 * e; } },
  /** olha de canto, primeiro com os olhos e depois com a cabeça */
  olhar_lado: { dur: 1.7, f(g, p) { const o = envelope(g.t, g.dur, 0.06, 0.12), c = suave(0.16, 0.42, g.t) * (1 - suave(g.dur - 0.4, g.dur - 0.05, g.t)); p.olhoX += 0.95 * g.lado * o; p.cabY += 0.75 * g.lado * c * g.k; p.cabZ -= 0.12 * g.lado * c; p.pescoco += 0.12 * c; } },
  /** aproxima o rosto do visitante, sem piscar */
  encarar: { dur: 1.9, f(g, p, a) { const e = envelope(g.t, g.dur, 0.3, 0.35); p.inclina += 0.34 * e * g.k; p.pescoco += 0.4 * e * g.k; p.cabX -= 0.1 * e; p.cabZ += 0.16 * g.lado * e; p.corpoZ += 0.12 * e; if (e > 0.5) a.piscada.em = Math.max(a.piscada.em, 0.5); } },
  /** olha para um lado, para o outro, e volta */
  conferir: { dur: 2.0, f(g, p) { const v = linha(g.t, [[0, 0], [0.14, 1], [0.72, 1], [0.92, -1], [1.55, -1], [1.8, 0]], curva.sai); p.cabY += v * 0.72 * g.lado; p.olhoX += v * 0.5 * g.lado; p.pescoco += 0.24 * envelope(g.t, g.dur, 0.12, 0.3); } },
  engolir: { dur: 0.8, f(g, p) { const e = Math.sin(Math.PI * trecho(g.t, 0.12, 0.62)); p.pescoco -= 0.3 * e; p.cabX += 0.16 * e; p.colar += 0.35 * e; p.bico *= 1 - e; p.achata -= 0.03 * e; } },
  bocejar: { dur: 2.1, f(g, p) { const e = envelope(g.t, g.dur, 0.6, 0.45); p.bico = Math.max(p.bico, 1.15 * e); p.cabX -= 0.42 * e; p.pescoco += 0.2 * e; p.supE *= 1 - e; p.supD *= 1 - e; p.infE = mix(p.infE, 0.9, e); p.infD = mix(p.infD, 0.9, e); p.arrepio += 0.25 * e; p.achata += 0.05 * e; } },

  /* ---------- corpo ---------- */
  /** solta o ar, murcha e as asas caem */
  suspirar: { dur: 1.9, f(g, p, a) { const i = envelope(g.t, 0.75, 0.55, 0.2), s = suave(0.6, 0.95, g.t) * (1 - suave(1.45, 1.9, g.t)); p.achata += 0.07 * i - 0.075 * s; p.pescoco += 0.22 * i - 0.3 * s; p.arrepio += 0.3 * i; p.soltaE += 0.6 * s; p.soltaD += 0.6 * s; p.inclina += 0.14 * s; p.cabX += -0.14 * i + 0.24 * s; p.bico = Math.max(p.bico, 0.3 * s); p.supE *= 1 - 0.4 * s; p.supD *= 1 - 0.4 * s; if (g.em(0.62)) a.evento('suspiro'); } },
  /** dá de ombros: as duas asas sobem, a cabeça afunda */
  dar_de_ombros: { dur: 1.3, f(g, p) { const e = linha(g.t, [[0, 0], [0.2, 1.12], [0.34, 1], [0.85, 0.95], [1.15, 0]]); for (const l of DOIS) { p[`asa${l}`] = Math.max(p[`asa${l}`], 0.42 * e); p[`bate${l}`] += 0.2 * e; p[`cot${l}`] += 0.55 * e; p[`varre${l}`] -= 0.35 * e; p[`vira${l}`] -= 0.9 * e; p[`sob${l}`] += 0.8 * e; } p.pescoco -= 0.34 * e; p.cabZ += 0.2 * g.lado * e; p.corpoY += 0.03 * e; } },
  /** agitação: abre um pouco as asas, bate rápido e arruma de volta */
  bater_asas: { dur: 1.35, f(g, p, a) {
    const e = envelope(g.t, 0.95, 0.12, 0.25), arruma = Math.sin(Math.PI * trecho(g.t, 0.9, 1.35));
    for (const l of DOIS) { const s = l === 'E' ? 1 : -1, w = Math.sin(g.t * 34 + (s > 0 ? 0 : 0.5)); p[`asa${l}`] = Math.max(p[`asa${l}`], 0.72 * e * g.k); p[`bate${l}`] += (0.3 + 0.42 * w) * e * g.k; p[`cot${l}`] -= 0.4 * Math.max(0, -w) * e; p[`dobra${l}`] -= 0.35 * Math.cos(g.t * 34) * e; p[`solta${l}`] += 0.35 * arruma * Math.sin(g.t * 26 + (s > 0 ? 0 : 3)); }
    p.corpoY += 0.05 * e + 0.02 * Math.sin(g.t * 34) * e; p.pescoco += 0.16 * e; p.arrepio += 0.25 * e; p.colar += 0.3 * e; p.rola += 0.06 * arruma * Math.sin(g.t * 26);
    if (g.em(0.06) || g.em(0.25) || g.em(0.44) || g.em(0.62)) a.evento('asa', { forca: 0.5 });
  } },
  /** se sacode inteiro, como quem sai da água */
  sacudir: { dur: 1.15, f(g, p, a) { const e = envelope(g.t, g.dur, 0.16, 0.4), s = Math.sin(g.t * 42); p.torce += 0.17 * s * e; p.cabY -= 0.34 * Math.sin(g.t * 42 - 0.9) * e; p.cabZ += 0.16 * Math.cos(g.t * 42) * e; p.arrepio += 0.95 * e; p.colar += 0.5 * e; p.soltaE += (0.4 + 0.3 * s) * e; p.soltaD += (0.4 - 0.3 * s) * e; p.caudaY += 0.4 * Math.sin(g.t * 42 - 1.4) * e; p.supE *= 1 - 0.85 * e; p.supD *= 1 - 0.85 * e; p.achata += 0.04 * e; if (g.em(0.12)) a.evento('sacudiu'); } },
  tremer: { dur: 1.6, f(g, p, a) { const e = envelope(g.t, g.dur, 0.08, 0.3) * g.k; p.corpoX += Math.sin(g.t * 71) * 0.014 * e; p.torce += Math.sin(g.t * 63) * 0.028 * e; p.cabZ += Math.sin(g.t * 58) * 0.035 * e; p.arrepio += (0.55 + 0.05 * Math.sin(g.t * 66)) * e; p.bico = Math.max(p.bico, (0.1 + 0.1 * Math.sin(g.t * 78)) * e); p.agarra = Math.max(p.agarra, 0.5 * e); a.inquietude = 1 - 0.8 * e; if (g.u >= 1) a.inquietude = 1; } },
  encolher: { dur: 1.5, f(g, p) { const e = envelope(g.t, g.dur, 0.12, 0.35); p.pescoco -= 0.6 * e; p.corpoY -= 0.16 * e; p.achata -= 0.08 * e; p.colar += 0.7 * e; p.arrepio += 0.35 * e; p.cabX += 0.1 * e; } },
  /** pulinho no lugar ou para o lado (op.dx) */
  pular: { dur: 0.86, f(g, p, a) {
    const alt = g.op.altura ?? 0.42, pre = suave(0, 0.15, g.t) * (1 - suave(0.16, 0.24, g.t)), u = trecho(g.t, 0.2, 0.56), y = 4 * u * (1 - u), cai = g.t - 0.56;
    if (g.em(0.2)) { g.d.x0 = a.x; a.evento('pulo'); for (const k of DOIS) a.pes[k].novo = false; }
    if (u > 0 && u < 1) { const nx = (g.d.x0 ?? a.x) + (g.op.dx || 0) * u; a.pes.E.x += nx - a.x; a.pes.D.x += nx - a.x; a.x = nx; }
    const amassa = cai > 0 ? Math.exp(-9 * cai) * Math.cos(cai * 15) : 0;
    p.y += alt * y; p.corpoY -= 0.2 * pre + 0.17 * amassa; p.achata += -0.13 * pre + 0.13 * Math.sin(Math.PI * clamp(u * 1.15, 0, 1)) - 0.11 * amassa; p.inclina += 0.16 * pre + 0.1 * amassa;
    for (const k of DOIS) { p[`pe${k}y`] += -0.02 * y; p[`pe${k}g`] += 0.8 * y; p[`asa${k}`] = Math.max(p[`asa${k}`], 0.5 * Math.sin(Math.PI * clamp((g.t - 0.12) / 0.62, 0, 1))); p[`bate${k}`] += 0.7 * y - 0.2; }
    p.pescoco += 0.2 * y - 0.18 * pre; if (g.em(0.56)) a.evento('passo', { forca: 0.6, px: a.x });
  } },
  /** o susto: encolhe, explode para cima com as penas em pé, cai tremendo */
  susto: { dur: 1.25, f(g, p, a) {
    const alt = (g.op.altura ?? 0.55) * g.k, pre = suave(0, 0.06, g.t) * (1 - suave(0.08, 0.13, g.t)), u = trecho(g.t, 0.1, 0.5), y = 4 * u * (1 - u), cai = g.t - 0.5, amassa = cai > 0 ? Math.exp(-8 * cai) * Math.cos(cai * 14) : 0;
    const abre = suave(0.08, 0.17, g.t) * (1 - suave(0.62, 1.05, g.t)), b = Math.sin(g.t * 44);
    if (g.em(0.09)) { a.expressao(g.op.expressao || 'desespero', { dur: g.op.volta ? 1.2 : 0 }); a.evento('susto', { forca: g.k }); a.evento('penas', { n: Math.round(4 * g.k), forca: 1.1 }); }
    p.y += alt * y; p.corpoY -= 0.16 * pre + 0.16 * amassa; p.achata += -0.14 * pre + 0.2 * Math.sin(Math.PI * clamp(u * 1.2, 0, 1)) - 0.1 * amassa;
    for (const [k, s] of [['E', 1], ['D', -1]]) { p[`asa${k}`] = Math.max(p[`asa${k}`], 0.95 * abre); p[`bate${k}`] += (0.85 + 0.22 * b * s) * abre; p[`leque${k}`] += 0.4 * abre; p[`vira${k}`] -= 0.8 * abre; p[`pe${k}y`] += 0.05 * y; p[`pe${k}x`] += s * 0.16 * y; p[`pe${k}g`] += 0.7 * y; }
    p.pescoco += 0.5 * abre - 0.4 * pre; p.arrepio += 1.1 * abre; p.colar += abre; p.bico = Math.max(p.bico, abre); p.cabX -= 0.2 * abre; p.agarra *= 1 - y;
    if (g.em(0.5)) a.evento('passo', { forca: 0.8, px: a.x });
  } },

  /** se debruça para o lado (de trás da beirada da tela); lado +1 = para a direita */
  debrucar: { dur: 3, f(g, p) { const e = linha(g.t, [[0, 0], [0.3, 1.12], [0.48, 1], [g.dur - 0.35, 1], [g.dur, 0]]), v = Math.sin(g.t * 2.3) * 0.04 * e; p.rola -= (0.62 + v) * g.lado * e * g.k; p.corpoX += 0.34 * g.lado * e * g.k; p.corpoY -= 0.07 * e; p.pescoco += 0.42 * e; p.pescocoZ -= 0.16 * g.lado * e; p.cabZ += (0.46 + v) * g.lado * e; const k = g.lado > 0 ? 'D' : 'E'; p[`asa${k}`] = Math.max(p[`asa${k}`], 0.4 * e); p[`bate${k}`] += 0.35 * e; p[`pe${k}y`] += 0.16 * e; p[`pe${k}g`] += 0.6 * e; } },
  /** confere a hora num relógio que não existe */
  relogio: { dur: 2.2, f(g, p) { const k = L(g), e = linha(g.t, [[0, 0], [0.34, 1.05], [0.46, 1], [1.75, 1], [2.1, 0]]), t = Math.max(0, Math.sin(g.t * 15)) * suave(0.7, 0.8, g.t) * (1 - suave(1.4, 1.5, g.t)); p[`asa${k}`] = Math.max(p[`asa${k}`], 0.92 * e); p[`bate${k}`] += 0.06 * e; p[`cot${k}`] += 0.1 * e; p[`varre${k}`] += 0.5 * e; p[`abraca${k}`] += 1.05 * e; p[`vira${k}`] -= 1.2 * e; p.cabY += 0.5 * g.lado * e; p.cabX += 0.34 * e + 0.05 * t; p.olhoY -= 0.55 * e; p.olhoX += 0.25 * g.lado * e; p.pescoco -= 0.05 * e; p.sobE += 0.5 * e; p.sobD -= 0.2 * e; const b = k === 'E' ? 'D' : 'E'; p[`pe${b}g`] -= 0.42 * t; p[`pe${b}y`] += 0.05 * t; } },
  /** tosse três vezes e solta fumaça */
  tossir: { dur: 1.9, f(g, p, a) { for (const [i, t0] of [[0, 0.12], [1, 0.55], [2, 0.92]]) { const x = g.t - t0, m = x > 0 ? Math.exp(-9 * x) * (1.1 - 0.15 * i) : 0; p.inclina += 0.42 * m; p.cabX += 0.35 * m; p.pescoco -= 0.22 * m; p.bico = Math.max(p.bico, 0.95 * m); p.supE *= 1 - 0.85 * m; p.supD *= 1 - 0.85 * m; p.arrepio += 0.35 * m; p.corpoY -= 0.07 * m; p.soltaE += 0.4 * m; p.soltaD += 0.4 * m; if (g.em(t0 + 0.03)) a.evento('tosse', { forca: 1 - 0.2 * i }); } const e = envelope(g.t, g.dur, 0.1, 0.4); p.inclina += 0.1 * e; p.colar += 0.2 * e; } },
  /** anda mancando, com uma asa arrastando (some sozinho quando ele para) */
  mancar: { dur: 60, f(g, p, a) { const w = Math.max(a.peso.andar.v, 0), ap = Math.cos(TAU * (a.fase - 0.31)), k = L(g), s = g.lado; const cai = Math.max(0, ap * s) * w; p.corpoY -= 0.13 * cai; p.rola -= 0.12 * cai * s; p.inclina += 0.1 * w + 0.08 * cai; p.pescoco -= 0.18 * w; p.cabX += 0.1 * w + 0.12 * cai; p[`solta${k}`] += 0.85; p[`asa${k}`] = Math.max(p[`asa${k}`], 0.16); p[`cot${k}`] -= 0.5; p[`varre${k}`] -= 0.25; } },
  /** abaixa e bica alguma coisa no chão (aos 0,62 s) */
  catar: { dur: 1.7, f(g, p, a) { const e = linha(g.t, [[0, 0], [0.12, -0.12], [0.5, 0.86], [0.62, 1], [0.72, 0.84], [1.0, 0.88], [1.5, 0]]); p.inclina += 0.78 * e; p.corpoY -= 0.24 * e; p.corpoZ -= 0.1 * e; p.pescoco += 0.5 * e; p.pescocoX += 0.85 * e; p.cabX += 0.35 * e; p.caudaX -= 0.5 * e; p.caudaAbre += 0.2 * e; p.bico = Math.max(p.bico, 0.55 * envelope(g.t, 0.68, 0.3, 0.1)); p.olhoY -= 0.35 * e; for (const k of DOIS) p[`solta${k}`] += 0.4 * Math.max(0, e); if (g.em(0.62)) a.evento('bicada'); } },
  /** espia o que tem embaixo dos pés */
  olhar_embaixo: { dur: 1.9, f(g, p) { const e = envelope(g.t, g.dur, 0.3, 0.35), d = g.lado * (1 - 1.7 * suave(0.9, 1.15, g.t)); p.inclina += 0.3 * e * g.k; p.pescoco += 0.42 * e; p.pescocoX += 0.42 * e * g.k; p.cabX += 0.02 * e; p.cabY += 0.62 * d * e; p.cabZ -= 0.2 * d * e; p.torce += 0.12 * d * e; p.olhoY -= 0.95 * e; p.olhoX += 0.25 * d * e; p.sobE += 0.3 * e; p.sobD += 0.3 * e; p.caudaX -= 0.3 * e; } },

  /* ---------- asas que falam ---------- */
  /** abre uma asa como quem diz "olha aí" */
  mostrar: { dur: 1.7, f(g, p) { const k = L(g), e = linha(g.t, [[0, 0], [0.26, 1.1], [0.42, 1], [1.2, 0.96], [1.6, 0]]); p[`asa${k}`] = Math.max(p[`asa${k}`], 0.78 * e); p[`bate${k}`] += 0.28 * e + 0.05 * Math.sin(g.t * 9) * e; p[`vira${k}`] -= 1.15 * e; p[`cot${k}`] += 0.28 * e; p[`varre${k}`] -= 0.2 * e; p.rola -= 0.09 * g.lado * e; p.torce += 0.14 * g.lado * e; p.cabZ += 0.12 * g.lado * e; } },
  /** aponta para um lado com a ponta da asa */
  apontar: { dur: 1.8, f(g, p) { const k = L(g), e = linha(g.t, [[0, 0], [0.12, -0.18], [0.32, 1.12], [0.46, 1], [1.35, 1], [1.7, 0]]), v = Math.sin(g.t * 13) * 0.07 * suave(0.5, 0.6, g.t) * (1 - suave(1.1, 1.3, g.t)); p[`asa${k}`] = Math.max(p[`asa${k}`], clamp(1.0 * e, 0, 1)); p[`bate${k}`] += (g.op.altura ?? 0.12) * e + v; p[`leque${k}`] -= 0.75 * e; p[`varre${k}`] += 0.12 * e; p[`vira${k}`] -= 1.2 * e; p.rola -= 0.12 * g.lado * e; p.inclina += 0.06 * e; p.pescoco += 0.1 * e; } },
  /** reclamação completa: sacode uma asa, depois a outra, com a cabeça no ritmo */
  reclamar: { dur: 2.4, f(g, p) {
    const e = envelope(g.t, g.dur, 0.2, 0.4), k1 = L(g), k2 = k1 === 'E' ? 'D' : 'E', r = Math.sin(g.t * 11), a1 = envelope(g.t, 1.35, 0.18, 0.3), a2 = g.t > 1.05 ? envelope(g.t - 1.05, 1.3, 0.18, 0.35) : 0;
    p[`asa${k1}`] = Math.max(p[`asa${k1}`], 0.62 * a1); p[`bate${k1}`] += (0.3 + 0.22 * r) * a1; p[`vira${k1}`] -= 1.0 * a1; p[`cot${k1}`] += 0.4 * a1;
    p[`asa${k2}`] = Math.max(p[`asa${k2}`], 0.62 * a2); p[`bate${k2}`] += (0.3 + 0.22 * r) * a2; p[`vira${k2}`] -= 1.0 * a2; p[`cot${k2}`] += 0.4 * a2;
    p.corpoY += 0.025 * r * e; p.inclina += 0.08 * e; p.cabX += 0.08 * Math.sin(g.t * 11 - 0.7) * e; p.cabZ += 0.12 * Math.sin(g.t * 5.5) * e; p.rola += 0.06 * g.lado * (a2 - a1);
  } },
  /** cobre o rosto com a asa: vergonha */
  vergonha: { dur: 2.4, f(g, p) { const k = L(g), e = linha(g.t, [[0, 0], [0.42, 1.04], [0.55, 1], [1.85, 1], [2.3, 0]]); p[`asa${k}`] = Math.max(p[`asa${k}`], 0.98 * e); p[`bate${k}`] += 0.42 * e; p[`cot${k}`] += 0.16 * e; p[`varre${k}`] += 0.75 * e; p[`abraca${k}`] += 1.25 * e; p[`vira${k}`] -= 1.35 * e; p[`leque${k}`] += 0.3 * e; p.cabY += (0.12 * g.lado + 0.09 * Math.sin(g.t * 7)) * e; p.cabX += 0.2 * e; p.pescoco -= 0.12 * e; p.supE *= 1 - 0.8 * e; p.supD *= 1 - 0.8 * e; p.inclina += 0.08 * e; } },
  /** asas na cintura: cobrança */
  cintura: { dur: 2.6, f(g, p) { const e = linha(g.t, [[0, 0], [0.3, 1.08], [0.42, 1], [2.15, 1], [2.5, 0]]), bate = Math.max(0, Math.sin(g.t * 13)) * suave(0.5, 0.6, g.t) * (1 - suave(2.0, 2.2, g.t)); for (const k of DOIS) { p[`asa${k}`] = Math.max(p[`asa${k}`], 0.9 * e); p[`bate${k}`] -= 0.56 * e; p[`cot${k}`] -= 1.0 * e; p[`vira${k}`] -= 0.62 * e; p[`leque${k}`] -= 0.8 * e; p[`varre${k}`] -= 0.05 * e; } p.pescoco += 0.18 * e; p.inclina -= 0.06 * e; p.cabZ += 0.12 * g.lado * e; const b = L(g); p[`pe${b}g`] -= 0.42 * bate * e; p[`pe${b}y`] += 0.05 * bate * e; } },
  /** arruma a plumagem com o bico */
  arrumar: { dur: 2.7, f(g, p, a) {
    const e = linha(g.t, [[0, 0], [0.45, 1], [2.1, 1], [2.55, 0]]), n = Math.sin(g.t * 24) * suave(0.45, 0.6, g.t) * (1 - suave(1.9, 2.05, g.t));
    p.pescocoY += 0.85 * g.lado * e; p.cabY += 0.85 * g.lado * e; p.pescoco -= 0.18 * e; p.pescocoX += 0.55 * e; p.cabX += (0.55 + 0.06 * n) * e; p.cabZ += 0.3 * g.lado * e; p[`solta${L(g)}`] += 0.55 * e; p.bico = Math.max(p.bico, (0.18 + 0.16 * n) * e); p.supE *= 1 - 0.6 * e; p.supD *= 1 - 0.6 * e; p.torce += 0.16 * g.lado * e;
    a.olharPeso.v = Math.min(a.olharPeso.v, 1 - e); if (g.em(1.95) && g.op.solta) a.evento('penas', { n: 1, forca: 0.2, lado: g.lado });
  } },
  espirrar: { dur: 1.5, f(g, p, a) {
    const pre = suave(0, 0.62, g.t) * (1 - suave(0.7, 0.76, g.t)), x = g.t - 0.74, m = x > 0 ? Math.exp(-6 * x) * Math.cos(x * 9) : 0;
    p.cabX += -0.45 * pre + 0.62 * m; p.pescoco += 0.32 * pre - 0.3 * m; p.bico = Math.max(p.bico, 0.45 * pre + 0.8 * Math.max(0, m)); p.supE *= 1 - Math.max(pre, m > 0 ? 1 : 0); p.supD *= 1 - Math.max(pre, m > 0 ? 1 : 0); p.achata += 0.06 * pre - 0.12 * m; p.arrepio += 0.35 * pre + 0.9 * Math.max(0, m); p.inclina += -0.12 * pre + 0.4 * m; p.corpoY -= 0.06 * m;
    if (g.em(0.74)) { a.evento('espirro'); a.evento('penas', { n: g.op.penas ?? 3, forca: 1.4 }); }
  } },
  /** tropeça correndo: cata cavaco, cai de peito e desliza */
  tropecar: { dur: 2.35, f(g, p, a, dt) {
    const t = g.t, s = Math.sign(a.direcao.v) || 1;
    if (g.em(0)) { g.d.v = a.vx || 5 * s; a._cancelarOrdem(); a.evento('tropeco'); a.expressao('surpresa'); }
    const cai = suave(0, 0.42, t), levanta = suave(1.35, 1.95, t), k = cai * (1 - levanta), gira = Math.sin(t * 30) * (1 - suave(0.35, 0.6, t));
    const v = g.d.v * (t < 0.42 ? 1 : Math.exp(-5.2 * (t - 0.42))); if (t < 1.5) { a.x += v * dt; a.vx = 0; for (const q of DOIS) { a.pes[q].x += v * dt; a.pes[q].noAr = false; } }
    p.tomba += 1.3 * k; p.y += 0.22 * Math.sin(Math.PI * trecho(t, 0.02, 0.4)) - 0.27 * k;
    p.pescoco += 0.3 * k; p.pescocoX -= 0.85 * k; p.cabX -= 0.42 * k; p.soltos = Math.max(p.soltos, k);
    for (const [q, l] of [['E', 1], ['D', -1]]) { p[`asa${q}`] = Math.max(p[`asa${q}`], 0.9 * suave(0, 0.12, t) * (1 - suave(1.5, 2.0, t))); p[`bate${q}`] += (0.4 * k + 0.75 * gira * l) * (1 - levanta); p[`vira${q}`] -= 0.3 * k; p[`leque${q}`] += 0.3 * k; }
    if (g.em(0.42)) { a.evento('caiu', { forca: 1 }); a.evento('penas', { n: 7, forca: 1.5 }); a.expressao('cansaco'); }
    if (t > 0.42 && t < 1.0 && Math.floor(t * 20) !== g.d.p) { g.d.p = Math.floor(t * 20); a.evento('poeira', { forca: 0.4 * Math.exp(-4 * (t - 0.42)) }); }
    if (g.em(1.95)) { a.pes.E.novo = a.pes.D.novo = true; }
  } },
  /** uma pena se solta e ele acompanha a queda com os olhos */
  perder_pena: { dur: 2.6, f(g, p, a) {
    if (g.em(0.1) && g.op.solta !== false) a.evento('penas', { n: 1, forca: 0.25, lado: g.lado, lenta: true });
    const v = envelope(g.t, g.dur, 0.35, 0.3), desce = trecho(g.t, 0.3, 1.9);
    p.cabY += 0.55 * g.lado * v; p.cabX += mix(-0.1, 0.5, desce) * v; p.olhoX += 0.4 * g.lado * v; p.olhoY += mix(0.3, -0.6, desce) * v; p.cabZ += 0.12 * g.lado * Math.sin(g.t * 3) * v; p.sobIE -= 0.6 * v; p.sobID -= 0.6 * v; p.sobE += 0.4 * v; p.sobD += 0.4 * v;
  } },
};
