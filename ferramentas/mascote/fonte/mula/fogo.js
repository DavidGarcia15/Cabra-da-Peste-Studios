/* =====================================================================
   O FOGO DA MULA
   ---------------------------------------------------------------------
   Cada labareda é uma fita que passa pelos lugares por onde a chama
   subiu: a base fica na boca do pescoço e a ponta fica onde a boca
   estava há meio segundo, mais o que o ar quente subiu. Parada, a
   chama sobe reta; no galope, escorre para trás sozinha.
   O desenho (línguas, miolo claro) é feito no fragment shader.
   ===================================================================== */
import * as THREE from 'three';
import { TAU, clamp, mix, suave } from '../comum/ritmo.js';

const SEGS = 20;
/* [desvio de lado, desvio para a frente, vida, largura, saída, semente] */
const FITAS = [
  [0, 0, 1, 1, 1, 0.0],
  [0.13, 0.05, 0.8, 0.62, 1.12, 3.1],
  [-0.13, 0.06, 0.74, 0.6, 1.05, 7.7],
  [0.05, -0.13, 0.62, 0.55, 0.8, 12.3],
  [-0.03, 0.15, 0.5, 0.46, 1.25, 17.9],
];
const VERT = `
  attribute vec3 aFita; varying vec2 vUv; varying float vSem; varying float vLongo;
  void main() { vUv = vec2(uv.x * 2.0 - 1.0, uv.y); vSem = aFita.x; vLongo = aFita.y; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`;
export const RUIDO = `
  float h21(vec2 p) { p = fract(p * vec2(127.34, 311.7)); p += dot(p, p + 34.45); return fract(p.x * p.y); }
  float ru(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
  vec3 corFogo(float d) {
    vec3 c = mix(vec3(0.72, 0.1, 0.03), vec3(0.98, 0.33, 0.06), smoothstep(0.02, 0.24, d));
    c = mix(c, vec3(1.0, 0.63, 0.14), smoothstep(0.3, 0.52, d)); return mix(c, vec3(1.0, 0.93, 0.62), smoothstep(0.66, 0.95, d));
  }`;
const FRAG = `
  varying vec2 vUv; varying float vSem; varying float vLongo; uniform float uT; uniform float uForca; ${RUIDO}
  void main() {
    float s = vUv.y, u = vUv.x, corre = vLongo * 1.15 - uT * 3.4;
    float cobra = (ru(vec2(vSem, corre * 0.8)) - 0.5) * 1.25 * smoothstep(0.08, 0.7, s); u += cobra;
    float v = ru(vec2(u * 1.7 + vSem, corre * 1.6)) * 0.62 + ru(vec2(u * 3.6 - vSem, corre * 3.3)) * 0.38;
    float perfil = pow(max(0.0, 1.0 - s), 0.62) * (0.6 + 0.75 * smoothstep(0.0, 0.32, s));
    float d = 1.0 - abs(u) / max(perfil, 0.001);
    d = d * mix(1.15, 0.95, s) + (v - 0.52) * mix(0.35, 1.75, s) + 0.18 * (1.0 - s);
    float a = smoothstep(0.0, 0.1, d) * smoothstep(1.0, 0.86, s) * smoothstep(0.0, 0.05, s) * smoothstep(1.0, 0.78, abs(vUv.x)) * smoothstep(0.0, 0.05, uForca);
    if (a < 0.004) discard;
    vec3 c = corFogo(d * mix(1.12, 0.7, s)); gl_FragColor = vec4(c * a, a * 0.94);
  }`;
const PREMULT = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor };
/* só acrescenta luz: não escurece a página por baixo */
const SOMA = { ...PREMULT, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };

const _d = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _l = new THREE.Vector3(), _f = new THREE.Vector3(), _cam = new THREE.Vector3();

