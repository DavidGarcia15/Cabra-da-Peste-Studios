/* =====================================================================
   O URUBU — Diretor: quando, onde e com que cena ele aparece
   ---------------------------------------------------------------------
   Um relógio de um segundo, que só anda com a página à vista, conta o
   tempo até a próxima aparição. Na hora certa ele confere se o
   visitante está livre (não digitando, não vendo vídeo, não rolando a
   página), sorteia uma aparição de data/urubu.json, acha um lugar que
   não cubra texto nem botão e entrega a cena ao teatro.

   Também escuta dois acontecimentos do site:
     cabra:falou   a cabra disse alguma coisa  -> pode virar conversa
     video:tocou   um vídeo começou            -> pode virar episódio

   O 3D só é baixado quando a primeira aparição está para acontecer.
   Sem WebGL, com "reduzir movimento" ligado ou em aparelho fraco, as
   mesmas aparições saem com imagens paradas (./figuras.js).
   ===================================================================== */
import { pagina, reduzMovimento, ehComputador } from '../../nucleo/config.js';
import { carregarJSON } from '../../nucleo/dados.js';
import { analisarVideo } from '../../nucleo/midia.js';
import { cabraEmCena, chamarCabra } from '../mascote.js';
import { mostrarToast } from '../toast.js';
import { lembrar, daVisita, guardar, guardarVisita, anotar, anotarEpisodio, esquecer, aoMudar } from './estado.js';
import { definirFalas, sortearFala } from './falas.js';
import { cabe, sortear, entre } from './regras.js';
import { acharLugar, lugarPertoDe, lerTela, custo, medidas } from './lugares.js';
import { criarRoteiro, Interrompida } from './roteiro.js';
import { CENAS } from './cenas.js';
import { Teatro } from './teatro.js';
import { Figuras } from './figuras.js';
import { montarControles } from './controles.js';
import * as sons from './sons.js';

const REGRAS = { primeira: [24, 45], intervalo: [75, 170], ao_trocar_de_pagina: 14, por_pagina: 4, por_visita: 10, visita_longa: [420, 600], ausente: 240, descanso: 45 };
const PLUMAGENS = { inteiro: { nivel: 1 }, depenado: { nivel: 0.43, tortas: 3, curativo: true }, extremo: { nivel: 0.1, tortas: 2, curativo: true } };
const PEDIU = ['comeu', 'insistencia', 'clique', 'erro404'];                 // falas da cabra que o visitante provocou
const DIGITA = 'input:not([type="checkbox"]):not([type="radio"]), textarea, select, [contenteditable]';
const CLICAVEL = 'a[href], button, input, select, textarea, video, iframe, summary, label, [role="button"], .balao';

/** 3D ou figuras? O 3D pede WebGL de verdade, memória e um visitante que aceite movimento. */
function modoPossivel() {
  if (reduzMovimento.matches || navigator.connection?.saveData || daVisita().figuras) return 'figuras';
  if ((navigator.deviceMemory || 8) < 3 || (navigator.hardwareConcurrency || 8) < 4) return 'figuras';
  try {
    const gl = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true }); if (!gl) return 'figuras';
    gl.getExtension('WEBGL_lose_context')?.loseContext(); return '3d';
  } catch { return 'figuras'; }
}

class Diretor {
  constructor(dados) {
    this.dados = dados; this.regras = { ...REGRAS, ...dados.regras }; this.plumagens = { ...PLUMAGENS, ...dados.plumagens }; definirFalas(dados.falas);
    this.conversas = (dados.conversas || []).filter((v) => v.id && v.passos);
    // conversas com "aparece" entram no mesmo sorteio das outras aparições
    this.aparicoes = (dados.aparicoes || []).filter((a) => CENAS[a.cena]).concat(this.conversas.filter((v) => v.aparece).map((v) => ({ ...v.aparece, id: v.id, cena: 'conversa', conversa: v, computador: true })));
    this.ato = null; this.gatilho = null; this.naPagina = 0; this.parado = 0; this.rolou = 0; this.dispensas = 0; this.folgaDeEspaco = 0; this.saiu = -999;
    const v = daVisita(); this.falta = lembrar().devendo ? entre([9, 16]) : v.falta === null ? entre(this.regras.primeira) : Math.max(v.falta, this.regras.ao_trocar_de_pagina);       // quem viu a perseguição e saiu no meio encontra logo o resultado
  }

