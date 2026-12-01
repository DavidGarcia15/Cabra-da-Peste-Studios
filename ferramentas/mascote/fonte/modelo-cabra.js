/* =====================================================================
   CABRA DA PESTE STUDIOS — Mascote oficial (modelo 3D procedural)
   ---------------------------------------------------------------------
   Gera a cabra mascote a partir de formas matemáticas (SDF) e peças
   simples. Inspirada na cabra Moxotó, raça nativa do sertão: pelagem
   creme com a "máscara" de listras escuras no rosto.

   Este arquivo NÃO é carregado pelo site. Ele é usado pela ferramenta
   de estúdio (estudio.html) para:
     1. gerar as imagens estáticas (assets/mascote/renders/*.webp);
     2. exportar o modelo 3D (assets/mascote/cabra.glb).

   Nós nomeados (usados pelo visualizador 3D do site para animar):
     cabeca, olho_esq, olho_dir, globo_esq, globo_dir,
     palpebra_esq, palpebra_dir, palpebra_inf_esq, palpebra_inf_dir,
     orelha_esq, orelha_dir, chapeu, barba, corpo, boca
   ("esq" = lado esquerdo DA CABRA, que aparece à direita na tela.)
   ===================================================================== */
import * as THREE from 'three';
import { EXPRESSOES, angulosPalpebra } from './expressoes.js';

/* ---------- utilidades numéricas ---------- */
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const mix = (a, b, t) => a + (b - a) * t;
const smoothstep = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };
function smin(a, b, k) { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; }
function smax(a, b, k) { return -smin(-a, -b, k); }
function sdSphere(x, y, z, cx, cy, cz, r) { const dx = x - cx, dy = y - cy, dz = z - cz; return Math.sqrt(dx * dx + dy * dy + dz * dz) - r; }
function sdEllipsoid(x, y, z, cx, cy, cz, rx, ry, rz) {
  const px = x - cx, py = y - cy, pz = z - cz;
  const k0 = Math.sqrt((px / rx) ** 2 + (py / ry) ** 2 + (pz / rz) ** 2);
  const k1 = Math.sqrt((px / (rx * rx)) ** 2 + (py / (ry * ry)) ** 2 + (pz / (rz * rz)) ** 2);
  return k1 === 0 ? -Math.min(rx, ry, rz) : (k0 * (k0 - 1)) / k1;
}
/* Cone arredondado entre os pontos a e b (raios r1 e r2) — Inigo Quilez */
function sdRoundCone(x, y, z, a, b, r1, r2) {
  const bax = b[0] - a[0], bay = b[1] - a[1], baz = b[2] - a[2];
  const l2 = bax * bax + bay * bay + baz * baz;
  const rr = r1 - r2, a2 = l2 - rr * rr, il2 = 1 / l2;
  const pax = x - a[0], pay = y - a[1], paz = z - a[2];
  const yy = pax * bax + pay * bay + paz * baz;
  const zz = yy - l2;
  const qx = pax * l2 - bax * yy, qy = pay * l2 - bay * yy, qz = paz * l2 - baz * yy;
  const x2 = qx * qx + qy * qy + qz * qz;
  const y2 = yy * yy * l2, z2 = zz * zz * l2;
  const k = Math.sign(rr) * rr * rr * x2;
  if (Math.sign(zz) * a2 * z2 > k) return Math.sqrt(x2 + z2) * il2 - r2;
  if (Math.sign(yy) * a2 * y2 < k) return Math.sqrt(x2 + y2) * il2 - r1;
  return (Math.sqrt(x2 * a2 * il2) + yy * rr) * il2 - r1;
}
function distSegmento(x, y, z, a, b) {
  const bax = b[0] - a[0], bay = b[1] - a[1], baz = b[2] - a[2];
  const pax = x - a[0], pay = y - a[1], paz = z - a[2];
  const h = clamp((pax * bax + pay * bay + paz * baz) / (bax * bax + bay * bay + baz * baz), 0, 1);
  const dx = pax - bax * h, dy = pay - bay * h, dz = paz - baz * h;
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}
function distPolilinha(x, y, z, pts) {
  let d = Infinity;
  for (let i = 0; i < pts.length - 1; i++) d = Math.min(d, distSegmento(x, y, z, pts[i], pts[i + 1]));
  return d;
}

