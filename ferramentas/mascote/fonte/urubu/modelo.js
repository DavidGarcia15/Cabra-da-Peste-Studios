/* =====================================================================
   CABRA DA PESTE STUDIOS — O Urubu (modelo 3D procedural)
   ---------------------------------------------------------------------
   Urubu-de-cabeça-preta (Coragyps atratus) em versão de desenho animado,
   feito com as mesmas ferramentas da cabra (../formas.js): superfícies
   por distância, cor por vértice e oclusão assada.

   Este arquivo NÃO é carregado pelo site. Ele gera o modelo exportado
   (assets/mascote/urubu.glb). O corpo vai "pelado" no arquivo; as penas
   vão como uma lista de pontos (userData.penas) e são montadas pelo site
   com ./penas.js. É por isso que ele pode ser depenado de verdade.

   Nós nomeados ("esq" = lado esquerdo DO URUBU, à direita na tela):
     urubu > quadril > corpo_malha, cauda, colar, pescoco_1..3, cabeca
     cabeca > olho_*, globo_*, palpebra_*, palpebra_inf_*, inclinacao_*,
              sobrancelha_*, bico_inf, curativo
     quadril > ombro_* > braco_* > antebraco_* > mao_*
     quadril > coxa_* > canela_* > pe_* > dedos_*
     quadril > cracha
   ===================================================================== */
import * as THREE from 'three';
import {
  clamp, mix, smoothstep, smin, smax, sdSphere, sdEllipsoid, sdRoundCone,
  malhaSDF, projetar, gradiente, corVertices, tuboAfunilado,
} from '../formas.js';

/* ---------- paleta ---------- */
export const COR = {
  penugem: '#1d1a1e',        // o que se vê entre as penas
  pele: '#7a6e69',           // cabeça e pescoço pelados
  peleSombra: '#453b38',
  peleRosa: '#b08474',
  bicoBase: '#2b2423',
  bicoClaro: '#ecdfc4',
  bicoPonta: '#cdb891',
  perna: '#cdbfa8',
  pernaSombra: '#9a8a76',
  garra: '#2b211b',
  olhoBranco: '#f4eee4',
  irisClara: '#e08a3c',
  irisEscura: '#7a3512',
  pupila: '#120c09',
  palpebra: '#6d605b',
  bocaDentro: '#5b1f1b',
  lingua: '#c0605a',
  couro: '#8a5733',
  couroEscuro: '#3f2616',
  ouro: '#d4ac4f',
};

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const LADOS = [['esq', 1], ['dir', -1]];

/* ---------- esqueleto (posições de repouso) ---------- */
export const RIG = {
  quadril: [0, 0.94, 0],
  pescoco: [0, 0.6, 0.27],     // no referencial do quadril
  gomo: 0.185,                  // comprimento de cada gomo do pescoço
  ombro: [0.4, 0.43, 0.16],
  braco: 0.4, antebraco: 0.46, mao: 0.3,
  coxa: [0.25, -0.2, 0.06],
  coxaComp: 0.34, canelaComp: 0.42,
  cauda: [0, -0.1, -0.52],
};

/* =====================================================================
   CORPO
   ===================================================================== */
function sdfCorpo(x, y, z) {
  const ax = Math.abs(x);
  let d = sdEllipsoid(x, y, z, 0, 0.12, 0.03, 0.53, 0.54, 0.53);                   // barriga
  d = smin(d, sdEllipsoid(x, y, z, 0, 0.36, 0.2, 0.43, 0.39, 0.37), 0.2);          // peito
  d = smin(d, sdEllipsoid(x, y, z, 0, 0.5, -0.06, 0.31, 0.25, 0.32), 0.2);        // corcunda
  d = smin(d, sdSphere(ax, y, z, 0.32, 0.4, 0.1, 0.2), 0.14);                     // ombros
  d = smin(d, sdRoundCone(x, y, z, [0, 0.02, -0.3], [0, -0.1, -0.58], 0.3, 0.13), 0.18); // traseiro
  d = smin(d, sdRoundCone(x, y, z, [0, 0.45, 0.17], [0, 0.68, 0.29], 0.25, 0.15), 0.12); // base do pescoço
  d = smin(d, sdSphere(ax, y, z, 0.24, -0.2, 0.05, 0.19), 0.12);                  // coxas nascendo
  return d;
}
function corCorpo(x, y, z, c) { c.set(COR.penugem); }

/* =====================================================================
   PESCOÇO + CABEÇA (uma malha só, com pesos para dobrar)
   Origem no início do pescoço, cabeça reta para cima em repouso.
   ===================================================================== */
const Hy = RIG.gomo * 3;                      // altura do nó "cabeca"
export const OLHO = { x: 0.183, y: 0.19, z: 0.215, r: 0.15 };

function sdfCabecaLocal(x, y, z) {           // no referencial do nó "cabeca"
  const ax = Math.abs(x);
  let d = sdEllipsoid(x, y, z, 0, 0.16, -0.065, 0.28, 0.265, 0.335);                 // crânio
  d = smin(d, sdEllipsoid(x, y, z, 0, 0.24, 0.06, 0.235, 0.165, 0.22), 0.12);      // testa
  d = smin(d, sdSphere(ax, y, z, 0.15, 0.02, 0.05, 0.155), 0.1);                 // bochecha
  d = smin(d, sdRoundCone(x, y, z, [0, 0.08, 0.14], [0, 0.07, 0.34], 0.185, 0.13), 0.1); // raiz do bico
  d = smin(d, sdEllipsoid(ax, y, z, 0.165, 0.335, 0.17, 0.13, 0.055, 0.1), 0.06); // arcada pesada
  d = smax(d, -sdSphere(ax, y, z, OLHO.x, OLHO.y, OLHO.z, OLHO.r * 0.94), 0.035); // órbitas
  return d + rugas(x, y, z);
}
/* pele enrugada: dobras na nuca e na testa, lisa em volta dos olhos */
function rugas(x, y, z) {
  const ax = Math.abs(x);
  const nuca = smoothstep(0.02, -0.16, z) * smoothstep(0.36, 0.22, y);
  const testa = smoothstep(0.02, 0.12, z) * smoothstep(0.29, 0.33, y) * smoothstep(0.2, 0.08, ax);
  const lado = smoothstep(0.17, 0.26, ax) * smoothstep(0.12, 0.0, z) * 0.7;
  return 0.0085 * Math.max(nuca, lado) * Math.sin(y * 58 + z * 26 + Math.sin(x * 9) * 1.1) + 0.006 * testa * Math.sin(y * 105 + Math.cos(x * 15) * 1.6);
}
function sdfPescoco(x, y, z) {
  let d = sdRoundCone(x, y, z, [0, -0.16, -0.05], [0, 0.12, 0], 0.2, 0.15);
  d = smin(d, sdRoundCone(x, y, z, [0, 0.1, 0], [0, Hy + 0.08, -0.03], 0.148, 0.165), 0.06);
  // pregas da pele
  const s = smoothstep(-0.02, 0.12, y) * smoothstep(Hy + 0.12, Hy - 0.08, y);
  return d + 0.0125 * s * Math.sin(y * 62 + Math.sin(Math.atan2(x, z) * 2) * 0.7);
}
function sdfCabeca(x, y, z) { return smin(sdfPescoco(x, y, z), sdfCabecaLocal(x, y - Hy, z), 0.1); }

