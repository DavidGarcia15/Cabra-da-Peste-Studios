/* =====================================================================
   CABRA DA PESTE STUDIOS — A Mula Sem Cabeça (modelo 3D procedural)
   ---------------------------------------------------------------------
   Mesmo ofício da cabra e do urubu (../formas.js): superfícies por
   distância, cor por vértice e oclusão assada. Onde estaria a cabeça, o
   pescoço termina em boca de forno de barro, com brasa por dentro.

   Este arquivo NÃO é carregado pelo site. Ele gera assets/mascote/mula.glb.
   O fogo não vai no arquivo: é desenhado na hora por ./fogo.js.

   O quarto canal da cor (alfa) guarda a BRASA: 1 = pelo comum,
   0 = aceso. O site usa isso para fazer a brasa pulsar.
   ===================================================================== */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, mix, smoothstep, smin, smax, sdSphere, sdEllipsoid, sdRoundCone, malhaSDF, projetar, gradiente, corVertices, distSegmento } from '../formas.js';
import { RIG, EIXO_BOCA, PERNAS } from './rig.js';

export const COR = {
  pelo: '#4b3027', peloClaro: '#7d5843', peloEscuro: '#241612', barriga: '#ab8263',
  crina: '#1d1210', crinaClara: '#3d241a',
  carvao: '#160c09', brasa: '#ff5a14', brasaClara: '#ffb347',
  casco: '#3a2a22', cascoClaro: '#6b5442', ferro: '#7d7a79',
  couro: '#8a5733', couroEscuro: '#3f2616', costura: '#dcbf8f', latao: '#d9a441', ouro: '#e6bf5e',
};
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const LADOS = [['esq', 1], ['dir', -1]];
const B = RIG.boca, E = EIXO_BOCA;                         // ponta do pescoço e o rumo dela
const ptE = (s) => [0, B[1] + E[1] * s, B[2] + E[2] * s];
const MEIO = [0, 2.66, 1.12];                              // cintura do pescoço
const C0 = [0, 2.2, 0.8];                                   // começo do pescoço, dentro do peito

/* =====================================================================
   FORMA
   ===================================================================== */
function sdfTronco(x, y, z) {
  const ax = Math.abs(x);
  let d = sdEllipsoid(x, y, z, 0, 1.9, -0.1, 0.64, 0.62, 1.02);                              // barriga
  d = smin(d, sdEllipsoid(x, y, z, 0, 1.95, 0.66, 0.55, 0.65, 0.56), 0.26);                  // peito
  d = smin(d, sdEllipsoid(x, y, z, 0, 2.08, -0.83, 0.58, 0.56, 0.59), 0.26);                   // garupa
  d = smin(d, sdEllipsoid(x, y, z, 0, 2.42, 0.45, 0.17, 0.2, 0.42), 0.2);                    // cernelha
  d = smin(d, sdEllipsoid(ax, y, z, 0.34, 1.9, 0.72, 0.25, 0.5, 0.33), 0.15);                // paletas
  d = smin(d, sdEllipsoid(ax, y, z, 0.33, 1.82, -0.85, 0.3, 0.54, 0.4), 0.16);              // coxas
  return d;
}
function sdfPescoco(x, y, z) {
  let d = smin(sdRoundCone(x, y, z, C0, MEIO, 0.48, 0.305), sdRoundCone(x, y, z, MEIO, ptE(0.3), 0.305, 0.262), 0.08);
  const crista = sdRoundCone(x, y, z, [0, 2.48, 0.58], [0, 3.0, 1.08], 0.12, 0.08); d = smin(d, crista, 0.16);   // crista da crina
  const rel = [x, y - B[1], z - B[2]], alto = rel[1] * E[1] + rel[2] * E[2];
  const fora = Math.sqrt(Math.max(0, rel[0] ** 2 + rel[1] ** 2 + rel[2] ** 2 - alto * alto));
  d = smax(d, alto, 0.05);                                                                     // corte reto
  const ondula = 0.0075 * Math.sin(Math.atan2(rel[0], rel[1] * E[2] - rel[2] * E[1]) * 7);
  const beico = Math.hypot(fora - 0.292 - ondula, alto + 0.03 - ondula * 1.4) - 0.06;         // beiço da boca de forno
  return smin(d, beico, 0.07);
}
function sdfCavidade(x, y, z) { return sdRoundCone(x, y, z, ptE(0.12), ptE(-0.24), 0.245, 0.165); }