/* ---------- extração de superfície (Surface Nets) ---------- */
export function surfaceNets(sdf, min, max, passo) {
  const nx = Math.ceil((max[0] - min[0]) / passo) + 1;
  const ny = Math.ceil((max[1] - min[1]) / passo) + 1;
  const nz = Math.ceil((max[2] - min[2]) / passo) + 1;
  const val = new Float32Array(nx * ny * nz);
  const id = (i, j, k) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++)
    val[id(i, j, k)] = sdf(min[0] + i * passo, min[1] + j * passo, min[2] + k * passo);

  const cx = nx - 1, cy = ny - 1, cz = nz - 1;
  const celula = new Int32Array(cx * cy * cz).fill(-1);
  const cid = (i, j, k) => i + cx * (j + cy * k);
  const pos = [];
  const cantos = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]];
  const arestas = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const v = new Float32Array(8);
  for (let k = 0; k < cz; k++) for (let j = 0; j < cy; j++) for (let i = 0; i < cx; i++) {
    let neg = 0;
    for (let c = 0; c < 8; c++) { v[c] = val[id(i + cantos[c][0], j + cantos[c][1], k + cantos[c][2])]; if (v[c] < 0) neg++; }
    if (neg === 0 || neg === 8) continue;
    let sx = 0, sy = 0, sz = 0, n = 0;
    for (const [a, b] of arestas) {
      if ((v[a] < 0) === (v[b] < 0)) continue;
      const t = v[a] / (v[a] - v[b]);
      sx += cantos[a][0] + (cantos[b][0] - cantos[a][0]) * t;
      sy += cantos[a][1] + (cantos[b][1] - cantos[a][1]) * t;
      sz += cantos[a][2] + (cantos[b][2] - cantos[a][2]) * t;
      n++;
    }
    celula[cid(i, j, k)] = pos.length / 3;
    pos.push(min[0] + (i + sx / n) * passo, min[1] + (j + sy / n) * passo, min[2] + (k + sz / n) * passo);
  }
  const ind = [];
  const quad = (a, b, c, d, inverter) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (inverter) ind.push(a, c, b, a, d, c); else ind.push(a, b, c, a, c, d);
  };
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const v0 = val[id(i, j, k)];
    if (i < nx - 1 && j > 0 && k > 0 && j < cy && k < cz) { // aresta em X; vizinhas em (y,z)
      const v1 = val[id(i + 1, j, k)];
      if ((v0 < 0) !== (v1 < 0)) quad(celula[cid(i, j - 1, k - 1)], celula[cid(i, j, k - 1)], celula[cid(i, j, k)], celula[cid(i, j - 1, k)], !(v0 < 0));
    }
    if (j < ny - 1 && i > 0 && k > 0 && i < cx && k < cz) { // aresta em Y; vizinhas em (z,x)
      const v1 = val[id(i, j + 1, k)];
      if ((v0 < 0) !== (v1 < 0)) quad(celula[cid(i - 1, j, k - 1)], celula[cid(i - 1, j, k)], celula[cid(i, j, k)], celula[cid(i, j, k - 1)], !(v0 < 0));
    }
    if (k < nz - 1 && i > 0 && j > 0 && i < cx && j < cy) { // aresta em Z; vizinhas em (x,y)
      const v1 = val[id(i, j, k + 1)];
      if ((v0 < 0) !== (v1 < 0)) quad(celula[cid(i - 1, j - 1, k)], celula[cid(i, j - 1, k)], celula[cid(i, j, k)], celula[cid(i - 1, j, k)], !(v0 < 0));
    }
  }
  return { pos: new Float32Array(pos), ind };
}

function gradiente(sdf, x, y, z, e = 0.0025) {
  const gx = sdf(x + e, y, z) - sdf(x - e, y, z);
  const gy = sdf(x, y + e, z) - sdf(x, y - e, z);
  const gz = sdf(x, y, z + e) - sdf(x, y, z - e);
  const l = Math.hypot(gx, gy, gz) || 1;
  return [gx / l, gy / l, gz / l];
}

/* Malha suave a partir de um SDF, com cor por vértice e oclusão ambiente "assada" */
function malhaSDF(sdf, min, max, passo, corFn, sdfOclusao = sdf, forcaAO = 2.2) {
  const { pos, ind } = surfaceNets(sdf, min, max, passo);
  const n = pos.length / 3;
  const nor = new Float32Array(n * 3), cor = new Float32Array(n * 3);
  const c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    let x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
    for (let it = 0; it < 3; it++) { // projeta o vértice na superfície
      const d = sdf(x, y, z); const g = gradiente(sdf, x, y, z);
      x -= d * g[0]; y -= d * g[1]; z -= d * g[2];
    }
    pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
    const g = gradiente(sdf, x, y, z);
    nor[i * 3] = g[0]; nor[i * 3 + 1] = g[1]; nor[i * 3 + 2] = g[2];
    // oclusão ambiente estilo raymarching
    let occ = 0, peso = 1;
    for (let s = 1; s <= 5; s++) {
      const h = 0.018 * s;
      occ += (h - sdfOclusao(x + g[0] * h, y + g[1] * h, z + g[2] * h)) * peso;
      peso *= 0.6;
    }
    const ao = clamp(1 - forcaAO * occ, 0, 1);
    corFn(x, y, z, c);
    const f = mix(0.5, 1, ao);
    cor[i * 3] = c.r * f; cor[i * 3 + 1] = c.g * f; cor[i * 3 + 2] = c.b * f;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(cor, 3));
  geo.setIndex(ind);
  return geo;
}

/* Marcha um raio até encontrar a superfície (para posicionar detalhes) */
function projetar(sdf, origem, dir, max = 3, nulo = false) {
  let t = 0, acertou = false;
  for (let i = 0; i < 300 && t < max; i++) {
    const d = sdf(origem[0] + dir[0] * t, origem[1] + dir[1] * t, origem[2] + dir[2] * t);
    if (d < 0.0005) { acertou = true; break; }
    t += d * 0.9;
  }
  if (!acertou && nulo) return null;
  return [origem[0] + dir[0] * t, origem[1] + dir[1] * t, origem[2] + dir[2] * t];
}

/* ---------- paleta ---------- */
const COR = {
  pelo: '#e2cfac',
  peloSombra: '#cdb58f',
  listra: '#2b1e17',
  focinho: '#6a564a',
  focinhoClaro: '#bca796',
  orelhaDentro: '#d8a38f',
  chifreBase: '#b4a184',
  chifrePonta: '#4b3c30',
  olhoBranco: '#f4eee4',
  irisClara: '#f0c35a',
  irisEscura: '#8a4f12',
  pupila: '#120c09',
  palpebra: '#cdb894',
  couro: '#6e4427',
  couroEscuro: '#3f2616',
  costura: '#d6b27a',
  ouro: '#d4ac4f',
  lenco: '#c4501f',
  lencoEscuro: '#8f3512',
  boca: '#2a1b14',
  casco: '#2b211b',
};

/* =====================================================================
   CABEÇA
   ===================================================================== */
const OLHO = { x: 0.292, y: 0.2, z: 0.4, r: 0.158 };