function corCabeca(x, yy, z, c) {
  const y = yy - Hy, ax = Math.abs(x);
  c.set(COR.pele).lerp(new THREE.Color(COR.peleSombra), smoothstep(0.1, -0.35, z) * 0.55);
  // pregas do pescoço e rugas da testa
  const prega = 0.5 + 0.5 * Math.sin(yy * 62 + Math.sin(Math.atan2(x, z) * 2) * 0.7);
  c.lerp(new THREE.Color(COR.peleSombra), prega * 0.5 * smoothstep(0.08, -0.1, y));
  const ruga = Math.abs(Math.sin((y - 0.02 * Math.cos(x * 14)) * 60));
  c.lerp(new THREE.Color(COR.peleSombra), smoothstep(0.35, 0.05, ruga) * 0.55 * smoothstep(0.33, 0.38, y) * smoothstep(0.26, 0.12, ax) * smoothstep(-0.02, 0.1, z));
  // sulco das rugas mais escuro
  c.lerp(new THREE.Color(COR.peleSombra), smoothstep(0.001, 0.0075, rugas(x, y, z)) * 0.75);
  // olheiras e bochecha
  const dl = Math.hypot(ax - OLHO.x, y - (OLHO.y - 0.075), (z - OLHO.z) * 0.8);
  c.lerp(new THREE.Color('#5c4642'), smoothstep(0.2, 0.12, dl) * 0.55);
  const db = Math.hypot(ax - 0.2, y + 0.02, z - 0.14);
  c.lerp(new THREE.Color(COR.peleRosa), smoothstep(0.17, 0.02, db) * 0.32);
  // volta do bico escurece
  c.lerp(new THREE.Color(COR.bicoBase), smoothstep(0.31, 0.4, z) * 0.85);
}

/* ---------- bico ---------- */
const LINHA_BICO = (() => {                                                      // [y, z, raio] ao longo do dorso
  const pts = [[0.092, 0.2, 0.128], [0.104, 0.34, 0.118], [0.1, 0.47, 0.106], [0.074, 0.585, 0.092], [0.012, 0.675, 0.072], [-0.078, 0.712, 0.044], [-0.165, 0.7, 0.015]];
  const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
  return Array.from({ length: 17 }, (_, k) => c.getPoint(k / 16));
})();
function sdfBicoSup(x, y, z) {
  const s = x * 1.16;                                                            // mais fino que alto
  let d = 9;
  for (let k = 0; k < LINHA_BICO.length - 1; k++) {
    const a = LINHA_BICO[k], b = LINHA_BICO[k + 1];
    d = Math.min(d, sdRoundCone(s, y, z, [0, a.x, a.y], [0, b.x, b.y], a.z, b.z));
  }
  d -= 0.009 * smoothstep(0.5, 0.482, z);                                      // degrau da cera
  // corte da boca: sobe um pouco no meio e solta o gancho
  const corte = 0.004 + 0.02 * Math.sin(clamp((z - 0.24) / 0.36, 0, 1) * Math.PI);
  d = smax(d, (corte - y) * 0.98 - smoothstep(0.585, 0.64, z) * 0.5, 0.012);
  d = smax(d, -sdEllipsoid(Math.abs(x), y, z, 0.1, 0.128, 0.375, 0.05, 0.017, 0.04), 0.012); // narina
  return d / 1.16;
}
function sdfBicoInf(x, y, z) {                                                   // no referencial do nó "bico_inf"
  const s = x * 1.1;
  let d = sdRoundCone(s, y, z, [0, -0.012, 0.0], [0, -0.02, 0.2], 0.094, 0.074);
  d = smin(d, sdRoundCone(s, y, z, [0, -0.02, 0.2], [0, -0.006, 0.36], 0.072, 0.03), 0.03);
  d = smax(d, y - 0.014, 0.012);
  d = smax(d, -sdRoundCone(s, y, z, [0, 0.045, 0.06], [0, 0.03, 0.24], 0.06, 0.035), 0.012); // calha da língua
  return d / 1.1;
}
export const BICO_INF = [0, 0.012, 0.25];
function corBico(z0) {
  return (x, y, z, c) => {
    const zz = z + z0;
    c.set(COR.bicoBase).lerp(new THREE.Color(COR.bicoClaro), smoothstep(0.482, 0.5, zz));
    c.lerp(new THREE.Color(COR.bicoPonta), smoothstep(-0.03, -0.15, y) * 0.8);
    c.lerp(new THREE.Color('#ffffff'), smoothstep(0.02, 0.1, y) * smoothstep(0.5, 0.64, zz) * 0.12);
  };
}