  comecar() {
    this.teatro = new Teatro({ qualidade: medidas().celular ? 'leve' : 'media', aoEvento: (n, d, quem) => { if (n === 'lento') this.sofrendo = true; else sons.tocar(n, d, quem, this.teatro.palco); }, aoFechar: () => this.dispensar(), aoSom: () => this.trocarSom(), aoSumir: () => this.cortar() });
    this.figuras = new Figuras({ aoFechar: () => this.dispensar(), aoSom: () => this.trocarSom() });
    const mexeu = () => { this.parado = 0; }, passivo = { passive: true };
    for (const ev of ['pointermove', 'keydown', 'touchstart', 'wheel']) window.addEventListener(ev, mexeu, passivo);
    window.addEventListener('scroll', () => { mexeu(); this.rolou = performance.now(); }, passivo);
    let largura = window.innerWidth; window.addEventListener('resize', () => { if (window.innerWidth !== largura) { largura = window.innerWidth; this.cortar(); } }, passivo);   // no celular, a barra do navegador muda só a altura
    document.addEventListener('click', (ev) => this.clicou(ev));
    document.addEventListener('keydown', (ev) => this.teclou(ev));
    document.addEventListener('cabra:falou', (ev) => this.cabraFalou(ev.detail || {}));
    document.addEventListener('video:tocou', (ev) => this.videoTocou(ev.detail || {}));
    window.addEventListener('pagehide', () => guardarVisita({ falta: this.falta }));
    aoMudar((e) => { if (e.folga) this.cortar(); });
    montarControles({ aoSom: () => this.trocarSom() });
    this.vigiarDestaque(); this.relogio = setInterval(() => this.tique(), 1000);
  }

  /* ---------- situação ---------- */
  get modo() { return (this._modo ||= modoPossivel()); }
  set modo(m) { this._modo = m; if (m === 'figuras') { guardarVisita({ figuras: true }); this.teatro.liberar(); } }
  /** seção que ocupa o meio da janela: "galeria", "videos"… Na página de um jogo, o que não é vídeo nem galeria vale por "jogos". */
  secao() {
    const s = document.elementsFromPoint(window.innerWidth / 2, window.innerHeight * 0.55).map((e) => e.closest('section[id]')).find(Boolean), id = s ? s.id.replace(/-jogo$/, '') : '';
    return pagina === 'jogo' && !/^(videos|galeria)$/.test(id) ? 'jogos' : id;
  }
  situacao() { const v = daVisita(); return { pagina, secao: this.secao(), plumagem: this.plumagem(), ativo: v.ativo, parado: this.parado, computador: ehComputador(), cabra: !!cabraEmCena(), vezes: v.cenas }; }
  plumagem() { const p = lembrar().plumagem; return this.plumagens[p] ? p : 'inteiro'; }
  grupos(lista = []) {
    const s = this.situacao(), daqui = { noticias: 'noticias', erro404: 'pagina_erro404' }[pagina] || s.secao;
    return lista.flatMap((g) => (g === '@lugar' ? [daqui] : g === '@estado' ? this.plumagens[s.plumagem].falas || [s.plumagem] : [g]));
  }
  tocandoVideo() { return [...document.querySelectorAll('video')].some((v) => !v.paused && !v.ended) || !!document.querySelector('.tela--tocando iframe'); }
  /** o visitante está livre para ser incomodado? */
  livre({ comVideo = false, comCabra = false } = {}) {
    const foco = document.activeElement, sel = window.getSelection?.();
    return !document.hidden && !document.documentElement.classList.contains('com-intro') && !document.querySelector('dialog[open]')
      && !(foco && foco.matches?.(DIGITA)) && !(sel && sel.type === 'Range' && String(sel).length > 2) && window.innerHeight >= 420 && performance.now() - this.rolou > 700
      && (comVideo || !this.tocandoVideo()) && (comCabra || !cabraEmCena()?.falando());
  }