function sdfCabeca(x, y, z) {
  const ax = Math.abs(x);
  let d = sdEllipsoid(x, y, z, 0, 0.18, -0.08, 0.55, 0.53, 0.55);                // crânio
  d = smin(d, sdEllipsoid(x, y, z, 0, 0.24, 0.16, 0.42, 0.35, 0.36), 0.2);       // testa
  d = smin(d, sdRoundCone(x, y, z, [0, 0.02, 0.2], [0, -0.3, 0.55], 0.35, 0.27), 0.22); // focinho
  d = smin(d, sdEllipsoid(x, y, z, 0, -0.32, 0.62, 0.25, 0.2, 0.18), 0.12);       // ponta do focinho
  d = smin(d, sdSphere(ax, y, z, 0.32, -0.06, 0.1, 0.27), 0.14);                 // bochechas
  d = smin(d, sdEllipsoid(x, y, z, 0, -0.48, 0.43, 0.2, 0.12, 0.2), 0.1);          // queixo
  d = smin(d, sdEllipsoid(ax, y, z, 0.27, 0.34, 0.32, 0.17, 0.09, 0.13), 0.08);   // arcada
  d = smax(d, -sdSphere(ax, y, z, OLHO.x, OLHO.y, OLHO.z, OLHO.r * 0.93), 0.05);   // órbitas
  d = smax(d, -sdEllipsoid(ax, y, z, 0.085, -0.28, 0.79, 0.03, 0.022, 0.05), 0.02); // narinas
  return d;
}

function listraMoxoto(x, y, z) {
  const ax = Math.abs(x);
  const pts = [[0.24, 0.56, 0.1], [0.29, 0.38, 0.3], [0.3, 0.2, 0.42], [0.25, 0.0, 0.54], [0.17, -0.16, 0.67], [0.11, -0.23, 0.78]];
  return distPolilinha(ax, y, z, pts);
}

function corCabeca(x, y, z, c) {
  const pelo = new THREE.Color(COR.pelo), sombra = new THREE.Color(COR.peloSombra);
  c.copy(pelo).lerp(sombra, smoothstep(0.1, -0.6, z) * 0.6);
  // máscara Moxotó
  const dl = listraMoxoto(x, y, z);
  const largura = mix(0.092, 0.055, smoothstep(0.3, -0.2, y));
  c.lerp(new THREE.Color(COR.listra), smoothstep(largura + 0.014, largura - 0.008, dl));
  // focinho escuro
  const dn = Math.hypot(x / 1.25, (y + 0.27) / 0.75, (z - 0.8) / 0.6);
  c.lerp(new THREE.Color(COR.focinho), smoothstep(0.2, 0.14, dn));
  // lábio inferior/queixo claro
  const dq = Math.hypot(x, (y + 0.5) * 1.3, (z - 0.55));
  c.lerp(new THREE.Color(COR.focinhoClaro), smoothstep(0.2, 0.08, dq) * 0.45);
}

/* =====================================================================
   CORPO (pescoço + peito), cabeça encaixa no topo
   ===================================================================== */
function sdfCorpo(x, y, z) {
  const ax = Math.abs(x);
  let d = sdRoundCone(x, y, z, [0, 0.1, -0.1], [0, -0.55, -0.02], 0.25, 0.36);   // pescoço
  d = smin(d, sdEllipsoid(x, y, z, 0, -0.98, -0.06, 0.5, 0.5, 0.44), 0.22);      // peito
  d = smin(d, sdSphere(ax, y, z, 0.33, -0.86, -0.06, 0.27), 0.16);               // ombros
  // patas dianteiras apoiadas na borda (y = -1.38)
  d = smin(d, sdRoundCone(ax, y, z, [0.3, -0.95, 0.08], [0.31, -1.22, 0.36], 0.15, 0.1), 0.1);
  d = smin(d, sdRoundCone(ax, y, z, [0.31, -1.22, 0.36], [0.32, -1.27, 0.6], 0.1, 0.085), 0.05);
  return d;
}
function corCorpo(x, y, z, c) {
  c.set(COR.pelo).lerp(new THREE.Color(COR.peloSombra), smoothstep(-0.5, -1.3, y) * 0.5);
  // linha dorsal escura
  const dd = Math.abs(x) + Math.max(0, z + 0.05) * 3;
  c.lerp(new THREE.Color(COR.listra), smoothstep(0.1, 0.03, dd) * smoothstep(-0.9, -0.2, y));
  // canela escura perto do casco
  const dz = smoothstep(0.42, 0.56, z) * smoothstep(-1.1, -1.2, y);
  c.lerp(new THREE.Color(COR.listra), dz * 0.85);
}

/* =====================================================================
   PEÇAS AUXILIARES
   ===================================================================== */
function materialPelo() {
  return new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0 });
}
function corVertices(geo, fn) {
  const p = geo.attributes.position, cor = new Float32Array(p.count * 3), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) { fn(p.getX(i), p.getY(i), p.getZ(i), c, i); cor[i * 3] = c.r; cor[i * 3 + 1] = c.g; cor[i * 3 + 2] = c.b; }
  geo.setAttribute('color', new THREE.BufferAttribute(cor, 3));
  return geo;
}

