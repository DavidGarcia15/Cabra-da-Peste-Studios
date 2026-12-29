/* =====================================================================
   O URUBU — Animador
   ---------------------------------------------------------------------
   Decide a pose de cada instante somando camadas:
     1. locomoção   parado, andando, correndo, voando (./locomocao.js)
     2. expressão   rosto e postura (./expressoes.js)
     3. gestos      ações curtas por cima do resto (./gestos.js)
     4. fala        bico e cabeça no ritmo das sílabas
     5. olhar       olhos chegam primeiro, depois a cabeça, depois o pescoço
     6. vida        respira, pisca, mexe a cabeça aos trancos como ave
   As cenas mandam nele com ordens simples e podem esperar por elas:
     await u.andarAte(6); u.expressao('deboche'); await u.gesto('negar');

   Posições em unidades (ele em pé mede cerca de 2,4). gira: 0 olha para
   o visitante, + direita da tela, - esquerda.
   ===================================================================== */
import { POSE, novaPose } from './ator.js';
import { EXPRESSOES_URUBU } from './expressoes.js';
import { GESTOS } from './gestos.js';
import { locomover, FRENTE } from './locomocao.js';
import { clamp, mix, suave, curva, Mola } from '../comum/ritmo.js';

const ROSTO = new Set(['supE', 'supD', 'infE', 'infD', 'inclE', 'inclD', 'sobE', 'sobD', 'sobIE', 'sobID', 'pupila', 'costura', 'olhoX', 'olhoY', 'bico']);
const CANAIS_EXP = [...new Set(Object.values(EXPRESSOES_URUBU).flatMap((e) => Object.keys(e)))];

/** Abertura do bico por letra: a boca acompanha o texto que aparece no balão */
const ABERTURA = { a: 1, á: 1, à: 1, ã: 0.9, â: 0.8, e: 0.72, é: 0.85, ê: 0.65, i: 0.45, í: 0.5, o: 0.72, ó: 0.9, ô: 0.65, õ: 0.65, u: 0.42, ú: 0.45, m: 0, b: 0, p: 0, f: 0.14, v: 0.14 };
export const aberturaLetra = (c) => { c = c.toLowerCase(); return ABERTURA[c] ?? (/[a-zç]/.test(c) ? 0.26 : /[0-9]/.test(c) ? 0.7 : 0); };

export class Animador {
  constructor(ator, { aleatorio = Math.random, aoEvento = () => {} } = {}) {
    this.ator = ator; this.rnd = aleatorio; this.aoEvento = aoEvento;
    this.pose = novaPose(); this.t = 0;
    /* onde está e como se move */
    this.x = 0; this.y = 0; this.z = 0; this.vx = 0; this.vy = 0;
    this.chao = 0;
    this.modo = 'chao';                       // chao | ar
    this.empoleirado = 0;                     // 1 = dedos agarrados na beirada
    this.panico = 0;                          // 0 anda com calma … 1 corre desesperado
    this.direcao = new Mola(0, 2.1, 0.95); this.direcaoAlvo = 0;
    this.peso = { andar: new Mola(0, 3, 1), correr: new Mola(0, 3, 1), voar: new Mola(0, 3.2, 1), asas: new Mola(0, 3, 0.9) };
    this.fase = 0; this.bater = 0;            // passo e batida de asas
    this.pes = { E: this._pe(0.25, 0.16), D: this._pe(-0.25, -0.16) };
    this.ordem = null;                        // deslocamento em andamento
    /* expressão */
    this.expNome = 'neutra'; this.expForca = 1; this.expAte = Infinity; this.expBase = 'neutra';
    this.exp = {}; for (const c of CANAIS_EXP) this.exp[c] = new Mola(0, ROSTO.has(c) ? 5.2 : 2.7, ROSTO.has(c) ? 0.78 : 0.62);
    /* olhar */
    this.olharPara = 'visitante'; this.olharPonto = { x: 0, y: 1.6, z: 11 }; this.camera = { x: 0, y: 2.2, z: 11 };
    this.olhoX = new Mola(0, 8, 0.95); this.olhoY = new Mola(0, 8, 0.95);
    this.cabGiro = new Mola(0, 3.4, 0.72); this.cabSobe = new Mola(0, 3.4, 0.75); this.olharPeso = new Mola(1, 3, 1);
    /* vida */
    this.tique = { em: 0.8, y: 0, x: 0, z: 0, my: new Mola(0, 5.2, 0.78), mx: new Mola(0, 5.2, 0.78), mz: new Mola(0, 4.2, 0.7) };
    this.piscada = { em: 1.4, t: -1, dupla: false };
    this.apoio = { em: 2, alvo: 0, m: new Mola(0, 1.1, 0.8) };
    this.rabo = { em: 4, t: -1 };
    this.inquietude = 1;                      // 0 = estátua (usado quando ele congela de susto)
    this.gestosAtivos = [];
    this.fala = { abre: new Mola(0, 9, 0.85), alvo: 0, ativo: false, acento: 0, ma: new Mola(0, 5, 0.6), mudo: 0 };
    this.falaVez = 0; this.esperas = [];
  }
  _pe(x, r) { return { casa: x, casaR: r, x, z: 0.02, y: 0, r, g: 0, dedo: 0, noAr: false, u: 0, x0: x, z0: 0, r0: r, modo: 'tempo', novo: true }; }

