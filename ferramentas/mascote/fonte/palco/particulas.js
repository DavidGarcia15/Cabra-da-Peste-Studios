/* =====================================================================
   Partículas do palco: penas soltas, poeira e riscos de velocidade.
   Tudo em lotes de tamanho fixo (nada é criado durante a cena).
   ===================================================================== */
import * as THREE from 'three';
import { geometriaPena, materialPena } from '../urubu/penas.js';
import { TAU, clamp, mix, suave } from '../comum/ritmo.js';

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _e = new THREE.Euler(), _c = new THREE.Color();

/* ---------- penas soltas ---------- */
export class PenasSoltas {
  constructor({ max = 44, detalhe = 1, aleatorio = Math.random } = {}) {
    this.rnd = aleatorio; this.vento = new THREE.Vector3(); this.chao = 0; this.vivas = 0;
    this.material = materialPena({ brilhoBorda: 0.8 }); this.material.side = THREE.DoubleSide;
    this.grupo = new THREE.Group(); this.grupo.name = 'penas_soltas';
    this.lotes = {};
    for (const perfil of ['folha', 'remige']) {
      const n = Math.ceil(max / 2), geo = geometriaPena(perfil, detalhe), m = new THREE.InstancedMesh(geo, this.material, n);
      const dobra = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2); geo.setAttribute('aDobra', dobra);
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); dobra.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.castShadow = false;
      const lista = Array.from({ length: n }, () => ({ viva: false, pos: new THREE.Vector3(), v: new THREE.Vector3(), q: new THREE.Quaternion(), s: new THREE.Vector3() }));
      _m.makeScale(0, 0, 0); for (let i = 0; i < n; i++) { m.setMatrixAt(i, _m); m.setColorAt(i, _c.setRGB(1, 1, 1)); }
      this.lotes[perfil] = { m, dobra, lista, prox: 0 }; this.grupo.add(m);
    }
  }
  /** Solta uma pena. `de` = {pos, q, s} no mundo; `v` = velocidade de saída */
  soltar({ perfil = 'folha', pos, q, s, v = [0, 1, 0], cor = null, lenta = false, dura = 5 }) {
    const l = this.lotes[perfil], i = l.prox; l.prox = (i + 1) % l.lista.length;
    const a = l.lista[i], r = this.rnd;
    a.viva = true; a.t = 0; a.pos.copy(pos); a.q.copy(q); a.s.copy(s); a.v.set(...v); a.fase = r() * TAU; a.w = 2.1 + r() * 1.5; a.amp = 0.5 + r() * 0.5; a.giro = (r() - 0.5) * 3.2; a.cai = lenta ? 0.42 : 0.62 + r() * 0.5; a.rumo = r() * TAU; a.dura = dura * (0.8 + r() * 0.5); a.dobra = 0.15 + r() * 0.35; a.noChao = 0; a.rola = (r() - 0.5) * 9;
    l.m.setColorAt(i, cor || _c.setRGB(1, 1, 1)); l.m.instanceColor.needsUpdate = true;
    return a;
  }
  passo(dt) {
    this.vivas = 0;
    for (const { m, dobra, lista } of Object.values(this.lotes)) {
      let mexeu = false;
      lista.forEach((a, i) => {
        if (!a.viva) return; mexeu = true; this.vivas++; a.t += dt;
        const calma = 1 - Math.exp(-2.4 * a.t), arr = Math.exp(-2.6 * dt), osc = Math.sin(a.t * a.w + a.fase);
        if (!a.noChao) {
          // primeiro o arranco, depois a queda em zigue-zague de folha seca
          a.v.x = a.v.x * arr + (Math.cos(a.t * a.w + a.fase) * a.amp * a.w * 0.42 * calma + this.vento.x) * (1 - arr);
          a.v.z = a.v.z * arr + (Math.sin(a.t * a.w * 0.6 + a.fase) * 0.25 * calma + this.vento.z) * (1 - arr);
          a.v.y = a.v.y * arr + (-a.cai * (0.55 + 0.9 * Math.abs(Math.cos(a.t * a.w + a.fase))) + this.vento.y) * (1 - arr);
          a.pos.addScaledVector(a.v, dt);
          a.rumo += a.giro * dt * (0.4 + 0.6 * (1 - calma));
          _q2.setFromEuler(_e.set(Math.PI / 2 + osc * 0.75 * a.amp, a.rumo, Math.cos(a.t * a.w + a.fase) * 0.9 * a.amp + a.rola * (1 - calma) * a.t, 'YXZ'));
          _q.copy(a.q).slerp(_q2, suave(0, 0.55, a.t));
          if (a.pos.y < this.chao + 0.03 && a.v.y < 0) { a.pos.y = this.chao + 0.03; a.noChao = a.t; a.qf = _q.clone(); }
        } else {
          const k = Math.exp(-5 * dt); a.v.x = a.v.x * k + this.vento.x * 0.8 * (1 - k); a.pos.x += a.v.x * dt; a.pos.y = this.chao + 0.03 + Math.abs(a.v.x) * 0.03;
          a.rumo += a.v.x * dt * 1.5; _q2.setFromEuler(_e.set(Math.PI / 2 - 0.12, a.rumo, 0.1, 'YXZ')); _q.copy(a.qf).slerp(_q2, suave(0, 0.3, a.t - a.noChao));
          if (Math.abs(this.vento.x) > 3 && this.rnd() < dt * 3) { a.noChao = 0; a.v.y = 1.6; a.q.copy(_q); a.t = 0.4; }
        }
        const some = 1 - suave(a.dura - 0.7, a.dura, a.t);
        if (a.t >= a.dura) { a.viva = false; _m.makeScale(0, 0, 0); } else _m.compose(a.pos, _q, _s.copy(a.s).multiplyScalar(some));
        m.setMatrixAt(i, _m); dobra.array[i * 2] = a.dobra * osc; dobra.array[i * 2 + 1] = a.dobra;
      });
      if (mexeu) { m.instanceMatrix.needsUpdate = true; dobra.needsUpdate = true; }
    }
  }
  liberar() { for (const { m } of Object.values(this.lotes)) { m.geometry.dispose(); m.dispose(); } this.material.dispose(); }
}

