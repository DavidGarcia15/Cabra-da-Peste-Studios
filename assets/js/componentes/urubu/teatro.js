/* =====================================================================
   O URUBU — O teatro: o palco 3D dentro da página
   ---------------------------------------------------------------------
   - Só baixa o 3D quando uma aparição está para começar, e os
     convidados (a Mula, por exemplo) só quando a cena precisa deles.
   - Um canvas transparente, que não recebe cliques, do tamanho da cena.
   - Desenha apenas enquanto há cena; com a aba escondida, para.
   - Depois de alguns minutos sem uso, devolve toda a memória.
   ===================================================================== */
import { url } from '../../nucleo/config.js';
import { criar } from '../../nucleo/dom.js';
import { Balao } from './balao.js';
import { medidas, bordaDe } from './lugares.js';

const DESCANSO = 200000;                                                // sem cena por esse tempo, libera a memória

export class Teatro {
  constructor({ qualidade = 'media', aoEvento = () => {}, aoFechar = () => {}, aoSom = () => {}, aoSumir = () => {} } = {}) {
    Object.assign(this, { qualidade, aoEvento, aoFechar, aoSom, aoSumir }); this.el = null; this.palco = null; this.balao = null; this.lugar = null; this._conta = 0; this._convidados = {};
    this._visivel = () => { if (!this.lugar) return; if (document.hidden) this.palco.parar(); else this.palco.iniciar(); };
    document.addEventListener('visibilitychange', this._visivel);
  }

  /** Baixa e prepara. Pode ser chamado antes da hora; chamadas repetidas esperam a mesma carga. */
  async carregar({ convidados = [] } = {}) {
    clearTimeout(this._descanso);
    await (this._carga ||= this._urubu().catch((e) => { this.liberar(); throw e; }));
    for (const nome of convidados) await (this._convidados[nome] ||= this._convidado(nome).catch((e) => { delete this._convidados[nome]; throw e; }));
    if (!this.lugar) this._descansar();
  }
  async _urubu() {
    const mod = this.mod = await import(url('assets/js/mascote/palco-3d.min.js')), modelo = await mod.carregarModelo(url('assets/mascote/urubu.glb'));
    this.el = criar('<div class="palco-urubu" hidden></div>'); document.body.appendChild(this.el);
    this.palco = new mod.Palco(this.el, { qualidade: this.qualidade, aoEvento: (nome, dados, quem) => this.aoEvento(nome, dados, quem) });
    this.palco.enquadrar({ largura: 300, altura: 300, escala: 68 }); this.palco.porUrubu(modelo); this.palco.aoQuadro = () => this._quadro();
    this.balao = new Balao(this.el, { aoFechar: this.aoFechar, aoSom: this.aoSom });
    await this.palco.preparar(); this.palco.passo(1 / 60); this.palco.desenhar();                     // o primeiro desenho é o mais caro: acontece escondido
  }
  async _convidado(nome) { const modelo = await this.mod.carregarModelo(url(`assets/mascote/${nome}.glb`)); this.palco.porConvidado(nome, modelo); await this.palco.preparar(); }
  get pronto() { return !!(this.palco && this.palco.urubu); }
  get emCena() { return !!this.lugar; }

  /** Abre o palco no lugar escolhido, com ele vestido de acordo com a plumagem */
  montar(lugar, roupa) {
    clearTimeout(this._descanso); this.lugar = lugar; const { el, palco } = this, s = el.style;
    el.hidden = false; el.dataset.lugar = lugar.tipo; el.classList.remove('palco-urubu--indo');
    s.width = `${lugar.largura}px`; s.height = `${lugar.altura}px`; s.left = `${lugar.esquerda}px`;
    s.position = lugar.el ? 'absolute' : 'fixed'; s.bottom = lugar.el || lugar.topo !== undefined ? 'auto' : '0'; s.top = lugar.topo !== undefined ? `${lugar.topo}px` : 'auto';
    if (lugar.el) this._acompanhar();
    palco.limpar(); palco.tomarFolego(); palco.vestir(roupa); palco.enquadrar(lugar); palco.passo(1 / 60); palco.desenhar();
    if (!document.hidden) palco.iniciar();
  }
  /** Fecha o palco. `suave` esmaece (quando a cena é cortada no meio). */
  desmontar({ suave = false } = {}) {
    if (!this.lugar) return; this.lugar = null; this.balao.fechar(!suave);
    const fim = () => { if (this.lugar || !this.palco) return; this.palco.parar(); this.el.hidden = true; this.el.classList.remove('palco-urubu--indo'); };
    if (suave) { this.el.classList.add('palco-urubu--indo'); setTimeout(fim, 260); } else fim();
    this._descansar();
  }
  _descansar() { clearTimeout(this._descanso); this._descanso = setTimeout(() => { if (!this.lugar) this.liberar(); }, DESCANSO); }