  /* ================= ordens ================= */
  /** Coloca no lugar na hora, sem animar */
  por({ x = this.x, y = this.chao, gira = this.direcaoAlvo, noAr = false } = {}) {
    this.x = x; this.y = y; if (!noAr) this.chao = y; this.vx = this.vy = 0; this.ordem = null; this._altura = null; this.modo = noAr ? 'ar' : 'chao';
    this.direcao.por(gira); this.direcaoAlvo = gira; this.peso.voar.por(noAr ? 1 : 0); this.peso.asas.por(noAr ? 1 : 0); this.peso.andar.por(0); this.peso.correr.por(0);
    this.pes.E.novo = this.pes.D.novo = true;
    return this;
  }
  /** Vira o corpo: 'visitante', 'direita', 'esquerda' ou um ângulo */
  virar(para, { espera = 0.34 } = {}) {
    this.direcaoAlvo = para === 'visitante' ? 0 : para === 'direita' ? FRENTE.andar : para === 'esquerda' ? -FRENTE.andar : para;
    return this.esperar(espera);
  }
  expressao(nome, { forca = 1, dur = 0 } = {}) {
    if (!EXPRESSOES_URUBU[nome]) return this;
    if (dur > 0) this.expAte = this.t + dur; else { this.expAte = Infinity; this.expBase = nome; }
    this.expNome = nome; this.expForca = forca; return this;
  }
  /** 'visitante' | 'frente' | 'nada' | {x, y, z} em unidades do mundo | outro personagem (acompanha com os olhos) */
  olhar(para) { this.olharQuem = para && para.pose ? para : null; if (this.olharQuem) this.olharPara = 'ponto'; else if (typeof para === 'object') { Object.assign(this.olharPonto, { z: 0.6 }, para); this.olharPara = 'ponto'; } else this.olharPara = para; return this; }
  gesto(nome, op = {}) {
    const def = GESTOS[nome]; if (!def) return Promise.resolve();
    const g = { nome, def, t: 0, dur: op.dur || def.dur, k: op.forca ?? 1, lado: op.lado ?? (this.rnd() < 0.5 ? 1 : -1), op, d: {} };
    if (def.unico !== false) this.gestosAtivos = this.gestosAtivos.filter((o) => { if (o.nome === nome) o.fim(); return o.nome !== nome; });
    this.gestosAtivos.push(g);
    return new Promise((ok) => { g.fim = ok; });
  }
  temGesto(nome) { return this.gestosAtivos.some((g) => !nome || g.nome === nome); }
  pararGestos() { for (const g of this.gestosAtivos) g.fim(); this.gestosAtivos = []; }
  /** Anda (ou corre) até x. vel em unidades por segundo.
   *  `patina`: segundos girando as pernas no mesmo lugar antes de arrancar. */
  andarAte(x, { vel = 1.25, correndo = false, panico = 0, frear = true, acel, patina = 0 } = {}) {
    if (correndo && vel < 3) vel = 5.6;
    return new Promise((fim) => { this._cancelarOrdem(); this.ordem = { tipo: 'andar', x, vel, correndo, panico, frear, acel: acel || (correndo ? 16 : 4.5), patina, fim }; });
  }
  correrAte(x, op = {}) { return this.andarAte(x, { correndo: true, panico: 1, vel: 6.4, ...op }); }
  /** Voa até (x, y). `pousar` termina com os pés em y; `arco` levanta o meio do caminho. */
  voarAte(x, y, { dur, vel = 5.2, arco = 0.9, pousar = true, agarrar = 0, impulso = true } = {}) {
    const dist = Math.hypot(x - this.x, y - this.y);
    return new Promise((fim) => {
      this._cancelarOrdem();
      this.ordem = { tipo: 'voar', x0: this.x, y0: this.y, x1: x, y1: y, dur: dur || clamp(dist / vel, 0.7, 4), arco, pousar, agarrar, t: this.modo === 'ar' || !impulso ? 0 : -0.34, fim, desp: this.modo === 'ar' || !impulso };
    });
  }
  /** Sai de cena correndo; com `voando`, corre três passos e levanta voo */
  async fugir(lado, ateX, { voando = true, vel = 6.2, sobe = 3.4 } = {}) {
    this.olhar('frente');
    if (!voando) return this.correrAte(ateX, { frear: false, vel });
    await this.correrAte(this.x + lado * 1.5, { frear: false, vel: vel * 0.9 });
    return this.voarAte(ateX, this.y + sobe, { pousar: false, arco: 0.15, vel: vel * 1.05, impulso: false });
  }
  /** Sobe ou desce sem voar: para surgir de trás de um cartão ou da beirada da janela */
  mudarAltura(y, { dur = 0.34, passa = true } = {}) { return new Promise((fim) => { this._altura?.fim(false); this._altura = { de: this.y, para: y, t: 0, dur, passa, fim }; }); }
  /** Mexe o bico sem dizer nada que se entenda, por `seg` segundos */
  resmungar(seg = 1.5) { this.resmungo = seg; return this; }
  parar() { this._cancelarOrdem(); return this; }
  _cancelarOrdem() { const o = this.ordem; this.ordem = null; if (o) o.fim(false); }
  esperar(seg) { return new Promise((ok) => this.esperas.push({ ate: this.t + seg, ok })); }
  /** abre o bico conforme a letra que o balão acabou de mostrar */
  letra(c) {
    const a = aberturaLetra(c), f = this.fala;
    f.alvo = a; f.ativo = true; f.mudo = /[.,!?…:;]/.test(c) ? 0.3 : 0.16;
    if (/[!?]/.test(c)) f.acento = 1; else if (a > 0.6 && this.rnd() < 0.42) f.acento = Math.max(f.acento, 0.65);
  }
  /** Diz um texto no tempo da cena: `aoLetra(texto até aqui)` serve para o balão.
   *  Devolve true se falou tudo e false se `calar()` cortou no meio. */
  async dizer(texto, { ritmo = 0.034, aoLetra = () => {} } = {}) {
    const vez = ++this.falaVez; let i = 0;
    for (const c of texto) { i++; aoLetra(texto.slice(0, i)); this.letra(c); await this.esperar(/[.!?…]/.test(c) ? 0.24 : /[,;:]/.test(c) ? 0.16 : ritmo); if (vez !== this.falaVez) return false; }
    this.calar(); return true;
  }
  calar() { this.falaVez++; this.fala.ativo = false; this.fala.alvo = 0; }
  piscar(dupla = false) { this.piscada.t = 0; this.piscada.dupla = dupla; return this; }
  evento(nome, dados = {}) { this.aoEvento(nome, { x: this.x, y: this.y, ...dados }, this); }

