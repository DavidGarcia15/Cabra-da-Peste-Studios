/* =====================================================================
   O URUBU — Cenas
   ---------------------------------------------------------------------
   Cada cena é uma função que manda nos personagens, em ordem, como quem
   dirige atores: "anda até aqui", "olha para lá", "leva um susto". Não
   há animação gravada: os movimentos saem do animador
   (ferramentas/mascote/fonte/urubu), e o que muda é o roteiro.

   A cena recebe `c` (tudo o que há nele está em ./roteiro.js). As
   posições são em unidades; ele em pé mede 2,4. c.X(3) é "três unidades
   para dentro da tela, a contar do lado por onde ele entrou".

   Uma cena só aparece no site se for citada em data/urubu.json, em
   "aparicoes" ou em "episodios". Além de `f`, ela pode ter:
     figura      as poses usadas na versão em figuras (sem 3D ou com
                 "reduzir movimento"); sem isto, só existe em 3D
     quieta(q)   o roteiro da versão em figuras, se trocar de pose não
                 bastar para contar a história (./figuras.js)
     convidados  quem mais entra em cena: ['mula']
     noMeio      só acontece com ele já em cena, no lugar do que fazia

   Para testar: abra a página com ?urubu=nome_da_cena
   Passo a passo para criar cenas: ferramentas/mascote/URUBU.md
   ===================================================================== */
import { tempoDeLeitura } from './roteiro.js';

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const um = (lista) => lista[Math.floor(Math.random() * lista.length)];
/** espera até a condição valer (ou o tempo acabar) */
const ate = async (c, cond, max = 6) => { for (let t = 0; t < max && !cond(); t += 1 / 60) await c.esperar(1 / 60); };
/** quanto ele já andou desde a entrada */
const andou = (c) => (c.u.x - c.X(0)) * c.lado;
const FRENTE = 0.92;                                                     // virado de lado, mas com o rosto aparecendo

/* ---------- chegadas ---------- */
const entra = {
  async andando(c, { vel = 2.1, para = c.posto } = {}) { const { u, X, lado } = c; u.por({ x: X(-1.3), gira: lado * FRENTE }); u.olhar('frente'); await u.andarAte(X(para), { vel }); },
  async correndo(c, { vel = 5.4, para = c.posto, panico = 0.2 } = {}) { const { u, X, lado } = c; u.por({ x: X(-1.5), gira: lado * 1.08 }); u.olhar('frente'); await u.andarAte(X(para), { vel, correndo: true, panico }); },
  /** vem voando do lado de fora e pousa no posto */
  async voando(c, { alto = 2.3, vel = 4.8, agarrar = c.lugar.el ? 1 : 0 } = {}) { const { u, X, lado } = c; u.por({ x: X(-1.7), y: alto, gira: lado * 1.05, noAr: true }); u.olhar('frente'); await u.voarAte(X(c.posto), 0, { vel, arco: 0.45, agarrar }); if (c.lugar.el) c.balancar(); },
  /** surge de trás da beirada; `para` diz quanto dele fica escondido */
  async subindo(c, { para = -1.15, dur = 0.5 } = {}) { const { u, X } = c; u.por({ x: X(c.posto), y: -2.9, gira: 0 }); u.olhar('visitante'); await u.mudarAltura(para, { dur }); },
};
/* ---------- saídas ---------- */
const sai = {
  async andando(c, { vel = 2.3 } = {}) { const { u, X } = c; u.olhar('frente'); await u.andarAte(X(-1.6), { vel, frear: false }); },
  async correndo(c, { vel = 6, panico = 0.8, patina = 0.25 } = {}) { const { u, X } = c; u.olhar('frente'); await u.correrAte(X(-1.9), { vel, panico, patina, frear: false }); },
  async voando(c) {
    const { u, X, lado } = c; u.olhar('frente');
    if (c.lugar.el) { await u.voarAte(X(-2.1), 1.9, { pousar: false, vel: 5.4, arco: 0.8 }); return; }    // de cima de um cartão, sai do lugar mesmo
    await u.fugir(-lado, X(-2.1), { vel: 6, sobe: 1.7 });
  },
  async descendo(c, { dur = 0.34 } = {}) { await c.u.mudarAltura(-2.95, { dur, passa: false }); },
};
/** olha para o visitante como ave: os olhos chegam antes do corpo */
async function repara(c, { espera = 0.4 } = {}) { c.u.olhar('visitante'); await c.esperar(espera); await c.u.virar('visitante', { espera: 0.3 }); }