  /* ---------- relógio ---------- */
  tique() {
    if (document.hidden) return;
    const v = daVisita(); v.ativo += 1; this.parado += 1; if (v.ativo % 5 === 0) guardarVisita({ falta: this.falta });
    if (this.ato) { this.conferirAto(); return; }
    if (this.deFolga) return;
    if (this.gatilho) { this.episodio(); return; }
    if (this.parado > this.regras.ausente) return;                                                       // não há ninguém do outro lado da tela
    this.falta -= 1;
    if (this.falta <= 9 && this.modo === '3d' && !this.teatro.pronto) this.teatro.carregar().catch((e) => this.semTresD(e));
    if (this.falta <= 0) this.tentar();
  }
  /** de folga de vez (botão do rodapé) ou dispensado nesta visita: não aparece por conta própria */
  get deFolga() { return lembrar().folga || daVisita().dispensado; }
  /** já apareceu bastante: daqui para a frente, só de longe em longe */
  cansou() { return this.naPagina >= this.regras.por_pagina || daVisita().aparicoes >= this.regras.por_visita; }
  tentar() {
    if (!this.livre()) { this.falta = 2; return; }
    const d = lembrar().devendo; if (d && CENAS[d.cena]) { this.apresentar({ id: d.cena, cena: d.cena, lugar: ['chao'], falas: d.falas }, { aoComecar: () => guardar({ devendo: null }) }); return; }
    const s = this.situacao(), tela = lerTela(), limite = 1.1 + this.folgaDeEspaco; let lista = this.aparicoes.filter((a) => cabe(a, s) && (this.modo === '3d' || CENAS[a.cena].figura));
    for (let k = 0; k < 6 && lista.length; k++) {
      const a = sortear(lista, { recentes: lembrar().cenas.slice(-4), falouPorUltimo: this.falou }), lugar = this.lugarPara(a, tela, limite);
      if (lugar) { this.apresentar(a, { limite }); return; }
      lista = lista.filter((x) => x !== a);                             // sem espaço para essa: tenta outra
    }
    this.falta = 3; this.folgaDeEspaco = Math.min(0.9, this.folgaDeEspaco + 0.12);                    // tela cheia: espera, e fica um pouco menos exigente
  }
  lugarPara(a, tela = lerTela(), limite = 1.1) { if (a.cena === 'conversa') return a; for (const tipo of [].concat(a.lugar || 'chao')) { const l = acharLugar(tipo, { tela, limite }); if (l) return l; } return null; }