/* Tubo afunilado ao longo de uma curva (chifres, costuras) */
function tuboAfunilado(curva, raioFn, segs = 64, radial = 16) {
  const frames = curva.computeFrenetFrames(segs, false);
  const pos = [], uv = [], ind = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs, p = curva.getPointAt(t), N = frames.normals[i], B = frames.binormals[i], r = raioFn(t);
    for (let j = 0; j <= radial; j++) {
      const a = (j / radial) * Math.PI * 2, s = Math.sin(a), co = -Math.cos(a);
      pos.push(p.x + r * (co * N.x + s * B.x), p.y + r * (co * N.y + s * B.y), p.z + r * (co * N.z + s * B.z));
      uv.push(t, j / radial);
    }
  }
  for (let i = 0; i < segs; i++) for (let j = 0; j < radial; j++) {
    const a = i * (radial + 1) + j, b = (i + 1) * (radial + 1) + j;
    ind.push(a, b, a + 1, b, b + 1, a + 1);
  }
  // tampa na ponta
  const pf = curva.getPointAt(1), centro = pos.length / 3; pos.push(pf.x, pf.y, pf.z); uv.push(1, 0);
  for (let j = 0; j < radial; j++) ind.push(segs * (radial + 1) + j, centro, segs * (radial + 1) + j + 1);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(ind);
  geo.computeVertexNormals();
  return geo;
}

function criarChifre(lado) {
  const s = lado === 'esq' ? 1 : -1;
  const curva = new THREE.CatmullRomCurve3([
    new THREE.Vector3(s * 0.3, 0.48, 0.02), new THREE.Vector3(s * 0.43, 0.8, 0.0),
    new THREE.Vector3(s * 0.6, 1.0, -0.12), new THREE.Vector3(s * 0.77, 1.05, -0.33),
    new THREE.Vector3(s * 0.87, 0.92, -0.5),
  ], false, 'centripetal');
  const geo = tuboAfunilado(curva, (t) => mix(0.11, 0.018, Math.pow(t, 0.9)) * (1 + 0.07 * Math.sin(t * 46) * (1 - t)), 90, 18);
  const ini = new THREE.Color(COR.chifreBase), fim = new THREE.Color(COR.chifrePonta);
  const uvs = geo.attributes.uv;
  corVertices(geo, (x, y, z, c, i) => { c.copy(ini).lerp(fim, smoothstep(0.15, 1, uvs.getX(i))); });
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 }));
  m.name = `chifre_${lado}`;
  return m;
}

function criarOrelha(lado) {
  const s = lado === 'esq' ? 1 : -1;
  const pivo = new THREE.Group();
  pivo.name = `orelha_${lado}`;
  pivo.position.set(s * 0.46, 0.34, -0.06);
  const rx = 0.29, ry = 0.115, rz = 0.05;
  const geo = new THREE.SphereGeometry(1, 40, 24);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i) * rx, y = p.getY(i) * ry, z = p.getZ(i) * rz;
    const u = clamp((x + rx) / (2 * rx), 0, 1);           // 0 = base, 1 = ponta
    y *= mix(0.75, 1.05, Math.sin(u * Math.PI * 0.85));   // formato de folha
    const conc = 1 - (x / rx) ** 2 - (y / ry) ** 2;       // concha
    if (z > 0) z -= 0.055 * Math.max(0, conc);
    z += 0.04 * (u * u);                                  // leve curva
    p.setXYZ(i, x + rx * 0.92, y, z);
  }
  geo.computeVertexNormals();
  const dentro = new THREE.Color(COR.orelhaDentro), fora = new THREE.Color(COR.pelo), ponta = new THREE.Color('#a88866');
  corVertices(geo, (x, y, z, c) => {
    const u = clamp(x / (2 * rx), 0, 1);
    const interior = smoothstep(0.0, 0.025, z + 0.01) * smoothstep(0.98, 0.7, Math.hypot((x - rx * 0.95) / rx, y / ry));
    c.copy(fora).lerp(dentro, interior * 0.9).lerp(ponta, smoothstep(0.75, 1.0, u) * 0.5);
  });
  const orelha = new THREE.Mesh(geo, materialPelo());
  // gira a orelha: um pouco caída, concha virada para frente
  orelha.rotation.set(0, s > 0 ? -0.35 : Math.PI + 0.35, 0);
  if (s < 0) orelha.scale.set(1, 1, -1);
  pivo.add(orelha);
  pivo.rotation.z = s * -0.38;
  pivo.userData.base = pivo.rotation.clone();
  return pivo;
}

