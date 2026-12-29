/* =====================================================================
   O URUBU — Penas
   ---------------------------------------------------------------------
   Cada pena é uma peça de verdade, com lugar próprio no corpo. Isso
   permite esconder, eriçar, entortar ou soltar uma por uma (é assim que
   ele fica depenado: ninguém troca de textura).

   Uma pena é descrita por um "ponto":
     osso     nó do modelo em que ela nasce
     grupo    peito | costas | barriga | colar | cauda | primaria |
              secundaria | cobertura | marginal | ombro | coxa | topete
              (as marginais só aparecem com a asa aberta)
     pos      [x, y, z] no referencial do osso
     q        [x, y, z, w] orientação com a asa fechada (ou única)
     pos2, q2 lugar e orientação com a asa aberta (só nas asas)
     comp     comprimento      larg   largura
     curva    quanto a ponta dobra para o lado do corpo (curva2: asa aberta)
     firme    0 … 1: quanto menor, mais difícil de cair
     tom      -1 … 1: variação de cor

   A pena nasce na origem, cresce para +Y e tem o lado de fora em +Z.
   ===================================================================== */
import * as THREE from 'three';

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const mix = (a, b, t) => a + (b - a) * t;
const smoothstep = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };

export const COR_PENA = {
  raiz: '#0e0c10',
  meio: '#232027',
  borda: '#524b52',
  raque: '#665b5e',
};

/* Contorno da pena: meia largura em cada altura (t de 0 a 1) */
const PERFIS = {
  // larga e arredondada: peito, costas, coberturas, colar
  folha: (t) => Math.pow(Math.sin(Math.PI * Math.pow(clamp(t, 0, 1), 0.72)), 0.62) * mix(1, 0.86, t),
  // comprida: asas e cauda
  remige: (t) => smoothstep(0, 0.16, t) * Math.sqrt(Math.max(0, 1 - Math.pow(clamp((t - 0.55) / 0.45, 0, 1), 2.6))) * mix(0.8, 1, t),
};

/** Malha de uma pena (comprimento 1, meia largura 0,5). `detalhe`: 2 completa, 1 leve. */
export function geometriaPena(perfil = 'folha', detalhe = 2) {
  const nl = detalhe >= 2 ? 9 : 5, nw = detalhe >= 2 ? 4 : 2;
  const larg = PERFIS[perfil];
  const pos = [], cor = [], ind = [], uv = [];
  const raiz = new THREE.Color(COR_PENA.raiz), meio = new THREE.Color(COR_PENA.meio);
  const borda = new THREE.Color(COR_PENA.borda), raque = new THREE.Color(COR_PENA.raque), c = new THREE.Color();
  for (const lado of [1, -1]) {
    const ini = pos.length / 3;
    for (let i = 0; i <= nl; i++) {
      const t = i / nl, w = 0.5 * larg(Math.min(t, 0.9995));
      for (let j = 0; j <= nw; j++) {
        const u = (j / nw) * 2 - 1;
        // telhadinho: a raque é a parte alta; as bordas são finas
        const alto = (1 - Math.abs(u)) * 0.085 * Math.sin(Math.PI * clamp(t * 0.92 + 0.08, 0, 1));
        const concha = -0.11 * u * u * larg(Math.min(t, 0.9995));
        pos.push(u * w, t, lado > 0 ? alto + concha : concha - alto * 0.45);
        uv.push(u * 0.5 + 0.5, t);
        c.copy(raiz).lerp(meio, smoothstep(0.02, 0.4, t));
        c.lerp(borda, smoothstep(0.52, 1, Math.max(Math.abs(u) * 0.92, t * 0.99)) * smoothstep(0.2, 0.7, t) * 0.8);
        c.lerp(raque, (1 - smoothstep(0, 0.34, Math.abs(u))) * 0.42 * smoothstep(0.05, 0.3, t) * (1 - t * 0.6));
        if (lado < 0) c.multiplyScalar(0.72);
        cor.push(c.r, c.g, c.b);
      }
    }
    for (let i = 0; i < nl; i++) for (let j = 0; j < nw; j++) {
      const a = ini + i * (nw + 1) + j, b = a + nw + 1;
      if (lado > 0) ind.push(a, a + 1, b, b, a + 1, b + 1); else ind.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cor, 3));
  geo.setIndex(ind);
  geo.computeVertexNormals();
  return geo;
}