const osso = (x, y, z, a, b, r1, r2) => sdRoundCone(x, y, z, a, b, r1, r2);
function sdfPernaFrente(x, y, z) {
  const p = RIG.frente; let d = osso(x, y, z, p.raiz, p.cotovelo, 0.24, 0.215);
  d = smin(d, osso(x, y, z, p.cotovelo, p.joelho, 0.205, 0.128), 0.08);
  d = smin(d, sdEllipsoid(x, y, z, p.joelho[0], p.joelho[1], p.joelho[2] + 0.012, 0.142, 0.15, 0.142), 0.06);
  d = smin(d, osso(x, y, z, p.joelho, p.boleto, 0.112, 0.105), 0.06);
  d = smin(d, sdEllipsoid(x, y, z, p.boleto[0], p.boleto[1] - 0.02, p.boleto[2] - 0.025, 0.135, 0.13, 0.145), 0.06);
  return smin(d, osso(x, y, z, p.boleto, [p.casco[0], 0.2, p.casco[2] - 0.045], 0.118, 0.142), 0.05);
}
function sdfPernaTras(x, y, z) {
  const p = RIG.tras; let d = osso(x, y, z, p.raiz, p.soldra, 0.33, 0.25);
  d = smin(d, osso(x, y, z, p.soldra, p.jarrete, 0.225, 0.125), 0.1);
  d = smin(d, sdEllipsoid(x, y, z, p.jarrete[0], p.jarrete[1] + 0.02, p.jarrete[2] - 0.035, 0.128, 0.155, 0.15), 0.07);
  d = smin(d, osso(x, y, z, p.jarrete, p.boleto, 0.115, 0.107), 0.06);
  d = smin(d, sdEllipsoid(x, y, z, p.boleto[0], p.boleto[1] - 0.02, p.boleto[2] - 0.025, 0.137, 0.13, 0.147), 0.06);
  return smin(d, osso(x, y, z, p.boleto, [p.casco[0], 0.2, p.casco[2] - 0.045], 0.12, 0.144), 0.05);
}
export function sdfMula(x, y, z) {
  const ax = Math.abs(x);
  let d = smin(sdfTronco(x, y, z), sdfPescoco(x, y, z), 0.2);
  d = smin(d, sdfPernaFrente(ax, y, z), 0.1); d = smin(d, sdfPernaTras(ax, y, z), 0.12);
  return smax(d, -sdfCavidade(x, y, z), 0.03);
}

/* =====================================================================
   PELAGEM: castanha, barriga clara, listra de burro nas costas e nas
   paletas e meias listradas — marcas de jegue que a mula herda do pai
   ===================================================================== */