function criarOlho(lado) {
  const s = lado === 'esq' ? 1 : -1;
  const olho = new THREE.Group();
  olho.name = `olho_${lado}`;
  olho.position.set(s * OLHO.x, OLHO.y, OLHO.z);
  // olhos levemente voltados para fora (são laterais na cabra de verdade)
  olho.lookAt(new THREE.Vector3(s * OLHO.x + s * 0.34, OLHO.y + 0.03, OLHO.z + 1));
  const globo = new THREE.Group();
  globo.name = `globo_${lado}`;
  olho.add(globo);
  const r = OLHO.r;
  const branco = new THREE.Mesh(new THREE.SphereGeometry(r, 48, 32),
    new THREE.MeshPhysicalMaterial({ color: COR.olhoBranco, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.06 }));
  globo.add(branco);
  // íris (calota esférica) com degradê radial
  const irisAng = 0.66;
  const irisGeo = new THREE.SphereGeometry(r * 1.004, 48, 20, 0, Math.PI * 2, 0, irisAng);
  irisGeo.rotateX(Math.PI / 2);
  const clara = new THREE.Color(COR.irisClara), escura = new THREE.Color(COR.irisEscura);
  corVertices(irisGeo, (x, y, z, c) => {
    const ang = Math.acos(clamp(z / (r * 1.004), -1, 1)) / irisAng;
    c.copy(clara).lerp(escura, smoothstep(0.35, 1.0, ang));
    if (ang > 0.86) c.lerp(new THREE.Color('#3b200a'), 0.7);
  });
  const iris = new THREE.Mesh(irisGeo, new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.05 }));
  globo.add(iris);
  // pupila horizontal (marca registrada das cabras)
  const pup = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16),
    new THREE.MeshPhysicalMaterial({ color: COR.pupila, roughness: 0.2, clearcoat: 1 }));
  pup.scale.set(r * 0.42, r * 0.17, r * 0.12);
  pup.position.z = r * 0.955;
  pup.name = `pupila_${lado}`;
  globo.add(pup);
  // brilhos fixos (não giram com o olhar)
  const brilhoMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const b1 = new THREE.Mesh(new THREE.SphereGeometry(r * 0.13, 16, 12), brilhoMat);
  b1.position.set(-r * 0.29, r * 0.32, r * 0.87);
  b1.scale.setScalar(0.8);
  const b2 = new THREE.Mesh(new THREE.SphereGeometry(r * 0.06, 12, 8), brilhoMat);
  b2.position.set(r * 0.21, -r * 0.19, r * 0.93);
  b1.name = `brilho_${lado}`; b2.name = `brilho2_${lado}`;
  olho.add(b1, b2);
  // pálpebras (calotas que giram em X)
  const palMat = new THREE.MeshStandardMaterial({ color: COR.palpebra, roughness: 0.65, side: THREE.DoubleSide });
  const sup = new THREE.Group(); sup.name = `palpebra_${lado}`;
  const supMesh = new THREE.Mesh(new THREE.SphereGeometry(r * 1.1, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2), palMat);
  sup.add(supMesh);
  // borda (cílio) — um anel fino escuro na borda da pálpebra
  const borda = new THREE.Mesh(new THREE.TorusGeometry(r * 1.1, r * 0.075, 10, 48), new THREE.MeshStandardMaterial({ color: '#1c130e', roughness: 0.6 }));
  borda.rotation.x = Math.PI / 2;
  sup.add(borda);
  const inf = new THREE.Group(); inf.name = `palpebra_inf_${lado}`;
  inf.add(new THREE.Mesh(new THREE.SphereGeometry(r * 1.09, 48, 24, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), palMat));
  const tilt = new THREE.Group(); // inclinação da pálpebra (expressões)
  tilt.name = `inclinacao_${lado}`;
  tilt.add(sup, inf);
  olho.add(tilt);
  return olho;
}

/* Boca: tubo sobre a superfície do focinho, formato depende da expressão */
function curvaBoca(tipo) {
  // pontos em (u, v): u = largura (-1..1), v = altura relativa
  const formas = {
    sorriso: [[-1, 0.03], [-0.55, -0.025], [0, -0.04], [0.55, -0.025], [1, 0.03]],
    deboche: [[-1, -0.01], [-0.5, -0.03], [0, -0.035], [0.5, -0.005], [1, 0.06]],
    feliz: [[-1, 0.05], [-0.6, -0.04], [0, -0.065], [0.6, -0.04], [1, 0.05]],
    neutra: [[-0.9, 0.0], [-0.45, -0.018], [0, -0.022], [0.45, -0.018], [0.9, 0.0]],
  };
  return formas[tipo] || formas.sorriso;
}

function criarBoca(tipo) {
  const g = new THREE.Group();
  g.name = 'boca';
  const linha = tipo === 'aberta' || tipo === 'o' || tipo === 'gargalhada' ? null : curvaBoca(tipo);
  const larg = 0.16, yBase = -0.475;
  const ponto = (u, v) => {
    const o = projetar(sdfCabeca, [u * larg, yBase + v, 1.4], [0, 0, -1]);
    return new THREE.Vector3(o[0], o[1], o[2] + 0.004);
  };
  const matBoca = new THREE.MeshStandardMaterial({ color: COR.boca, roughness: 0.6 });
  if (linha) {
    const pts = linha.map(([u, v]) => ponto(u, v));
    const curva = new THREE.CatmullRomCurve3(pts);
    g.add(new THREE.Mesh(tuboAfunilado(curva, (t) => 0.0125 * (0.55 + 0.45 * Math.sin(t * Math.PI)), 40, 8), matBoca));
  } else {
    // boca aberta: elipse escura com língua
    const centro = ponto(0, tipo === 'o' ? -0.045 : -0.05);
    const n = gradiente(sdfCabeca, centro.x, centro.y, centro.z);
    const boca = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), matBoca);
    if (tipo === 'o') boca.scale.set(0.062, 0.07, 0.035);
    else if (tipo === 'gargalhada') boca.scale.set(0.15, 0.085, 0.04);
    else boca.scale.set(0.115, 0.06, 0.035);
    boca.position.copy(centro);
    boca.lookAt(centro.clone().add(new THREE.Vector3(n[0], n[1], n[2])));
    g.add(boca);
    if (tipo !== 'o') {
      const lingua = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12), new THREE.MeshStandardMaterial({ color: '#b5524a', roughness: 0.5 }));
      lingua.scale.set(boca.scale.x * 0.62, boca.scale.y * 0.42, 0.02);
      lingua.position.copy(centro).add(new THREE.Vector3(0, -boca.scale.y * 0.45, 0.012));
      lingua.quaternion.copy(boca.quaternion);
      g.add(lingua);
    }
  }
  return g;
}

function criarBarba() {
  const pivo = new THREE.Group();
  pivo.name = 'barba';
  pivo.position.set(0, -0.5, 0.37);
  const comp = 0.38, larg = 0.1;
  const geo = new THREE.ConeGeometry(larg, comp, 36, 20, false);
  geo.translate(0, -comp / 2, 0);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), t = clamp(-y / comp, 0, 1);
    const ang = Math.atan2(z, x), mecha = 1 + 0.12 * Math.sin(ang * 7 + t * 3) * smoothstep(0.1, 0.6, t);
    const ponta = 1 + 0.14 * Math.max(0, Math.cos(ang * 2)) * smoothstep(0.8, 1, t); // pontinha levemente dividida
    p.setXYZ(i, x * mecha * ponta * mix(1.05, 0.72, t), y, z * mecha * 0.72 + 0.13 * t * t);
  }
  geo.computeVertexNormals();
  corVertices(geo, (x, y, z, c) => c.set('#d2bb96').lerp(new THREE.Color('#6a5039'), smoothstep(0.25, 1, -y / comp)));
  pivo.add(new THREE.Mesh(geo, materialPelo()));
  pivo.rotation.x = 0.2;
  return pivo;
}