export const CENAS = {
  /* ============ rápidas, com fala ============ */
  /** vem andando, repara no visitante, reclama e vai embora resmungando */
  caminha_reclama: { figura: ['neutra'], async f(c) {
    const { u } = c; await entra.andando(c); await repara(c);
    await c.falar(c.fala); c.calar();
    u.expressao('cansaco'); u.gesto(um(['suspirar', 'negar', 'dar_de_ombros'])); await c.esperar(1.25);
    u.virar(-c.lado * FRENTE); u.expressao('irritacao'); u.resmungar(2.4); await c.esperar(0.25); await sai.andando(c);
  } },
  /** chega voando esbaforido só para interromper */
  interrompe: { figura: ['surpresa'], async f(c) {
    const { u } = c; await entra.voando(c, { vel: 6.4 }); u.virar('visitante'); u.olhar('visitante'); u.gesto('bater_asas');
    await c.falar(c.fala, { ritmo: 0.026, ler: c.fala.resto ? 0.35 : undefined });
    if (c.fala.resto) { u.expressao('desconfianca'); u.gesto('olhar_lado'); await c.esperar(1.15); await c.falar({ texto: c.fala.resto, exp: 'deboche', gesto: 'dar_de_ombros' }); }
    c.calar(); await c.esperar(0.15); await sai.voando(c);
  } },
  /** entra correndo, tropeça, levanta e finge que nada aconteceu */
  tropeca: { figura: ['surpresa', 'cansaco'], async f(c) {
    const { u, X, lado } = c, vel = c.curto ? 4.6 : 6; u.por({ x: X(-1.6), gira: lado * 1.08 }); u.olhar('frente'); u.expressao('deboche');
    u.correrAte(X(c.posto + 6), { vel, panico: 0.35, frear: false }); await ate(c, () => andou(c) > c.posto - vel * 0.56);
    await u.gesto('tropecar'); u.expressao('arrependimento'); await u.virar('visitante', { espera: 0.35 });
    u.olhar('frente'); u.gesto('conferir'); await c.esperar(1.8); u.olhar('visitante'); u.gesto('sacudir'); await c.esperar(1.0);
    await c.falar(c.fala); c.calar(); u.expressao('desconfianca');
    u.virar(-lado * FRENTE); await c.esperar(0.3); c.junto(async () => { await c.esperar(0.9); if (u.ordem) u.ordem.vel = 4.4; }); await sai.andando(c, { vel: 1.7 });
  } },
  /** o visitante está parado há tempo demais */
  demora: { figura: ['desconfianca'], async f(c) {
    const { u } = c; await entra.andando(c, { vel: 1.8 }); u.expressao('desconfianca'); await repara(c);
    await u.gesto('relogio'); u.expressao('irritacao'); u.gesto('cintura'); await c.esperar(0.7);
    await c.falar(c.fala, { gesto: false }); c.calar(); u.expressao('cansaco'); await u.gesto('bocejar');
    u.virar(-c.lado * FRENTE); u.resmungar(1.8); await sai.andando(c, { vel: 1.9 });
  } },
  /** vem tirar satisfação sobre o salário */
  cobra_salario: { figura: ['irritacao'], async f(c) {
    const { u } = c; await entra.correndo(c, { vel: 4.4 }); await repara(c, { espera: 0.2 }); u.expressao('irritacao'); u.gesto('cintura', { dur: 3.4 }); await c.esperar(0.55);
    await c.falar(c.fala, { gesto: false }); c.calar(); u.expressao('indignacao'); await u.gesto('reclamar', { forca: 0.8 });
    u.expressao('cansaco'); await u.gesto('suspirar'); u.virar(-c.lado * FRENTE); await sai.andando(c);
  } },

  /* ============ em cima e atrás das coisas do site ============ */
  /** pousa num cartão, se ajeita e comenta o que está vendo */
  empoleirado: { figura: ['neutra', 'desconfianca'], async f(c) {
    const { u } = c; await entra.voando(c); u.virar('visitante'); u.olhar('visitante'); u.gesto(um(['sacudir', 'arrumar'])); await c.esperar(1.2);
    if (Math.random() < 0.6) { u.pararGestos(); u.expressao('desconfianca'); await u.gesto('olhar_embaixo'); }
    await c.falar(c.fala); c.calar(); u.expressao('deboche'); await u.gesto('olhar_lado', { lado: -c.lado }); await sai.voando(c);
  } },
  /** sobe de trás de um cartão (ou do menu, de cabeça para baixo): primeiro o topete, depois a conversa */
  espia: { figura: ['desconfianca'], async f(c) {
    const { u } = c; await entra.subindo(c, { para: -1.62, dur: 0.75 }); u.expressao('desconfianca'); await c.esperar(0.7); u.piscar(true); await c.esperar(0.55);
    await u.mudarAltura(-1.02, { dur: 0.36 }); if (c.fala) { u.expressao('deboche'); await c.falar(c.fala, { gesto: false }); c.calar(); } else { await u.gesto('conferir'); await u.gesto('encarar'); }
    u.expressao('surpresa'); await c.esperar(0.4); await sai.descendo(c, { dur: 0.2 });
  } },
  /** pousa, encara e vai embora sem dar uma palavra */
  pousa_observa_voa: { figura: ['desconfianca', 'cansaco'], async f(c) {
    const { u } = c; await entra.voando(c); u.virar('visitante'); u.olhar('visitante'); u.expressao('desconfianca'); await c.esperar(0.8);
    u.gesto('encarar', { dur: 2.5 }); await c.esperar(2.3); u.piscar(); await u.gesto('olhar_lado', { lado: c.lado }); u.expressao('cansaco'); await u.gesto('suspirar'); await sai.voando(c);
  } },
  /** implica com o cartão em que pousou; o cartão responde */
  assusta_elemento: { async f(c) {
    const { u } = c; await entra.voando(c); u.virar('visitante'); u.olhar('visitante'); await u.gesto('arrumar', { solta: true });
    c.balancar(1.6); u.expressao('surpresa'); await c.esperar(0.45); u.expressao('desconfianca'); await u.gesto('olhar_embaixo');
    u.gesto('catar'); await c.esperar(0.62); c.balancar(0.8); await c.esperar(1.2);                    // bica para ver se está vivo
    u.olhar('visitante'); await c.esperar(0.5); c.balancar(3); u.gesto('susto', { altura: 0.7 }); await c.esperar(0.62); await sai.voando(c);
  } },

  /* ============ sem uma palavra ============ */
  /** só os olhos na beirada da janela; confere, reprova e afunda */
  reprova: { figura: ['desconfianca', 'deboche'], async f(c) {
    const { u } = c; await entra.subindo(c, { para: -1.45, dur: 0.7 }); u.expressao('desconfianca'); await c.esperar(0.9); await u.gesto('conferir');
    await u.mudarAltura(-0.75, { dur: 0.45 }); u.gesto('encarar', { dur: 2.2 }); await c.esperar(1.9); u.expressao('deboche'); await u.gesto('negar', { dur: 1.6 });
    if (c.fala) { await c.falar(c.fala, { gesto: false }); c.calar(); }
    await u.mudarAltura(-1.45, { dur: 0.9, passa: false }); await c.esperar(0.55); u.piscar(); await c.esperar(0.45); await sai.descendo(c, { dur: 0.6 });
  } },
  /** se debruça de repente num canto da tela */
  canto: { figura: ['desconfianca'], async f(c) {
    const { u, X, lado } = c; u.por({ x: X(-1.7), gira: lado * 0.4 }); u.olhar('visitante'); u.expressao('desconfianca');
    u.gesto('debrucar', { lado, dur: 60 }); await u.andarAte(X(0.1), { vel: 4.2, acel: 14 }); u.virar(lado * 0.12); await c.esperar(0.75);
    if (c.fala) { await c.falar(c.fala, { gesto: false }); c.calar(); } else { u.piscar(true); await c.esperar(1.3); u.expressao('deboche'); await c.esperar(0.9); }
    await c.esperar(0.2); await u.andarAte(X(-2.6), { vel: 5, acel: 16, frear: false });
  } },
  /** atravessa o céu do site; sem penas, voar dá trabalho */
  passa_voando: { async f(c) {
    const { u, X, W, lado } = c, alto = 1.1 + Math.random() * 0.5; u.por({ x: X(-1.9), y: alto, gira: lado * 1.05, noAr: true }); u.olhar('frente');
    if (c.plumagem === 'inteiro') {
      u.expressao('deboche'); const voo = u.voarAte(X(W + 2.2), alto + 0.35, { pousar: false, vel: 4.3, arco: 0.4 });
      await ate(c, () => andou(c) > W * 0.38); u.olhar('visitante'); await c.esperar(0.95); c.palco.soltarPenas(1, { enfeite: true, lenta: true }); u.olhar('frente'); await voo; return;
    }
    u.expressao('desespero'); const n = c.curto ? 3 : 5;
    for (let k = 1; k <= n; k++) { const cai = k % 2 === 1 && k < n; await u.voarAte(X(((W + 2.2) * k) / n), alto + (cai ? -0.75 : 0.55), { pousar: false, vel: 3.3, arco: cai ? -0.2 : 0.25 }); if (k === 2) u.olhar('visitante'); if (k === 3) { u.olhar('frente'); c.palco.soltarPenas(1, { enfeite: true, lenta: true }); } }
  } },
  /** atravessa a tela correndo de alguma coisa e não explica */
  foge_calado: { async f(c) {
    const { u, X, W, lado } = c; u.por({ x: X(-1.7), gira: lado * 1.08 }); u.olhar('frente'); u.expressao('desespero');
    const corre = u.correrAte(X(W + 2.2), { vel: c.curto ? 5.4 : 7.2, frear: false }); await ate(c, () => andou(c) > W * 0.3); c.palco.soltarPenas(2, { enfeite: true });
    u.olhar({ x: X(-4), y: 1.8, z: 1.2 }); await c.esperar(0.55); u.olhar('visitante'); await c.esperar(0.3); u.olhar('frente'); await corre;
  } },
  /** ouve alguma coisa que o visitante não vê */
  barulho: { figura: ['neutra', 'surpresa', 'medo'], async f(c) {
    const { u } = c; await entra.andando(c, { vel: 1.8 }); await repara(c); u.gesto('arrumar', { solta: true, lado: c.lado }); await c.esperar(1.5);
    await c.barulho('tlim… tlim…', { dura: 0.35 }); u.pararGestos(); u.inquietude = 0; u.expressao('surpresa', { forca: 0.7 }); await c.esperar(0.7);
    u.olhar({ x: c.X(c.W + 6), y: 1.7, z: 1.5 }); await c.esperar(0.7); u.expressao('medo'); u.gesto('tremer', { dur: 2.2 }); await c.esperar(0.5); u.olhar('visitante'); await c.esperar(0.35); u.gesto('engolir'); await c.esperar(0.75);
    await c.barulho('tlim.', { dura: 0.15 }); u.inquietude = 1; u.gesto('susto'); await c.esperar(0.78); await sai.correndo(c, { panico: 1, vel: 6.6 });
  } },
  /** vigia a cabra de longe */
  observa_cabra: { figura: ['desconfianca'], async f(c) {
    const { u } = c; await entra.subindo(c, { para: -1.05, dur: 0.6 }); u.olhar(c.pontoDaCabra()); u.virar(clamp((c.pontoDaCabra().x - u.x) * 0.2, -0.5, 0.5)); u.expressao('desconfianca'); await c.esperar(1.3);
    await u.gesto('negar'); u.olhar('visitante'); u.virar('visitante'); await c.esperar(0.35); if (c.fala) { await c.falar(c.fala, { ritmo: 0.044, gesto: false }); c.calar(); }
    u.olhar(c.pontoDaCabra()); await c.esperar(0.4); u.expressao('surpresa'); await c.esperar(0.35); await sai.descendo(c, { dur: 0.22 });
  } },

  /* ============ depois da perseguição ============ */
  /** a volta: mancando, chamuscado e com a dignidade no chão */
  volta_depenado: { figura: ['cansaco'], async f(c) {
    const { u, X, lado } = c; let fuma = true; c.junto(async () => { while (fuma) { c.palco.fumaca({ n: 1, forca: 0.42 }); await c.esperar(0.16); } });
    u.por({ x: X(-1.3), gira: lado * FRENTE }); u.olhar('frente'); u.expressao('cansaco'); u.gesto('mancar', { lado }); await u.andarAte(X(c.posto), { vel: 1.35 }); u.pararGestos();
    await repara(c, { espera: 0.5 }); fuma = false; await u.gesto('tossir'); u.expressao('arrependimento'); await c.esperar(0.4); u.gesto('perder_pena', { lado: -lado }); await c.esperar(2.2);
    await c.falar(c.fala); const mais = c.celular ? null : c.outra('depois_da_perseguicao'); if (mais) { await c.esperar(0.15); await c.falar(mais); }
    c.calar(); await c.esperar(0.3); await c.barulho('tlim… tlim…', { dura: 0.2 }); u.inquietude = 0; u.expressao('medo'); await c.esperar(0.55); u.olhar({ x: X(c.W + 6), y: 1.7, z: 1.5 }); await c.esperar(0.55);
    u.inquietude = 1; u.gesto('susto'); await c.esperar(0.75); await sai.correndo(c, { panico: 1, vel: 6.4 });
  } },
  /** acha uma pena no chão, põe de volta com todo o cuidado… e espirra */
  acha_pena: { figura: ['surpresa', 'cansaco'], async f(c) {
    const { u, X, lado, palco } = c; palco.penaNoChao(X(c.posto + 1.05), { lado }); u.expressao('cansaco'); await entra.andando(c, { vel: 2.2 });
    u.olhar({ x: X(c.posto + 1.05), y: 0.05, z: 0.6 }); u.expressao('surpresa'); await c.esperar(0.6); u.olhar('visitante'); await c.esperar(0.45); u.olhar('frente');
    await u.andarAte(X(c.posto + 0.35), { vel: 1.4 }); u.gesto('catar'); await c.esperar(0.64); palco.penaNoBico(true, { lado }); await c.esperar(0.8);
    await u.virar('visitante', { espera: 0.35 }); u.expressao('alivio'); u.gesto('arrumar', { lado }); await c.esperar(1.5); palco.penaNoBico(false); palco.devolverPena(); await c.esperar(0.75);
    u.expressao('deboche'); u.olhar('visitante'); u.gesto('mostrar', { lado }); await c.esperar(1.2); u.expressao('surpresa'); await c.esperar(0.3); u.gesto('espirrar', { penas: 0 }); await c.esperar(0.76); palco.cairPena(); await c.esperar(0.9);
    u.expressao('cansaco'); u.gesto('perder_pena', { lado, solta: false }); await c.esperar(1.0); await c.falar(c.fala, { gesto: false }); c.calar(); u.virar(-lado * FRENTE); await sai.andando(c, { vel: 2.4 });
  } },
  /** um espirro leva quase tudo o que restava */
  extremo: { async f(c) {
    const { u, X, lado, palco } = c; await entra.andando(c, { vel: 1.8 }); u.expressao('cansaco'); await repara(c); await c.esperar(0.4);
    u.gesto('espirrar', { penas: 0 }); await c.esperar(0.74); palco.depenar(0.1, { dur: 0.16, forca: 1.5, sopro: [0, 1.4] }); await c.esperar(0.9);
    u.inquietude = 0; u.expressao('neutra'); u.olhar('visitante'); await c.esperar(1.1); u.inquietude = 1; u.gesto('olhar_embaixo'); await c.esperar(1.7); u.expressao('desespero'); await c.esperar(0.45);
    u.gesto('vergonha', { dur: 60, lado }); u.expressao('arrependimento'); await c.esperar(0.5); await c.falar(c.fala, { gesto: false }); c.calar(); u.virar(-lado * 0.55); u.olhar('visitante'); await u.andarAte(X(-1.9), { vel: 2.6, frear: false });
  } },
  /** a Mula passa procurando por ele; ele espera ela sumir */
  mula_passa: { convidados: ['mula'], async f(c) {
    const { u, palco, W, X, lado } = c, m = await c.convidado('mula'), canto = X(W - 1.5); u.por({ x: canto, y: -2.9 });
    m.por({ x: X(-3.4), lado }); m.clarear(2.2); palco.mostrar('mula'); const vem = m.correrAte(X(W * 0.4), { vel: c.curto ? 2.4 : 3.2, frear: true }); await c.esperar(0.5); m.clarear(1); await vem;
    await m.gesto('bufar'); const procura = m.gesto('procurar'); u.olhar(m); u.expressao('medo'); await c.esperar(0.6); await u.mudarAltura(-1.4, { dur: 0.5 }); u.gesto('tremer', { dur: 2 }); await procura;
    await u.mudarAltura(-2.95, { dur: 0.16, passa: false }); m.gesto('raspar'); await c.esperar(1.1); await m.gesto('empinar'); await m.correrAte(X(W + 5), { vel: 9 }); palco.mostrar('mula', false); m.frear();
    await c.esperar(0.5); await u.mudarAltura(-1.2, { dur: 0.5 }); u.olhar({ x: X(W + 4), y: 1.6, z: 1 }); await c.esperar(0.7); u.olhar('visitante'); u.expressao('alivio'); await u.gesto('suspirar');
    await c.falar(c.fala, { gesto: false }); c.calar(); await sai.descendo(c, { dur: 0.4 });
  } },

  /* ============ com a cabra ============ */
  /** segue os passos escritos em "conversas", em data/urubu.json */
  conversa: { figura: ['desconfianca'], async f(c) {
    // c.fila: o que falta dizer. O diretor pode trocar no meio, se cutucarem a cabra e ela mudar de assunto.
    const { u, lado, conversa: v } = c, jeito = c.lugar.el ? 'voando' : v.chega || 'andando'; c.fila = [...v.passos]; if (!c.cabra) return;
    if (c.fila[0].interrompida) { const p = c.fila.shift(); c.cabra.falar(p.texto, p.exp, 9); await c.esperar(Math.max(0.4, Math.min(2.4, p.texto.length * 0.024) - 0.9)); }      // ela começa sozinha; ele chega cortando
    if (v.retoma && u.y > -1.4 && u.x > 0.5 && u.x < c.W - 0.5) { u.parar(); u.pararGestos(); u.resmungar(0); u.expressao('surpresa'); if (u.y) u.mudarAltura(0, { dur: 0.3 }); u.gesto('pulo'); await c.esperar(0.45); }     // já ia embora: para e volta
    else if (jeito === 'subindo') await entra.subindo(c, { para: -0.7, dur: 0.5 }); else await entra[jeito](c, jeito === 'correndo' ? { vel: 4.6 } : {});
    const cabraDe = Math.sign(c.pontoDaCabra().x - u.x) || 1; if (c.conversa.espera) await c.vez(c.conversa.ouviu); c.cabra.calar();
    while (c.fila.length) {
      if (!c.cabra.presente()) break;                                                                      // dispensaram a cabra: acabou a conversa
      c.cabra.segurar(30000); await c.vez(4);                                                               // continuaram falando com ela: ele espera
      const p = c.fila.shift(); if (!p) break;
      if (p.quem === 'cabra') { c.calar(); u.olhar(c.pontoDaCabra()); u.virar(cabraDe * 0.55, { espera: 0 }); if (p.reacao) c.junto(async () => { await c.esperar(0.6); u.expressao(p.reacao); }); await c.cabraDiz(p.texto, p.exp); if (p.pausa) await c.esperar(p.pausa); }
      else { const paraEla = p.para === 'cabra'; u.olhar(paraEla ? c.pontoDaCabra() : 'visitante'); u.virar(paraEla ? cabraDe * 0.6 : 0, { espera: 0 }); await c.esperar(0.3); await c.falar({ ...p, lado: cabraDe }); }
    }
    c.calar(); c.saindo = true;
    if (jeito === 'subindo') { u.expressao('irritacao'); await c.esperar(0.3); await sai.descendo(c); } else if (c.lugar.el || v.sai === 'voando') await sai.voando(c); else { u.expressao('irritacao'); u.virar(-lado * FRENTE); u.resmungar(2.4); await c.esperar(0.25); await sai.andando(c, { vel: 2.5 }); }
  } },

  /* ============ respostas ao visitante ============ */
  /* `noMeio`: só acontecem com ele já em cena, no lugar do que estava fazendo */
  /** clicaram nele */
  cutucado: { noMeio: true, async f(c) { const { u } = c; c.calar(); u.parar(); u.pararGestos(); u.gesto('susto', { altura: 0.45, volta: true }); await c.esperar(0.8); u.olhar('visitante'); await u.virar('visitante', { espera: 0.2 }); await c.falar(c.fala, { gesto: false }); c.calar(); await CENAS.vai_embora.f(c); } },
  /** mandaram ele sair: sai, mas fazendo questão de mostrar que não gostou */
  vai_embora: { noMeio: true, async f(c) {
    const { u } = c; c.calar(); c.palco.despedir(); u.parar(); u.pararGestos(); u.inquietude = 1; u.expressao('indignacao');
    if (c.lugar.tipo === 'espia' || c.lugar.tipo === 'teto' || u.y < -0.4) { await c.esperar(0.25); await sai.descendo(c, { dur: 0.3 }); return; }
    if (u.modo === 'ar') { u.olhar('frente'); await u.voarAte(u.x + c.lado * (c.W + 3), u.y + 0.6, { pousar: false, vel: 7 }); return; }
    await c.esperar(0.3); if (c.lugar.el) await sai.voando(c); else await sai.correndo(c, { panico: 0.3, patina: 0 });
  } },

  /* =================================================================
     A PERSEGUIÇÃO
     ================================================================= */
  perseguicao: {
    convidados: ['mula'], figura: ['deboche'],
    /** a mesma história, sem correria: ele duvida, a Mula aparece, ele some */
    async quieta(q) {
      const { fala, cabra, depois } = q;
      await q.falar({ ...fala, exp: 'deboche' }, tempoDeLeitura(fala.texto)); q.calar(); await q.mudar('surpresa');
      await q.convidado('mula', async () => {
        await q.esperar(0.9); await q.mudar('medo'); await q.falar({ texto: fala.resto, exp: 'medo' }, 1.6);
        q.calar(); q.marcar('aconteceu'); cabra?.expressao('surpresa', 5000); q.sumir(); await q.esperar(1);
      });
      await q.esperar(0.8); if (cabra && depois.cabra) { cabra.falar(depois.cabra, 'debochada', 4); await q.esperar(4); }
    },
    async f(c) {
      const { palco, u, W, lado: d } = c, m = await c.convidado('mula'), X = (x) => (d > 0 ? x : W - x);
      const posto = clamp(W * 0.3, 2.6, 5.4), curto = W < 11, fala = c.fala;

      /* chega andando e fala como se nada fosse */
      u.por({ x: X(-1.3), gira: d * 0.92 }); u.olhar('frente'); u.expressao('deboche');
      await u.andarAte(X(posto), { vel: 2.6 });
      u.olhar('visitante'); await u.virar('visitante', { espera: 0.25 }); await c.vez(3);
      const dizendo = c.falar(fala.texto, { ler: 0 }); u.gesto('mostrar', { lado: d });

      /* o indício: um clarão na beirada, os guizos, o chão tremendo */
      await c.esperar(fala.texto.length * 0.034 * 0.62);
      m.por({ x: X(-2.95), lado: d }); m.clarear(3); palco.mostrar('mula'); m.gesto('raspar');
      let aviso = true; c.junto(async () => { while (aviso) { palco.fagulhas.soltar(X(-0.15), 0.7 + palco.rnd() * 2, 0.3, { n: 2, v: [d * (1.6 + palco.rnd() * 4), 0.4, 0.1], abre: 0.8, leve: true, dura: 1.2, tam: 1.2 }); await c.esperar(0.08); } });
      await dizendo;                                            // a frase para no meio
      u.inquietude = 0; u.expressao('surpresa', { forca: 0.7 }); await c.esperar(0.28);

      /* olha para trás: primeiro os olhos, depois a cabeça */
      u.olhar({ x: X(-2), y: 2.3, z: 0.9 }); await c.esperar(0.58);
      u.expressao('medo'); u.gesto('tremer', { dur: 1.5, forca: 0.8 }); await c.esperar(0.34);
      u.olhar('visitante'); await c.esperar(0.2); u.gesto('engolir'); await c.esperar(0.5);
      await c.falar(fala.resto, { ritmo: 0.05, ler: 0.3 });

      /* ela vem */
      aviso = false; c.calar(); m.pararGestos(); m.clarear(1); m.gesto('bufar'); palco.tremer(1); u.inquietude = 1; u.olhar(m); u.gesto('susto', { altura: 0.6 }); c.cabra?.expressao('surpresa', 5200);
      const atraso = (6.6 - posto) / 9; if (atraso > 0.03) await c.esperar(atraso);
      m.perseguir(u, { dist: 0.9, max: curto ? 8 : 9.6 }); await c.esperar(0.52 - atraso * 0.5);
      const foge = u.correrAte(X(W + 2.6), { vel: curto ? 5.4 : 6.9, patina: 0.44, frear: false }); u.olhar('frente');

      /* o bote: um sopro de fogo e lá se vão as penas */
      await ate(c, () => (u.x - X(0)) * d > W * 0.5);
      m.gesto('bote'); await c.esperar(0.16);
      palco.depenar(c.depois.nivel, { dur: 0.6, forca: 1.6, sopro: [d * 3.2, 1.6] }); c.marcar('aconteceu'); u.gesto('susto', { altura: 0.9 }); if (u.ordem) u.ordem.vel = curto ? 6.6 : 8.8;
      let fuma = true; c.junto(async () => { while (fuma) { palco.poeira.baforada(u.x - d * 0.75, u.y + 0.85, { n: 1, forca: 0.55, dir: -d, cor: '#2a211c', sobe: 1.6, tam: 1.1 }); await c.esperar(0.05); } });
      await foge; fuma = false; m.correrAte(X(W + 6), { vel: 9.6 });
      await ate(c, () => (m.x - X(0)) * d > W + 4.4); palco.mostrar('mula', false); m.frear();

      /* sobra uma pena, que ninguém veio buscar */
      await c.esperar(0.35); palco.penaPerdida(X(W * 0.6), 2.3, { dura: 3.6 }); await c.esperar(c.cabra ? 1.6 : 3.4);
      if (c.cabra && c.depois.cabra) { await c.cabraDiz(c.depois.cabra, 'debochada'); await c.esperar(0.4); }
    },
  },
};
