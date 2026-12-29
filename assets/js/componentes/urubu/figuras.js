/* =====================================================================
   O URUBU — Versão em figuras
   ---------------------------------------------------------------------
   Para quem pediu menos movimento, está economizando dados ou tem um
   aparelho sem 3D: as mesmas falas e a mesma história, com imagens que
   aparecem e somem devagar. Nada anda, nada voa, nada pisca.
   As poses de cada cena estão no campo "figura", em ./cenas.js.
   ===================================================================== */
import { criar } from '../../nucleo/dom.js';
import { url } from '../../nucleo/config.js';
import { Balao } from './balao.js';
import { CENAS } from './cenas.js';
import { medidas, bordaDe } from './lugares.js';
import { Interrompida, tempoDeLeitura } from './roteiro.js';

/* expressão pedida -> figura que existe (para cada plumagem) */
const PARECIDA = { alivio: 'deboche', concordar: 'deboche', indignacao: 'irritacao', desespero: 'medo', arrependimento: 'cansaco', piscar: 'neutra' };
const TEM = { inteiro: ['neutra', 'deboche', 'irritacao', 'desconfianca', 'surpresa', 'medo', 'cansaco'], depenado: ['neutra', 'deboche', 'irritacao', 'desconfianca', 'surpresa', 'medo', 'cansaco'], extremo: ['medo', 'cansaco'] };
const figura = (plumagem, exp) => { const p = TEM[plumagem] ? plumagem : 'inteiro', e = TEM[p].includes(exp) ? exp : PARECIDA[exp]; return url(`assets/mascote/renders/urubu-${p}-${TEM[p].includes(e) ? e : TEM[p][0]}.webp`); };

export class Figuras {
  constructor({ aoFechar, aoSom }) { Object.assign(this, { aoFechar, aoSom }); this.cortes = new Set(); }
  cortar() { for (const f of [...this.cortes]) f(); }
  esperar(seg) { return new Promise((ok, nao) => { const corte = () => { clearTimeout(t); this.cortes.delete(corte); nao(new Interrompida()); }, t = setTimeout(() => { this.cortes.delete(corte); ok(); }, seg * 1000); this.cortes.add(corte); }); }
  async carregar(src) { const im = new Image(); im.src = src; await im.decode().catch(() => {}); return src; }

  async apresentar(a, lugar, ato, c) {
    const poses = CENAS[a.cena].figura; if (!poses) return;
    const E = lugar.escala, alto = Math.round(2.7 * E), largo = Math.round(alto * 0.8), L = medidas().largura, x = lugar.lado > 0 ? lugar.esquerda + lugar.posto * E : lugar.esquerda + lugar.largura - lugar.posto * E;
    const el = this.el = criar(`<div class="figura-urubu"><img alt="" width="320" height="400"></div>`), img = el.firstElementChild, noAlto = lugar.el && bordaDe(lugar.el), escondido = lugar.tipo === 'espia' ? 0.42 : 0;
    el.style.cssText = `width:${largo}px;left:${Math.round(Math.min(L - largo - 4, Math.max(4, x - largo / 2)))}px;${noAlto ? `position:absolute;top:${Math.round(noAlto.top + window.scrollY - alto * (1 - escondido))}px;height:${Math.round(alto * (1 - escondido))}px` : `position:fixed;bottom:0;height:${alto}px`}`;
    let plumagem = c.plumagem; const mudar = async (exp) => { img.src = await this.carregar(figura(plumagem, exp)); };
    const balao = new Balao(el, { aoFechar: this.aoFechar, aoSom: this.aoSom }), falar = async (f, ler) => {
      if (f.exp) await mudar(f.exp); balao.abrir(f.texto, { anuncia: ato.op.anuncia }); balao.mostrar(f.texto.length); const r = el.getBoundingClientRect(), topo = medidas().topo; balao.seguir({ x: largo / 2, y: alto * 0.05 }, { esq: -r.left, dir: L - r.left, topo: topo - r.top });
      await this.esperar(ler ?? tempoDeLeitura(f.texto) + 1); for (let k = 0; k < 40 && balao.sobre; k++) await this.esperar(0.25);
    };
    try {
      await mudar(poses[0]); document.body.appendChild(el); void el.offsetWidth; el.classList.add('visivel'); await this.esperar(0.7);
      if (a.cena === 'perseguicao') await this.perseguicao({ ...c, falar, mudar, balao, el, lado: lugar.lado });
      else if (c.conversa) { for (const p of c.conversa.passos) { if (p.quem === 'cabra') { balao.fechar(true); if (c.cabra) { const s = tempoDeLeitura(p.texto) + 1; c.cabra.falar(p.texto, p.exp, s); if (p.reacao) await mudar(p.reacao); await this.esperar(s); c.cabra.calar(); } } else await falar(p); } }
      else { for (const p of poses.slice(1)) { await this.esperar(0.9); await mudar(p); } if (c.fala) { await falar(c.fala); if (c.fala.resto) await falar({ texto: c.fala.resto, exp: 'deboche' }); } else await this.esperar(1.4); }
      balao.fechar(); await this.esperar(0.4);
    } finally { balao.liberar(); this.el = null; el.classList.remove('visivel'); setTimeout(() => el.remove(), 600); }
  }
  /** A mesma história, sem correria: ele duvida, a Mula aparece, ele some */
  async perseguicao({ fala, falar, mudar, balao, el, lado, cabra, depois, aoMarcar }) {
    await falar({ ...fala, exp: 'deboche' }, tempoDeLeitura(fala.texto)); balao.fechar(true); await mudar('surpresa');
    const mula = criar(`<div class="figura-mula" data-lado="${lado > 0 ? 'esq' : 'dir'}"><img src="${await this.carregar(url('assets/mascote/renders/mula.webp'))}" alt="" width="640" height="560"></div>`); document.body.appendChild(mula); void mula.offsetWidth;
    try { mula.classList.add('visivel'); await this.esperar(0.9); await mudar('medo'); await falar({ texto: fala.resto, exp: 'medo' }, 1.6); balao.fechar(true); aoMarcar('aconteceu'); cabra?.expressao('surpresa', 5000); el.classList.remove('visivel'); await this.esperar(1); } finally { mula.classList.remove('visivel'); setTimeout(() => mula.remove(), 700); }
    await this.esperar(0.8); if (cabra && depois.cabra) { cabra.falar(depois.cabra, 'debochada', 4); await this.esperar(4); }
  }
}