/* ---------- olhos: a mesma construção da cabra ---------- */
function criarOlho(lado, s) {
  const olho = new THREE.Group();
  olho.name = `olho_${lado}`;
  olho.position.set(s * OLHO.x, OLHO.y, OLHO.z);
  olho.lookAt(V(s * OLHO.x + s * 0.24, OLHO.y + 0.01, OLHO.z + 1));
  const r = OLHO.r;
  const globo = new THREE.Group(); globo.name = `globo_${lado}`;
  olho.add(globo);
  globo.add(new THREE.Mesh(new THREE.SphereGeometry(r, 36, 24),
    new THREE.MeshPhysicalMaterial({ color: COR.olhoBranco, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.06 })));
  const irisAng = 0.6;
  const iris = new THREE.Group(); iris.name = `iris_${lado}`;
  const irisGeo = new THREE.SphereGeometry(r * 1.004, 36, 14, 0, Math.PI * 2, 0, irisAng);
  irisGeo.rotateX(Math.PI / 2);
  const clara = new THREE.Color(COR.irisClara), escura = new THREE.Color(COR.irisEscura);
  corVertices(irisGeo, (x, y, z, c) => {
    const ang = Math.acos(clamp(z / (r * 1.004), -1, 1)) / irisAng;
    c.copy(clara).lerp(escura, smoothstep(0.35, 1, ang));
    if (ang > 0.86) c.lerp(new THREE.Color('#2c1207'), 0.75);
  });
  iris.add(new THREE.Mesh(irisGeo, new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.05 })));
  globo.add(iris);
  const pup = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12), new THREE.MeshPhysicalMaterial({ color: COR.pupila, roughness: 0.2, clearcoat: 1 }));
  pup.name = `pupila_${lado}`;
  pup.scale.set(r * 0.27, r * 0.27, r * 0.1);
  pup.position.z = r * 0.955;
  globo.add(pup);
  const brilhoMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const b1 = new THREE.Mesh(new THREE.SphereGeometry(r * 0.11, 14, 10), brilhoMat);
  b1.position.set(-r * 0.27, r * 0.33, r * 0.88); b1.name = `brilho_${lado}`;
  const b2 = new THREE.Mesh(new THREE.SphereGeometry(r * 0.055, 10, 8), brilhoMat);
  b2.position.set(r * 0.2, -r * 0.2, r * 0.93); b2.name = `brilho2_${lado}`;
  olho.add(b1, b2);
  // pálpebras em calota, que giram em X (iguais às da cabra)
  const palMat = new THREE.MeshStandardMaterial({ color: COR.palpebra, roughness: 0.66, side: THREE.DoubleSide });
  const cilio = new THREE.MeshStandardMaterial({ color: '#1c130e', roughness: 0.6 });
  const sup = new THREE.Group(); sup.name = `palpebra_${lado}`;
  sup.add(new THREE.Mesh(new THREE.SphereGeometry(r * 1.1, 36, 16, 0, Math.PI * 2, 0, Math.PI / 2), palMat));
  const borda = new THREE.Mesh(new THREE.TorusGeometry(r * 1.1, r * 0.075, 8, 40), cilio);
  borda.rotation.x = Math.PI / 2;
  sup.add(borda);
  const inf = new THREE.Group(); inf.name = `palpebra_inf_${lado}`;
  inf.add(new THREE.Mesh(new THREE.SphereGeometry(r * 1.09, 36, 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), palMat));
  const incl = new THREE.Group(); incl.name = `inclinacao_${lado}`;
  incl.add(sup, inf);
  olho.add(incl);
  return olho;
}

/* Sobrancelha: uma dobra grossa de pele que sobe, desce e inclina */
function criarSobrancelha(lado, s) {
  const pivo = new THREE.Group();
  pivo.name = `sobrancelha_${lado}`;
  pivo.position.set(s * (OLHO.x + 0.012), OLHO.y + OLHO.r * 1.12, OLHO.z + 0.085);
  const curva = new THREE.CatmullRomCurve3([
    V(-s * 0.125, -0.012, 0.03), V(-s * 0.05, 0.026, 0.04), V(s * 0.05, 0.022, 0.018), V(s * 0.13, -0.022, -0.045),
  ]);
  const geo = tuboAfunilado(curva, (t) => 0.036 * Math.pow(Math.sin(Math.PI * mix(0.1, 0.93, t)), 0.65), 22, 10);
  corVertices(geo, (x, y, z, c) => c.set('#4a3d39').lerp(new THREE.Color('#2a2120'), smoothstep(0.0, 0.05, y)));
  pivo.add(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 })));
  return pivo;
}

/* ---------- asa: osso com pele (o que sobra quando ele perde as penas) ---------- */
function malhaOsso(comp, r1, r2, passo, cor) {
  const sdf = (x, y, z) => smin(sdRoundCone(x, y, z, [0, 0, 0], [comp, 0, 0], r1, r2), sdEllipsoid(x, y, z, comp * 0.4, -r1 * 0.2, -0.01, comp * 0.42, r1 * 1.05, r1 * 0.8), 0.05);
  return malhaSDF(sdf, [-r1 * 1.6, -r1 * 2, -r1 * 2], [comp + r2 * 1.8, r1 * 2, r1 * 2], passo, cor);
}

