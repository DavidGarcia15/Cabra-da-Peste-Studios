/* =====================================================================
   ATOR DA MULA — transforma uma pose em posição de ossos
   ---------------------------------------------------------------------
   A pose fala em corpo e cascos (altura, inclinação, onde cada casco
   está); aqui a cinemática inversa resolve paleta, joelho, jarrete e
   boleto. Tudo no plano de lado da mula: y para cima, z para a frente.
   ===================================================================== */
import * as THREE from 'three';
import { RIG, PERNAS } from './rig.js';
import { clamp, mix } from '../comum/ritmo.js';

const LADOS = [['esq', 1], ['dir', -1]];
export const CASCOS = ['frente_esq', 'frente_dir', 'tras_esq', 'tras_dir'];

/** Pose neutra. Os cascos são deslocamentos a partir do lugar de repouso. */
export function novaPose() {
  const p = {
    x: 0, y: 0, z: 0, gira: 0,                  // lugar no palco
    corpoY: 0, corpoZ: 0, inclina: 0, rola: 0, vira: 0,   // tronco: altura, empurrão, nariz para cima (+), bamboleio
    peito: 0, garupa: 0,                        // dobra da coluna (+ = junta as pernas, - = estica)
    estica: 0,                                  // desenho animado: + comprido, - amassado
    pescoco: 0, pescocoY: 0, pescocoZ: 0,       // + levanta, - abaixa; vira para o lado
    cauda: 0, caudaY: 0, caudaOnda: 0, caudaFase: 0, caudaEstica: 0,   // levanta; lado; ondulação; 1 = para trás na horizontal
    fogo: 1, clarao: 1,                         // tamanho da labareda e força da luz
    guizos: 0,
  };
  for (const c of CASCOS) p[c] = { z: 0, y: 0, x: 0, toca: 0 };   // toca = giro da ponta do casco (+ = sola para trás)
  return p;
}

const hip = Math.hypot, _e = new THREE.Euler();
/* giro em X que leva a direção de repouso (a→b) para a direção pedida */
const angDe = (dy, dz) => Math.atan2(dz, -dy);          // 0 = para baixo, + = para a frente
const seg = (a, b) => ({ c: hip(b[1] - a[1], b[2] - a[2]), a: angDe(b[1] - a[1], b[2] - a[2]) });