/* ---------- poeira (também serve de fumaça) ---------- */
const VERT = `
  attribute vec4 aLugar; attribute vec4 aDados; attribute vec3 aCor; varying vec2 vUv; varying float vAlfa; varying float vSem; varying vec3 vCor;
  void main() {
    vUv = uv * 2.0 - 1.0; vAlfa = aDados.x; vSem = aDados.z; vCor = aCor;
    float c = cos(aDados.y), s = sin(aDados.y); vec2 e = mat2(c, s, -s, c) * position.xy * aLugar.w;
    vec4 mv = viewMatrix * vec4(aLugar.xyz, 1.0); mv.xy += e * vec2(1.0, aDados.w); gl_Position = projectionMatrix * mv;
  }`;
const FRAG_PO = `
  varying vec2 vUv; varying float vAlfa; varying float vSem; varying vec3 vCor;
  float h(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1)) + vSem) * 45758.5453); }
  float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
  void main() {
    float r = length(vUv), v = n(vUv * 2.3 + vSem) * 0.6 + n(vUv * 5.1 - vSem) * 0.4;
    float a = smoothstep(1.0, 0.25, r + (v - 0.5) * 0.85) * vAlfa; if (a < 0.004) discard;
    vec3 c = vCor * (0.78 + 0.45 * smoothstep(-0.7, 0.9, vUv.y + v * 0.5));
    gl_FragColor = vec4(c * a, a);
  }`;

class Lote {
  constructor(max, frag, { soma = false } = {}) {
    this.max = max; this.prox = 0; this.vivas = 0;
    const g = new THREE.InstancedBufferGeometry(), base = new THREE.PlaneGeometry(2, 2); g.index = base.index; g.attributes.position = base.attributes.position; g.attributes.uv = base.attributes.uv; g.instanceCount = max;
    this.lugar = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); this.dados = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); this.cor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3);
    for (const a of [this.lugar, this.dados, this.cor]) a.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('aLugar', this.lugar); g.setAttribute('aDados', this.dados); g.setAttribute('aCor', this.cor);
    // cor já multiplicada pela transparência; `soma` só acrescenta luz, sem escurecer a página por baixo
    this.mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: frag, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: soma ? THREE.OneFactor : THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: soma ? THREE.ZeroFactor : THREE.OneFactor, blendDstAlpha: soma ? THREE.OneFactor : THREE.OneMinusSrcAlphaFactor });
    this.malha = new THREE.Mesh(g, this.mat); this.malha.frustumCulled = false; this.malha.visible = false;
    this.lista = Array.from({ length: max }, () => ({ viva: false }));
  }
  nova() { const i = this.prox; this.prox = (i + 1) % this.max; const a = this.lista[i]; a.viva = true; a.t = 0; return a; }
  gravar(i, x, y, z, tam, alfa, giro, sem, alonga, cor) { this.lugar.setXYZW(i, x, y, z, tam); this.dados.setXYZW(i, alfa, giro, sem, alonga); if (cor) this.cor.setXYZ(i, cor.r, cor.g, cor.b); }
  fim() { this.malha.visible = this.vivas > 0; if (this.vivas > 0) { this.lugar.needsUpdate = this.dados.needsUpdate = this.cor.needsUpdate = true; } }
  liberar() { this.malha.geometry.dispose(); this.mat.dispose(); }
}