/* ---------- pernas ---------- */
function criarPerna(lado, s, passo, corPele) {
  const coxa = new THREE.Group(); coxa.name = `coxa_${lado}`;
  coxa.position.set(s * RIG.coxa[0], RIG.coxa[1], RIG.coxa[2]);
  const L = RIG.coxaComp;
  const sdfCoxa = (x, y, z) => smin(sdEllipsoid(x, y, z, 0, -0.08, 0, 0.165, 0.2, 0.175), sdRoundCone(x, y, z, [0, -0.15, 0], [0, -L, 0], 0.12, 0.048), 0.09);
  const mCoxa = new THREE.Mesh(malhaSDF(sdfCoxa, [-0.24, -L - 0.1, -0.26], [0.24, 0.18, 0.26], passo * 1.1, corPele), materialPele());
  mCoxa.name = `coxa_malha_${lado}`;
  coxa.add(mCoxa);
  const canela = new THREE.Group(); canela.name = `canela_${lado}`;
  canela.position.set(0, -L, 0);
  coxa.add(canela);
  const C = RIG.canelaComp;
  const anel = (y) => 0.0035 * Math.sin(y * 95);
  const sdfCanela = (x, y, z) => smin(sdRoundCone(x, y, z, [0, 0, 0], [0, -C, 0], 0.052, 0.042) + anel(y), sdSphere(x, y, z, 0, 0, 0, 0.062), 0.03);
  const corPerna = (x, y, z, c) => c.set(COR.perna).lerp(new THREE.Color(COR.pernaSombra), (0.5 + 0.5 * Math.sin(y * 95)) * 0.4);
  canela.add(new THREE.Mesh(malhaSDF(sdfCanela, [-0.11, -C - 0.08, -0.11], [0.11, 0.1, 0.11], passo * 0.62, corPerna), materialPele(0.6)));
  const pe = new THREE.Group(); pe.name = `pe_${lado}`;
  pe.position.set(0, -C, 0);
  canela.add(pe);
  // dedos: três na frente (giram juntos para agarrar) e um atrás
  const dedosDef = [[-0.44, 0.27], [0, 0.31], [0.44, 0.27]];
  const ponta = (a, r, y) => [Math.sin(a) * r, y, Math.cos(a) * r];
  const altura = 0.044;
  const sdfDedos = (x, y, z) => {
    let d = 9;
    for (const [a, r] of dedosDef) {
      const m = ponta(a, r * 0.52, altura * 0.62), f = ponta(a, r, altura * 0.28);
      d = Math.min(d, smin(sdRoundCone(x, y, z, [0, altura * 0.35, 0], m, 0.044, 0.04), sdRoundCone(x, y, z, m, f, 0.04, 0.03), 0.018));
    }
    return d;
  };
  const sdfTras = (x, y, z) => smin(sdRoundCone(x, y, z, [0, altura * 0.4, 0], [0, altura * 0.25, -0.16], 0.044, 0.028), sdSphere(x, y, z, 0, altura * 0.5, 0, 0.055), 0.03);
  const dedos = new THREE.Group(); dedos.name = `dedos_${lado}`;
  const p2 = passo * 0.62, dy = -0.045;                       // sola em y = -altura do pé
  dedos.position.y = dy; pe.add(dedos);
  dedos.add(new THREE.Mesh(malhaSDF(sdfDedos, [-0.2, -0.06, -0.08], [0.2, 0.12, 0.38], p2, corPerna), materialPele(0.6)));
  const tras = new THREE.Mesh(malhaSDF(sdfTras, [-0.09, -0.06, -0.22], [0.09, 0.13, 0.09], p2, corPerna), materialPele(0.6));
  tras.position.y = dy; pe.add(tras);
  const garraMat = new THREE.MeshStandardMaterial({ color: COR.garra, roughness: 0.35 });
  const garra = (a, r, pai, esc = 1) => {
    const dir = V(Math.sin(a), 0, Math.cos(a));
    const ini = dir.clone().multiplyScalar(r).setY(altura * 0.32);
    const curva = new THREE.CatmullRomCurve3([ini, ini.clone().addScaledVector(dir, 0.05 * esc).add(V(0, 0.014, 0)), ini.clone().addScaledVector(dir, 0.1 * esc).add(V(0, -0.022, 0))]);
    pai.add(new THREE.Mesh(tuboAfunilado(curva, (t) => mix(0.026, 0.004, t) * esc, 10, 8), garraMat));
  };
  for (const [a, r] of dedosDef) garra(a, r, dedos);
  garra(Math.PI, 0.16, tras, 0.85);
  return coxa;
}

export function materialPele(roughness = 0.72) { return new THREE.MeshStandardMaterial({ vertexColors: true, roughness, metalness: 0 }); }

/* Crachá de couro com a estrela da cabra: ele jura que é funcionário */
function criarCracha() {
  const g = new THREE.Group(); g.name = 'cracha';
  const forma = new THREE.Shape();
  const w = 0.105, h = 0.135, r = 0.03;
  forma.moveTo(-w + r, -h); forma.lineTo(w - r, -h); forma.quadraticCurveTo(w, -h, w, -h + r);
  forma.lineTo(w, h - r); forma.quadraticCurveTo(w, h, w - r, h); forma.lineTo(-w + r, h);
  forma.quadraticCurveTo(-w, h, -w, h - r); forma.lineTo(-w, -h + r); forma.quadraticCurveTo(-w, -h, -w + r, -h);
  const couro = new THREE.Mesh(new THREE.ExtrudeGeometry(forma, { depth: 0.014, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 2, curveSegments: 4 }), new THREE.MeshStandardMaterial({ color: COR.couro, roughness: 0.55 }));
  couro.position.set(0, -h - 0.02, 0);
  g.add(couro);
  const estrela = new THREE.Shape();
  for (let i = 0; i <= 16; i++) { const a = (i / 16) * Math.PI * 2 + Math.PI / 2, rr = i % 2 ? 0.03 : 0.063; if (i) estrela.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); else estrela.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); }
  const est = new THREE.Mesh(new THREE.ExtrudeGeometry(estrela, { depth: 0.008, bevelEnabled: true, bevelThickness: 0.005, bevelSize: 0.004, bevelSegments: 1 }), new THREE.MeshStandardMaterial({ color: '#e6bf5e', metalness: 0.72, roughness: 0.34 }));
  est.position.set(0, -h + 0.012, 0.024);
  g.add(est);
  const linha = new THREE.MeshStandardMaterial({ color: '#d6b27a', roughness: 0.6 });
  for (const y of [-0.075, -0.1]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.12 - (y < -0.09 ? 0.04 : 0), 0.009, 0.006), linha); l.position.set(0, -h - 0.02 + y, 0.024); g.add(l); }
  return g;
}
function criarCordao(sdf) {
  // cordão que sai do colar e desce pelo peito até o crachá
  const pts = [];
  for (const [x, y] of [[0.2, 0.62], [0.17, 0.5], [0.095, 0.37], [0.0, 0.285], [-0.095, 0.37], [-0.17, 0.5], [-0.2, 0.62]]) {
    const p = projetar(sdf, [x, y, 1.4], [0, 0, -1]); pts.push(V(p[0], p[1], p[2] + 0.075));
  }
  const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.0135, 6);
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: COR.couroEscuro, roughness: 0.6 }));
  m.name = 'cordao';
  return m;
}

/* Curativo em cruz (só aparece depois do "acidente de trabalho") */
function criarCurativo() {
  const g = new THREE.Group(); g.name = 'curativo';
  const mat = new THREE.MeshStandardMaterial({ color: '#e8cfae', roughness: 0.75 });
  const almof = new THREE.MeshStandardMaterial({ color: '#f6eedb', roughness: 0.8 });
  for (const a of [0.78, -0.78]) {
    const f = new THREE.Mesh(new THREE.CapsuleGeometry(0.026, 0.12, 3, 8), mat); f.scale.z = 0.35; f.rotation.z = a; g.add(f);
  }
  const p = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.042, 0.014), almof); p.rotation.z = 0.78; p.position.z = 0.008; g.add(p);
  return g;
}

