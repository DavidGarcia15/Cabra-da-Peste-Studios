/* =====================================================================
   ANIMADOR DA MULA
   ---------------------------------------------------------------------
   Sem cabeça, quem fala é o corpo: galope, empinada, coice, pata
   raspando o chão e a labareda. O galope é de quatro tempos com
   suspensão (traseira, traseira, dianteira, dianteira, voo) e anda pela
   distância percorrida, então o casco não escorrega no chão.
   ===================================================================== */
import { novaPose, CASCOS } from './ator.js';
import { TAU, clamp, mix, suave, frac, linha, pancada, Mola } from '../comum/ritmo.js';

const PASSADA = 5.4, APOIO = 0.29, A = (APOIO * PASSADA) / 2;         // comprimento da passada, fração com o casco no chão
const TEMPO = { tras_esq: 0, tras_dir: 0.12, frente_esq: 0.38, frente_dir: 0.51 };
const cos = (f) => Math.cos(f * TAU);

export class AnimadorMula {
  constructor(ator, { aleatorio = Math.random, aoEvento = () => {} } = {}) {
    this.ator = ator; this.rnd = aleatorio; this.aoEvento = aoEvento; this.pose = ator.pose; this.t = 0;
    this.x = 0; this.vx = 0; this.vAlvo = 0; this.lado = 1; this.fase = 0; this.chao = 0; this.acel = 14;
    this.gira = new Mola(1.25, 2.6, 0.85); this.galope = new Mola(0, 2.2, 0.9); this.fogo = new Mola(1, 3, 0.7); this.brilho = new Mola(1, 2, 1); this.brilhoAlvo = 1; this.perfil = 1.25;
    this.gestos = []; this.ordem = null; this.apoio = {}; this.sopro = 0; this.olhaY = new Mola(0, 1.8, 0.8); this.alvoY = 0;
  }
  por({ x = this.x, lado = this.lado, vel = 0, chao = this.chao } = {}) { this.x = x; this.lado = lado; this.vx = vel * lado; this.vAlvo = this.vx; this.chao = chao; this.gira.por(lado * this.perfil); this.galope.por(vel ? 1 : 0); this.gestos.length = 0; this._terminar(); return this; }

  /* ---------- ordens ---------- */
  galopar(vel) { this._terminar(); this.vAlvo = vel * this.lado; return this; }
  correrAte(x, { vel = 8, frear = false } = {}) { this._terminar(); this.lado = Math.sign(x - this.x) || this.lado; this.vAlvo = vel * this.lado; return new Promise((ok) => { this.ordem = { x, frear, ok }; }); }
  /** corre atrás de alguém mantendo `dist` unidades entre o fogo e ele */
  perseguir(alvo, { dist = 1.1, max = 10.5 } = {}) { this._terminar(); this.presa = { alvo, dist, max }; this.lado = Math.sign(alvo.x - this.x) || this.lado; return this; }
  frear() { this.presa = null; this.vAlvo = 0; return this; }
  _terminar() { this.presa = null; const o = this.ordem; this.ordem = null; o?.ok(); }
  esperar(s) { return new Promise((ok) => this.gestos.push({ t: 0, dur: s, f: () => {}, ok })); }
  gesto(nome, op = {}) { const G = GESTOS_MULA[nome]; return new Promise((ok) => this.gestos.push({ ...G, dur: op.dur || G.dur, ...op, t: 0, ok, marcas: new Set(), em(q) { if (this.t >= q && !this.marcas.has(q)) { this.marcas.add(q); return true; } return false; } })); }
  evento(nome, dados = {}) { this.aoEvento(nome, { x: this.x, ...dados }, this); }
  /** força da luz do fogo (1 = normal; mais que isso, o clarão chega antes dela) */
  clarear(k) { this.brilhoAlvo = k; return this; }
  pararGestos() { for (const g of this.gestos) g.ok(); this.gestos.length = 0; this._terminar(); }

