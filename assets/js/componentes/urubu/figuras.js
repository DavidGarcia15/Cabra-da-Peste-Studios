/* =====================================================================
   O URUBU — Versão em figuras
   ---------------------------------------------------------------------
   Para quem pediu menos movimento, está economizando dados ou tem um
   aparelho sem 3D: as mesmas falas e a mesma história, com imagens que
   aparecem e somem devagar. Nada anda, nada voa, nada pisca.
   As poses de cada cena estão no campo "figura", em ./cenas.js.

   Se a história pede mais que trocar de pose, a cena traz também
   `quieta(q)`, que recebe:
     q.falar(f, ler)  balão com a fala inteira; espera a leitura
     q.mudar(exp)     troca a figura para a da expressão
     q.calar()        fecha o balão        q.esperar(s)  espera
     q.sumir()        ele esmaece
     q.convidado(nome, f)  mostra renders/<nome>.webp enquanto f roda
     q.fala, q.cabra, q.marcar(x)  como nas cenas em 3D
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
/* onde fica o alto da cabeça em cada figura (0 = topo da imagem), para o balão encostar no lugar certo */
const CABECA = { neutra: 0.21, deboche: 0.18, irritacao: 0.2, desconfianca: 0.24, surpresa: 0.18, medo: 0.3, cansaco: 0.42 };
/* as figuras têm 400 × 400 px, com 116 px por unidade e o chão a 14 px de baixo (ferramentas/mascote/fonte/figuras.js) */
const ALTURA = 400 / 116, SOLA = 14 / 400;
const escolher = (plumagem, exp) => { const p = TEM[plumagem] ? plumagem : 'inteiro', e = TEM[p].includes(exp) ? exp : PARECIDA[exp]; return { p, e: TEM[p].includes(e) ? e : TEM[p][0] }; };

export class Figuras {
  constructor({ aoFechar, aoSom }) { Object.assign(this, { aoFechar, aoSom }); this.cortes = new Set(); }
  cortar() { for (const f of [...this.cortes]) f(); }
  calar() { this.balao?.fechar(true); }
  esperar(seg) { return new Promise((ok, nao) => { const corte = () => { clearTimeout(t); this.cortes.delete(corte); nao(new Interrompida()); }, t = setTimeout(() => { this.cortes.delete(corte); ok(); }, seg * 1000); this.cortes.add(corte); }); }
  async carregar(src) { const im = new Image(); im.src = src; await im.decode().catch(() => {}); return src; }

  async apresentar(a, lugar, ato, c) {
    const poses = CENAS[a.cena].figura; if (!poses) return;
    const E = lugar.escala, alto = Math.round(ALTURA * E), sola = Math.round(alto * SOLA), largo = alto, L = medidas().largura, x = lugar.lado > 0 ? lugar.esquerda + lugar.posto * E : lugar.esquerda + lugar.largura - lugar.posto * E;
    const el = this.el = criar('<div class="figura-urubu"><div class="figura-urubu__quadro"><img alt="" width="400" height="400"></div></div>'), img = el.querySelector('img'), noAlto = lugar.el && bordaDe(lugar.el), escondido = lugar.tipo === 'espia' ? 0.4 : 0, vazio = noAlto ? 0 : alto * 0.1;      // os lados da imagem são o espaço das asas: podem passar da beirada
    el.style.cssText = `width:${largo}px;left:${Math.round(Math.min(L - largo - 4 + vazio, Math.max(4 - vazio, x - largo / 2)))}px;${noAlto ? `position:absolute;top:${Math.round(noAlto.top + window.scrollY - alto * (1 - escondido) + (escondido ? 0 : sola))}px;height:${Math.round(alto * (1 - escondido))}px` : `position:fixed;bottom:0;height:${alto}px`}`;
    let cabeca = 0.2; const mudar = async (exp) => { const { p, e } = escolher(c.plumagem, exp); img.src = await this.carregar(url(`assets/mascote/renders/urubu-${p}-${e}.webp`)); cabeca = CABECA[e]; };
    const balao = this.balao = new Balao(el, { aoFechar: this.aoFechar, aoSom: this.aoSom }), falar = async (f, ler) => {
      if (f.exp) await mudar(f.exp); balao.abrir(f.texto, { anuncia: ato.op.anuncia }); balao.mostrar(f.texto.length); const r = el.getBoundingClientRect(), topo = medidas().topo; balao.seguir({ x: largo / 2, y: alto * cabeca }, { esq: -r.left, dir: L - r.left, topo: topo - r.top });
      await this.esperar(ler ?? tempoDeLeitura(f.texto) + 1); for (let k = 0; k < 40 && balao.sobre; k++) await this.esperar(0.25);
    };
    try {
      await mudar(poses[0]); document.body.appendChild(el); void el.offsetWidth; el.classList.add('visivel'); await this.esperar(0.7);
      if (CENAS[a.cena].quieta) await CENAS[a.cena].quieta({ ...c, falar, mudar, marcar: c.aoMarcar, calar: () => balao.fechar(true), esperar: (s) => this.esperar(s), sumir: () => el.classList.remove('visivel'), convidado: (nome, f) => this.convidado(nome, lugar.lado, f) });
      else if (c.conversa) {
        const v = c.conversa; if (v.espera) await this.esperar(tempoDeLeitura(v.ouviu || '')); c.cabra?.calar();                  // deixa ler o que ela disse antes de se meter
        for (const p of v.passos) { if (p.quem === 'cabra') { balao.fechar(true); if (c.cabra) { const s = tempoDeLeitura(p.texto) + 1; c.cabra.falar(p.texto, p.exp, s); if (p.reacao) await mudar(p.reacao); await this.esperar(s); c.cabra.calar(); } } else await falar(p); }
      }
      else { for (const p of poses.slice(1)) { await this.esperar(0.9); await mudar(p); } if (c.fala) { await falar(c.fala); if (c.fala.resto) await falar({ texto: c.fala.resto, exp: 'deboche' }); } else await this.esperar(1.4); }
      balao.fechar(); await this.esperar(0.4);
      if (c.cabra && c.depois.cabra) { c.cabra.falar(c.depois.cabra, 'debochada', 4); await this.esperar(4); }                  // no fim de um episódio, a palavra é dela
    } finally { balao.liberar(); this.el = this.balao = null; el.classList.remove('visivel'); setTimeout(() => el.remove(), 600); }
  }
  /** outro personagem aparece do lado por onde o urubu entrou e fica enquanto `f` roda */
  async convidado(nome, lado, f) {
    const src = await this.carregar(url(`assets/mascote/renders/${nome}.webp`)), el = criar(`<div class="figura-convidado" data-lado="${lado > 0 ? 'esq' : 'dir'}"><img src="${src}" alt="" width="640" height="560"></div>`);
    document.body.appendChild(el); void el.offsetWidth; el.classList.add('visivel');
    try { await f(); } finally { el.classList.remove('visivel'); setTimeout(() => el.remove(), 700); }
  }
}