/** A pena da história (a que ele acha no chão e tenta pôr de volta): comprida, com a haste clara à
    mostra, um lado mais largo que o outro e dois talhos na beirada. Já sai na proporção certa. */
export function geometriaPenaLonga() {
  const pos = [], cor = [], ind = [], c = new THREE.Color(), raiz = new THREE.Color('#1a151b'), meio = new THREE.Color('#2f2932'), borda = new THREE.Color('#75686d'), haste = new THREE.Color('#dccaa8');
  const talhos = [[0.52, 1, 0.5], [0.74, -1, 0.42]], T = [0.17, 0.2, 0.24, 0.29, 0.35, 0.42, 0.47, 0.505, 0.52, 0.545, 0.6, 0.66, 0.705, 0.725, 0.74, 0.765, 0.82, 0.88, 0.93, 0.965, 0.988, 1], nw = 6;
  const arco = (t) => -0.1 * (t - 0.12) * (t - 0.12), larg = (t, l) => { let w = (l > 0 ? 0.125 : 0.078) * Math.pow(smoothstep(0.16, 0.36, t), 0.7) * Math.sqrt(Math.max(0, 1 - Math.pow(clamp((t - 0.62) / 0.38, 0, 1), 2.4))); for (const [m, s, f] of talhos) if (s === l) w *= 1 - f * clamp(1 - Math.abs(t - m) / 0.017, 0, 1); return w; };
  for (const face of [1, -1]) {
    const ini = pos.length / 3;
    T.forEach((t) => { for (let j = 0; j <= nw; j++) {
      const u = (j / nw) * 2 - 1, a = Math.abs(u), w = larg(Math.min(t, 0.9992), u < 0 ? -1 : 1);
      pos.push(arco(t) + u * w, t + a * 0.055 * (1 - t * t), face * 0.006 * (1 - a) - 0.028 * a * a * smoothstep(0.2, 0.5, t));          // as barbas saem inclinadas para a ponta
      c.copy(raiz).lerp(meio, smoothstep(0.25, 0.7, t)); c.lerp(borda, smoothstep(0.5, 1, Math.max(a * 0.95, t * 0.96)) * 0.75); if (face < 0) c.multiplyScalar(0.8); cor.push(c.r, c.g, c.b);
    } });
    for (let i = 0; i < T.length - 1; i++) for (let j = 0; j < nw; j++) { const a = ini + i * (nw + 1) + j, b = a + nw + 1; if (face > 0) ind.push(a, a + 1, b, b, a + 1, b + 1); else ind.push(a, b, a + 1, b, b + 1, a + 1); }
  }
  const nh = 10, nr = 5, ini = pos.length / 3;                               // a haste: um tubinho que afina até a ponta
  for (let i = 0; i <= nh; i++) { const t = (i / nh) * 0.93, r = mix(0.0165, 0.004, Math.pow(t / 0.93, 0.8)) * (i ? 1 : 0.35); for (let k = 0; k < nr; k++) { const g = (k / nr) * Math.PI * 2; pos.push(arco(t) + Math.cos(g) * r, t, Math.sin(g) * r + 0.004); c.copy(haste).lerp(meio, smoothstep(0.35, 0.93, t) * 0.75); cor.push(c.r, c.g, c.b); } }
  for (let i = 0; i < nh; i++) for (let k = 0; k < nr; k++) { const a = ini + i * nr + k, b = ini + i * nr + ((k + 1) % nr); ind.push(a, b, a + nr, a + nr, b, b + nr); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(cor, 3)); geo.setIndex(ind); geo.computeVertexNormals(); return geo;
}

/* Material das penas: o comum do three.js com três acréscimos —
   dobra ao longo da pena (aDobra), curva própria (aCurva) e um fio de
   luz na beirada, para a silhueta preta aparecer sobre fundo escuro. */