  passo(dt) {
    this.t += dt; const p = Object.assign(this.pose, novaPose());
    /* velocidade e lugar */
    if (this.presa) { const { alvo, dist, max } = this.presa, folga = (alvo.x - this.x) * this.lado - 1.75 - dist; this.vAlvo = this.lado * clamp(Math.abs(alvo.vx) + folga * 3.2, 3, max); }
    const dv = this.vAlvo - this.vx; this.vx += clamp(dv, -this.acel * dt, this.acel * dt); this.x += this.vx * dt; const v = Math.abs(this.vx);
    if (this.ordem) { const falta = (this.ordem.x - this.x) * this.lado; if (this.ordem.frear && falta < (v * v) / (2 * this.acel) + 0.1) this.vAlvo = 0; if (falta <= 0.02 || (this.ordem.frear && v < 0.05)) this._terminar(); }
    const g = clamp(this.galope.ir(v > 0.6 ? 1 : 0, dt), 0, 1), rit = clamp(v / 7, 0.55, 1.25); this.gira.ir(this.lado * this.perfil, dt);
    p.x = this.x; p.y = this.chao; p.gira = this.gira.v; this._parada(p, dt, 1 - g); this._galope(p, dt, g, v, rit);
    /* gestos por cima */
    for (const q of [...this.gestos]) { q.t += dt; q.f(q, p, this, dt); if (q.t >= q.dur) { this.gestos.splice(this.gestos.indexOf(q), 1); q.ok(); } }
    p.pescocoY += this.olhaY.ir(this.alvoY, dt); this.freia = clamp((v - Math.abs(this.vAlvo)) / 4, 0, 1) * g; p.inclina += 0.1 * this.freia; p.pescoco += 0.35 * this.freia;
    p.clarao *= this.brilho.ir(this.brilhoAlvo, dt); p.fogo *= Math.max(0, this.fogo.ir(1, dt)); this.ator.aplicar(p, dt);
  }

  /* parada: respira, troca o peso, abana o rabo, a labareda respira junto */
  _parada(p, dt, k) {
    const t = this.t; if (k < 0.01) return; const r = Math.sin(t * 1.9); this.sopro = r;
    p.corpoY += (0.018 * r - 0.012 * (1 + Math.sin(t * 0.7))) * k; p.inclina += 0.012 * Math.sin(t * 0.95) * k; p.rola += 0.018 * Math.sin(t * 0.53) * k; p.estica += 0.01 * r * k;
    p.pescoco += (0.05 * Math.sin(t * 0.8 + 1) + 0.03 * r) * k; p.pescocoY += 0.09 * Math.sin(t * 0.43) * k;
    p.caudaOnda += 0.1 * k; p.caudaFase = t * 2.4; p.caudaY += (0.3 * Math.sin(t * 1.35) + 0.25 * pancada(Math.sin(t * 0.61))) * k; p.fogo *= mix(1, 0.98 + 0.05 * r, k);
    const u = frac(t / 5.3), alivia = suave(0.1, 0.2, u) * (1 - suave(0.7, 0.8, u)) * k; p.tras_dir.y += 0.1 * alivia; p.tras_dir.z += 0.1 * alivia; p.tras_dir.toca += 0.55 * alivia; p.rola -= 0.02 * alivia;
  }