export class FogoDaMula {
  constructor({ fitas = 5, luz = true, aleatorio = Math.random } = {}) {
    this.fitas = FITAS.slice(0, fitas); this.rnd = aleatorio; this.t = aleatorio() * 20; this.forca = 1; this.visivel = true; this.treme = 1; this.jato = 0;
    const n = this.fitas.length, nv = (SEGS + 1) * 2 * n, uv = new Float32Array(nv * 2), fita = new Float32Array(nv * 3), ind = [];
    this.fitas.forEach((f, k) => { for (let i = 0; i <= SEGS; i++) for (let j = 0; j < 2; j++) { const v = (k * (SEGS + 1) + i) * 2 + j; uv.set([j, i / SEGS], v * 2); fita.set([f[5], 0, k], v * 3); } for (let i = 0; i < SEGS; i++) { const a = (k * (SEGS + 1) + i) * 2; ind.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } });
    const g = new THREE.BufferGeometry(); this.pos = new THREE.BufferAttribute(new Float32Array(nv * 3), 3).setUsage(THREE.DynamicDrawUsage); this.atrFita = new THREE.BufferAttribute(fita, 3).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', this.pos); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('aFita', this.atrFita); g.setIndex(ind);
    this.mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { uT: { value: 0 }, uForca: { value: 1 } }, side: THREE.DoubleSide, ...PREMULT });
    this.malha = new THREE.Mesh(g, this.mat); this.malha.frustumCulled = false; this.malha.renderOrder = 5; this.malha.name = 'fogo';
    const brilho = (frag) => new THREE.ShaderMaterial({ uniforms: { uA: { value: 0 } }, vertexShader: 'varying vec2 vUv; void main() { vUv = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: `varying vec2 vUv; uniform float uA; void main() { ${frag} }`, ...SOMA });
    this.halo = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), brilho('float r = length(vUv), a = pow(max(0.0, 1.0 - r), 2.2) * uA; gl_FragColor = vec4(vec3(1.0, 0.42, 0.13) * a, a);')); this.halo.renderOrder = 4; this.halo.frustumCulled = false;
    this.chao = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), brilho('float r = length(vUv), a = pow(max(0.0, 1.0 - r), 1.7) * uA; gl_FragColor = vec4(vec3(1.0, 0.4, 0.12) * a, a);')); this.chao.renderOrder = -2; this.chao.frustumCulled = false;
    this.luz = luz ? new THREE.PointLight('#ff7a32', 0, 8, 1.6) : null;
    this.grupo = new THREE.Group(); this.grupo.name = 'fogo_da_mula'; this.grupo.add(this.malha, this.halo, this.chao); if (this.luz) this.grupo.add(this.luz);
    this.hist = []; this.vel = new THREE.Vector3(); this.centro = new THREE.Vector3();
  }
  /** esquece o rastro (quando a mula troca de lugar de repente) */
  zerar() { this.hist.length = 0; this.vel.set(0, 0, 0); }

  /** `boca` = nó da ponta do pescoço; `camera` = posição da câmera; `forca` = tamanho; `teto` = altura que a chama não passa (ela se curva antes) */
  passo(dt, boca, camera, { forca = 1, clarao = 1, chao = 0, teto = Infinity } = {}) {
    this.t += dt; const rnd = this.rnd; this.jato *= Math.exp(-4.5 * dt);
    this.treme += (mix(0.82, 1.18, rnd()) - this.treme) * (1 - Math.exp(-16 * dt)); this.forca += (forca - this.forca) * (1 - Math.exp(-9 * dt));
    boca.getWorldPosition(_a); boca.getWorldQuaternion(_q); _d.set(0, 0.84, 0.54).applyQuaternion(_q); _l.set(1, 0, 0).applyQuaternion(_q); _f.set(0, -0.54, 0.84).applyQuaternion(_q);
    const H = this.hist, ult = H[H.length - 1]; if (ult && dt > 0) this.vel.lerp(_v.copy(_a).sub(ult.p).divideScalar(dt), 1 - Math.exp(-14 * dt));
    H.push({ t: this.t, p: _a.clone(), d: _d.clone(), v: this.vel.clone(), l: _l.clone(), f: _f.clone() }); while (H.length > 2 && H[1].t < this.t - 1.1) H.shift();
    const F = this.forca + this.jato * 0.7, viva = F > 0.02 && this.visivel; this.malha.visible = this.halo.visible = this.chao.visible = viva; this.mat.uniforms.uT.value = this.t; this.mat.uniforms.uForca.value = F;
    if (!viva) { if (this.luz) this.luz.intensity = 0; return; }
    const pos = this.pos.array, fi = this.atrFita.array, cam = _cam.copy(camera), P = this._P || (this._P = Array.from({ length: SEGS + 1 }, () => new THREE.Vector3())); const lado = this._L || (this._L = new THREE.Vector3()), tg = this._T || (this._T = new THREE.Vector3()), ant = this._A || (this._A = new THREE.Vector3());
    this.fitas.forEach(([ox, of, vida, larg, sai], k) => {
      const vidaS = (0.3 + 0.27 * F) * vida, b0 = H[H.length - 1]; let j = H.length - 1;
      for (let i = 0; i <= SEGS; i++) {
        const idade = (i / SEGS) * vidaS, quando = this.t - idade; while (j > 0 && H[j - 1].t > quando) j--;
        const b = H[j], a = H[Math.max(0, j - 1)], w = b.t > a.t ? clamp((quando - a.t) / (b.t - a.t), 0, 1) : 1, q = P[i];
        q.copy(a.p).lerp(b.p, w); q.addScaledVector(b.l, ox * F).addScaledVector(b.f, of * F).addScaledVector(b.d, -0.16);
        const arr = 5.2, m = (1 - Math.exp(-arr * idade)) / arr;                             // o ar freia a chama
        q.addScaledVector(b.v, m * 0.68); q.addScaledVector(b.d, m * (3.7 + this.jato * 8) * sai * Math.sqrt(F)); q.y += (1.3 * idade + 2.6 * idade * idade) * Math.sqrt(F);
      }
      // metade rastro, metade chama ideal: nas viradas bruscas ela dobra sem dar nó
      const v = b0.v, alt = P[SEGS].distanceTo(P[0]);
      for (let i = 1; i <= SEGS; i++) { const s = i / SEGS; _v.copy(P[0]).addScaledVector(b0.d, alt * s * (1 - 0.45 * s)); _v.y += alt * 0.42 * s * s; _v.x -= clamp(v.x * 0.2, -1.9, 1.9) * s * s * vidaS * 2; P[i].lerp(_v, 0.42); }
      for (let r = 0; r < 4; r++) for (let i = 1; i < SEGS; i++) P[i].multiplyScalar(0.5).addScaledVector(P[i - 1], 0.25).addScaledVector(P[i + 1], 0.25);   // tira as quinas das viradas bruscas
      for (let i = 1; i <= SEGS; i++) { const passa = P[i].y - (teto - 1); if (passa > 0) P[i].y = teto - Math.exp(-passa); }
      let longo = 0; ant.set(0, 0, 0);
      for (let i = 0; i <= SEGS; i++) {
        const q = P[i]; tg.copy(P[Math.min(SEGS, i + 1)]).sub(P[Math.max(0, i - 1)]); if (tg.lengthSq() < 1e-8) tg.set(0, 1, 0); tg.normalize(); _b.copy(cam).sub(q).normalize(); lado.copy(tg).cross(_b).normalize(); if (i && lado.dot(ant) < 0) lado.negate(); if (i) lado.lerp(ant, 0.55).normalize(); ant.copy(lado);
        if (i) longo += q.distanceTo(P[i - 1]); const w = 0.62 * larg * Math.pow(F, 0.7) * mix(0.66, 1, suave(0, 0.28, i / SEGS)) * (1 + this.jato * 0.35 * suave(0.04, 0.3, i / SEGS)), v = (k * (SEGS + 1) + i) * 2;
        pos[v * 3] = q.x - lado.x * w; pos[v * 3 + 1] = q.y - lado.y * w; pos[v * 3 + 2] = q.z - lado.z * w + k * 0.004; pos[v * 3 + 3] = q.x + lado.x * w; pos[v * 3 + 4] = q.y + lado.y * w; pos[v * 3 + 5] = q.z + lado.z * w + k * 0.004; fi[v * 3 + 1] = fi[v * 3 + 4] = longo;
        if (!k && i === 5) this.centro.copy(q);
      }
    });
    this.pos.needsUpdate = this.atrFita.needsUpdate = true;
    const br = clarao * Math.min(1.5, F) * this.treme; this.halo.position.copy(this.centro).add(_b.copy(cam).sub(this.centro).normalize().multiplyScalar(0.3)); this.halo.scale.setScalar(2.5 * Math.pow(F, 0.4)); this.halo.lookAt(cam); this.halo.material.uniforms.uA.value = 0.34 * br;
    this.chao.position.set(this.centro.x, chao + 0.006, 0.05); this.chao.scale.set(3.1, 1, 2.4); this.chao.material.uniforms.uA.value = 0.42 * br;
    if (this.luz) { this.luz.position.copy(this.centro); this.luz.position.z += 0.35; this.luz.intensity = 15 * br; }
  }
  liberar() { this.malha.geometry.dispose(); this.mat.dispose(); for (const m of [this.halo, this.chao]) { m.geometry.dispose(); m.material.dispose(); } this.grupo.removeFromParent(); }
}
export { PREMULT, SOMA };