export function materialPena({ brilhoBorda = 0.55 } = {}) {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.58, metalness: 0 });
  mat.userData.borda = { value: brilhoBorda };
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uBorda = mat.userData.borda;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec2 aDobra;`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
        float dbA = aDobra.x * position.y + aDobra.y * position.y * position.y;
        float dbS = sin(dbA), dbC = cos(dbA);
        objectNormal = vec3(objectNormal.x, dbC * objectNormal.y - dbS * objectNormal.z, dbS * objectNormal.y + dbC * objectNormal.z);`)
      .replace('#include <begin_vertex>', `vec3 transformed = vec3(position);
        float dbM = dbA * 0.5;
        transformed.yz = vec2(position.y * cos(dbM) - position.z * dbS, position.y * sin(dbM) + position.z * dbC);`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float uBorda;`)
      .replace('#include <opaque_fragment>', `
        float bdF = pow(1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0), 3.0);
        outgoingLight += vec3(1.0, 0.62, 0.36) * bdF * uBorda * 0.22;
        #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => 'pena-urubu';
  return mat;
}

const PERFIL_DO_GRUPO = { primaria: 'remige', secundaria: 'remige', cauda: 'remige', topete: 'remige' };
const EIXO_X = new THREE.Vector3(1, 0, 0), EIXO_Y = new THREE.Vector3(0, 1, 0), EIXO_Z = new THREE.Vector3(0, 0, 1);

/* ---------------------------------------------------------------------
   A lista de penas viaja dentro do GLB num formato curto: nomes em
   índices e números em 16 bits (texto base64). Abrir é instantâneo e o
   arquivo fica uns 90 KB menor.
   --------------------------------------------------------------------- */
const LISTAS = { osso: 1, grupo: 1, lado: 1 };
const CAMPOS = [['pos', 3, 8000], ['q', 4, 32000], ['pos2', 3, 8000], ['q2', 4, 32000], ['comp', 1, 16000], ['larg', 1, 16000], ['curva', 1, 16000], ['curva2', 1, 16000], ['firme', 1, 30000], ['tom', 1, 16000], ['arrepia', 1, 16000], ['frio', 1, 16000], ['leque', 1, 16000], ['abre', 1, 16000]];
const VAZIO = -32768;
export function empacotarPenas(penas) {
  const nomes = { osso: [], grupo: [], lado: [] }, n = Object.keys(LISTAS).length + CAMPOS.reduce((s, c) => s + c[1], 0), d = new Int16Array(penas.length * n).fill(VAZIO); let k = 0;
  for (const p of penas) {
    for (const l in LISTAS) { let i = -1; if (p[l] !== undefined) { i = nomes[l].indexOf(p[l]); if (i < 0) i = nomes[l].push(p[l]) - 1; } d[k++] = i; }
    for (const [c, m, esc] of CAMPOS) for (let j = 0; j < m; j++) { const v = p[c] === undefined ? undefined : m > 1 ? p[c][j] : p[c]; if (v !== undefined) { const x = Math.round(v * esc); if (Math.abs(x) > 32767) throw new Error(`pena fora da escala: ${c}`); d[k] = x; } k++; }
  }
  const b = new Uint8Array(d.buffer); let t = ''; for (let i = 0; i < b.length; i++) t += String.fromCharCode(b[i]);
  return { v: 1, total: penas.length, nomes, dados: btoa(t) };
}
export function abrirPenas(pacote) {
  if (Array.isArray(pacote)) return pacote;
  const t = atob(pacote.dados), b = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) b[i] = t.charCodeAt(i);
  const d = new Int16Array(b.buffer), penas = []; let k = 0;
  for (let i = 0; i < pacote.total; i++) {
    const p = {}; for (const l in LISTAS) { const j = d[k++]; if (j >= 0) p[l] = pacote.nomes[l][j]; }
    for (const [c, m, esc] of CAMPOS) { if (d[k] !== VAZIO) p[c] = m > 1 ? Array.from({ length: m }, (_, j) => d[k + j] / esc) : d[k] / esc; k += m; }
    penas.push(p);
  }
  return penas;
}

/* =====================================================================
   PLUMAGEM: desenha todas as penas em duas chamadas e cuida do estado
   de cada uma (presente, torta, eriçada).
   ===================================================================== */