  /* ---------- uma aparição ---------- */
  /** Toca a aparição `a`. `op.previa`: não anota nada (para testar cenas). */
  async apresentar(a, op = {}) {
    if (this.ato) return false;
    const ato = this.ato = { a, op, cobrindo: 0 }, cena = CENAS[a.cena], v = a.conversa, plumagem = op.plumagem || op.episodio?.veste || this.plumagem(); let cabra = null, abriu = false;
    try {
      if (this.modo === '3d') { try { await this.teatro.carregar({ convidados: cena.convidados }); } catch (e) { this.semTresD(e); } }
      if (ato.cortado || (!op.previa && !this.livre(op))) return false;
      if (op.resposta && performance.now() - op.resposta > 8000) return false;                               // internet lenta: a resposta perdeu a hora
      if (v || op.episodio || a.cabra) { cabra = cabraEmCena() || (v && v.aparece ? await chamarCabra() : null); if (v && !cabra) return false; cabra?.segurar(60000); }
      if (ato.cortado) return false;
      const lugar = v ? lugarPertoDe(cabra, { longe: !!v.espera && v.chega !== 'subindo', limite: op.previa || op.pediu ? 9 : 1.6 }) : this.lugarPara(a, lerTela(), op.previa ? 9 : op.limite); if (!lugar) return false;
      const fala = a.falas && !(Math.random() < (a.calado || 0)) ? sortearFala(this.grupos(a.falas)) : null, ep = op.episodio;
      abriu = true; op.aoComecar?.(); this.anotarAparicao(a, op, !!fala || !!v);
      ato.contexto = { plumagem, fala, cabra, conversa: v, sortear: (g) => sortearFala(this.grupos([].concat(g))), depois: { ...(this.plumagens[ep?.plumagem || 'depenado'] || PLUMAGENS.depenado), cabra: ep?.cabra }, aoMarcar: () => { ato.marcou = true; this.aconteceu(ep, op); } };
      if (this.modo === '3d') { this.teatro.montar(lugar, this.plumagens[plumagem]); await this.rodar(ato, a.cena, lugar); } else await this.figuras.apresentar(a, lugar, ato, ato.contexto);
      if (ep && !ato.marcou && !ato.cortado && !ato.saindo) this.aconteceu(ep, op);                          // a cena não marca o ponto sem volta: vale chegar ao fim
    } catch (e) { if (!(e instanceof Interrompida)) console.error('[urubu]', e); } finally {
      if (this.ato === ato) { this.teatro.desmontar({ suave: !!ato.cortado }); this.ato = null; if (abriu) this.saiu = daVisita().ativo; if (abriu && !op.previa) this.falta = lembrar().devendo ? entre(ep_espera(op.episodio)) : entre(this.cansou() ? this.regras.visita_longa : this.regras.intervalo); }
      if (this.sofrendo && !this.ato) { this.sofrendo = false; this.semTresD('aparelho lento'); }          // nesta visita, daqui para a frente, só figuras
      cabra?.segurar(cabra.falando() ? 3200 : 1200); if (!abriu && !op.previa) this.falta = Math.max(this.falta, 3);
    }
    return abriu;
  }
  /** Roda uma cena no palco já montado. Se outra for pedida no meio (clicaram nele), troca sem sair do lugar. */
  async rodar(ato, nome, lugar) {
    let proxima = { cena: nome, fala: ato.contexto.fala };
    while (proxima) {
      const roteiro = ato.roteiro = criarRoteiro({ teatro: this.teatro, lugar, ...ato.contexto, fala: proxima.fala, anuncia: !!proxima.anuncia || !!ato.op.anuncia }); if (ato.contexto.conversa) roteiro.c.conversa = ato.contexto.conversa;
      ato.proxima = null;
      try { await CENAS[proxima.cena].f(roteiro.c); if (proxima.cena === nome) await this.fecho(roteiro.c); } catch (e) { if (!(e instanceof Interrompida)) throw e; } finally { roteiro.cortar(); }
      proxima = ato.cortado ? null : ato.proxima;
    }
  }
  /** a cena de um episódio acabou: a palavra final é da cabra, se ela estiver na tela */
  async fecho(c) { if (!c.cabra || !c.depois.cabra) return; c.calar(); await c.cabraDiz(c.depois.cabra, 'debochada'); await c.esperar(0.4); }
  anotarAparicao(a, op, falou) {
    this.falou = falou; if (op.previa) return; const v = daVisita(); this.folgaDeEspaco = 0;
    anotar('cenas', a.id); guardar({ encontros: lembrar().encontros + 1 }); if (!op.episodio) this.naPagina += 1;
    guardarVisita({ aparicoes: v.aparicoes + (op.episodio ? 0 : 1), cenas: { ...v.cenas, [a.id]: (v.cenas[a.id] || 0) + 1 } });
  }