  /* ================= quadro ================= */
  passo(dt) {
    if (dt <= 0) return;
    this.t += dt;
    const p = Object.assign(this.pose, POSE);
    locomover(this, p, dt);
    this._subir(dt);
    this._expressao(p, dt);
    this._vida(p, dt);
    this._fala(p, dt);
    this._gestos(p, dt);
    this._olhar(p, dt);
    p.x += this.x; p.y += this.y; p.z += this.z; p.gira += this.direcao.v;
    this.ator.aplicar(p, dt);
    if (this.esperas.length) { const prontas = this.esperas.filter((e) => e.ate <= this.t); if (prontas.length) { this.esperas = this.esperas.filter((e) => e.ate > this.t); for (const e of prontas) e.ok(); } }
  }

  _subir(dt) {
    const s = this._altura; if (!s) return;
    s.t += dt; const u = clamp(s.t / s.dur, 0, 1); this.y = this.chao = mix(s.de, s.para, s.passa ? curva.passa(u) : curva.vaivem(u));
    if (u >= 1) { this.y = this.chao = s.para; this._altura = null; s.fim(true); }
  }

  _expressao(p, dt) {
    if (this.t > this.expAte) { this.expNome = this.expBase; this.expForca = 1; this.expAte = Infinity; }
    const e = EXPRESSOES_URUBU[this.expNome], corpo = 1 - 0.55 * this.peso.correr.v - 0.6 * this.peso.voar.v;
    for (const c in this.exp) {
      const alvo = c in e ? (e[c] - POSE[c]) * this.expForca : 0, v = this.exp[c].ir(alvo, dt);
      p[c] += ROSTO.has(c) ? v : v * corpo;
    }
  }