  _galope(p, dt, k, v, rit) {
    const ant = this.fase; this.fase += (v * dt) / (PASSADA * mix(0.72, 1, clamp(v / 7, 0, 1))); const f = this.fase;
    if (k < 0.01) return;
    const amp = k * mix(0.6, 1.05, clamp(v / 8, 0, 1)), junta = 0.5 + 0.5 * cos(f - 0.93), voo = Math.max(0, cos(f - 0.9));
    p.corpoY += (0.15 * cos(f - 0.92) + 0.02 - 0.05 * Math.max(0, cos(f - 0.42))) * amp; p.corpoZ += 0.07 * cos(f - 0.62) * amp;
    p.inclina += (0.155 * cos(f - 0.13) + 0.02) * amp; p.garupa += (0.42 * junta - 0.16) * amp; p.peito += (0.16 * junta - 0.09) * amp; p.estica += (0.07 * cos(f - 0.38)) * amp;
    p.rola += 0.04 * Math.sin(f * TAU) * amp; p.vira += 0.035 * cos(f - 0.2) * amp;
    // pescoço esticado para a frente, cabeceando contra o corpo (a cabeça que não está lá)
    p.pescoco += (-0.3 - 0.2 * cos(f - 0.16)) * amp; p.pescocoY += 0.05 * Math.sin(f * TAU * 0.5) * amp;
    p.caudaEstica += clamp(v / 8, 0, 1) * k; p.caudaOnda += 0.16 * amp; p.caudaFase = f * TAU + 0.6; p.cauda += 0.12 * cos(f - 0.7) * amp;
    for (const c of CASCOS) {
      const u = frac(f - TEMPO[c]), fr = c.startsWith('frente'), q = p[c]; let z, y = 0, toca = 0;
      if (u < APOIO) { const s = u / APOIO; z = A * (1 - 2 * s); const sai = suave(0.62, 1, s); toca = 0.75 * sai; y = 0.1 * sai; }
      else {
        const w = (u - APOIO) / (1 - APOIO), w2 = w * w, w3 = w2 * w, m = (-2 * A * (1 - APOIO)) / APOIO;
        z = (2 * w3 - 3 * w2 + 1) * -A + (w3 - 2 * w2 + w) * m * 0.8 + (3 * w2 - 2 * w3) * A + (w3 - w2) * m * 0.55;
        y = (fr ? 0.92 : 0.72) * Math.pow(Math.sin(Math.PI * Math.pow(w, fr ? 0.82 : 0.74)), 1.25) + 0.1 * (1 - suave(0, 0.2, w)) + 0.16 * Math.sin(Math.PI * w);
        toca = linha(w, fr ? [[0, 0.75], [0.3, 1.75], [0.62, 0.9], [0.88, -0.2], [1, 0]] : [[0, 0.75], [0.28, 1.45], [0.6, 0.55], [0.88, -0.18], [1, 0]]);
      }
      q.z += (z + (fr ? 0.16 : 0.02)) * k; q.y += y * amp; q.toca += toca * k;
      const nv = Math.floor(f - TEMPO[c]); if (nv !== this.apoio[c] && this.apoio[c] !== undefined && f > ant) { const gx = Math.sin(p.gira); this.evento('casco', { qual: c, px: this.x + (RAIZ_Z[fr ? 0 : 1] + A) * gx, forca: k * (fr ? 1 : 0.85), vel: v }); } this.apoio[c] = nv;
    }
  }
}
const RAIZ_Z = [0.93, -0.95];

/* =====================================================================
   GESTOS: {dur, f(g, pose, animador, dt)}
   ===================================================================== */