  /* ---------- interrupções ---------- */
  /** a cada segundo: algo mudou que torne a cena inconveniente? */
  conferirAto() {
    const { ato } = this; if (!ato.contexto) return;
    if (document.querySelector('dialog[open]')) { this.cortar(); return; }
    if (document.activeElement?.matches?.(DIGITA)) { this.trocarCena('vai_embora'); return; }
    if (this.modo !== '3d' || !this.teatro.emCena || ato.op.episodio) return;
    // o visitante rolou a página e agora ele está em cima de um botão ou de um texto: sai
    const l = this.teatro.lugar, u = this.teatro.palco.urubu, r = this.teatro.el.getBoundingClientRect(), x = r.left + this.teatro.palco.px(u.x), base = r.bottom - l.chao, E = l.escala;
    if (l.el || l.tipo === 'ceu') return;
    ato.cobrindo = custo({ x0: x - 0.8 * E, x1: x + 0.8 * E, y0: base - 2.3 * E, y1: base }, { ...lerTela(), fechados: [] }) > 2.1 ? ato.cobrindo + 1 : 0; if (ato.cobrindo >= 2) this.trocarCena('vai_embora');
  }
  /** some já, com suavidade */
  cortar() { const { ato } = this; if (!ato) return; ato.cortado = true; ato.roteiro?.cortar(); this.figuras.cortar(); }
  /** troca o que ele está fazendo, sem sair do lugar */
  trocarCena(cena, grupos = null, extra = {}) {
    const { ato } = this; if (!ato) return; if (this.modo !== '3d') { this.figuras.cortar(); return; }
    if (!ato.roteiro || ato.saindo) return; ato.saindo = cena === 'vai_embora'; ato.contexto.conversa = null; ato.proxima = { cena, fala: grupos && sortearFala(grupos), ...extra }; ato.roteiro.cortar();
  }
  dispensar() {
    const ep = this.ato?.op.episodio; if (ep?.video && !this.ato.marcou) guardarVisita({ adiado: ep.video });
    this.dispensas += 1; this.trocarCena('vai_embora');
    if (this.dispensas === 2) { guardarVisita({ dispensado: true }); mostrarToast('O urubu entendeu o recado: só volta em outra visita. (No rodapé dá para dar folga de vez.)'); }
  }
  clicou(ev) {
    if (!this.ato?.contexto || !this.teatro.emCena || ev.target.closest?.(CLICAVEL) || !this.teatro.acertou(ev.clientX, ev.clientY) || this.ato.op.episodio) return;
    this.ato.cutucadas = (this.ato.cutucadas || 0) + 1; if (this.ato.cutucadas === 1) this.trocarCena('cutucado', ['cutucado'], { anuncia: true }); else this.trocarCena('vai_embora');
  }
  teclou(ev) {
    if (ev.key === 'Escape' && this.ato?.contexto && !document.querySelector('dialog[open]')) { this.dispensar(); return; }
    if (ev.target.matches?.(DIGITA) || ev.key.length !== 1) return;
    this._teclas = ((this._teclas || '') + ev.key.toLowerCase()).slice(-5); if (this._teclas === 'urubu') { this._teclas = ''; this.chamar(); }
  }
  /** digitaram "urubu" em qualquer lugar da página */
  chamar() { if (this.ato || lembrar().folga) return; guardarVisita({ dispensado: false }); this.dispensas = 0; this.apresentar({ id: 'chamado', cena: 'caminha_reclama', lugar: ['chao'], falas: ['chamado'] }, { anuncia: true, comCabra: true, limite: 9 }); }
  semTresD(e) { console.info('[urubu] sem 3D, usando figuras:', e?.message || e); this.modo = 'figuras'; }
  trocarSom() { const som = !lembrar().som; guardar({ som }); sons.ligar(som); return som; }

  /* ---------- conversas com a cabra ---------- */
  cabraFalou({ motivo, texto = '' }) {
    if (motivo === 'conversa' || this.deFolga) return;
    if (this.ato?.contexto?.conversa) { this.mudouDeAssunto(motivo, texto); return; }
    if (this.ato?.op.resposta && !this.ato.contexto) { this.ato.cortado = true; this.ato = null; }                                           // ela mudou de assunto antes de ele chegar: vale a última fala
    if (this.ato || this.gatilho) return;
    const pediu = PEDIU.includes(motivo), v = this.respostaPara(motivo, texto);
    if (!v || (!pediu && daVisita().ativo - this.saiu < this.regras.descanso)) {                                  // acabou de sair de cena: deixa a cabra falar sozinha
      if (pediu && !this.teatro.pronto && this.modo === '3d') setTimeout(() => this.teatro.carregar().catch((e) => this.semTresD(e)), 1200);     // está de conversa com a cabra: deixa o urubu a postos para a próxima
      return;
    }
    this.apresentar({ id: v.id, cena: 'conversa', conversa: { ...v, ouviu: texto } }, { comCabra: true, pediu, resposta: performance.now() });
  }