  /* em cima de um elemento, o palco vai junto com ele; se o elemento sumir ou sair da tela, a cena acaba */
  _acompanhar() {
    const { lugar, el } = this, b = bordaDe(lugar.el); if (!b) return false;
    const topo = Math.round(b.top + window.scrollY - (lugar.altura - lugar.chao)); if (topo !== this._topo) { this._topo = topo; el.style.top = `${topo}px`; }
    return b.top > -40 && b.top - lugar.altura < window.innerHeight;
  }
  _quadro() {
    const { lugar, palco, balao } = this; if (!lugar) return;
    if (lugar.el && this._conta++ % 6 === 0 && !this._acompanhar()) { this.aoSumir(); return; }
    if (balao.aberto) this.guiarBalao();
  }
  /** põe o balão em cima da cabeça dele */
  guiarBalao() {
    const { lugar, palco, balao } = this;
    const m = medidas(), r = this.el.getBoundingClientRect(), p = palco.topoUrubu(), vira = lugar.tipo === 'teto';
    balao.seguir({ x: p.x, y: vira ? lugar.altura - p.y : p.y }, { esq: -r.left, dir: m.largura - r.left, topo: m.topo - r.top }, { embaixo: vira });
  }

  /** Um barulho escrito na beirada da tela; `lado` +1 = o urubu entrou pela esquerda, o barulho vem da direita */
  rabisco(texto, lado = 1) {
    const e = criar('<span class="palco-urubu__barulho" aria-hidden="true"></span>'); e.textContent = texto; e.style[lado > 0 ? 'right' : 'left'] = '10px'; e.style.bottom = `${Math.round(this.lugar.escala * 1.5)}px`;
    if (this.lugar.el) { const r = this.el.getBoundingClientRect(); e.style.bottom = `${Math.round(window.innerHeight - r.bottom + this.lugar.escala * 1.5)}px`; }
    document.body.appendChild(e); setTimeout(() => e.remove(), 1700);
  }
  /** O cartão sente o peso dele: um tranco curto, sem mexer no resto da página */
  balancar(forca = 1) {
    const el = this.lugar && this.lugar.el; if (!el || !el.animate) return; const d = (3.2 * forca).toFixed(1);
    el.animate([{ transform: 'translateY(0)' }, { transform: `translateY(${d}px)`, offset: 0.22 }, { transform: `translateY(${(-d * 0.35).toFixed(1)}px)`, offset: 0.55 }, { transform: 'translateY(0)' }], { duration: 420, easing: 'ease-out', composite: 'add' });
  }

  /** O ponto da janela está em cima dele? */
  acertou(x, y) { if (!this.lugar) return false; const r = this.el.getBoundingClientRect(), cy = y - r.top; return this.palco.acertou(x - r.left, this.lugar.tipo === 'teto' ? this.lugar.altura - cy : cy); }
  /** Uma posição da janela (pixels) no mundo do palco (unidades) */
  noMundo(x, y) { const r = this.el.getBoundingClientRect(), P = this.palco; return { x: P.u(x - r.left), y: P.u(r.bottom - this.lugar.chao - y), z: 0.8 }; }

  /** Devolve tudo ao navegador: geometrias, texturas, contexto WebGL e o próprio elemento */
  liberar() {
    clearTimeout(this._descanso); this.lugar = null; this.balao?.liberar(); this.palco?.liberar(); this.el?.remove();
    this.el = this.palco = this.balao = this._carga = null; this._convidados = {};
  }
}