/* =====================================================================
   DISTRIBUIÇÃO DAS PENAS
   ===================================================================== */
const base3 = (dirY, nZ) => {                 // quaternion com +Y = dirY e +Z ≈ nZ
  const y = dirY.clone().normalize(), z = nZ.clone().addScaledVector(y, -nZ.dot(y)).normalize(), x = y.clone().cross(z);
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
};
const sorteio = (semente) => { let a = semente >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

/** raio dos ossos da asa: na raiz e na ponta */
const GROSSURA = { braco: [0.095, 0.07], antebraco: [0.075, 0.055], mao: [0.056, 0.03] };

export function distribuirPenas() {
  const penas = [], rnd = sorteio(1929);
  const por = (p) => { const r = (v) => Math.round(v * 1e4) / 1e4; penas.push({ ...p, pos: p.pos.map(r), q: p.q.toArray().map(r), ...(p.q2 ? { q2: p.q2.toArray().map(r), pos2: p.pos2.map(r) } : {}), comp: r(p.comp), larg: r(p.larg), firme: r(p.firme), tom: r(p.tom ?? (rnd() * 2 - 1)) }); };

  /* corpo: voltas de penas do pescoço para a cauda, como nas aves de verdade.
     Cada volta é um cone de abertura `fi` em torno do eixo pescoço-cauda. */
  const CENTRO = V(0, 0.2, 0.0), EIXO = V(0, 0.84, 0.54).normalize(), LADO = V(1, 0, 0), FRENTE = LADO.clone().cross(EIXO);
  const mancha = (az, fi) => clamp(0.5 + 0.34 * Math.sin(az * 2 + fi * 2.1 + 0.9) + 0.3 * Math.sin(az * 3 - fi * 3.4 + 2.2) + 0.16 * Math.cos(az + 0.4), 0, 1);
  const volta = (fi, n, comp, larg, desloca, sobe = 0.1) => {
    for (let k = 0; k < n; k++) {
      const az = ((k + desloca) / n) * Math.PI * 2 + (rnd() - 0.5) * 0.06;
      const raio = EIXO.clone().multiplyScalar(Math.cos(fi)).addScaledVector(LADO, Math.sin(fi) * Math.sin(az)).addScaledVector(FRENTE, Math.sin(fi) * Math.cos(az));
      const ini = CENTRO.clone().addScaledVector(raio, 1.7);
      const o = projetar(sdfCorpo, ini.toArray(), raio.clone().negate().toArray(), 3, true);
      if (!o) continue;
      const nor = V(...gradiente(sdfCorpo, ...o));
      const corre = EIXO.clone().multiplyScalar(-1).add(V(0, -0.25, 0)); corre.addScaledVector(nor, -corre.dot(nor));
      const q = base3(corre, nor).multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), sobe + rnd() * 0.05));
      const costas = nor.z < -0.15 || (nor.y > 0.55 && o[2] < 0.1);
      por({ osso: 'quadril', grupo: costas ? 'costas' : o[1] < 0.02 ? 'barriga' : 'peito', pos: [o[0] - nor.x * 0.01, o[1] - nor.y * 0.01, o[2] - nor.z * 0.01], q,
        comp: comp * (0.94 + rnd() * 0.12), larg: larg * (0.94 + rnd() * 0.12), curva: 0.26, firme: clamp(0.16 + 0.84 * mancha(az, fi) + (rnd() - 0.5) * 0.12, 0.12, 1), arrepia: 0.95, frio: costas ? 0.55 : 0.3, tom: (rnd() * 2 - 1) * 0.8 });
    }
  };
  // onde o corpo segura melhor as penas (0) e onde fica pelado primeiro (1)
  const G = Math.PI / 180;
  volta(14 * G, 8, 0.27, 0.22, 0, 0.12);
  volta(27 * G, 12, 0.3, 0.24, 0.5, 0.14);
  volta(39 * G, 15, 0.31, 0.255, 0);
  volta(51 * G, 17, 0.32, 0.265, 0.5);
  volta(63 * G, 18, 0.32, 0.275, 0);
  volta(75 * G, 19, 0.32, 0.275, 0.5);
  volta(87 * G, 19, 0.32, 0.275, 0);
  volta(99 * G, 18, 0.31, 0.27, 0.5);
  volta(112 * G, 16, 0.3, 0.26, 0);
  volta(126 * G, 13, 0.27, 0.24, 0.5);
  volta(142 * G, 9, 0.24, 0.22, 0);

  /* colar: três voltas de penas em torno da base do pescoço */
  const colar = (raio, y, n, comp, larg, abre, desloca, firme, curva, arrepia) => {
    for (let k = 0; k < n; k++) {
      const a = ((k + desloca) / n) * Math.PI * 2;
      const fora = V(Math.sin(a), 0, Math.cos(a));
      const dir = fora.clone().multiplyScalar(Math.sin(abre)).add(V(0, -Math.cos(abre), 0));
      const nor = fora.clone().multiplyScalar(Math.cos(abre)).add(V(0, Math.sin(abre), 0));
      por({ osso: 'colar', grupo: 'colar', pos: [fora.x * raio, y, fora.z * raio], q: base3(dir, nor), comp: comp * (0.95 + rnd() * 0.1), larg, curva, firme: firme + rnd() * (1 - firme), arrepia, frio: 0.35, tom: 0.35 + rnd() * 0.6 });
    }
  };
  colar(0.17, 0.075, 15, 0.4, 0.215, 1.3, 0.5, 0.35, 0.56, 0.22);
  colar(0.155, 0.115, 13, 0.35, 0.2, 1.4, 0, 0.22, 0.64, 0.5);
  colar(0.14, 0.15, 11, 0.28, 0.175, 1.52, 0.5, 0.3, 0.75, 0.8);

  /* cauda: leque curto de nove penas */
  for (let k = 0; k < 9; k++) {
    const u = k - 4, a = u * 0.085;
    const dir = V(Math.sin(a), -0.34, -Math.cos(a)).normalize(), nor = V(0, 0.94, -0.34);
    por({ osso: 'cauda', grupo: 'cauda', pos: [u * 0.03, -0.004 * Math.abs(u) - (k % 2) * 0.012, 0], q: base3(dir, nor), comp: 0.6 - Math.abs(u) * 0.02, larg: 0.17, curva: -0.12, abre: -u * 0.14, firme: k === 5 ? 0.06 : k === 2 ? 0.35 : 0.45 + rnd() * 0.55, arrepia: 0.12, frio: 0.4 });
  }

  /* asas. Abertas: cada pena sai do seu osso, no plano da asa. Fechadas: todas
     se arrumam num escudo que acompanha o lado do corpo, em camadas (as
     coberturas por fora, as remiges por dentro). */
  const fechada = ossosFechados();
  const EIXO_L = V(-0.12, -0.56, -0.82).normalize(), EIXO_T = V(0, -0.93, 0.36).normalize(), ORIGEM = V(0, 0.5, 0.17);
  const escudo = (osso, u, v, altura, giro = 0) => {
    const p = ORIGEM.clone().addScaledVector(EIXO_L, u).addScaledVector(EIXO_T, v);
    const o = projetar(sdfCorpo, [2, p.y, p.z], [-1, 0, 0], 3, true) || [0.3, p.y, p.z];
    const g = gradiente(sdfCorpo, ...o);
    const nor = V(1, 0.16, 0.1).lerp(V(...g), 0.45).normalize();
    const pos = V(Math.max(0.3, o[0]), p.y, p.z).addScaledVector(nor, altura);
    const dir = EIXO_L.clone().applyAxisAngle(nor, giro);
    const M = fechada[osso];
    return { pos: pos.sub(M.pos).applyQuaternion(M.q.clone().invert()), q: M.q.clone().invert().multiply(base3(dir, nor)) };
  };
  for (const [lado, s] of LADOS) {
    const espQ = (q) => (s > 0 ? q : new THREE.Quaternion(q.x, -q.y, -q.z, q.w));
    const esp = (v) => [v.x * s, v.y, v.z];
    const asa = (osso, grupo, x, ang, fe, comp, larg, { y = 0, z = 0, sobe = 0, ...extra }) => {
      const dir = V(Math.cos(ang), sobe, -Math.sin(ang)).normalize();
      por({ osso: `${osso}_${lado}`, lado, grupo, pos: esp(fe.pos), q: espQ(fe.q), pos2: esp(V(x, y, z)), q2: espQ(base3(dir, V(0, 1, 0))), comp, larg, ...extra });
    };
    for (let k = 0; k < 8; k++) {                                 // primárias (mão)
      const u = k / 7;                                            // 0 = perto do punho, 1 = ponta da asa
      asa('mao', 'primaria', mix(0.02, RIG.mao, u), mix(1.32, 0.06, u), escudo('mao', 0.3, mix(0.1, 0.42, u), 0.06 + 0.005 * k, mix(0.1, -0.06, u)), mix(0.8, 1.0, Math.sin(Math.PI * mix(0.3, 0.8, u))), 0.19,
        { y: 0.004 * k, z: -0.01, curva: 0.12, curva2: 0.1, leque: -(u - 0.35) * 0.9, firme: k === 5 ? 0.04 : k === 2 ? 0.3 : 0.42 + rnd() * 0.58, arrepia: 0.1, frio: 0.8 });
    }
    for (let k = 0; k < 8; k++) {                                 // secundárias (antebraço)
      const u = k / 7;
      asa('antebraco', 'secundaria', mix(0.03, RIG.antebraco * 0.95, u), mix(1.62, 1.4, u), escudo('antebraco', mix(0.1, 0.2, u) + (k % 2 ? 0.05 : -0.03), mix(-0.02, 0.52, u), 0.104 - 0.002 * k, mix(0.05, -0.1, u) + (k % 3 - 1) * 0.05), mix(0.72, 0.66, u), 0.2,
        { y: 0.012, z: -0.02, curva: 0.16, curva2: 0.08, leque: 0.08, firme: k === 3 ? 0.08 : 0.35 + rnd() * 0.65, arrepia: 0.2, frio: 0.8 });
    }
    for (let k = 0; k < 4; k++) {                                 // terciárias (braço)
      const u = k / 3;
      asa('braco', 'secundaria', mix(0.06, RIG.braco * 0.92, u), mix(1.75, 1.6, u), escudo('braco', mix(0.02, 0.14, u), mix(-0.14, -0.03, u), 0.1, 0.12), 0.6, 0.21,
        { y: 0.014, z: -0.02, curva: 0.2, curva2: 0.05, leque: 0, firme: 0.4 + rnd() * 0.6, arrepia: 0.25, frio: 0.8 });
    }
    // coberturas: três camadas de escamas; [osso, quantas, comprimento do osso] de cima para baixo no escudo
    const rj = sorteio(s > 0 ? 77 : 41), solto = (x) => (rj() - 0.5) * 2 * x;              // desalinha as fileiras: retas demais, elas pareciam uma trança quando a asa cai
    const camada = (n, defs, uF, v0, v1, comp, larg, alt, y, z, c) => {
      let k = 0; const tot = defs.reduce((a, d) => a + d[1], 0);
      for (const [osso, q, compOsso] of defs) for (let i = 0; i < q; i++, k++) {
        const v = mix(v0, v1, (k + 0.5 + solto(0.22)) / tot), par = k % 2 ? 0.075 : -0.035;
        asa(osso, 'cobertura', ((i + 0.5) / q) * compOsso, 1.5 + (rnd() - 0.5) * 0.12, escudo(osso, uF + par + solto(0.03) - 0.05 * Math.sin((v - v0) / (v1 - v0) * Math.PI), v, alt + (k % 2 ? 0 : 0.012), mix(0.1, -0.16, (k + 0.5) / tot) + solto(0.13)), comp * (0.96 + rnd() * 0.12 + solto(0.1)), larg * (1.04 + solto(0.08)),
          { y, z, sobe: 0.05 * c, curva: 0.42, curva2: 0.25, leque: 0, firme: 0.25 + rnd() * 0.75, arrepia: 0.75, frio: 0.8, tom: c * 0.15 + rnd() * 0.4 - 0.1 });
      }
    };
    const B = RIG.braco, A = RIG.antebraco, M = RIG.mao;
    camada(0, [['braco', 3, B], ['antebraco', 5, A], ['mao', 3, M]], 0.05, -0.14, 0.62, 0.42, 0.215, 0.122, 0.035, 0.0, 0);
    camada(1, [['braco', 3, B], ['antebraco', 4, A], ['mao', 3, M]], -0.08, -0.1, 0.56, 0.33, 0.205, 0.138, 0.055, 0.035, 1);
    camada(2, [['braco', 2, B], ['antebraco', 4, A], ['mao', 2, M]], -0.19, -0.02, 0.46, 0.27, 0.19, 0.15, 0.062, 0.06, 2);
    // marginais: peninhas que vestem a borda da frente do braço, em três fileiras (de cima, da frente e de baixo). Só aparecem com a asa aberta
    const rm = sorteio(s > 0 ? 515 : 626);
    for (const [teta, comp, larg, corre, passo] of [[0.95, 0.21, 0.16, 0.8, 0], [-0.05, 0.2, 0.155, 0.76, 0.5], [-1.1, 0.22, 0.165, 0.62, 0]]) for (const [osso, q] of [['braco', 5], ['antebraco', 6], ['mao', 4]]) for (let i = 0; i < q; i++) {
      const u = (i + 0.2 + passo + (rm() - 0.5) * 0.3) / q, th = teta + (rm() - 0.5) * 0.3, r = mix(...GROSSURA[osso], u) * 0.9;
      const n = V(0, Math.sin(th), Math.cos(th)), d = V(corre, 0, 0).addScaledVector(V(0, -Math.cos(th), Math.sin(th)), Math.sqrt(1 - corre * corre));
      por({ osso: `${osso}_${lado}`, lado, grupo: 'marginal', pos: esp(V(u * RIG[osso], n.y * r, n.z * r)), q: espQ(base3(d, n).multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), 0.16))),
        comp: comp * (0.92 + rm() * 0.16), larg: larg * (0.95 + rm() * 0.1), curva: 0.62, firme: 0.3 + rm() * 0.7, arrepia: 0.5, frio: 0.7, tom: rm() * 0.7 - 0.1 });
    }
    // escapulares: arremate do ombro, por cima da borda da asa
    for (let k = 0; k < 7; k++) {
      const u = k / 6, y = mix(0.62, 0.5, Math.abs(u - 0.4) * 1.4), z = mix(0.36, -0.3, u);
      const o = projetar(sdfCorpo, [1.6, y + 0.5, z], V(-1.05, -0.5, 0).normalize().toArray(), 3, true); if (!o) continue;
      const n = V(...gradiente(sdfCorpo, ...o)).lerp(V(0.8, 0.6, 0), 0.4).normalize();
      const d = V(0.34, -0.62, mix(0.05, -0.75, u)); d.addScaledVector(n, -d.dot(n));
      por({ osso: 'quadril', lado, grupo: 'ombro', pos: esp(V(...o).addScaledVector(n, 0.05)), q: espQ(base3(d, n)), comp: 0.38, larg: 0.24, curva: 0.62, firme: 0.3 + rnd() * 0.7, arrepia: 0.8, frio: 0.4, tom: 0.2 + rnd() * 0.4 });
    }
    // calças: penas curtas em volta da coxa
    for (const [y, n, c, de] of [[0.03, 9, 0.2, 0], [-0.09, 8, 0.17, 0.5]]) for (let k = 0; k < n; k++) {
      const a = ((k + de) / n) * Math.PI * 2, f = V(Math.sin(a), 0, Math.cos(a));
      const d = V(-f.x * 0.22, -1, -f.z * 0.22);
      por({ osso: `coxa_${lado}`, lado, grupo: 'coxa', pos: [f.x * 0.155, y, f.z * 0.165], q: base3(d, f).multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), 0.12)), comp: c, larg: 0.17, curva: 0.4, firme: 0.3 + rnd() * 0.7, arrepia: 0.9, frio: 0.2 });
    }
  }

  /* topete: três fiapos que sobraram na careca */
  for (const [a, c, x, f] of [[-0.35, 0.2, -0.02, 0.2], [0.05, 0.25, 0.012, 0.02], [0.42, 0.17, 0.035, 0.5]]) {
    por({ osso: 'cabeca', grupo: 'topete', pos: [x, 0.455, -0.03], q: base3(V(Math.sin(a) * 0.8, 1, -0.55), V(0, 0.5, 1)), comp: c, larg: 0.036, curva: -0.7, firme: f, arrepia: -0.5, tom: 0.2 });
  }
  return penas;
}