export class AtorMula {
  constructor(modelo) {
    this.modelo = modelo; this.pose = novaPose(); this.nos = {}; modelo.traverse((o) => { if (o.name) this.nos[o.name] = o; });
    this.pernas = [];
    for (const par of ['frente', 'tras']) {
      const pts = Object.values(RIG[par]), s = [0, 1, 2, 3].map((i) => seg(pts[i], pts[i + 1])), base = par === 'frente' ? RIG.peito : RIG.garupa;
      for (const [lado, sx] of LADOS) this.pernas.push({ par, lado, sx, chave: `${par}_${lado}`, nos: PERNAS[par].map((n) => this.nos[`${n}_${lado}`]), segs: s, raiz: [pts[0][1] - base[1], pts[0][2] - base[2]], casco: [pts[4][1], pts[4][2]], quarta: [pts[4][1] - pts[3][1], pts[4][2] - pts[3][2]], repouso: hip(pts[3][1] - pts[0][1], pts[3][2] - pts[0][2]) });
    }
    this.guizos = Object.keys(this.nos).filter((n) => n.startsWith('guizo_')).map((n) => ({ no: this.nos[n], y0: this.nos[n].rotation.y, a: 0, v: 0, b: 0, w: 0 }));
    this.uBrasa = { value: 1 }; this.uCalor = { value: 0 };
    modelo.traverse((o) => {
      if (!o.isMesh) return; o.frustumCulled = false; o.castShadow = true; o.receiveShadow = true;
      // o quarto canal da cor diz o quanto cada ponto está em brasa (ver modelo.js)
      if (o.geometry.attributes.color?.itemSize === 4 && !o.material.userData.brasa) { const m = o.material; m.userData.brasa = true; m.transparent = false; m.onBeforeCompile = (s) => { s.uniforms.uBrasa = this.uBrasa; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uBrasa;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vColor.rgb * (1.0 - vColor.a) * 2.5 * uBrasa;'); }; m.needsUpdate = true; }
    });
  }

  aplicar(p = this.pose, dt = 0) {
    const n = this.nos, r = RIG; this.modelo.position.set(p.x, p.y, p.z); this.modelo.rotation.set(0, p.gira, 0);
    const T = n.tronco, ty = r.tronco[1] + p.corpoY, tz = r.tronco[2] + p.corpoZ, inc = -p.inclina;   // giro + em X = nariz para baixo
    T.position.set(0, ty, tz); T.rotation.set(inc, p.vira, p.rola, 'YXZ');
    const sz = 1 + p.estica, sy = 1 - p.estica * 0.55; T.scale.set(sy, sy, sz);
    // a coluna dobra: garupa e peito giram ao contrário um do outro
    const gG = -p.garupa, gP = p.peito; n.garupa.rotation.set(gG, 0, 0); n.peito.rotation.set(gP, 0, 0);
    n.pescoco_1.rotation.set(-p.pescoco * 0.55, p.pescocoY * 0.5, p.pescocoZ * 0.5, 'YXZ'); n.pescoco_2.rotation.set(-p.pescoco * 0.45, p.pescocoY * 0.5, p.pescocoZ * 0.5, 'YXZ');
    for (let i = 1; i <= 5; i++) { const o = n[`cauda_${i}`], u = i / 5, onda = p.caudaOnda * Math.sin(p.caudaFase - i * 0.85) * mix(0.35, 1, u); o.rotation.set((i === 1 ? p.cauda : 0) + p.caudaEstica * [0.12, 0.5, 0.52, 0.2, 0.12][i - 1] + onda, p.caudaY * mix(0.3, 0.6, u), 0); }

    /* pernas: contas no plano de lado, no referencial da mula */
    const rot = (v, a) => [v[0] * Math.cos(a) - v[1] * Math.sin(a), v[0] * Math.sin(a) + v[1] * Math.cos(a)];
    for (const q of this.pernas) {
      const f = q.par === 'frente', base = f ? r.peito : r.garupa, gB = f ? gP : gG, c = p[q.chave];
      const o1 = rot([(base[1] - r.tronco[1]) * sy, (base[2] - r.tronco[2]) * sz], inc), o2 = rot(q.raiz, inc + gB), Ry = ty + o1[0] + o2[0], Rz = tz + o1[1] + o2[1], pai = inc + gB;
      const toca = c.toca, H = [q.casco[0] + c.y - p.y * 0, q.casco[1] + c.z];
      const qa = rot(q.quarta, toca), Fy = H[0] - qa[0], Fz = H[1] - qa[1];
      let dy = Fy - Ry, dz = Fz - Rz; const D = hip(dy, dz), [s0, s1, s2] = q.segs, balanca = angDe(dy, dz) - angDe(-1, 0), dobra = clamp(1 - D / q.repouso, -0.15, 0.6);
      // primeiro osso (paleta/coxa): acompanha parte do balanço e avança quando a perna encolhe
      let a0 = s0.a + (f ? 0.5 * balanca + 0.55 * dobra : 0.62 * balanca + 1.15 * dobra);
      let Ey = Ry - Math.cos(a0) * s0.c, Ez = Rz + Math.sin(a0) * s0.c, ey = Fy - Ey, ez = Fz - Ez, d = hip(ey, ez);
      const max = (s1.c + s2.c) * 0.996; if (d > max) { // perna no limite: abre a paleta na direção do casco
        for (let i = 0; i < 3 && d > max; i++) { const alvo = angDe(Fy - Ry, Fz - Rz); a0 += (alvo - a0) * 0.45; Ey = Ry - Math.cos(a0) * s0.c; Ez = Rz + Math.sin(a0) * s0.c; ey = Fy - Ey; ez = Fz - Ez; d = hip(ey, ez); }
        d = Math.min(d, max);
      }
      const dir = angDe(ey, ez), cosA = clamp((s1.c * s1.c + d * d - s2.c * s2.c) / (2 * s1.c * d), -1, 1), A = Math.acos(cosA) * (f ? 1 : -1);   // joelho dobra para a frente, jarrete para trás
      const a1 = dir + A, Ky = Ey - Math.cos(a1) * s1.c, Kz = Ez + Math.sin(a1) * s1.c, a2 = angDe(Fy - Ky, Fz - Kz);
      const g0 = -(a0 - s0.a), g1 = -(a1 - s1.a), g2 = -(a2 - s2.a), g3 = toca, [b0, b1, b2, b3] = q.nos;
      b0.rotation.x = g0 - pai; b1.rotation.x = g1 - g0; b2.rotation.x = g2 - g1; b3.rotation.x = g3 - g2; b0.rotation.z = (c.x || 0) * q.sx;
      b0.scale.set(1 / sy, 1 / sy, 1 / sz);
      q.erro = d >= max ? hip(Fy - Ky, Fz - Kz) - s2.c : 0;
    }

    /* guizos: pêndulos que sentem o tranco do peito */
    if (dt > 0) { const ax = clamp(((p.corpoY - (this._cy ?? p.corpoY)) / dt - (this._vy || 0)) / dt * 0.004, -0.5, 0.5); this._vy = (p.corpoY - (this._cy ?? p.corpoY)) / dt; this._cy = p.corpoY; this.guizos.forEach((g, i) => { g.v += (-g.a * 170 - g.v * 7) * dt + ax * (i % 2 ? 1.6 : 1.2) + p.guizos * Math.sin(i * 2.1) * dt * 60; g.a = clamp(g.a + g.v * dt, -0.7, 0.9); g.w += (-g.b * 150 - g.w * 6) * dt + ax * (i % 3 - 1) * 1.5; g.b = clamp(g.b + g.w * dt, -0.6, 0.6); g.no.rotation.set(-inc - gP + g.a * 0.6, g.y0, g.b); }); }
  }
  liberar() { this.modelo.removeFromParent(); }
}