export const GESTOS_MULA = {
  /** empina, abana as patas e desce batendo o chão */
  empinar: { dur: 1.75, f(g, p, a) {
    const e = linha(g.t, [[0, 0], [0.14, -0.14], [0.52, 1.05], [0.66, 1], [1.08, 0.96], [1.38, 0], [1.75, 0]]), al = Math.max(0, e), bate = pancada((g.t - 1.38) / 0.3);
    p.inclina += 0.86 * al - 0.1 * Math.max(0, -e) * 6 + 0; p.corpoY += 0.6 * al - 0.75 * Math.max(0, -e) - 0.12 * bate; p.corpoZ -= 0.62 * al; p.garupa += 0.2 * al; p.peito -= 0.1 * al; p.pescoco += 0.35 * al - 0.4 * bate; p.estica += 0.06 * al - 0.06 * bate; p.caudaEstica += 0.4 * al;
    [['frente_esq', 0], ['frente_dir', Math.PI]].forEach(([c, f]) => { p[c].y += (1.42 + 0.3 * Math.sin(g.t * 13 + f)) * al; p[c].z += (0.1 + 0.32 * Math.cos(g.t * 13 + f)) * al; p[c].toca += 1.15 * al; });
    if (g.em(0.3)) { a.fogo.v = 1.7; a.evento('relincho'); } if (g.em(1.38)) a.evento('casco', { px: a.x + 0.9 * Math.sin(p.gira), forca: 1.7, vel: 0 });
  } },
  /** bote: estica o pescoço e cospe uma língua de fogo */
  bote: { dur: 0.62, f(g, p, a) { const e = linha(g.t, [[0, 0], [0.12, -0.45], [0.26, 1.1], [0.38, 0.9], [0.62, 0]]); p.pescoco += 0.12 - 0.62 * e; p.peito += 0.1 * e; p.corpoZ += 0.24 * e; p.estica += 0.06 * e; if (g.em(0.17)) { a.fogo.v = 1.75; a.evento('bote'); } } },
  /** raspa a pata no chão, juntando raiva */
  raspar: { dur: 1.5, f(g, p, a) { const e = suave(0, 0.15, g.t) * (1 - suave(1.3, 1.5, g.t)), w = frac(g.t / 0.5), z = w < 0.42 ? mix(0.5, -0.42, w / 0.42) : mix(-0.42, 0.5, (w - 0.42) / 0.58), y = w < 0.42 ? 0 : 0.42 * Math.sin((Math.PI * (w - 0.42)) / 0.58); p.frente_esq.z += z * e; p.frente_esq.y += y * e + 0.02; p.frente_esq.toca += (w < 0.42 ? 0.5 * (w / 0.42) : 0.9 * Math.sin((Math.PI * (w - 0.42)) / 0.58)) * e; p.pescoco -= (0.42 + 0.08 * Math.sin(g.t * 12)) * e; p.inclina -= 0.05 * e; p.rola -= 0.03 * e; const n = Math.floor(g.t / 0.5); if (n !== g.n && g.t < 1.35) { g.n = n; a.evento('raspa', { px: a.x + 1.1 * Math.sin(p.gira), dir: -a.lado }); a.fogo.v = 1.25; } } },
  /** procura de um lado para o outro (com o quê, ninguém sabe) */
  procurar: { dur: 2.4, f(g, p) { const e = suave(0, 0.25, g.t) * (1 - suave(2.1, 2.4, g.t)); p.pescocoY += linha(g.t, [[0, 0], [0.35, 0.75], [0.95, 0.75], [1.25, -0.75], [1.95, -0.75], [2.3, 0]]); p.pescoco += (0.28 + 0.06 * Math.sin(g.t * 9)) * e; p.pescocoZ += 0.14 * Math.sin(g.t * 2.6) * e; } },
  /** bufa: a labareda estoura e o corpo dá um tranco */
  bufar: { dur: 0.6, f(g, p, a) { const e = pancada(g.t / 0.45); p.pescoco -= 0.24 * e; p.estica -= 0.03 * e; p.guizos += 0.2 * e; if (g.em(0.03)) { a.fogo.v = 1.55; a.evento('bufo'); } } },
  /** coice com as duas de trás */
  coice: { dur: 0.95, f(g, p, a) { const e = linha(g.t, [[0, 0], [0.16, -0.2], [0.36, 1.08], [0.46, 1], [0.78, 0], [0.95, 0]]), al = Math.max(0, e); p.inclina -= 0.55 * al; p.corpoY += 0.1 * al - 0.4 * Math.max(0, -e); p.corpoZ += 0.12 * al; p.garupa -= 0.25 * al; p.pescoco += 0.35 * al; for (const c of ['tras_esq', 'tras_dir']) { p[c].y += 1.35 * al; p[c].z -= 1.05 * al; p[c].toca += 1.3 * al; } if (g.em(0.36)) { a.fogo.v = 1.5; a.evento('coice'); } if (g.em(0.8)) a.evento('casco', { px: a.x - 0.9 * Math.sin(p.gira), forca: 1.3, vel: 0 }); } },
};