/* =====================================================================
   POSE DA ASA: ossos no referencial do quadril (lado esquerdo).
   Fechada = dobrada em Z junto ao corpo; aberta = para o lado.
   ===================================================================== */
export const DIR_ASA = {
  fechada: { braco: [0.27, -0.24, -0.93], antebraco: [0.02, -0.36, 0.93], mao: [0.02, -0.6, -0.8] },
  aberta: { braco: [0.93, 0.14, -0.3], antebraco: [0.95, 0.06, 0.28], mao: [0.97, 0.0, -0.22] },
};
/* Orientação absoluta (no quadril) de um osso com +X = direção e +Y = "costas" da asa */
export function quatOsso(dir, cima) {
  const x = V(...dir).normalize(), y = V(...cima); y.addScaledVector(x, -y.dot(x)).normalize();
  const z = x.clone().cross(y);
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
}
export const CIMA_ASA = { fechada: [0.95, 0.22, 0.12], aberta: [0, 1, 0] };
/* Onde cada osso fica com a asa fechada (lado esquerdo, no quadril) */
function ossosFechados() {
  const r = {}; const p = V(...RIG.ombro);
  for (const osso of ['braco', 'antebraco', 'mao']) { const q = quatOssoFechado(osso); r[osso] = { pos: p.clone(), q }; p.add(V(RIG[osso], 0, 0).applyQuaternion(q)); }
  return r;
}
function quatOssoFechado(osso) { return quatOsso(DIR_ASA.fechada[osso], CIMA_ASA.fechada); }