  /** a conversa que responde a esta fala da cabra (ou nada) */
  respostaPara(motivo, texto) {
    const s = this.situacao(); if (!PEDIU.includes(motivo) && !s.computador) return null;
    return this.conversas.find((x) => [].concat(x.quando || []).includes(motivo) && (!x.disse || texto.includes(x.disse)) && cabe({ vezes: 1, ...x, falas: null }, s) && Math.random() < (x.chance ?? 0.5));
  }
  /** Cutucaram a cabra no meio da conversa: ela tem a palavra. Se houver resposta para o que ela disse, ele continua dali. */
  mudouDeAssunto(motivo, texto) {
    const { ato } = this; if (this.modo !== '3d') { this.figuras.calar(); return; }
    this.teatro.balao.fechar(); this.teatro.palco.urubu.calar(); const c = ato.roteiro?.c, nova = c?.fila && (ato.trocas || 0) < 2 && this.respostaPara(motivo, texto); if (!nova) return;
    ato.trocas = (ato.trocas || 0) + 1; const agora = { ...nova, ouviu: texto };
    if (c.saindo) { ato.contexto.conversa = { ...agora, retoma: true }; ato.proxima = { cena: 'conversa' }; ato.roteiro.cortar(); } else { c.fila = [...agora.passos]; c.conversa = agora; }
    if (!ato.op.previa) { const v = daVisita(); anotar('cenas', nova.id); guardarVisita({ cenas: { ...v.cenas, [nova.id]: (v.cenas[nova.id] || 0) + 1 } }); }
  }

  /* ---------- episódios: o que aconteceu no vídeo chega ao site ---------- */
  destaque() { return document.querySelector('[data-videos-destaque] [data-tela-destaque]'); }
  /** Descobre o vídeo mais recente (o destaque da página) e o que falta acontecer com ele */
  async vigiarDestaque() {
    const tela = this.destaque(), id = tela?.dataset.video; if (!id) return;
    const video = ((await carregarJSON('videos').catch(() => null))?.videos || []).find((v) => v.id === id); if (!video || video.reservado) return;
    this.episodios = Object.fromEntries((this.dados.episodios || []).map((e) => [e.video, e]));
    const e = this.episodios[id], ep = !e?.vale_para || e.vale_para.includes(this.plumagem()) ? e : null, g = { id, ep, a: ep ? { id: `episodio_${ep.cena}`, cena: ep.cena, lugar: ['inteiro'], falas: ep.falas } : { id: 'video_novo', lugar: ['chao'], ...this.dados.video_novo } };
    if (lembrar().episodios[id] || daVisita().adiado === id || !CENAS[g.a.cena]) return;                    // já aconteceu, ou o visitante dispensou no meio: só em outra visita
    this.pendente = g;
    // player próprio ou incorporado: espera o vídeo começar. Link externo (TikTok) não avisa: vale chegar ao vídeo.
    if (!['externo', 'vazio'].includes(analisarVideo(video).tipo) || !('IntersectionObserver' in window)) return;
    let timer = 0; const obs = new IntersectionObserver(([e]) => { clearTimeout(timer); if (e.isIntersecting) timer = setTimeout(() => { obs.disconnect(); this.armar(); }, 1500); }, { threshold: 0.55 }); obs.observe(tela);
  }
  armar() { if (this.pendente && !lembrar().folga) { this.gatilho = this.pendente; this.pendente = null; if (this.modo === '3d') this.teatro.carregar({ convidados: CENAS[this.gatilho.a.cena].convidados }).catch((e) => this.semTresD(e)); } }
  videoTocou({ id }) {
    if (this.pendente?.id === id) this.armar();
    else if (this.episodios?.[id] && lembrar().episodios[id] && !this.gatilho && !daVisita().cenas.video_de_novo) this.gatilho = { id, a: { id: 'video_de_novo', cena: 'reprova', lugar: ['chao'], falas: ['video_de_novo'] }, repetido: true };
  }
  async episodio() {
    const g = this.gatilho, tela = lerTela(), faixa = tela.altura - 4.8 * tela.escala;
    // com um vídeo tocando na página, só entra se a parte de baixo da janela estiver livre dele
    const atrapalha = [...document.querySelectorAll('video, .tela--tocando iframe')].some((v) => { const r = v.getBoundingClientRect(); return r.width && r.bottom > faixa + 30 && r.top < tela.altura; });
    if (atrapalha || !this.livre({ comVideo: true, comCabra: true })) return;
    const foi = await this.apresentar(g.a, { episodio: g.ep || {}, comVideo: true, comCabra: true, limite: 9, aoComecar: () => { if (!g.ep && !g.repetido) anotarEpisodio(g.id); } }); if (foi && this.gatilho === g) this.gatilho = null;
  }
  /** O ponto sem volta da cena: a partir daqui ele fica assim, mesmo que a página seja fechada */
  aconteceu(ep, op) { if (!ep?.video || op.previa) return; anotarEpisodio(ep.video); guardar({ plumagem: ep.plumagem || lembrar().plumagem, devendo: ep.volta ? { cena: ep.volta.cena, falas: ep.volta.falas } : null }); }

