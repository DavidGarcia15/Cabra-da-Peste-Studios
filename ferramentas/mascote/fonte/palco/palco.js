/* =====================================================================
   PALCO — onde os personagens atuam por cima da página
   ---------------------------------------------------------------------
   Um canvas transparente que não recebe cliques. A linha do chão e a
   escala são dadas em pixels, para o personagem pisar exatamente na
   beirada de um cartão, no rodapé ou no fim da janela.

   Mundo: x cresce para a direita a partir da borda esquerda do canvas,
   y = 0 é o chão, z vem para a frente. Uma unidade = `escala` pixels.
   ===================================================================== */
import * as THREE from 'three';
import { criarLuzes } from '../cena-estudio.js';
import { AtorUrubu } from '../urubu/ator.js';
import { Animador } from '../urubu/animador.js';
import { AtorMula } from '../mula/ator.js';
import { AnimadorMula } from '../mula/animador.js';
import { FogoDaMula } from '../mula/fogo.js';
import { PenasSoltas, Poeira, Riscos, Fagulhas, Foguinhos } from './particulas.js';
import { clamp, mix, suave } from '../comum/ritmo.js';

/** Níveis de qualidade: o site escolhe um e o palco pode descer se o aparelho sofrer.
    `pontos` = quantos pixels, em milhões, cabem no canvas: cena pequena sai nítida, cena larga não pesa. */
export const QUALIDADES = {
  alta: { dpr: 2, pontos: 2.2, sombra: 1024, detalhe: 2, penas: 48, poeira: 42, fagulhas: 70, fogo: 5, foguinhos: 14 },
  media: { dpr: 2, pontos: 1.3, sombra: 512, detalhe: 1, penas: 34, poeira: 28, fagulhas: 42, fogo: 4, foguinhos: 10 },
  leve: { dpr: 2, pontos: 0.55, sombra: 0, detalhe: 1, penas: 22, poeira: 16, fagulhas: 24, fogo: 3, foguinhos: 6 },
};
const DIST = 11;                              // distância da câmera, em unidades
const _qm = new THREE.Quaternion(), _eixoZ = new THREE.Vector3(0, 0, 1);