  _vida(p, dt) {
    const q = this.inquietude, parado = 1 - clamp(this.peso.andar.v + this.peso.correr.v + this.peso.voar.v, 0, 1), rnd = this.rnd;
    /* respira */
    const r = Math.sin(this.t * 2.05), r2 = r * 0.5 + 0.5;
    p.achata += 0.011 * r * q; p.corpoY += 0.004 * r * q; p.soltaE += 0.03 * r2 * q; p.soltaD += 0.03 * r2 * q; p.arrepio += 0.02 * r2 * q;
    /* troca o apoio de uma perna para a outra */
    const a = this.apoio; a.em -= dt;
    if (a.em < 0) { a.em = 2.4 + rnd() * 4.2; a.alvo = rnd() < 0.25 ? 0 : (a.alvo > 0 ? -1 : 1) * (0.6 + rnd() * 0.4); }
    const ap = a.m.ir(a.alvo * parado * q, dt);
    p.corpoX += 0.075 * ap; p.rola -= 0.07 * ap; p.torce += 0.05 * ap; p.cabZ += 0.05 * ap;
    /* cabeça de ave: fica parada e muda de lugar num tranco */
    const c = this.tique; c.em -= dt;
    if (c.em < 0) {
      const calma = this.fala.ativo ? 0.45 : 1; c.em = 0.5 + rnd() * 2.1;
      c.y = (rnd() * 2 - 1) * 0.2 * calma; c.x = (rnd() * 2 - 1) * 0.09 * calma; c.z = (rnd() * 2 - 1) * 0.15 * calma;
      if (rnd() < 0.3 && this.piscada.t < 0) this.piscar();
    }
    const k = q * (1 - 0.7 * this.peso.correr.v);
    p.cabY += c.my.ir(c.y * k, dt); p.cabX += c.mx.ir(c.x * k, dt); p.cabZ += c.mz.ir(c.z * k, dt);
    /* olhos: pequenos saltos */
    p.olhoX += Math.sin(Math.floor(this.t * 1.7) * 12.9898) * 0.05 * q; p.olhoY += Math.sin(Math.floor(this.t * 1.3) * 78.233) * 0.035 * q;
    /* rabo */
    const rb = this.rabo; rb.em -= dt; if (rb.em < 0) { rb.em = 3.5 + rnd() * 5; rb.t = 0; }
    if (rb.t >= 0) { rb.t += dt; p.caudaX += Math.exp(-4 * rb.t) * Math.sin(rb.t * 21) * 0.24 * q; if (rb.t > 1.2) rb.t = -1; }
    /* pisca */
    const b = this.piscada; b.em -= dt;
    if (b.em < 0 && b.t < 0) { b.t = 0; b.dupla = rnd() < 0.22; b.em = 1.8 + rnd() * 3.6; }
    if (b.t >= 0) {
      b.t += dt; const f = b.t < 0.055 ? b.t / 0.055 : b.t < 0.085 ? 1 : b.t < 0.2 ? 1 - (b.t - 0.085) / 0.115 : 0;
      for (const l of 'ED') { p[`sup${l}`] *= 1 - f; p[`inf${l}`] = mix(p[`inf${l}`], 1, f); p[`sob${l}`] -= f * 0.12; }
      if (b.t > 0.2) { if (b.dupla) { b.dupla = false; b.t = 0; } else b.t = -1; }
    }
  }