/* =====================================================================
   MONTAGEM
   ===================================================================== */
export function criarUrubu({ qualidade = 1 } = {}) {
  const passo = 0.03 / qualidade;
  const raiz = new THREE.Group(); raiz.name = 'urubu';
  const quadril = new THREE.Group(); quadril.name = 'quadril';
  quadril.position.set(...RIG.quadril);
  raiz.add(quadril);

  const corpo = new THREE.Mesh(malhaSDF(sdfCorpo, [-0.7, -0.55, -0.85], [0.7, 0.95, 0.72], passo * 1.15, corCorpo), materialPele(0.8));
  corpo.name = 'corpo_malha';
  quadril.add(corpo);

  const cauda = new THREE.Group(); cauda.name = 'cauda'; cauda.position.set(...RIG.cauda); quadril.add(cauda);
  const colar = new THREE.Group(); colar.name = 'colar'; colar.position.set(RIG.pescoco[0], RIG.pescoco[1] + 0.03, RIG.pescoco[2] - 0.005); colar.rotation.x = 0.34; quadril.add(colar);

  /* pescoço e cabeça: uma malha com quatro ossos */
  const g = RIG.gomo;
  const ossos = ['pescoco_1', 'pescoco_2', 'pescoco_3', 'cabeca'].map((nome) => { const b = new THREE.Bone(); b.name = nome; return b; });
  ossos[0].position.set(...RIG.pescoco);
  ossos[1].position.y = g; ossos[2].position.y = g; ossos[3].position.y = g;
  ossos[0].add(ossos[1]); ossos[1].add(ossos[2]); ossos[2].add(ossos[3]);
  quadril.add(ossos[0]);
  const ocl = (x, y, z) => { let d = sdfCabeca(x, y, z); for (const s of [1, -1]) d = Math.min(d, sdSphere(x, y - Hy, z, s * OLHO.x, OLHO.y, OLHO.z, OLHO.r)); return d; };
  const cabGeo = malhaSDF(sdfCabeca, [-0.42, -0.34, -0.48], [0.42, Hy + 0.56, 0.52], passo * 0.8, corCabeca, ocl);
  const n = cabGeo.attributes.position.count, idx = new Uint16Array(n * 4), pes = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const y = cabGeo.attributes.position.getY(i), u = clamp(y / g, 0, 3);
    const a = Math.min(2, Math.floor(u)), f = smoothstep(0.12, 0.88, u - a);
    idx[i * 4] = a; idx[i * 4 + 1] = a + 1; pes[i * 4] = 1 - f; pes[i * 4 + 1] = f;
  }
  cabGeo.setAttribute('skinIndex', new THREE.BufferAttribute(idx, 4));
  cabGeo.setAttribute('skinWeight', new THREE.BufferAttribute(pes, 4));
  const cab = new THREE.SkinnedMesh(cabGeo, materialPele(0.7));
  cab.name = 'cabeca_malha';
  cab.position.set(...RIG.pescoco);
  quadril.add(cab);
  raiz.updateMatrixWorld(true);
  cab.bind(new THREE.Skeleton(ossos));

  const cabeca = ossos[3];
  for (const [lado, s] of LADOS) cabeca.add(criarOlho(lado, s), criarSobrancelha(lado, s));
  const matBico = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.38 });
  const sup = new THREE.Mesh(malhaSDF(sdfBicoSup, [-0.18, -0.21, 0.05], [0.18, 0.27, 0.8], passo * 0.55, corBico(0)), matBico);
  sup.name = 'bico_sup'; cabeca.add(sup);
  const inf = new THREE.Group(); inf.name = 'bico_inf'; inf.position.set(...BICO_INF);
  inf.add(new THREE.Mesh(malhaSDF(sdfBicoInf, [-0.13, -0.14, -0.12], [0.13, 0.06, 0.42], passo * 0.55, corBico(BICO_INF[2] - 0.02)), matBico));
  const lingua = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12), new THREE.MeshStandardMaterial({ color: COR.lingua, roughness: 0.45 }));
  lingua.name = 'lingua'; lingua.scale.set(0.043, 0.014, 0.125); lingua.position.set(0, 0.0, 0.13); inf.add(lingua);
  const papo = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), new THREE.MeshStandardMaterial({ color: COR.bocaDentro, roughness: 0.7 }));
  papo.scale.set(0.088, 0.06, 0.12); papo.position.set(0, 0.015, 0.27); papo.name = 'boca_dentro';
  cabeca.add(inf, papo);
  const curativo = criarCurativo();
  { const o = projetar(sdfCabecaLocal, [0.12, 0.95, 0.12], [0, -1, 0]), nn = gradiente(sdfCabecaLocal, ...o); curativo.position.set(o[0], o[1] + 0.004, o[2]); curativo.lookAt(o[0] + nn[0], o[1] + nn[1], o[2] + nn[2]); }
  cabeca.add(curativo);

  /* asas */
  const corAsa = (x, y, z, c) => c.set(COR.peleRosa).lerp(new THREE.Color(COR.pele), 0.35);
  for (const [lado, s] of LADOS) {
    let pai = quadril, px = V(s * RIG.ombro[0], RIG.ombro[1], RIG.ombro[2]);
    let qPai = new THREE.Quaternion();
    for (const osso of ['braco', 'antebraco', 'mao']) {
      const no = new THREE.Group(); no.name = `${osso}_${lado}`;
      no.position.copy(px);
      let q = quatOssoFechado(osso);
      if (s < 0) q = new THREE.Quaternion(q.x, -q.y, -q.z, q.w);
      no.quaternion.copy(qPai.clone().invert().multiply(q));
      const geo = malhaOsso(RIG[osso], ...GROSSURA[osso], passo * 0.95, corAsa);
      if (s < 0) espelhar(geo);
      const m = new THREE.Mesh(geo, materialPele(0.72)); m.name = `${osso}_malha_${lado}`;
      no.add(m); pai.add(no);
      pai = no; qPai = q; px = V(s * RIG[osso], 0, 0);
    }
    quadril.add(criarPerna(lado, s, passo, corAsa));
  }

  /* crachá */
  quadril.add(criarCordao(sdfCorpo));
  const cr = criarCracha();
  { const o = projetar(sdfCorpo, [0, 0.29, 1.4], [0, 0, -1]); cr.position.set(o[0], o[1] + 0.01, o[2] + 0.085); cr.rotation.x = 0.06; cr.scale.setScalar(0.92); }
  quadril.add(cr);

  raiz.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  raiz.userData = { rig: RIG, asa: { ...DIR_ASA, cima: CIMA_ASA }, penas: distribuirPenas() };
  return raiz;
}

function espelhar(geo) {
  for (const k of ['position', 'normal']) { const a = geo.attributes[k]; for (let i = 0; i < a.count; i++) a.setX(i, -a.getX(i)); }
  const ix = geo.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; }
  return geo;
}