export class Plumagem {
  /**
   * @param {object[]} pontos  lista de pontos (ver cabeçalho)
   * @param {(nome:string)=>THREE.Object3D} osso
   */
  constructor(pontos, osso, { detalhe = 2, material = materialPena() } = {}) {
    this.pontos = pontos.map((p, i) => ({
      ...p, i,
      no: osso(p.osso),
      P: new THREE.Vector3(...p.pos),
      Q: new THREE.Quaternion(...p.q),
      Q2: p.q2 ? new THREE.Quaternion(...p.q2) : null,
      P2: p.pos2 ? new THREE.Vector3(...p.pos2) : null,
      fase: (i * 2.399963) % (Math.PI * 2),
      presente: true, torta: null,
      toco: ['peito', 'costas', 'barriga', 'coxa'].includes(p.grupo),
    })).filter((p) => p.no);
    this.material = material;
    this.grupo = new THREE.Group();
    this.grupo.name = 'plumagem';
    this.malhas = {};
    for (const perfil of ['folha', 'remige']) {
      const lista = this.pontos.filter((p) => (PERFIL_DO_GRUPO[p.grupo] || 'folha') === perfil);
      const geo = geometriaPena(perfil, detalhe);
      const m = new THREE.InstancedMesh(geo, material, lista.length);
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      const dobra = new THREE.InstancedBufferAttribute(new Float32Array(lista.length * 2), 2);
      dobra.setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute('aDobra', dobra);
      const c = new THREE.Color();
      lista.forEach((p, k) => { p.k = k; p.perfil = perfil; c.setRGB(1, 1, 1).multiplyScalar(1 + (p.tom || 0) * 0.22); if (p.frio) c.lerp(new THREE.Color(0.86, 0.95, 1.22), p.frio); m.setColorAt(k, c); });
      m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false;
      m.name = `penas_${perfil}`;
      this.malhas[perfil] = { m, lista, dobra };
      this.grupo.add(m);
    }
    this.nivel = 1;
    this._m = new THREE.Matrix4(); this._inv = new THREE.Matrix4();
    this._q = new THREE.Quaternion(); this._q2 = new THREE.Quaternion(); this._e = new THREE.Vector3(); this._p = new THREE.Vector3();
  }

  /**
   * Define a plumagem. `nivel` 1 = completa; 0 = pelado.
   * `tortas` = quantas penas que sobraram ficam fora do lugar.
   */
  definir(nivel, { tortas = 0 } = {}) {
    this.nivel = nivel; this.rarear(nivel);
    for (const p of this.pontos) { p.presente = p.firme <= nivel; p.torta = null; }
    if (tortas > 0) {
      const cand = this.pontos.filter((p) => p.presente && ['primaria', 'secundaria', 'cauda', 'colar', 'costas', 'cobertura'].includes(p.grupo));
      for (let n = 0; n < tortas && cand.length; n++) {
        const p = cand.splice(Math.floor(((n * 0.618034 + 0.21) % 1) * cand.length), 1)[0];
        const s = n % 2 ? 1 : -1;
        p.torta = new THREE.Quaternion().setFromAxisAngle(EIXO_Z, s * (0.55 + 0.4 * ((n * 0.37) % 1)))
          .multiply(new THREE.Quaternion().setFromAxisAngle(EIXO_X, 0.3 + 0.35 * ((n * 0.71) % 1)));
      }
    }
  }

  /** Com poucas penas na asa, as que ficaram nascem do braço, e não do escudo que as outras formavam */
  rarear(nivel) { this.ralo = 1 - smoothstep(0.3, 0.75, nivel); }

  /** Penas que cairiam ao passar para este nível, na ordem em que se soltam */
  queCairiam(nivel) { return this.pontos.filter((p) => p.presente && p.firme > nivel).sort((a, b) => b.firme - a.firme); }

  /** Posição, orientação e tamanho de uma pena no mundo (para virar pena solta) */
  noMundo(p, alvo) {
    const { m } = this.malhas[p.perfil];
    m.getMatrixAt(p.k, this._m);
    this._m.premultiply(m.matrixWorld).decompose(alvo.pos, alvo.q, alvo.s);
    return alvo;
  }