const cPelo = new THREE.Color(COR.pelo), cClaro = new THREE.Color(COR.peloClaro), cEsc = new THREE.Color(COR.peloEscuro), cBar = new THREE.Color(COR.barriga), cCarv = new THREE.Color(COR.carvao), cBrasa = new THREE.Color(COR.brasa), cBrasaCl = new THREE.Color(COR.brasaClara);
const pelinho = (x, y, z) => 0.5 + 0.5 * Math.sin(x * 61 + Math.sin(y * 47) * 2.2 + z * 53);
function alturaBoca(x, y, z) { return (y - B[1]) * E[1] + (z - B[2]) * E[2]; }
function corPelo(x, y, z, c) {
  const ax = Math.abs(x), f = pelinho(x, y, z);
  c.copy(cPelo);
  c.lerp(cClaro, smoothstep(2.25, 1.75, y) * 0.55 * smoothstep(0.75, 1.3, y));
  c.lerp(cBar, smoothstep(1.62, 1.36, y + f * 0.05) * smoothstep(0.55, 0.25, ax) * smoothstep(1.05, 0.75, Math.abs(z + 0.08)) * 0.9);
  // listra das costas e cruz nas paletas
  const costas = smoothstep(0.105 + f * 0.03, 0.05, ax) * smoothstep(2.15, 2.35, y) * smoothstep(1.0, 0.7, z);
  const cruz = smoothstep(0.075 + f * 0.03, 0.03, Math.abs(z - 0.47 - (2.4 - y) * 0.12)) * smoothstep(1.62 + f * 0.12, 1.9, y);
  c.lerp(cEsc, Math.max(costas, cruz) * 0.85);
  // meias escuras com listras na canela
  const meia = smoothstep(0.98 + f * 0.1, 0.72, y); c.lerp(cEsc, meia * 0.82);
  const barra = smoothstep(0.35, 0.8, Math.sin(y * 34 + z * 5)) * smoothstep(1.42, 1.22, y) * smoothstep(0.8, 0.98, y); c.lerp(cEsc, barra * 0.7);
  // pescoço chamuscado perto do fogo
  const h = alturaBoca(x, y, z), perto = smoothstep(0.62, 0.95, y - 2.0) * 1;
  if (perto > 0) { const s = smoothstep(-0.62 - f * 0.12, -0.12, h); c.lerp(cCarv, s * 0.92 * perto); }
}
/** quanto cada ponto está aceso (0 a 1) e de que cor */
function brasa(x, y, z, c) {
  if (y < 2.6 || z < 0.9) return 0;
  const h = alturaBoca(x, y, z), dentro = smoothstep(0.018, -0.006, sdfCavidade(x, y, z));
  if (dentro > 0.02) { const fundo = smoothstep(-0.02, -0.36, h); c.copy(cBrasa).lerp(cBrasaCl, fundo); c.multiplyScalar(mix(0.75, 1.25, fundo)); return mix(0.7, 1, fundo) * dentro; }
  const racha = smoothstep(0.55, 1, Math.sin(Math.atan2(x, 0.62 * (y - B[1]) - (z - B[2])) * 8 + h * 17 + Math.sin(h * 27) * 0.7)) * smoothstep(-0.26, -0.04, h);
  const beira = Math.max(smoothstep(-0.03, 0.022, h) * 0.85, racha * 0.75);
  if (beira > 0.01) c.lerp(cBrasa, beira); return beira * 0.8;
}

/* =====================================================================
   PESOS: cada ponto segue os ossos mais próximos, medidos pela grossura
   ===================================================================== */
export function listaOssos() {
  const l = []; const o = (nome, pai, pos, a, b, r) => l.push({ nome, pai, pos, a, b, r });
  o('tronco', null, RIG.tronco, [0, 1.95, -0.42], [0, 1.95, 0.3], 0.6);
  o('garupa', 'tronco', RIG.garupa, [0, 2.08, -0.78], [0, 2.1, -1.25], 0.54);
  o('peito', 'tronco', RIG.peito, [0, 1.95, 0.5], [0, 2.05, 0.86], 0.56);
  o('pescoco_1', 'peito', RIG.pescoco_1, RIG.pescoco_1, RIG.pescoco_2, 0.41);
  o('pescoco_2', 'pescoco_1', RIG.pescoco_2, [0, 2.74, 1.29], B, 0.32);
  for (const [lado, s] of LADOS) {
    const m = (p) => [p[0] * s, p[1], p[2]];
    for (const par of ['frente', 'tras']) {
      const pts = Object.values(RIG[par]).map(m), nomes = PERNAS[par], rr = par === 'frente' ? [0.24, 0.165, 0.115, 0.135] : [0.31, 0.18, 0.118, 0.137];
      nomes.forEach((n, i) => o(`${n}_${lado}`, i ? `${nomes[i - 1]}_${lado}` : par === 'frente' ? 'peito' : 'garupa', pts[i], pts[i], pts[i + 1], rr[i]));
    }
  }
  RIG.cauda.slice(0, -1).forEach((p, i) => o(`cauda_${i + 1}`, i ? `cauda_${i}` : 'garupa', p, p, RIG.cauda[i + 1], 0.1));
  return l;
}
function pesar(geo, ossos, { so = null, p = 7, raio = {} } = {}) {
  const pos = geo.attributes.position, n = pos.count, idx = new Uint16Array(n * 4), pes = new Float32Array(n * 4), cand = ossos.map((o, i) => ({ ...o, r: raio[o.nome] ?? o.r, i })).filter((o) => !so || so(o.nome));
  for (let v = 0; v < n; v++) {
    const x = pos.getX(v), y = pos.getY(v), z = pos.getZ(v);
    const w = cand.map((o) => [o.i, Math.pow(o.r / Math.max(o.r * 0.35, distSegmento(x, y, z, o.a, o.b)), p)]).sort((a, b) => b[1] - a[1]).slice(0, 4), soma = w.reduce((s, a) => s + a[1], 0);
    w.forEach(([i, q], k) => { idx[v * 4 + k] = i; pes[v * 4 + k] = q / soma; });
  }
  geo.setAttribute('skinIndex', new THREE.BufferAttribute(idx, 4)); geo.setAttribute('skinWeight', new THREE.BufferAttribute(pes, 4)); return geo;
}
/** cor de quatro canais: rgb + brasa (alfa invertido) */
function acender(geo, fn) {
  const p = geo.attributes.position, c3 = geo.attributes.color, c4 = new Float32Array(p.count * 4), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) { c.setRGB(c3.getX(i), c3.getY(i), c3.getZ(i)); const k = fn(p.getX(i), p.getY(i), p.getZ(i), c, i); c4.set([c.r, c.g, c.b, 1 - clamp(k, 0, 1)], i * 4); }
  geo.setAttribute('color', new THREE.BufferAttribute(c4, 4)); return geo;
}