function criarNarinas() {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: '#21160f', roughness: 0.7 });
  for (const s of [1, -1]) {
    const p = projetar(sdfCabeca, [s * 0.085, -0.3, 1.3], [0, 0, -1]);
    const n = gradiente(sdfCabeca, ...p);
    const m = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12), mat);
    m.scale.set(0.032, 0.017, 0.012);
    m.position.set(p[0], p[1], p[2]);
    m.lookAt(p[0] + n[0], p[1] + n[1], p[2] + n[2]);
    m.rotateZ(s * 0.45);
    g.add(m);
  }
  return g;
}

/* Chapéu de couro de vaqueiro, com a aba da frente virada em meia-lua e estrela */
const DOBRA = { frente: 1.3, dobradica: 0.31, alarga: 0.12, tras: 0.5, dobradicaTras: 0.36 };
function dobrarAba(x, y, z) {
  const r = Math.hypot(x, z), ang = Math.atan2(x, z); // ang 0 = frente (+Z)
  if (r < 1e-6) return [x, y, z];
  const frente = smoothstep(1.15, 0.2, Math.abs(ang));
  const tras = smoothstep(2.3, 3.0, Math.abs(ang));
  let nr = r, ny = y;
  if (r > DOBRA.dobradica && frente > 0) {
    const e = (r - DOBRA.dobradica) * (1 + DOBRA.alarga * frente), a = frente * DOBRA.frente;
    nr = DOBRA.dobradica + e * Math.cos(a) - (y - 0.03) * Math.sin(a);
    ny = 0.03 + e * Math.sin(a) + (y - 0.03) * Math.cos(a);
  } else if (r > DOBRA.dobradicaTras && tras > 0) {
    const e = r - DOBRA.dobradicaTras, a = tras * DOBRA.tras;
    nr = DOBRA.dobradicaTras + e * Math.cos(a) - (y - 0.03) * Math.sin(a);
    ny = 0.03 + e * Math.sin(a) + (y - 0.03) * Math.cos(a);
  }
  const k = nr / r;
  return [x * k, ny, z * k];
}

function criarChapeu() {
  const chapeu = new THREE.Group();
  chapeu.name = 'chapeu';
  const couro = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.52, metalness: 0.0, side: THREE.DoubleSide });
  const cBase = new THREE.Color(COR.couro), cClaro = new THREE.Color('#93603a'), cEsc = new THREE.Color(COR.couroEscuro);
  // copa
  const perfil = [[0.0, 0.37], [0.1, 0.36], [0.19, 0.33], [0.255, 0.27], [0.29, 0.18], [0.302, 0.09], [0.306, 0.0]]
    .reverse().map(([r, y]) => new THREE.Vector2(r, y));
  const copa = new THREE.LatheGeometry(perfil, 72);
  corVertices(copa, (x, y, z, c) => {
    const ang = Math.atan2(z, x);
    c.copy(cBase).lerp(cClaro, smoothstep(0.12, 0.36, y) * 0.55);
    const gomo = Math.abs(Math.sin(ang * 4));
    c.lerp(cEsc, smoothstep(0.1, 0.0, gomo) * 0.55 * smoothstep(0.02, 0.1, y));
  });
  chapeu.add(new THREE.Mesh(copa, couro));
  // aba com espessura
  const perfAba = [[0.29, 0.022], [0.45, 0.004], [0.6, 0.022], [0.655, 0.05], [0.66, 0.064], [0.6, 0.046], [0.45, 0.03], [0.29, 0.046]]
    .map(([r, y]) => new THREE.Vector2(r, y));
  const aba = new THREE.LatheGeometry(perfAba, 128);
  const p = aba.attributes.position;
  const raioOriginal = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) {
    raioOriginal[i] = Math.hypot(p.getX(i), p.getZ(i));
    const [nx, ny, nz] = dobrarAba(p.getX(i), p.getY(i), p.getZ(i));
    p.setXYZ(i, nx, ny, nz);
  }
  aba.computeVertexNormals();
  corVertices(aba, (x, y, z, c, i) => {
    const r = raioOriginal[i];
    c.copy(cBase).lerp(cClaro, 0.15).lerp(cEsc, smoothstep(0.55, 0.66, r) * 0.35 + smoothstep(0.33, 0.29, r) * 0.45);
  });
  chapeu.add(new THREE.Mesh(aba, couro));
  // faixa da copa com tachas douradas
  const faixa = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.024, 12, 72), new THREE.MeshStandardMaterial({ color: COR.couroEscuro, roughness: 0.55 }));
  faixa.rotation.x = Math.PI / 2; faixa.position.y = 0.055;
  chapeu.add(faixa);
  const ouro = new THREE.MeshStandardMaterial({ color: COR.ouro, metalness: 0.85, roughness: 0.32 });
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const t = new THREE.Mesh(new THREE.SphereGeometry(0.015, 12, 8), ouro);
    t.position.set(Math.sin(a) * 0.332, 0.055, Math.cos(a) * 0.332);
    chapeu.add(t);
  }
  // pespontos (costura clara) acompanhando a dobra da aba
  const matCostura = new THREE.MeshStandardMaterial({ color: COR.costura, roughness: 0.6 });
  for (const raio of [0.6, 0.5]) {
    const pts = [];
    for (let i = 0; i <= 160; i++) {
      const a = (i / 160) * Math.PI * 2;
      const [x, y, z] = dobrarAba(Math.sin(a) * raio, 0.052, Math.cos(a) * raio);
      pts.push(new THREE.Vector3(x, y, z));
    }
    const curva = new THREE.CatmullRomCurve3(pts, true);
    chapeu.add(new THREE.Mesh(new THREE.TubeGeometry(curva, 320, 0.0055, 6, true), matCostura));
  }
  // estrela de oito pontas no centro da meia-lua
  const forma = new THREE.Shape();
  const pontas = 8, rExt = 0.088, rInt = 0.042;
  for (let i = 0; i <= pontas * 2; i++) {
    const a = (i / (pontas * 2)) * Math.PI * 2 + Math.PI / 2, rr = i % 2 ? rInt : rExt;
    if (i === 0) forma.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); else forma.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  const estrela = new THREE.Mesh(new THREE.ExtrudeGeometry(forma, { depth: 0.01, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.006, bevelSegments: 2 }), ouro);
  estrela.name = 'estrela';
  const [ex, ey, ez] = dobrarAba(0, 0.0, 0.545);
  const ang = DOBRA.frente;
  estrela.position.set(ex, ey - Math.cos(ang) * 0.012, ez + Math.sin(ang) * 0.012);
  estrela.rotation.x = Math.PI / 2 - ang;
  chapeu.add(estrela);
  return chapeu;
}

