/* =====================================================================
   O URUBU — Ator
   ---------------------------------------------------------------------
   Recebe uma POSE (números com nome) e move o modelo: pescoço, asas,
   pernas apoiadas no chão, pálpebras, bico e penas. Não decide nada:
   quem escolhe o que ele faz são as animações (./animacoes.js).

   Medidas em "unidades" (o urubu em pé tem cerca de 2,3). Ângulos em
   radianos. +X = esquerda dele (direita da tela quando ele olha para nós).
   ===================================================================== */
import * as THREE from 'three';
import { angulosPalpebra } from '../expressoes.js';
import { Plumagem, materialPena } from './penas.js';

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const mix = (a, b, t) => a + (b - a) * t;
const suave = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };
const LADOS = [['esq', 1, 'E'], ['dir', -1, 'D']];

/* Pose de descanso: todos os canais que existem */
export const POSE = {
  x: 0, y: 0, z: 0, gira: 0,                  // onde ele está e para onde está virado
  tomba: 0, roda: 0,                          // corpo inteiro: cai de bruços / gira de lado (tombos)
  corpoX: 0, corpoY: 0, corpoZ: 0,            // desloca o corpo sem tirar os pés do lugar
  inclina: 0.1, rola: 0, torce: 0,            // tronco: para a frente, para o lado, giro
  achata: 0,                                  // -0,3 espremido … 0,3 esticado
  pescoco: 0.5, pescocoX: 0, pescocoY: 0, pescocoZ: 0,    // 0 encolhido … 1 esticado; X dobra para a frente (+) ou para trás (-)
  cabX: 0, cabY: 0, cabZ: 0,
  olhoX: 0, olhoY: 0, pupila: 1,
  supE: 0.62, supD: 0.62, infE: 0.14, infD: 0.14, inclE: 0, inclD: 0,
  sobE: 0, sobD: 0, sobIE: 0, sobID: 0,       // sobrancelha: altura e inclinação (+ = brava)
  costura: 0.1,                               // onde as pálpebras se encontram (negativo = arco alegre)
  bico: 0,
  asaE: 0, asaD: 0,                           // 0 fechada … 1 aberta
  bateE: 0, bateD: 0,                         // altura da asa
  varreE: 0, varreD: 0, viraE: 0, viraD: 0,   // + para a frente, - para trás; giro no próprio eixo
  cotE: 0, cotD: 0,                           // cotovelo e punho: + para cima, - para baixo
  abracaE: 0, abracaD: 0,                     // cotovelo e punho dobrando para a frente do corpo
  dobraE: 0, dobraD: 0,                       // quanto o ar entorta as penas
  lequeE: 0.6, lequeD: 0.6,
  soltaE: 0, soltaD: 0,                       // asa fechada caída/afastada do corpo
  arrepio: 0, colar: 0,
  caudaX: 0, caudaY: 0, caudaAbre: 0.15,
  peEx: 0.25, peEy: 0, peEz: 0.02, peEg: 0, peEr: 0.16,   // pé esquerdo: lugar, ponta (g) e giro (r)
  peDx: -0.25, peDy: 0, peDz: 0.02, peDg: 0, peDr: -0.16,
  dedoE: 0, dedoD: 0,                         // dedos fechados com o pé no ar
  agarra: 0,                                  // dedos fechando num poleiro
  soltos: 0,                                  // 1 = pernas penduradas (voo)
};
export const novaPose = () => ({ ...POSE });

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const _a = V(), _b = V(), _c = V(), _x = V(), _y = V(), _z = V(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _m = new THREE.Matrix4(), _e = new THREE.Euler();

function quatOsso(dir, cima) {
  const x = V(...dir).normalize(), y = V(...cima); y.addScaledVector(x, -y.dot(x)).normalize();
  return new THREE.Quaternion().setFromRotationMatrix(_m.makeBasis(x, y, x.clone().cross(y)));
}

export class AtorUrubu {
  /**
   * @param {THREE.Object3D} modelo  cena do GLB (ou o grupo criado por modelo.js)
   * @param {{detalhe?:number, rig:object}} op
   */
  constructor(modelo, { detalhe = 2 } = {}) {
    this.modelo = modelo;
    const no = (n) => modelo.getObjectByName(n);
    this.raiz = no('urubu') || modelo;
    const dados = this.raiz.userData.penas ? this.raiz.userData : acharDados(modelo);
    this.rig = dados.rig;
    this.no = {};
    modelo.traverse((o) => { if (o.name && !this.no[o.name]) this.no[o.name] = o; });
    const n = this.no;
    this.quadrilBase = n.quadril.position.clone();
    this.gomoBase = n.pescoco_2.position.y;
    this.colarBase = n.colar.rotation.x;
    this.crachaBase = n.cracha ? n.cracha.rotation.clone() : null;
    this.crachaZ = n.cracha ? n.cracha.position.z : 0;
    this.material = materialPena();
    this.penas = new Plumagem(dados.penas, (nome) => n[nome], { detalhe, material: this.material });
    this.raiz.add(this.penas.grupo);
    this.asaQ = { fechada: {}, aberta: {} };
    for (const estado of ['fechada', 'aberta']) for (const osso of ['braco', 'antebraco', 'mao']) this.asaQ[estado][osso] = quatOsso(dados.asa[estado][osso], dados.asa.cima[estado]);
    this.sobBase = {}; for (const [l] of LADOS) this.sobBase[l] = n[`sobrancelha_${l}`].position.clone();
    this.corCorpoOriginal = n.corpo_malha.geometry.attributes.color.clone();
    this.membros = LADOS.flatMap(([l]) => ['braco', 'antebraco', 'mao', 'coxa'].map((o) => n[`${o}_malha_${l}`]).filter(Boolean));
    this.pose = novaPose();
    this.tempo = 0;
    this.balanca = { x: 0, vx: 0, z: 0, vz: 0 };   // crachá pendurado
    if (n.curativo) n.curativo.visible = false;
    this.vestir();
  }

  /** Aplica a pose nos nós. `dt` alimenta só o que balança sozinho. */
  aplicar(p = this.pose, dt = 0) {
    const n = this.no; this.tempo += dt;
    this.raiz.position.set(p.x, p.y, p.z);
    this.raiz.rotation.set(0, p.gira, 0);
    if (p.tomba || p.roda) {                  // tomba em volta do meio do corpo
      _q.setFromEuler(_e.set(p.tomba, 0, p.roda, 'YXZ')); _a.set(0, this.quadrilBase.y, 0); _b.copy(_a).applyQuaternion(_q); _a.sub(_b);
      _q2.setFromEuler(_e.set(0, p.gira, 0)); this.raiz.position.add(_a.applyQuaternion(_q2)); this.raiz.quaternion.copy(_q2).multiply(_q);
    }

    /* tronco: estica e achata conservando o volume */
    const est = 1 + p.achata, larg = 1 / Math.sqrt(est);
    n.quadril.position.set(this.quadrilBase.x + p.corpoX, this.quadrilBase.y * mix(1, est, 0.55) + p.corpoY, this.quadrilBase.z + p.corpoZ);
    n.quadril.rotation.set(p.inclina, p.torce, p.rola, 'YXZ');
    n.quadril.scale.set(larg, est, larg);

    /* pescoço em "S": encolhido entre os ombros ou esticado */
    const e = p.pescoco, eS = clamp(e, 0, 1.25);
    const p1 = mix(1.02, 0.26, eS), p2 = mix(0.12, -0.12, eS), p3 = mix(-0.62, -0.1, eS);
    const comp = this.gomoBase * mix(0.62, 1.12, eS);
    const pX = p.pescocoX; n.pescoco_1.rotation.set(p1 + pX * 0.4, p.pescocoY * 0.45, p.pescocoZ * 0.5, 'YXZ');
    n.pescoco_2.rotation.set(p2 + pX * 0.35, p.pescocoY * 0.35, p.pescocoZ * 0.3, 'YXZ');
    n.pescoco_3.rotation.set(p3 + pX * 0.25, p.pescocoY * 0.2, p.pescocoZ * 0.2, 'YXZ');
    n.pescoco_2.position.y = comp; n.pescoco_3.position.y = comp; n.cabeca.position.y = comp;
    // a cabeça compensa o pescoço e o tronco: o olhar fica no horizonte
    n.cabeca.rotation.set(-(p1 + p2 + p3) - p.inclina * 0.85 + p.cabX, p.cabY, p.cabZ - p.rola * 0.6, 'YXZ');
    n.colar.rotation.set(this.colarBase + (0.35 - eS) * 0.35, p.pescocoY * 0.35, p.pescocoZ * 0.3);
    n.cauda.rotation.set(p.caudaX, p.caudaY, 0);

    /* olhos, pálpebras, sobrancelhas e bico */
    LADOS.forEach(([l, s, k]) => {
      n[`globo_${l}`].rotation.set(-p.olhoY * 0.62, p.olhoX * 0.62, 0);
      const pup = n[`pupila_${l}`]; if (pup) { const r = 0.04 * p.pupila; pup.scale.set(r, r, 0.015); }
      const iris = n[`iris_${l}`]; if (iris) iris.scale.set(1, 1, 1);
      const ang = angulosPalpebra(clamp(p[`sup${k}`], 0, 1), clamp(p[`inf${k}`], 0, 1), p.costura);
      n[`palpebra_${l}`].rotation.x = ang.sup; n[`palpebra_inf_${l}`].rotation.x = ang.inf;
      n[`inclinacao_${l}`].rotation.z = s * p[`incl${k}`];
      const sb = n[`sobrancelha_${l}`], base = this.sobBase[l];
      sb.position.set(base.x - s * Math.max(0, p[`sobI${k}`]) * 0.02, base.y + p[`sob${k}`] * 0.07 - (1 - clamp(p[`sup${k}`], 0, 1)) * 0.035, base.z);
      sb.rotation.z = s * p[`sobI${k}`] * 0.62;
      const abertos = p[`sup${k}`] > 0.08;
      for (const b of ['brilho_', 'brilho2_']) if (n[b + l]) n[b + l].visible = abertos;
    });
    n.bico_inf.rotation.x = clamp(p.bico, 0, 1.2) * 0.8;
    if (n.lingua) n.lingua.rotation.x = -clamp(p.bico, 0, 1) * 0.18;

    /* asas */
    LADOS.forEach(([l, s, k]) => {
      const a = clamp(p[`asa${k}`], 0, 1), bate = p[`bate${k}`], solta = p[`solta${k}`] * (1 - a);
      const ab = { braco: suave(0, 0.75, a), antebraco: suave(0.08, 0.9, a), mao: suave(0.2, 1, a) };
      let qPai = null;
      let extra = 0, abraca = 0;
      for (const osso of ['braco', 'antebraco', 'mao']) {
        const q = _q.copy(this.asaQ.fechada[osso]).slerp(this.asaQ.aberta[osso], ab[osso]);
        // asa fechada afastada do corpo (braço caído, encolher de ombros)
        if (solta) q.premultiply(_q2.setFromEuler(_e.set(-solta * 0.25, 0, solta * (osso === 'braco' ? 0.55 : 0.8))));
        // batida: o braço comanda, antebraço e mão vêm atrás
        const w = a;
        if (osso === 'antebraco') extra += p[`cot${k}`] * 0.8; else if (osso === 'mao') extra += p[`cot${k}`];
        if (osso !== 'braco') abraca += p[`abraca${k}`] * (osso === 'mao' ? 0.75 : 1);
        q.premultiply(_q2.setFromEuler(_e.set(0, -(p[`varre${k}`] + abraca) * w, (bate + extra) * w, 'YZX')));
        q.multiply(_q2.setFromAxisAngle(_a.set(1, 0, 0), p[`vira${k}`] * w));
        if (s < 0) { q.y = -q.y; q.z = -q.z; }
        const abs = q.clone();
        n[`${osso}_${l}`].quaternion.copy(qPai ? q.premultiply(_q2.copy(qPai).invert()) : q);
        qPai = abs;
      }
    });

    /* pernas: o pé manda, o joelho se vira */
    this.raiz.updateMatrixWorld(true);
    LADOS.forEach(([l, s, k]) => this._perna(l, s, k, p));

    /* crachá pendurado: um pêndulo simples, por fora das penas eriçadas */
    if (n.cracha) n.cracha.position.z = this.crachaZ + clamp(p.arrepio, 0, 1) * 0.15 * this.penas.nivel;
    if (n.cracha && dt > 0) {
      const b = this.balanca, passos = Math.min(4, Math.ceil(dt / 0.012)), h = Math.min(dt, 0.05) / passos;
      n.quadril.getWorldQuaternion(_q); _a.set(0, -1, 0).applyQuaternion(_q.invert());
      const wx = this._antX !== undefined ? clamp((p.x - this._antX) / dt, -6, 6) : 0; this._antX = p.x;
      const ax = (wx - (this._antV || 0)) / dt; this._antV = wx;
      const alvoZ = Math.atan2(_a.x, -_a.y) - clamp(ax * 0.012 * Math.cos(p.gira), -0.7, 0.7), alvoX = Math.max(-0.02, Math.atan2(-_a.z, -_a.y));
      for (let i = 0; i < passos; i++) { b.vz += ((alvoZ - b.z) * 90 - b.vz * 5) * h; b.z += b.vz * h; b.vx += ((alvoX - b.x) * 90 - b.vx * 6) * h; b.x = Math.max(-0.05, b.x + b.vx * h); }
      n.cracha.rotation.set(this.crachaBase.x - b.x * 0.6, 0, clamp(b.z, -1.1, 1.1));
    }

    this.raiz.updateMatrixWorld(true);
    this.penas.atualizar({
      abre: [p.asaE, p.asaD], leque: [p.lequeE, p.lequeD], arrepio: p.arrepio, colar: p.colar,
      dobraAsa: [p.dobraE, p.dobraD], caudaAbre: p.caudaAbre, t: this.tempo,
    });
  }

  _perna(l, s, k, p) {
    const n = this.no, coxa = n[`coxa_${l}`], canela = n[`canela_${l}`], pe = n[`pe_${l}`];
    const L1 = this.rig.coxaComp, L2 = this.rig.canelaComp;
    // tudo no referencial da raiz
    _a.copy(coxa.position); n.quadril.updateMatrix(); _a.applyMatrix4(n.quadril.matrix);
    const alvo = _b.set(p[`pe${k}x`], p[`pe${k}y`] + 0.05, p[`pe${k}z`]);
    if (p.soltos > 0) { _c.copy(_a).add(V(s * 0.03, -(L1 + L2) * mix(0.86, 0.66, clamp(p.inclina, 0, 1)), -0.16 - 0.42 * clamp(p.inclina, 0, 1))); alvo.lerp(_c, p.soltos); }
    const d = _c.copy(alvo).sub(_a); let dist = d.length();
    const maxD = (L1 + L2) * 0.998;
    if (dist > maxD) { alvo.copy(_a).addScaledVector(d, maxD / dist); d.setLength(maxD); dist = maxD; }
    const eixo = d.clone().divideScalar(dist);
    // o joelho aparente das aves dobra para trás
    const giro = p[`pe${k}r`] * (1 - p.soltos), tras = V(-Math.sin(giro) * 0.55 + s * 0.18, 0, -1);
    tras.addScaledVector(eixo, -tras.dot(eixo)).normalize();
    const c1 = clamp((L1 * L1 + dist * dist - L2 * L2) / (2 * L1 * dist), -1, 1), h = Math.sqrt(Math.max(0, 1 - c1 * c1)) * L1;
    const joelho = _a.clone().addScaledVector(eixo, c1 * L1).addScaledVector(tras, h);
    const qQ = n.quadril.quaternion;
    // orientação da coxa: -Y aponta para o joelho; +Z para a frente
    const orienta = (de, ate, alvoQ) => {
      _y.copy(de).sub(ate).normalize(); _z.copy(tras).negate(); _z.addScaledVector(_y, -_z.dot(_y)).normalize(); _x.copy(_y).cross(_z);
      return alvoQ.setFromRotationMatrix(_m.makeBasis(_x, _y, _z));
    };
    const q1 = orienta(_a, joelho, new THREE.Quaternion()), q2 = orienta(joelho, alvo, new THREE.Quaternion());
    coxa.quaternion.copy(qQ).invert().multiply(q1);
    canela.quaternion.copy(q1).invert().multiply(q2);
    // o tronco achata; a perna não
    const e = n.quadril.scale; coxa.scale.set(1 / e.x, 1 / e.y, 1 / e.z);
    // pé: plano no chão (ou apontado), sempre no referencial da raiz
    const g = p[`pe${k}g`] + p.soltos * 1.15;
    const qPe = new THREE.Quaternion().setFromEuler(_e.set(g, giro, 0, 'YXZ'));
    pe.quaternion.copy(q2).invert().multiply(qPe);
    n[`dedos_${l}`].rotation.x = Math.max(p.agarra * 0.75, p[`dedo${k}`] * 0.8, p.soltos * 0.5);
  }

  /**
   * Plumagem e pele. `estado` = { nivel, tortas, curativo }.
   * Onde falta pena, aparece a pele: a cor do corpo é refeita a partir
   * das penas que sobraram.
   */
  vestir({ nivel = 1, tortas = 0, curativo = false } = {}) {
    this.penas.definir(nivel, { tortas });
    if (this.no.curativo) this.no.curativo.visible = curativo;
    this.pintarPele();
  }

  pintarPele() {
    const penas = this.penas.pontos, n = this.no;
    const geo = n.corpo_malha.geometry, pos = geo.attributes.position, orig = this.corCorpoOriginal;
    const cor = geo.attributes.color;
    const peladas = penas.filter((p) => p.no === n.quadril && p.grupo !== 'ombro');
    const tudo = peladas.every((p) => p.presente);
    const pele = new THREE.Color('#b98a78'), poro = new THREE.Color('#8d5f52'), escuro = new THREE.Color('#1d1a1e'), penugem = new THREE.Color('#463c3d'), c = new THREE.Color();
    // o arquivo comprimido guarda a posição em outra escala: usa a matriz do nó
    n.corpo_malha.updateMatrix();
    const v = V();
    const esc = cor.array.constructor === Float32Array ? 1 : 1;
    for (let i = 0; i < pos.count; i++) {
      const r = orig.getX(i), g = orig.getY(i), b = orig.getZ(i);
      if (tudo) { cor.setXYZ(i, r * esc, g * esc, b * esc); continue; }
      v.fromBufferAttribute(pos, i).applyMatrix4(n.corpo_malha.matrix);
      const ao = clamp((r / escuro.r + g / escuro.g + b / escuro.b) / 3, 0, 1);
      let cob = 0;
      for (const p of peladas) {
        if (!p.presente) continue;
        // a pena cobre o que está logo abaixo da raiz
        const dx = v.x - p.P.x, dy = v.y - (p.P.y - p.comp * 0.36), dz = v.z - (p.P.z - p.comp * 0.12);
        const q = (dx * dx + dy * dy * 0.6 + dz * dz) / (p.larg * p.larg * 0.3);
        if (q < 1) cob = Math.max(cob, 1 - q);
      }
      const gr = Math.sin(v.x * 9 + Math.sin(v.y * 7) * 1.4) * Math.sin(v.y * 8 + v.z * 6);
      c.copy(pele).lerp(poro, suave(0.25, 0.9, gr) * 0.3).lerp(poro, suave(0.1, -0.5, v.y) * 0.35).multiplyScalar(mix(0.55, 1, ao)).lerp(penugem, suave(0.05, 0.6, cob) * 0.85);
      cor.setXYZ(i, c.r, c.g, c.b);
    }
    cor.needsUpdate = true;
    // asas e coxas: penugem escura quando vestido, pele quando depenado
    for (const m of this.membros) m.material.color.set(tudo ? '#3a2f33' : '#ffffff');
  }

  liberar() {
    this.penas.liberar();
    this.modelo.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) [].concat(o.material).forEach((m) => m.dispose()); if (o.isSkinnedMesh) o.skeleton.dispose(); });
    this.modelo.removeFromParent();
  }
}

function acharDados(modelo) {
  let d = null;
  modelo.traverse((o) => { if (!d && o.userData && o.userData.penas) d = o.userData; });
  if (!d) throw new Error('O modelo do urubu não traz a lista de penas');
  if (typeof d.penas === 'string') d = { ...d, penas: JSON.parse(d.penas) };
  return d;
}