/* =====================================================================
   CRINA E RABO: mechas grossas, esculpidas
   ===================================================================== */
/* mecha curva e achatada: sai de `p` no rumo `d`, tomba para `t` */
function mecha(p, d, t, comp, larg, { segs = 7, radial = 7, achata = 0.6, ponta = 0.35, torce = 0 } = {}) {
  const pts = []; for (let i = 0; i <= 4; i++) { const u = i / 4; pts.push(p.clone().addScaledVector(d, comp * u).addScaledVector(t, comp * u * u * 0.55)); }
  const curva = new THREE.CatmullRomCurve3(pts), pos = [], ind = [], nor = [], us = [];
  for (let i = 0; i <= segs; i++) {
    const u = i / segs, c = curva.getPointAt(u), tg = curva.getTangentAt(u), lado = V(1, 0, 0).applyAxisAngle(d, torce).addScaledVector(tg, -V(1, 0, 0).applyAxisAngle(d, torce).dot(tg)).normalize(), fr = lado.clone().cross(tg);
    const r = larg * (u < ponta ? mix(0.72, 1, Math.sin((u / ponta) * Math.PI / 2)) : Math.pow(Math.max(0, 1 - (u - ponta) / (1 - ponta)), 0.8)) + 0.002;
    for (let k = 0; k < radial; k++) { const a = (k / radial) * Math.PI * 2, x = Math.cos(a), y = Math.sin(a); const q = c.clone().addScaledVector(lado, x * r).addScaledVector(fr, y * r * achata); pos.push(q.x, q.y, q.z); const nn = lado.clone().multiplyScalar(x * achata).addScaledVector(fr, y).normalize(); nor.push(nn.x, nn.y, nn.z); us.push(u); }
  }
  for (let i = 0; i < segs; i++) for (let k = 0; k < radial; k++) { const a = i * radial + k, b = i * radial + (k + 1) % radial, c = a + radial, e = b + radial; ind.push(a, b, c, b, e, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(ind); g.userData.u = us; return g;
}
const cCrina = new THREE.Color(COR.crina), cCrinaCl = new THREE.Color(COR.crinaClara);
/* cor da mecha: escura na raiz, clara no fio, acesa na ponta quando `fogo` > 0 */
function pintarMecha(g, fogo) {
  const us = g.userData.u, nor = g.attributes.normal; corVertices(g, (x, y, z, c, i) => c.copy(cCrina).lerp(cCrinaCl, 0.25 + 0.5 * us[i] + 0.25 * Math.abs(nor.getX(i))).multiplyScalar(mix(0.6, 1, smoothstep(0, 0.3, us[i]))));
  return acender(g, (x, y, z, c, i) => { const k = fogo * smoothstep(0.42, 0.95, us[i]); c.lerp(cBrasa, Math.min(1, k * 1.3)).lerp(cBrasaCl, smoothstep(0.75, 1, k) * 0.6); return k; });
}
function criarCrina(ossos) {
  const gs = [], ini = V(0, 2.36, 0.3), fim = V(...ptE(-0.1)), sorte = (i) => { const s = Math.sin(i * 127.1 + 3.7) * 43758.5453; return s - Math.floor(s); };
  const N = 15;
  for (let i = 0; i < N; i++) for (const fila of [-1, 0, 1]) {
    const u = (i + (fila ? 0.5 : 0) + (sorte(i * 3 + fila) - 0.5) * 0.4) / N; if (u > 0.985) continue;
    const c = ini.clone().lerp(fim, u), fora = V(0, mix(0.98, 0.72, u), mix(-0.12, -0.7, u)).normalize();
    const o = projetar(sdfMula, [fila * 0.055, c.y + fora.y * 1.1, c.z + fora.z * 1.1], [0, -fora.y, -fora.z]);
    const comp = mix(0.17, 0.36, Math.sin(Math.min(1, u * 1.15) * Math.PI * 0.62)) * (0.85 + sorte(i * 7 + fila) * 0.35) * (fila ? 0.86 : 1);
    const d = fora.clone().add(V(fila * 0.34 + (sorte(i * 11 + fila) - 0.5) * 0.24, 0, -0.16 - sorte(i * 5) * 0.2)).normalize();
    gs.push(pintarMecha(mecha(V(...o).addScaledVector(fora, -0.045), d, V(fila * 0.22, -0.05, -0.75), comp, 0.062 + sorte(i + 9) * 0.018, { torce: (sorte(i * 13) - 0.5) * 0.8 }), smoothstep(0.5, 0.95, u)));
  }
  return gs.map((g) => pesar(g, ossos, { so: (n) => /tronco|peito|pescoco/.test(n) }));
}
function criarRabo(ossos) {
  const pts = RIG.cauda.map((p) => V(...p)), curva = new THREE.CatmullRomCurve3(pts), amostras = curva.getPoints(40).slice(0, 35).map((p) => [p.x, p.y, p.z]);
  const raio = (t) => 0.085 - 0.02 * smoothstep(0, 0.25, t) + 0.125 * smoothstep(0.22, 0.62, t) - 0.17 * smoothstep(0.66, 1.02, t);
  const sdf = (x, y, z) => {
    let m = Infinity, ti = 0; for (let i = 0; i < amostras.length; i++) { const a = amostras[i], d = (x - a[0]) ** 2 + (y - a[1]) ** 2 + (z - a[2]) ** 2; if (d < m) { m = d; ti = i; } }
    const t = ti / 40, a = amostras[ti], ang = Math.atan2(x, z - a[2]), g = smoothstep(0.24, 0.5, t); return Math.sqrt(m) - Math.max(0.03, raio(t) * (1 + g * 0.16 * Math.cos(ang * 6 + t * 5)));
  };
  const g = malhaSDF(sdf, [-0.36, 0.8, -2.3], [0.36, 2.52, -1.2], 0.034, (x, y, z, c) => { c.copy(cPelo).lerp(cEsc, 0.5).lerp(cCrina, smoothstep(2.28, 2.02, y + pelinho(x, y, z) * 0.1)); }, sdf, 1.6);
  acender(g, (x, y, z, c) => { const k = smoothstep(1.3, 0.9, y) * 0.9; c.lerp(cBrasa, k * k).lerp(cBrasaCl, smoothstep(0.8, 1, k) * 0.4); return k * k; });
  const gs = [g];
  for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2 + 0.3, t = 0.42 + (i % 3) * 0.1, p = curva.getPointAt(t), tg = curva.getTangentAt(t), d = tg.clone().add(V(Math.sin(a) * 0.45, 0, Math.cos(a) * 0.45)).normalize(); gs.push(pintarMecha(mecha(p.clone().add(V(Math.sin(a) * 0.09, 0, Math.cos(a) * 0.09)), d, tg.clone().multiplyScalar(0.6).add(V(Math.sin(a) * -0.12, 0, Math.cos(a) * -0.12)), 0.5 + (i % 4) * 0.08, 0.062, { achata: 0.7 }), 0.85)); }
  return gs.map((q, i) => pesar(q, ossos, { so: (n) => /cauda/.test(n) || (!i && n === 'garupa'), p: 9, raio: { garupa: 0.3 } }));
}

/* =====================================================================
   COLEIRA DE COURO COM GUIZOS (das mulas que puxavam tropa) E A ESTRELA
   ===================================================================== */
const COL = { frente: V(0, 1.86, 1.22), tras: V(0, 2.52, 0.4) };
function pontoColeira(ang, larg = 0, fora = 0) {
  const c = COL.frente.clone().lerp(COL.tras, 0.5), e2 = COL.tras.clone().sub(COL.frente).normalize(), nrm = V(1, 0, 0).cross(e2).normalize();   // normal do plano aponta para o pescoço
  const dir = V(Math.sin(ang), 0, 0).addScaledVector(e2, -Math.cos(ang)), o = c.clone().addScaledVector(nrm, larg);
  const p = projetar(sdfMula, [o.x + dir.x * 1.5, o.y + dir.y * 1.5, o.z + dir.z * 1.5], [-dir.x, -dir.y, -dir.z]), g = gradiente(sdfMula, ...p);
  return { p: V(...p).addScaledVector(V(...g), fora), n: V(...g), eixo: nrm };
}
function criarColeira(ossos) {
  const N = 132, W = 0.098, perfil = [[-1, -0.01], [-1, 0.03], [-0.86, 0.042], [-0.72, 0.046], [-0.64, 0.044], [0, 0.05], [0.64, 0.044], [0.72, 0.046], [0.86, 0.042], [1, 0.03], [1, -0.01]], M = perfil.length, pos = [], ind = [], cor = [];
  const base = new THREE.Color(COR.couro), claro = new THREE.Color('#a56b40'), esc = new THREE.Color(COR.couroEscuro), cost = new THREE.Color(COR.costura), c = new THREE.Color();
  for (let i = 0; i < N; i++) { const a = (i / N) * Math.PI * 2; perfil.forEach(([w, h], k) => { const { p } = pontoColeira(a, w * W, h); pos.push(p.x, p.y, p.z); const ponto = (k === 3 || k === 7) && i % 4 < 2; c.copy(base).lerp(claro, Math.abs(w) < 0.6 ? 0.55 : 0.1).lerp(esc, Math.abs(w) > 0.95 ? 0.75 : 0); if (ponto) c.copy(cost); cor.push(c.r, c.g, c.b); }); }
  for (let i = 0; i < N; i++) for (let k = 0; k < M - 1; k++) { const a = i * M + k, b = ((i + 1) % N) * M + k; ind.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cor, 3)); g.setIndex(ind); g.computeVertexNormals();
  return pesar(g, ossos, { so: (n) => /tronco|peito|pescoco|braco/.test(n) });
}
function estrelaGeo(re, ri, prof, chanfro) {
  const f = new THREE.Shape(); for (let i = 0; i <= 16; i++) { const a = (i / 16) * Math.PI * 2 + Math.PI / 2, r = i % 2 ? ri : re; if (i) f.lineTo(Math.cos(a) * r, Math.sin(a) * r); else f.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
  return new THREE.ExtrudeGeometry(f, { depth: prof, bevelEnabled: true, bevelThickness: chanfro, bevelSize: chanfro * 0.75, bevelSegments: 2 });
}
/* guizo: esfera de latão com friso e fenda; a origem é a argola */
function criarGuizo(r) {
  const s = (x, y, z) => { let d = sdSphere(x, y + r * 1.25, z, 0, 0, 0, r); d = smin(d, Math.hypot(Math.hypot(x, z) - r * 0.98, y + r * 1.18) - r * 0.1, 0.01); const f = Math.max(Math.abs(x) - r * 0.13, y + r * 1.42); d = smax(d, -f, 0.012); return smin(d, sdRoundCone(x, y, z, [0, -r * 0.28, 0], [0, 0.005, 0], r * 0.2, r * 0.15), 0.02); };
  const l = r * 1.3; return malhaSDF(s, [-l, -r * 2.45, -l], [l, r * 0.4, l], r * 0.15, (x, y, z, c) => c.set(COR.latao).lerp(new THREE.Color('#7a4d17'), smoothstep(-r * 1.2, -r * 2.2, y) * 0.35), s, 1.4);
}
/* estrela marcada a fogo na anca, feita de triângulos pequenos colados no pelo */
function criarMarca(ossos, s) {
  const re = 0.2, ri = 0.092, centro = projetar(sdfMula, [s * 1.6, 2.04, -0.9], [-s, 0, 0]), pos = [], cor = [], ind = [], RN = 7, c = new THREE.Color();
  const raio = (a) => { const k = ((a / (Math.PI * 2)) * 16) % 16, i = Math.floor(k), f = k - i, r0 = i % 2 ? ri : re, r1 = i % 2 ? re : ri, a0 = (i / 16) * Math.PI * 2, a1 = ((i + 1) / 16) * Math.PI * 2; const x = mix(Math.cos(a0) * r0, Math.cos(a1) * r1, f), y = mix(Math.sin(a0) * r0, Math.sin(a1) * r1, f); return [Math.hypot(x, y), Math.atan2(y, x)]; };
  const NA = 64; for (let j = 0; j <= RN; j++) for (let i = 0; i < NA; i++) { const [r, a] = raio((i / NA) * Math.PI * 2), k = j / RN, b = a + Math.PI / 2, z = centro[2] + Math.cos(b) * r * k, y = centro[1] + Math.sin(b) * r * k, p = projetar(sdfMula, [s * 1.6, y, z], [-s, 0, 0]), g = gradiente(sdfMula, ...p); pos.push(p[0] + g[0] * 0.007, p[1] + g[1] * 0.007, p[2] + g[2] * 0.007); c.copy(cBrasa).lerp(cBrasaCl, smoothstep(0.55, 0, k) * 0.22).lerp(cCarv, smoothstep(0.6, 0.86, k)); c.multiplyScalar(0.36); cor.push(c.r, c.g, c.b, mix(0.2, 0.98, smoothstep(0.35, 0.85, k))); }
  for (let j = 0; j < RN; j++) for (let i = 0; i < NA; i++) { const a = j * NA + i, b = j * NA + (i + 1) % NA, d = a + NA, e = b + NA; if (s > 0) ind.push(a, b, d, b, e, d); else ind.push(a, d, b, b, d, e); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cor, 4)); g.setIndex(ind); g.computeVertexNormals();
  return pesar(g, ossos, { so: (n) => /garupa|coxa/.test(n) && !n.endsWith(s > 0 ? '_dir' : '_esq') });
}