  _fala(p, dt) {
    const f = this.fala;
    if (this.resmungo > 0) { this.resmungo -= dt; if (!f.ativo || f.mudo < 0.02) this.letra('eaoi ur,'[Math.floor(this.rnd() * 8)]); }
    f.mudo -= dt; if (f.mudo < 0) { f.alvo = 0; if (f.mudo < -0.5) f.ativo = false; }
    const a = f.abre.ir(f.alvo, dt);
    f.acento *= Math.exp(-7 * dt); const ac = f.ma.ir(f.acento, dt);
    if (Math.abs(a) < 0.001 && ac < 0.001) return;
    p.bico = Math.max(p.bico, 0) * (1 - 0.6 * suave(0, 0.3, a)) + Math.max(0, a) * 0.72;
    p.cabX -= ac * 0.16 - a * 0.03; p.inclina += ac * 0.05; p.pescoco += ac * 0.1; p.sobE += ac * 0.32; p.sobD += ac * 0.32; p.colar += ac * 0.15; p.corpoY -= ac * 0.012;
  }

  _gestos(p, dt) {
    if (!this.gestosAtivos.length) return;
    const acabou = [];
    for (const g of this.gestosAtivos) {
      const t0 = g.t; g.t += dt; g.u = clamp(g.t / g.dur, 0, 1);
      /** acontece uma vez quando a linha do tempo passa por `t` */
      g.em = (t) => t0 <= t && g.t > t && !(t === 0 && t0 > 0);
      g.def.f(g, p, this, dt);
      if (g.t >= g.dur) acabou.push(g);
    }
    if (acabou.length) { this.gestosAtivos = this.gestosAtivos.filter((g) => !acabou.includes(g)); for (const g of acabou) g.fim(true); }
  }

  /** Para onde a cabeça aponta. Os olhos chegam antes e o resto vem atrás. */
  _olhar(p, dt) {
    if (this.olharQuem) Object.assign(this.olharPonto, { x: this.olharQuem.x, y: (this.olharQuem.y || 0) + 2.3, z: 0.2 });
    const alvo = this.olharPara === 'visitante' ? this.camera : this.olharPara === 'ponto' ? this.olharPonto : null;
    const w = this.olharPeso.ir(alvo ? 1 : 0, dt), g = this.direcao.v;
    const hy = this.y + p.y + 1.72 + p.corpoY, dx = alvo ? alvo.x - this.x : Math.sin(g), dz = alvo ? alvo.z - this.z : Math.cos(g), dy = alvo ? alvo.y - hy : 0;
    let giro = Math.atan2(dx, dz) - g - p.torce; giro = Math.atan2(Math.sin(giro), Math.cos(giro));
    const sobe = Math.atan2(dy, Math.hypot(dx, dz));
    // de frente para o visitante, o bico fica um pouco de lado (senão some na perspectiva)
    if (this.olharPara === 'visitante') { const s = Math.abs(g) > 0.12 ? Math.sign(g) : this._ladoBico || 1; this._ladoBico = s; giro += s * 0.24; }
    giro = clamp(giro, -2.35, 2.35);
    const h = this.cabGiro.ir(giro * w, dt), v = this.cabSobe.ir(sobe * w, dt);
    p.pescocoY += h * 0.5; p.cabY += h * 0.5; p.cabX -= v * 0.8;
    // o que falta para o alvo fica com os olhos
    const faltaX = this.olharPara === 'visitante' ? giro - h - (this._ladoBico || 0) * 0.24 : giro - h;
    p.olhoX += this.olhoX.ir(clamp(faltaX * 1.5, -0.85, 0.85) * w, dt) - (p.cabY - h * 0.5) * 0.7 * w; p.olhoY += this.olhoY.ir(clamp((sobe - v) * 1.5 + sobe * 0.3, -0.7, 0.7) * w, dt);
    p.olhoX = clamp(p.olhoX, -1, 1); p.olhoY = clamp(p.olhoY, -0.8, 0.8);
  }
}