function criarLenco() {
  const g = new THREE.Group();
  g.name = 'lenco';
  const base = new THREE.Color(COR.lenco), esc = new THREE.Color(COR.lencoEscuro), bolinha = new THREE.Color('#f0d6ae');
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, side: THREE.DoubleSide });
  // faixa de pano em volta do pescoço
  const anel = new THREE.TorusGeometry(0.29, 0.055, 16, 72);
  anel.rotateX(Math.PI / 2);
  anel.scale(1.04, 1.55, 1.0);
  corVertices(anel, (x, y, z, c) => c.copy(base).lerp(esc, smoothstep(0.03, -0.09, y) * 0.55));
  const anelMesh = new THREE.Mesh(anel, mat);
  anelMesh.position.set(0, -0.12, -0.05);
  anelMesh.rotation.x = 0.36;
  g.add(anelMesh);
  // ponta triangular "vestida" sobre o peito (projetada na superfície do corpo)
  const linhas = 24, colunas = 18, topo = -0.2, ponta = -0.86, largTopo = 0.46;
  const pos = [], cor = [], ind = [];
  const c = new THREE.Color();
  for (let i = 0; i <= linhas; i++) {
    const t = i / linhas, y = mix(topo, ponta, t);
    const w = largTopo * (1 - t) * (1 - 0.15 * t) + 0.012;
    const zs = [];
    for (let j = 0; j <= colunas; j++) {
      const u = j / colunas - 0.5, x = u * w * 2;
      const sup = projetar(sdfCorpo, [x, y, 2.0], [0, 0, -1], 3, true);
      zs.push(sup ? sup[2] : null);
    }
    const meio = colunas / 2;
    for (let j = meio + 1; j <= colunas; j++) if (zs[j] === null) zs[j] = zs[j - 1] - 0.03;
    for (let j = meio - 1; j >= 0; j--) if (zs[j] === null) zs[j] = zs[j + 1] - 0.03;
    for (let j = 0; j <= colunas; j++) {
      const u = j / colunas - 0.5, x = u * w * 2;
      const z = zs[j] + 0.028 + 0.02 * (1 - Math.abs(u) * 2) * Math.sin(t * Math.PI);
      pos.push(x, y + 0.01 * Math.sin(u * 9) * t, z);
      // estampa de bolinhas
      const gx = x * 15 + (Math.round(y * 15) % 2 ? 0.5 : 0), gy = y * 15;
      const d = Math.hypot(gx - Math.round(gx), gy - Math.round(gy));
      c.copy(base).lerp(bolinha, smoothstep(0.24, 0.16, d) * 0.85).lerp(esc, smoothstep(0.3, 1, t) * 0.3);
      cor.push(c.r, c.g, c.b);
    }
  }
  for (let i = 0; i < linhas; i++) for (let j = 0; j < colunas; j++) {
    const a = i * (colunas + 1) + j, b = a + colunas + 1;
    ind.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cor, 3));
  geo.setIndex(ind);
  geo.computeVertexNormals();
  g.add(new THREE.Mesh(geo, mat));
  // nó lateral com duas pontinhas
  const matNo = new THREE.MeshStandardMaterial({ color: COR.lencoEscuro, roughness: 0.8 });
  const no = new THREE.Mesh(new THREE.SphereGeometry(0.062, 20, 14), matNo);
  no.position.set(0.27, -0.15, 0.17); no.scale.set(1.2, 0.9, 0.9);
  g.add(no);
  for (const [dx, rz] of [[0.06, -0.5], [-0.02, 0.35]]) {
    const pontinha = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.16, 12), matNo);
    pontinha.position.set(0.28 + dx, -0.24, 0.2); pontinha.rotation.set(0.3, 0, Math.PI + rz);
    g.add(pontinha);
  }
  return g;
}

function criarCascos() {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: COR.casco, roughness: 0.45 });
  for (const s of [1, -1]) {
    const casco = new THREE.Group();
    const metade = (dx) => {
      const geo = new THREE.SphereGeometry(1, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.62);
      const m = new THREE.Mesh(geo, mat);
      m.scale.set(0.058, 0.11, 0.1);
      m.position.x = dx;
      m.rotation.x = Math.PI;
      return m;
    };
    casco.add(metade(-0.05), metade(0.05));
    casco.position.set(s * 0.32, -1.3, 0.66);
    casco.rotation.x = -1.2;
    g.add(casco);
  }
  return g;
}