/* =====================================================================
   CASCO COM FERRADURA (origem no boleto)
   ===================================================================== */
function criarCasco(par) {
  const p = RIG[par], oy = -p.boleto[1], oz = p.casco[2] - p.boleto[2], R = 0.215;
  const s = (x, y, z) => { const h = y - oy, k = clamp(h / 0.25, 0, 1), cz = oz + 0.015 - k * 0.05, r = mix(R, 0.158, k); let d = Math.hypot(x, (z - cz) * 0.94) - r; d = smax(d, Math.abs(h - 0.135) - 0.115, 0.05); const coroa = Math.hypot(Math.hypot(x, z - (oz - 0.036)) - 0.142, h - 0.245) - 0.026; return smin(d, coroa, 0.03); };
  const g = malhaSDF(s, [-0.27, oy - 0.02, oz - 0.3], [0.27, oy + 0.31, oz + 0.3], 0.03, (x, y, z, c) => { const h = y - oy; c.set(COR.casco).lerp(new THREE.Color(COR.cascoClaro), smoothstep(0.05, 0.22, h) * 0.6 + 0.12 * Math.sin(h * 90)); }, s, 1.5);
  const f = new THREE.TorusGeometry(R * 0.86, 0.036, 8, 30, Math.PI * 1.62); f.rotateZ(Math.PI / 2 + Math.PI * 0.19 + Math.PI); f.rotateX(Math.PI / 2); f.scale(1, 0.72, 1.04); f.translate(0, oy + 0.024, oz + 0.012); f.deleteAttribute('uv'); corVertices(f, (x, y, z, c) => c.set(COR.ferro));
  return mergeGeometries([g, f]);
}