  /* ---------- prévia: ?urubu=nome_da_cena ---------- */
  async previa(pedido, plumagem) {
    if (pedido === 'novo') return;                                                                       // já foi resolvido antes de tudo começar
    if (CENAS[pedido]?.noMeio) { const cena = pedido; pedido = 'caminha_reclama'; setTimeout(() => this.trocarCena(cena, [cena], { anuncia: true }), 5000); }
    const a = this.aparicoes.find((x) => x.id === pedido), v = this.conversas.find((x) => x.id === pedido), ep = (this.dados.episodios || []).find((e) => e.cena === pedido);
    if (pedido === 'lista' || (!a && !v && !ep && !CENAS[pedido])) { console.info('[urubu] cenas para ?urubu=…\n' + [...new Set([...this.aparicoes.map((x) => x.id), ...this.conversas.map((x) => x.id), ...Object.keys(CENAS), 'novo'])].join(', ')); return; }
    const roupa = plumagem || ep?.veste || (a?.plumagem || v?.plumagem || v?.aparece?.plumagem || (/depenado|pena|extremo|mula_passa/.test(pedido) ? ['depenado'] : ep ? ['inteiro'] : [this.plumagem()]))[0];
    const op = { previa: true, plumagem: roupa, episodio: ep, comVideo: true, comCabra: true };
    if (ep) return this.ensaiar({ id: ep.cena, cena: ep.cena, lugar: ['inteiro'], falas: ep.falas }, op);
    if (v) return this.ensaiar({ id: v.id, cena: 'conversa', conversa: { ...v, aparece: v.aparece || {} } }, op);
    return this.ensaiar(a || { id: pedido, cena: pedido, lugar: [CENAS[pedido].convidados ? 'inteiro' : 'chao'], falas: pedido === 'volta_depenado' ? ['depois_da_perseguicao'] : ['normais'] }, op);
  }
  /** Mostra já; se a cena não couber nesta parte da página, avisa e começa assim que couber */
  async ensaiar(a, op) {
    for (let k = 0; k < 180; k++) {
      if (await this.apresentar(a, op)) return true;
      if (!k) console.info(`[urubu] "${a.id}" não cabe nesta parte da página. Role: a cena começa assim que houver lugar.${a.conversa ? ' (Conversas precisam da cabra, que só acompanha a página no computador.)' : ''}`);
      await new Promise((r) => setTimeout(r, 1000));
    }
    return false;
  }
}
const ep_espera = (ep) => ep?.volta?.espera || [6, 12];

export async function iniciarUrubu() {
  const dados = await carregarJSON('urubu'); if (!dados.ativo) return;
  const p = new URLSearchParams(location.search), pedido = p.get('urubu'), plumagem = p.get('plumagem');
  if (pedido === 'novo') { esquecer(); if (dados.plumagens?.[plumagem]) guardar({ plumagem }); }              // antes de começar, para o vídeo em destaque voltar a ser novidade
  const d = new Diretor(dados); d.comecar(); if (!pedido) return;
  window.urubu = d; for (let k = 0; k < 40 && document.documentElement.classList.contains('com-intro'); k++) await new Promise((r) => setTimeout(r, 150));
  setTimeout(() => d.previa(pedido, plumagem), 500);
}