export class Palco {
  /** @param {HTMLElement} recipiente elemento posicionado pelo site, que recebe o canvas */
  constructor(recipiente, { qualidade = 'alta', aoEvento = () => {}, aleatorio = Math.random, guardarQuadro = false } = {}) {
    this.recipiente = recipiente; this.q = { ...QUALIDADES[qualidade] }; this.qualidade = qualidade; this.aoEvento = aoEvento; this.rnd = aleatorio;
    const canvas = document.createElement('canvas'); canvas.className = 'palco__canvas'; canvas.setAttribute('aria-hidden', 'true'); this.canvas = canvas;
    const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'default', preserveDrawingBuffer: guardarQuadro });
    r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1; r.setClearColor(0, 0);
    r.shadowMap.enabled = this.q.sombra > 0; r.shadowMap.type = THREE.PCFSoftShadowMap; this.r = r;
    this.cena = new THREE.Scene(); this.luz = criarLuzes(this.cena, r, { sombras: this.q.sombra > 0 });
    // a luz de brasa é a mesma da cabra, um pouco mais baixa: a pele escura do urubu ficava laranja
    this.luz.contra.intensity = 2.6; this.luz.contra.color.set('#ff9c58');
    if (this.q.sombra) this.luz.chave.shadow.mapSize.set(this.q.sombra, this.q.sombra);
    this.cena.add(this.luz.chave.target);
    this.camera = new THREE.PerspectiveCamera(20, 1, 1, 60); this.camera.matrixAutoUpdate = true;
    this.foco = { x: 0, novo: true, livre: true };
    this.penas = new PenasSoltas({ max: this.q.penas, detalhe: this.q.detalhe, aleatorio }); this.poeira = new Poeira({ max: this.q.poeira, aleatorio }); this.riscos = new Riscos({ aleatorio });
    this.cena.add(this.penas.grupo, this.poeira.malha, this.riscos.malha);
    this.vento = { x: 0, alvo: 0 };
    this.sombras = []; this.atores = []; this.extras = [];
    this.tremor = 0; this.t = 0; this.rodando = false; this.velocidade = 1; this._raf = 0; this._quadro = this._quadro.bind(this); this._medidas = { n: 0, soma: 0 };
    recipiente.appendChild(canvas);
  }

  /** Tamanho e chão em pixels da página. `escala` = pixels por unidade. */
  enquadrar({ largura, altura, chao = 0, escala = 80 }) {
    Object.assign(this, { largura, altura, chao, escala });
    const dpr = this.dpr = Math.min(window.devicePixelRatio || 1, this.q.dpr, Math.sqrt((this.q.pontos * 1e6) / (largura * altura))); this.r.setPixelRatio(dpr); this.r.setSize(largura, altura, false);
    this.canvas.style.width = `${largura}px`; this.canvas.style.height = `${altura}px`;
    this.W = largura / escala; this.H = altura / escala; this.foco.novo = true;
    this._camera(0);
  }
  /** pixels do canvas (da esquerda; de baixo para cima a partir do chão) -> unidades */
  u(px) { return px / this.escala; }
  px(u) { return u * this.escala; }

  /* câmera deslocada: segue o personagem sem mudar o lugar das coisas no plano da página */
  _camera(dt) {
    const alvo = this.atores.length ? this.atores.filter((a) => a.conta !== false).reduce((s, a, _, l) => s + clamp(a.anim.x, 0, this.W) / l.length, 0) : this.W / 2;
    const f = this.foco; if (f.novo) { f.x = alvo; f.novo = false; } else if (f.livre) f.x += (alvo - f.x) * (1 - Math.exp(-6 * dt));
    const cx = f.x, cy = 2.1, n = 1, k = n / DIST, y0 = -this.chao / this.escala + this.tremor * 0.035 * Math.sin(this.t * 74), y1 = y0 + this.H, c = this.camera;
    c.position.set(cx, cy, DIST); c.near = n; c.far = 60;
    c.projectionMatrix.makePerspective((0 - cx) * k, (this.W - cx) * k, (y1 - cy) * k, (y0 - cy) * k, n, 60); c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    const l = this.luz.chave; l.position.set(cx - 3.2, 4.2 + 1.1, 5); l.target.position.set(cx, 1.1, 0);
    for (const a of this.atores) Object.assign(a.anim.camera || {}, { x: cx, y: cy, z: DIST });
  }

  /** Coloca o urubu em cena. `modelo` = cena do GLB. */
  porUrubu(modelo) {
    const ator = new AtorUrubu(modelo, { detalhe: this.q.detalhe }); this.cena.add(modelo);
    const anim = new Animador(ator, { aleatorio: this.rnd, aoEvento: (n, d, a) => this._evento(n, d, a) });
    const reg = { nome: 'urubu', ator, anim, sombra: this._sombra(0.62) }; this.atores.push(reg); this.urubu = anim; this.urubuReg = reg;
    this.estado = { nivel: 1 }; return anim;
  }
  /** Coloca a mula em cena, escondida. Chamar antes da hora: as luzes e os shaders dela são preparados aqui. */
  porMula(modelo) {
    const ator = new AtorMula(modelo); this.cena.add(modelo); modelo.visible = false;
    const anim = new AnimadorMula(ator, { aleatorio: this.rnd, aoEvento: (n, d, a) => this._eventoMula(n, d, a) });
    const fogo = new FogoDaMula({ fitas: this.q.fogo, aleatorio: this.rnd }); this.cena.add(fogo.grupo); fogo.visivel = false;
    this.fagulhas = new Fagulhas({ max: this.q.fagulhas, aleatorio: this.rnd }); this.foguinhos = new Foguinhos({ max: this.q.foguinhos, aleatorio: this.rnd }); this.cena.add(this.fagulhas.malha, this.foguinhos.malha); this.extras.push(this.fagulhas, this.foguinhos);
    const sombra = this._sombra(1.75); this.atores.push({ nome: 'mula', ator, anim, sombra, conta: false, sombraVisivel: false }); this.mulaReg = this.atores.at(-1); this.mula = anim; this.fogoMula = fogo;
    if (this.q.sombra) { const c = this.luz.chave.shadow.camera; c.left = -4.6; c.right = 4.6; c.top = 3.8; c.bottom = -2.6; c.updateProjectionMatrix(); }
    return anim;
  }
  /** mostra ou esconde a mula (com fogo, luz e sombra) */
  mostrarMula(sim = true) { this.mulaReg.ator.modelo.visible = sim; this.mulaReg.sombraVisivel = sim; this.fogoMula.visivel = sim; this.mulaReg.conta = sim ? undefined : false; if (sim) this.fogoMula.zerar(); }
  _eventoMula(nome, d, a) {
    const f = d.forca ?? 1, chao = a.chao || 0, r = this.rnd, dir = -Math.sign(a.vx || a.lado);
    if (nome === 'casco') { if (d.px > -1 && d.px < this.W + 1) this.tremer(0.55 * f); this.poeira.baforada(d.px, chao, { n: f > 1.2 ? 9 : 3, forca: f * 1.15, dir: d.vel ? dir : 0, tam: 1.25 }); this.fagulhas.soltar(d.px, chao + 0.08, 0.3, { n: f > 1.2 ? 16 : 5, v: [dir * (d.vel || 0) * 0.18, 2.4 * f, 0.3], abre: 2.2 * f }); if (d.vel > 3 && r() < 0.85) this.foguinhos.acender(d.px, chao, { z: (r() - 0.5) * 0.4, tam: f }); }
    else if (nome === 'raspa') { this.tremer(0.5); this.poeira.baforada(d.px, chao, { n: 5, forca: 1.1, dir: d.dir }); this.fagulhas.soltar(d.px, chao + 0.08, 0.4, { n: 7, v: [d.dir * 2.4, 1.8, 0.4], abre: 1.3 }); }
    else if (nome === 'bote' || nome === 'relincho' || nome === 'bufo') { this.fogoMula.jato = nome === 'bufo' ? 0.7 : 1.15; const c = this.fogoMula.centro; this.fagulhas.soltar(c.x, c.y, c.z, { n: 14, v: [a.vx * 0.5 + a.lado * (nome === 'bote' ? 4 : 0.6), 2.4, 0.4], abre: 2.4, leve: true, dura: 0.95, tam: 1.15 }); }
    this.aoEvento(`mula_${nome}`, d, a);
  }
  /** o chão treme: `k` = 1 é um casco pesado do lado; assenta sozinho */
  tremer(k = 1) { this.tremor = Math.max(this.tremor, k); }
  vestir(estado) { this.estado = { nivel: 1, tortas: 0, curativo: false, ...estado }; this.urubu.ator.vestir(this.estado); }

  _sombra(raio) {
    const mat = new THREE.ShaderMaterial({ uniforms: { uForca: { value: 0.5 } }, transparent: true, depthWrite: false,
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'varying vec2 vUv; uniform float uForca; void main() { float a = smoothstep(1.0, 0.0, length(vUv)); gl_FragColor = vec4(0.05, 0.02, 0.01, a * a * uForca); }' });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), mat); m.renderOrder = -3; m.userData.raio = raio; this.cena.add(m); return m;
  }

  /* o que os personagens avisam: vira partícula aqui e som no site */
  _evento(nome, d, a) {
    const f = d.forca ?? 1, chao = a.chao ?? 0, dir = -Math.sign(a.vx || 0);
    if (nome === 'passo' && f > 0.5) this.poeira.baforada(d.px ?? d.x, chao, { n: 2, forca: f * 0.75, dir });
    else if (nome === 'poeira') this.poeira.baforada(d.px ?? d.x, chao, { n: 2, forca: f, dir: d.dir ?? dir });
    else if (nome === 'decolou') this.poeira.baforada(d.x, chao, { n: 6, forca: 0.9 });
    else if (nome === 'pousou') this.poeira.baforada(d.x, chao, { n: 4, forca: 0.7 });
    else if (nome === 'caiu') this.poeira.baforada(d.x + Math.sign(a.direcao.v) * 0.6, chao, { n: 8, forca: 1.2, dir });
    else if (nome === 'penas') this.soltarPenas(d.n, { ...d, enfeite: true });
    else if (nome === 'tosse') this.fumaca({ n: 3, forca: f, bico: true });
    else if (nome === 'espirro') this.poeira.baforada(d.x + Math.sin(a.direcao.v) * 0.4, (a.y || 0) + 1.5, { n: 3, forca: 0.45, z: 0.8, cor: '#cdbd9e', sobe: 0.5 });
    this.aoEvento(nome, d, a);
  }

  /** Penas que saem do lugar em que estavam no corpo. `enfeite` não deixa falha. */
  soltarPenas(n, { forca = 1, enfeite = false, lado = 0, lenta = false, lista = null, sopro = [0, 0] } = {}) {
    const pl = this.urubu.ator.penas, r = this.rnd, alvo = { pos: new THREE.Vector3(), q: new THREE.Quaternion(), s: new THREE.Vector3() };
    let cand = lista || pl.pontos.filter((p) => p.presente && p.grupo !== 'topete' && p.grupo !== 'coxa' && (!lado || !p.lado || (p.lado === 'esq') === lado > 0));
    for (let i = 0; i < n && cand.length; i++) {
      const p = lista ? cand[i] : cand[Math.floor(r() * cand.length)]; if (!p) break;
      pl.noMundo(p, alvo); if (alvo.s.y < 0.05) continue;
      if (!enfeite) p.presente = false;
      const dx = alvo.pos.x - this.urubu.x, ang = (r() - 0.5) * 1.2;
      this.penas.chao = this.urubu.chao; const cor = new THREE.Color(); pl.malhas[p.perfil].m.getColorAt(p.k, cor);
      this.penas.soltar({ perfil: p.perfil, pos: alvo.pos, q: alvo.q, s: alvo.s, cor, lenta, dura: lenta ? 3.4 : 4.2, v: lenta ? [dx * 0.6, 0.5, 0.5] : [(dx * 2.2 + ang * 2) * forca + sopro[0], (1.6 + r() * 2.6) * forca + sopro[1], (0.4 + r() * 1.3) * forca] });
    }
  }
  /** Fumacinha escura saindo dele (chamuscado) ou do bico */
  fumaca({ n = 1, forca = 0.5, bico = false } = {}) { const u = this.urubu, s = Math.sin(u.direcao.v); this.poeira.baforada(u.x + (bico ? s * 0.45 : (this.rnd() - 0.5) * 0.5), (u.y || 0) + (bico ? 1.75 : 1.05 + this.rnd() * 0.6), { n, forca: bico ? 0.4 + 0.2 * forca : forca, dir: bico ? Math.sign(s) || 0 : 0, z: bico ? 0.85 : 0.2, cor: '#63564c', sobe: 1.7, tam: bico ? 0.85 : 1.05 }); }
  /** Uma pena que desce sozinha, devagar, sem dono */
  penaPerdida(x, y, { dura = 5 } = {}) {
    const r = this.rnd; this.penas.chao = this.urubu.chao;
    this.penas.soltar({ perfil: 'longa', pos: new THREE.Vector3(x, y, 0.4), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, r() * 6, 0)), s: new THREE.Vector3(1, 1, 1).multiplyScalar(0.8), v: [0, 0, 0], lenta: true, dura });
  }
  /* A pena da história: uma só, que ele acha no chão, leva no bico, põe de volta e perde outra vez */
  penaNoChao(x, { z = 0.62, lado = 1 } = {}) {
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2 - 0.3, 0, -1.25 * lado, 'YXZ')), pos = new THREE.Vector3(x - 0.3 * lado, this.urubu.chao + 0.05, z);
    this.pena = this.penas.soltar({ perfil: 'longa', pos, q, s: new THREE.Vector3(1, 1, 1).multiplyScalar(0.92), v: [0, 0, 0] }); this.pena.dobra = 0.3; this.pena.segue = () => {}; return this.pena;
  }
  /** `sim`: vai para o bico (ela sobe até ele num instante); senão, o bico só abre e ela fica onde está */
  penaNoBico(sim = true, { lado = 1 } = {}) {
    const a = this.pena, cab = this.urubu.ator.no.cabeca; if (!a) return; if (!sim) { a.segue = () => {}; return; }
    const p0 = a.pos.clone(), q0 = a.q.clone(), alvo = new THREE.Vector3(), qa = new THREE.Quaternion(), vira = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.1, 0.12 * lado, -1.45 * lado)); let t = 0;      // atravessada, presa pela haste, como quem leva uma flor na boca
    a.segue = (_, dt) => { t += dt; const k = suave(0, 0.12, t); cab.getWorldQuaternion(qa).multiply(vira); alvo.set(-0.15 * lado, -0.135, 0.5); cab.localToWorld(alvo); a.pos.copy(p0).lerp(alvo, k); a.q.copy(q0).slerp(qa, k); };
  }
  /** espeta a pena no corpo, do lado em que o bico está. Fica torta, claro. */
  devolverPena() {
    const a = this.pena, u = this.urubu, corpo = u.ator.no.quadril; if (!a) return; const s = Math.sign(corpo.worldToLocal(a.pos.clone()).x) || 1;
    const p0 = corpo.worldToLocal(a.pos.clone()), inv = corpo.getWorldQuaternion(new THREE.Quaternion()).invert(), q0 = inv.multiply(a.q.clone()), p1 = new THREE.Vector3(0.3 * s, 0.42, 0.3), q1 = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.42, 0.3 * s, -0.95 * s)), qa = new THREE.Quaternion(); let t = 0;
    a.segue = (_, dt) => { t += dt; const k = suave(0, 0.2, t), x = Math.max(0, t - 0.18), mola = Math.exp(-5 * x) * Math.sin(x * 30) * 0.35 * suave(0.18, 0.2, t); a.pos.copy(p0).lerp(p1, k); corpo.localToWorld(a.pos); corpo.getWorldQuaternion(qa); a.q.copy(q0).slerp(q1, k).premultiply(qa).multiply(_qm.setFromAxisAngle(_eixoZ, mola)); };
  }
  /** e lá se vai ela de novo */
  cairPena({ v = [0, 2.2, 1.2] } = {}) { const a = this.pena; if (!a) return; this.pena = null; a.segue = null; a.t = 0; a.noChao = 0; a.cai = 0.42; a.dura = 5; a.v.set(...v); this.penas.chao = this.urubu.chao; }
  /** Depena até `nivel` ao longo de `dur` segundos (as penas voam de verdade) */
  depenar(nivel, { dur = 1, forca = 1.4, sopro = [0, 0] } = {}) { const pl = this.urubu.ator.penas, lista = pl.queCairiam(nivel); this._depena = { lista, i: 0, t: 0, dur, forca, sopro, nivel, de: pl.nivel }; }

  passo(dt) {
    this.t += dt; this.tremor *= Math.exp(-7 * dt); const v = this.vento; v.x += (v.alvo - v.x) * (1 - Math.exp(-5 * dt)); v.alvo *= Math.exp(-2.2 * dt); this.penas.vento.set(v.x, Math.abs(v.x) * 0.12, 0);
    for (const a of this.atores) a.anim.passo(dt);
    const d = this._depena;
    if (d) {
      d.t += dt; this.urubu.ator.penas.rarear(mix(d.de, d.nivel, clamp(d.t / d.dur, 0, 1))); const ate = Math.floor(suave(0, 1, d.t / d.dur) * d.lista.length);
      if (ate > d.i) { const max = this.q.penas, tudo = d.lista.slice(d.i, ate), voa = tudo.filter((_, k) => k % Math.max(1, Math.ceil(d.lista.length / max)) === 0); this.soltarPenas(voa.length, { lista: voa, forca: d.forca, sopro: d.sopro }); for (const p of tudo) p.presente = false; d.i = ate; this.urubu.ator.pintarPele(); this.aoEvento('depenando', { n: tudo.length }, this.urubu); }
      if (d.t >= d.dur) this._depena = null;
    }
    if (this.mula) {
      const m = this.mula, reg = this.mulaReg, F = this.fogoMula, ligada = reg.ator.modelo.visible; reg.ator.modelo.updateMatrixWorld(true);
      if (ligada) { F.passo(dt, reg.ator.nos.boca, this.camera.position, { forca: m.pose.fogo, clarao: m.pose.clarao, chao: m.chao }); reg.ator.uBrasa.value = mix(0.75, 1.15, F.treme - 0.5) * (0.8 + 0.25 * m.pose.fogo); this._fag = (this._fag || 0) + dt * (5 + Math.abs(m.vx) * 1.6) * m.pose.fogo; while (this._fag > 1) { this._fag--; this.fagulhas.soltar(F.centro.x + (this.rnd() - 0.5) * 0.3, F.centro.y + this.rnd() * 0.3, F.centro.z, { n: 1, v: [m.vx * 0.25, 1.5, 0.1], abre: 1.1, leve: true, dura: 1.0 }); } if (Math.abs(m.vx) > 3 && m.x > -2 && m.x < this.W + 2) v.alvo = clamp(m.vx * 0.42, -4, 4); }
      else F.passo(0, reg.ator.nos.boca, this.camera.position, {});
      this.fagulhas.chao = this.urubu?.chao || 0;
    }
    for (const a of this.atores) {                                         // riscos de velocidade atrás de quem corre
      const vel = Math.abs(a.anim.vx || 0); if (vel < 5.2 || a.conta === false || a.anim.x < -1 || a.anim.x > this.W + 1) continue;
      a._r = (a._r || 0) + dt * (vel - 4) * 3; while (a._r > 1) { a._r--; const s = Math.sign(a.anim.vx), g = a.nome === 'mula'; this.riscos.soltar(a.anim.x - s * (g ? 2.2 : 0.9), (a.anim.y || a.anim.chao || 0) + 0.35, s, { espalha: g ? 2.2 : 1.7 }); }
    }
    this.penas.passo(dt); this.poeira.passo(dt); this.riscos.passo(dt); for (const e of this.extras) e.passo(dt);
    for (const a of this.atores) {
      const alto = Math.max(0, a.anim.pose.y - (a.anim.chao || 0)) + (a.nome === 'mula' ? Math.max(0, a.anim.pose.corpoY) * 1.2 : 0), s = a.sombra, k = (1 - clamp(alto / 2.4, 0, 1)) * (1 - clamp(a.anim.peso?.voar.v || 0, 0, 1));
      s.position.set(a.anim.pose.x + (a.sombraX || 0), (a.anim.chao || 0) + 0.004, 0.02); s.scale.set(s.userData.raio * mix(0.6, 1, k), 1, Math.min(0.85, s.userData.raio * 0.8) * mix(0.6, 1, k)); s.material.uniforms.uForca.value = 0.55 * k * k * (a.anim.opaco ?? 1); s.visible = k > 0.02 && a.sombraVisivel !== false;
    }
    this._camera(dt); this.aoQuadro?.(dt);
  }
  desenhar() { this.r.render(this.cena, this.camera); }

  /** Compila os materiais antes de aparecer, sem travar a página */
  async preparar() { try { await this.r.compileAsync(this.cena, this.camera); } catch { /* compila na hora */ } }
  /** Onde está o alto da cabeça do urubu, em pixels do canvas (de cima para baixo). Serve para o balão. */
  topoUrubu() {
    const cab = this.urubu.ator.no.cabeca, v = (this._topo ||= new THREE.Vector3()); cab.getWorldPosition(v); v.y += 0.56; const c = this.camera.position, k = DIST / (DIST - v.z);
    return { x: this.px(c.x + (v.x - c.x) * k), y: this.altura - this.chao - this.px(c.y + (v.y - c.y) * k) };
  }
  /** O ponto (em pixels do canvas) está em cima do urubu? */
  acertou(x, y) { if (!this.urubu) return false; const a = this.urubu, cx = this.px(a.x), cy = this.altura - this.chao - this.px(a.y + 1.15); return Math.hypot((x - cx) / this.px(0.85), (y - cy) / this.px(1.35)) < 1; }
  /** Deixa o palco vazio e pronto para outra cena */
  limpar() {
    this._depena = null; this.pena = null; this.tremor = 0; this.vento.x = this.vento.alvo = 0; this.penas.limpar(); this.poeira.limpar(); this.riscos.limpar(); for (const e of this.extras) e.limpar();
    if (this.mula) { this.mula.pararGestos(); this.mula.frear(); this.mostrarMula(false); }
    const u = this.urubu; if (u) { u.pararGestos(); u.calar(); u.parar(); u.esperas = []; u.resmungo = 0; u.empoleirado = 0; u.inquietude = 1; u.panico = 0; u.expressao('neutra'); u.olhar('visitante'); u.por({ x: -6, y: 0, gira: 0 }); }
  }

  /* ---------- relógio ---------- */
  iniciar() { if (this.rodando) return; this.rodando = true; this._ant = performance.now(); this._raf = requestAnimationFrame(this._quadro); }
  parar() { this.rodando = false; cancelAnimationFrame(this._raf); }
  _quadro(agora) {
    if (!this.rodando) return; this._raf = requestAnimationFrame(this._quadro); if (agora - this._ant < 9.5) return;                       // telas de 120 Hz ou mais: metade dos quadros basta
    const real = (agora - this._ant) / 1000; this._ant = agora; const dt = clamp(real, 0.001, 0.05) * this.velocidade;
    this.passo(dt); this.desenhar(); this._medir(real);
  }
  /* aparelho sofrendo: baixa a resolução em vez de engasgar (de uma vez, se estiver muito mal); se nem assim, avisa o site (evento "lento") */
  _medir(dt) {
    const m = this._medidas; if (dt > 0.25) return; m.n++; m.soma += dt; if (m.n < 45 && m.soma < 2.5) return;
    const media = this.mediaQuadro = m.soma / m.n; m.n = m.soma = 0; if (media <= 0.03) { m.ruins = 0; return; }
    if (this.dpr > 0.85) { this.q.dpr = media > 0.06 ? 0.85 : Math.max(0.85, this.dpr * 0.75); this.enquadrarDeNovo(); } else if (media > 0.05 && (m.ruins = (m.ruins || 0) + 1) >= 2) { m.ruins = 0; this.aoEvento('lento', { media }); }
  }
  /** Cena nova: se a última correu folgada, recupera um degrau da nitidez que tinha baixado. Chamar antes de `enquadrar`. */
  tomarFolego() { const cheio = QUALIDADES[this.qualidade].dpr; if (this.q.dpr < cheio && this.mediaQuadro && this.mediaQuadro < 0.02) this.q.dpr = Math.min(cheio, this.q.dpr / 0.75); this._medidas.n = this._medidas.soma = 0; }
  enquadrarDeNovo() { const f = this.foco.x; this.enquadrar(this); this.foco.x = f; this.foco.novo = false; }

  liberar() {
    this.parar(); this.urubu?.pararGestos(); this.urubu?.ator.liberar(); for (const e of this.extras) e.liberar?.(); this.fogoMula?.liberar(); this.penas.liberar(); this.poeira.liberar(); this.riscos.liberar();
    this.cena.environment?.dispose(); this.cena.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) [].concat(o.material).forEach((m) => m.dispose()); if (o.shadow?.map) o.shadow.map.dispose(); });
    this.r.dispose(); this.r.forceContextLoss(); this.canvas.remove(); this.atores = []; this.extras = []; this.urubu = this.mula = null;
  }
}