  /**
   * Atualiza as matrizes. `pose`:
   *   abre [esq, dir] asa fechada 0 … 1 aberta     leque [esq, dir] 0 … 1
   *   arrepio 0 … 1    colar 0 … 1    cauda {abre, sobe}
   *   vento {x: dobra das remiges}    t: segundos
   */
  atualizar(pose) {
    const { abre = [0, 0], leque = [0, 0], arrepio = 0, colar = 0, dobraAsa = [0, 0], caudaAbre = 0, dobraCauda = 0, t = 0, brisa = 0.02 } = pose;
    this.grupo.updateWorldMatrix(true, false);
    this._inv.copy(this.grupo.matrixWorld).invert();
    for (const { m, lista, dobra } of Object.values(this.malhas)) {
      const d = dobra.array;
      for (const p of lista) {
        if (!p.presente) {
          // onde faltou pena fica um toquinho (só no corpo)
          if (p.toco) { this._m.compose(this._p.copy(p.P), this._q.copy(p.Q).multiply(this._q2.setFromAxisAngle(EIXO_X, 0.5)), this._e.set(0.022, 0.05, 0.05)); this._m.premultiply(p.no.matrixWorld).premultiply(this._inv); } else this._m.makeScale(0, 0, 0);
          m.setMatrixAt(p.k, this._m); d[p.k * 2] = 0; d[p.k * 2 + 1] = 0; continue;
        }
        const lado = p.lado === 'dir' ? 1 : 0;
        const q = this._q.copy(p.Q);
        let curva = p.curva || 0, dob = 0;
        if (p.Q2) {
          const a = clamp(abre[lado], 0, 1);
          q.slerp(p.Q2, a);
          if (p.leque) q.multiply(this._q2.setFromAxisAngle(EIXO_Z, (lado ? -1 : 1) * p.leque * (leque[lado] - 0.5) * a));       // a asa direita é o espelho da esquerda
          dob = dobraAsa[lado] * (p.grupo === 'primaria' ? 1 : p.grupo === 'secundaria' ? 0.6 : 0.15) * a;
          curva = mix(curva, (p.curva2 ?? curva * 0.4), a);
        }
        let ergue = arrepio * (p.arrepia ?? 0.6) * (0.75 + 0.5 * Math.sin(p.fase * 3.1));
        if (p.grupo === 'colar') ergue += colar * 0.8 * p.arrepia;
        if (p.grupo === 'cauda') { q.multiply(this._q2.setFromAxisAngle(EIXO_Z, p.abre * caudaAbre)); dob += dobraCauda; }
        const treme = arrepio > 0.55 ? Math.sin(t * 46 + p.fase * 5) * 0.05 * (arrepio - 0.55) : 0;
        ergue += Math.sin(t * 1.7 + p.fase) * brisa + treme;
        if (ergue) q.multiply(this._q2.setFromAxisAngle(EIXO_X, ergue));
        if (p.torta) q.multiply(p.torta);
        const k = p.grupo === 'marginal' ? smoothstep(0.1, 0.42, abre[lado]) : 1;                       // com a asa fechada elas somem debaixo do escudo
        this._e.set(p.larg * k, p.comp * k, (p.larg + p.comp) * 0.5 * k);
        this._p.copy(p.P);
        if (p.P2) this._p.lerp(p.P2, Math.max(this.ralo, clamp(abre[lado], 0, 1)));
        this._m.compose(this._p, q, this._e);
        this._m.premultiply(p.no.matrixWorld).premultiply(this._inv);
        m.setMatrixAt(p.k, this._m);
        d[p.k * 2] = -curva * 0.5; d[p.k * 2 + 1] = -curva * 0.5 + dob;
      }
      m.instanceMatrix.needsUpdate = true;
      dobra.needsUpdate = true;
    }
  }

  liberar() {
    for (const { m } of Object.values(this.malhas)) { m.geometry.dispose(); m.dispose(); }
    this.material.dispose();
  }
}

export { EIXO_X, EIXO_Y, EIXO_Z };
