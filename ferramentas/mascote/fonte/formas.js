/* =====================================================================
   CABRA DA PESTE STUDIOS — Formas: ferramentas de modelagem por código
   ---------------------------------------------------------------------
   Superfícies por distância (SDF), extração da malha, cor por vértice
   com oclusão "assada" e tubos afunilados. Usadas por todos os
   personagens do site (modelo-cabra.js, modelo-urubu.js, modelo-mula.js),
   para que todos tenham o mesmo acabamento.
   Este arquivo NÃO é carregado pelo site, só pelas ferramentas.
   ===================================================================== */
import * as THREE from 'three';

/* ---------- utilidades numéricas ---------- */
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const mix = (a, b, t) => a + (b - a) * t;
export const smoothstep = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };
export function smin(a, b, k) { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; }
export function smax(a, b, k) { return -smin(-a, -b, k); }
export function sdSphere(x, y, z, cx, cy, cz, r) { const dx = x - cx, dy = y - cy, dz = z - cz; return Math.sqrt(dx * dx + dy * dy + dz * dz) - r; }
export function sdEllipsoid(x, y, z, cx, cy, cz, rx, ry, rz) {
  const px = x - cx, py = y - cy, pz = z - cz;
  const k0 = Math.sqrt((px / rx) ** 2 + (py / ry) ** 2 + (pz / rz) ** 2);
  const k1 = Math.sqrt((px / (rx * rx)) ** 2 + (py / (ry * ry)) ** 2 + (pz / (rz * rz)) ** 2);
  return k1 === 0 ? -Math.min(rx, ry, rz) : (k0 * (k0 - 1)) / k1;
}
/* Cone arredondado entre os pontos a e b (raios r1 e r2) — Inigo Quilez */
export function sdRoundCone(x, y, z, a, b, r1, r2) {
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
export function distSegmento(x, y, z, a, b) {
  const bax = b[0] - a[0], bay = b[1] - a[1], baz = b[2] - a[2];
  const pax = x - a[0], pay = y - a[1], paz = z - a[2];
  const h = clamp((pax * bax + pay * bay + paz * baz) / (bax * bax + bay * bay + baz * baz), 0, 1);
  const dx = pax - bax * h, dy = pay - bay * h, dz = paz - baz * h;
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}
export function distPolilinha(x, y, z, pts) {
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

export function gradiente(sdf, x, y, z, e = 0.0025) {
  const gx = sdf(x + e, y, z) - sdf(x - e, y, z);
  const gy = sdf(x, y + e, z) - sdf(x, y - e, z);
  const gz = sdf(x, y, z + e) - sdf(x, y, z - e);
  const l = Math.hypot(gx, gy, gz) || 1;
  return [gx / l, gy / l, gz / l];
}

/* Malha suave a partir de um SDF, com cor por vértice e oclusão ambiente "assada" */
export function malhaSDF(sdf, min, max, passo, corFn, sdfOclusao = sdf, forcaAO = 2.2) {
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
export function projetar(sdf, origem, dir, max = 3, nulo = false) {
  let t = 0, acertou = false;
  for (let i = 0; i < 300 && t < max; i++) {
    const d = sdf(origem[0] + dir[0] * t, origem[1] + dir[1] * t, origem[2] + dir[2] * t);
    if (d < 0.0005) { acertou = true; break; }
    t += d * 0.9;
  }
  if (!acertou && nulo) return null;
  return [origem[0] + dir[0] * t, origem[1] + dir[1] * t, origem[2] + dir[2] * t];
}

export function corVertices(geo, fn) {
  const p = geo.attributes.position, cor = new Float32Array(p.count * 3), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) { fn(p.getX(i), p.getY(i), p.getZ(i), c, i); cor[i * 3] = c.r; cor[i * 3 + 1] = c.g; cor[i * 3 + 2] = c.b; }
  geo.setAttribute('color', new THREE.BufferAttribute(cor, 3));
  return geo;
}

/* Tubo afunilado ao longo de uma curva (chifres, costuras) */
export function tuboAfunilado(curva, raioFn, segs = 64, radial = 16) {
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