/* =====================================================================
   MONTAGEM
   ===================================================================== */
export function criarCabra({ qualidade = 1 } = {}) {
  const passo = 0.026 / qualidade;
  const raiz = new THREE.Group();
  raiz.name = 'cabra';

  // corpo
  const corpoGeo = malhaSDF(sdfCorpo, [-0.8, -1.55, -0.65], [0.8, 0.3, 0.8], passo * 1.15, corCorpo);
  const corpo = new THREE.Mesh(corpoGeo, materialPelo());
  corpo.name = 'corpo';
  raiz.add(corpo);
  raiz.add(criarCascos());
  raiz.add(criarLenco());

  // cabeça (pivô no topo do pescoço)
  const cabeca = new THREE.Group();
  cabeca.name = 'cabeca';
  cabeca.position.set(0, 0.3, 0.1);
  cabeca.scale.setScalar(1.22);
  raiz.add(cabeca);
  const sdfOcl = (x, y, z) => {
    let d = sdfCabeca(x, y, z);
    for (const s of [1, -1]) d = Math.min(d, sdSphere(x, y, z, s * OLHO.x, OLHO.y, OLHO.z, OLHO.r));
    return d;
  };
  const cabGeo = malhaSDF(sdfCabeca, [-0.75, -0.75, -0.7], [0.75, 0.8, 0.98], passo, corCabeca, sdfOcl);
  const cabMesh = new THREE.Mesh(cabGeo, materialPelo());
  cabMesh.name = 'cabeca_malha';
  cabeca.add(cabMesh);
  for (const lado of ['esq', 'dir']) {
    cabeca.add(criarOlho(lado));
    cabeca.add(criarOrelha(lado));
    cabeca.add(criarChifre(lado));
  }
  cabeca.add(criarNarinas());
  cabeca.add(criarBarba());
  const boca = criarBoca('sorriso');
  cabeca.add(boca);
  const chapeu = criarChapeu();
  chapeu.position.set(0.01, 0.64, -0.1);
  chapeu.rotation.set(-0.22, 0, 0.05);
  chapeu.scale.setScalar(0.86);
  cabeca.add(chapeu);

  raiz.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  raiz.userData.trocarBoca = (tipo) => {
    const antiga = cabeca.getObjectByName('boca');
    if (antiga) { cabeca.remove(antiga); antiga.traverse((o) => o.geometry && o.geometry.dispose()); }
    const nova = criarBoca(tipo);
    nova.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    cabeca.add(nova);
  };
  return raiz;
}

/* Expressões e enquadramento ficam em expressoes.js (compartilhado com o site) */
export { EXPRESSOES, angulosPalpebra, ENQUADRAMENTO } from './expressoes.js';

/* Aplica uma expressão ao modelo */
export function aplicarExpressao(cabra, exp) {
  const cab = cabra.getObjectByName('cabeca');
  cab.rotation.set(exp.cabeca[0], exp.cabeca[1], exp.cabeca[2]);
  ['esq', 'dir'].forEach((lado, i) => {
    cabra.getObjectByName(`globo_${lado}`).rotation.set(-exp.olhar[1] * 0.6, exp.olhar[0] * 0.6, 0);
    const ang = angulosPalpebra(exp.sup[i], exp.inf[i], exp.costura[i]);
    cabra.getObjectByName(`palpebra_${lado}`).rotation.x = ang.sup;
    cabra.getObjectByName(`palpebra_inf_${lado}`).rotation.x = ang.inf;
    cabra.getObjectByName(`inclinacao_${lado}`).rotation.z = (lado === 'esq' ? -1 : 1) * exp.inclinacao[i];
    const orelha = cabra.getObjectByName(`orelha_${lado}`);
    const base = orelha.userData.base;
    orelha.rotation.set(base.x, base.y, base.z + (lado === 'esq' ? 1 : -1) * exp.orelhas[i]);
    const aberto = exp.sup[i] > 0.08;
    ['brilho_', 'brilho2_'].forEach((pf) => { const b = cabra.getObjectByName(pf + lado); if (b) b.visible = aberto; });
  });
  cabra.getObjectByName('barba').rotation.x = 0.2 + exp.barba;
  if (cabra.userData.bocaAtual !== exp.boca) { cabra.userData.trocarBoca(exp.boca); cabra.userData.bocaAtual = exp.boca; }
}

/* =====================================================================
   VERSÃO PARA EXPORTAR (GLB)
   Inclui todas as bocas como nós "boca_<tipo>"; o visualizador do site
   mostra uma por vez. As pálpebras ficam na posição neutra.
   ===================================================================== */
export const TIPOS_BOCA = ['sorriso', 'neutra', 'deboche', 'aberta', 'o', 'gargalhada'];
export function criarCabraParaExportar(opcoes) {
  const cabra = criarCabra(opcoes);
  aplicarExpressao(cabra, EXPRESSOES.neutra);
  const cabeca = cabra.getObjectByName('cabeca');
  const antiga = cabeca.getObjectByName('boca');
  if (antiga) cabeca.remove(antiga);
  const bocas = new THREE.Group();
  bocas.name = 'bocas';
  for (const tipo of TIPOS_BOCA) {
    const b = criarBoca(tipo);
    b.name = `boca_${tipo}`;
    b.visible = tipo === 'sorriso';
    bocas.add(b);
  }
  cabeca.add(bocas);
  cabra.userData = {};
  return cabra;
}