/* =====================================================================
   MONTAGEM
   ===================================================================== */
export function criarMula({ qualidade = 1 } = {}) {
  const passo = 0.044 / qualidade, raiz = new THREE.Group(); raiz.name = 'mula';
  const lista = listaOssos(), nos = {}; const ossos = lista.map((o) => { const b = new THREE.Bone(); b.name = o.nome; nos[o.nome] = b; return b; });
  for (const o of lista) { const pai = lista.find((q) => q.nome === o.pai), b = nos[o.nome]; b.position.set(o.pos[0] - (pai ? pai.pos[0] : 0), o.pos[1] - (pai ? pai.pos[1] : 0), o.pos[2] - (pai ? pai.pos[2] : 0)); if (pai) nos[o.pai].add(b); }
  raiz.add(nos.tronco); raiz.updateMatrixWorld(true);

  /* corpo inteiro numa malha só */
  const corpo = malhaSDF(sdfMula, [-0.8, 0.02, -1.75], [0.8, 3.32, 1.98], passo, corPelo, sdfMula, 1.9);
  acender(corpo, brasa); pesar(corpo, lista, { so: (n) => !/cauda/.test(n) });
  const partes = [corpo, ...criarCrina(lista), ...criarRabo(lista), criarMarca(lista, 1), criarMarca(lista, -1)].map((g) => { for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color', 'skinIndex', 'skinWeight'].includes(k)) g.deleteAttribute(k); return g; });
  const esq = new THREE.Skeleton(ossos), pelo = new THREE.SkinnedMesh(mergeGeometries(partes), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0 })); pelo.name = 'mula_corpo'; pelo.material.name = 'pelo_brasa'; raiz.add(pelo); pelo.bind(esq);
  const couro = new THREE.SkinnedMesh(criarColeira(lista), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.52, metalness: 0 })); couro.name = 'coleira'; raiz.add(couro); couro.bind(esq);

  /* cascos */
  const matCasco = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.15 });
  for (const par of ['frente', 'tras']) { const g = criarCasco(par); for (const [lado] of LADOS) { const m = new THREE.Mesh(g, matCasco); m.name = `ferradura_${par}_${lado}`; nos[`${PERNAS[par][3]}_${lado}`].add(m); } }

  /* guizos e estrela, presos no peito */
  const latao = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.78, roughness: 0.32 }), peito = RIG.peito;
  [[-1.02, 0.078], [-0.52, 0.092], [0.52, 0.092], [1.02, 0.078], [-1.5, 0.066], [1.5, 0.066]].forEach(([a, r], i) => { const { p, n } = pontoColeira(a, -0.07, 0.05), no = new THREE.Group(); no.name = `guizo_${i + 1}`; no.position.set(p.x - peito[0], p.y - peito[1], p.z - peito[2]); no.rotation.set(0, Math.atan2(n.x, n.z), 0); no.add(new THREE.Mesh(criarGuizo(r), latao)); nos.peito.add(no); });
  { const { p, n } = pontoColeira(0, 0, 0.045), e = new THREE.Mesh(estrelaGeo(0.17, 0.08, 0.016, 0.014), new THREE.MeshStandardMaterial({ color: COR.ouro, metalness: 0.72, roughness: 0.34 })); e.name = 'estrela'; e.position.set(p.x - peito[0], p.y - peito[1], p.z - peito[2]); e.quaternion.setFromUnitVectors(V(0, 0, 1), n); nos.peito.add(e); }
  /* de onde o fogo sai */
  const boca = new THREE.Group(); boca.name = 'boca'; boca.position.set(0, B[1] - RIG.pescoco_2[1], B[2] - RIG.pescoco_2[2]); nos.pescoco_2.add(boca);
  raiz.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return raiz;
}