export class Poeira extends Lote {
  constructor({ max = 42, aleatorio = Math.random } = {}) { super(max, FRAG_PO); this.rnd = aleatorio; this.malha.renderOrder = 3; }
  baforada(x, y, { n = 4, forca = 1, dir = 0, z = 0.1, cor = '#a87c50', sobe = 0.6, tam = 1 } = {}) {
    const r = this.rnd;
    for (let k = 0; k < n; k++) { const a = this.nova(); a.x = x + (r() - 0.5) * 0.35 * forca; a.y = y + 0.05 + r() * 0.1; a.z = z + (r() - 0.5) * 0.4; a.vx = dir * (0.6 + r() * 1.4) * forca + (r() - 0.5) * 1.1 * forca; a.vy = (0.25 + r() * 0.75) * sobe * forca; a.tam = (0.1 + r() * 0.12) * tam * mix(0.7, 1.2, forca); a.cresce = (0.45 + r() * 0.5) * tam * forca; a.dura = 0.5 + r() * 0.5; a.alfa = (0.34 + r() * 0.24) * clamp(forca, 0.35, 1); a.giro = r() * TAU; a.vg = (r() - 0.5) * 1.6; a.sem = r() * 50; a.cor = new THREE.Color(cor).multiplyScalar(0.75 + r() * 0.4); }
  }
  passo(dt) {
    this.vivas = 0;
    this.lista.forEach((a, i) => {
      if (!a.viva) { this.gravar(i, 0, -99, 0, 0, 0, 0, 0, 1); return; }
      a.t += dt; if (a.t > a.dura) { a.viva = false; this.gravar(i, 0, -99, 0, 0, 0, 0, 0, 1); return; }
      this.vivas++; const u = a.t / a.dura, k = Math.exp(-3.2 * dt); a.vx *= k; a.vy *= Math.exp(-1.6 * dt); a.x += a.vx * dt; a.y += a.vy * dt; a.giro += a.vg * dt;
      this.gravar(i, a.x, a.y, a.z, a.tam + a.cresce * (1 - Math.pow(1 - u, 2)), a.alfa * suave(0, 0.12, u) * Math.pow(1 - u, 1.4), a.giro, a.sem, 0.82, a.cor);
    });
    this.fim();
  }
}

/* ---------- riscos de velocidade ---------- */
const FRAG_RISCO = `varying vec2 vUv; varying float vAlfa; varying vec3 vCor; varying float vSem;
  void main() { float a = smoothstep(1.0, 0.0, abs(vUv.y)) * smoothstep(-1.0, 0.7, vUv.x) * smoothstep(1.0, 0.92, vUv.x) * vAlfa; gl_FragColor = vec4(vCor * a, a); }`;
export class Riscos extends Lote {
  constructor({ max = 18, aleatorio = Math.random } = {}) { super(max, FRAG_RISCO); this.rnd = aleatorio; this.malha.renderOrder = -2; }
  soltar(x, y, dir, { n = 1, espalha = 1.6, cor = '#f3dfba' } = {}) { const r = this.rnd; for (let k = 0; k < n; k++) { const a = this.nova(); a.x = x - dir * r() * 0.8; a.y = y + r() * espalha; a.dir = dir; a.tam = 0.5 + r() * 0.8; a.dura = 0.16 + r() * 0.14; a.alfa = 0.2 + r() * 0.25; a.fino = 0.014 + r() * 0.016; a.cor = new THREE.Color(cor); } }
  passo(dt) {
    this.vivas = 0;
    this.lista.forEach((a, i) => {
      if (!a.viva || (a.t += dt) > a.dura) { a.viva = false; this.gravar(i, 0, -99, 0, 0, 0, 0, 0, 1); return; }
      this.vivas++; const u = a.t / a.dura; this.gravar(i, a.x - a.dir * u * 0.6, a.y, -0.6, a.tam, a.alfa * Math.sin(Math.PI * u), a.dir > 0 ? 0 : Math.PI, 0, a.fino, a.cor);
    });
    this.fim();
  }
}
export { Lote, VERT };
