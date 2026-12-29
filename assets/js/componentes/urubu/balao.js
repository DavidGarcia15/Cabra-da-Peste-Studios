/* =====================================================================
   O URUBU — Balão de fala
   Usa o mesmo papel do balão da cabra, acompanha a cabeça dele e nunca
   pega cliques da página: só os dois botões (sons e fechar) são clicáveis.
   ===================================================================== */
import { esc, criar } from '../../nucleo/dom.js';
import { reduzMovimento } from '../../nucleo/config.js';
import { icone } from '../../nucleo/icones.js';
import { lembrar } from './estado.js';
import { iconeSom } from './controles.js';

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

let anunciador = null;
function anunciar(texto) {
  if (!anunciador) { anunciador = criar('<div class="visualmente-oculto" aria-live="polite"></div>'); document.body.appendChild(anunciador); }
  anunciador.textContent = ''; setTimeout(() => { anunciador.textContent = `O urubu diz: ${texto}`; }, 60);
}

export class Balao {
  /** @param casa elemento posicionado onde o balão é colocado */
  constructor(casa, { aoFechar = () => {}, aoSom = () => {} } = {}) {
    this.casa = casa; this.aoFechar = aoFechar; this.aoSom = aoSom; this.el = null; this.sobre = false;
    // o balão não recebe o ponteiro; olhamos de fora se ele está em cima, para não fechar no meio da leitura
    this._ponteiro = (ev) => { if (!this.el) return; const r = this.el.getBoundingClientRect(); this.sobre = ev.clientX > r.left && ev.clientX < r.right && ev.clientY > r.top && ev.clientY < r.bottom; };
    document.addEventListener('pointermove', this._ponteiro, { passive: true });
  }
  get aberto() { return !!this.el; }

  abrir(texto, { anuncia = false } = {}) {
    this.fechar(true); const som = lembrar().som;
    this.el = criar(`
      <div class="balao balao--urubu" role="group" aria-label="Fala do urubu">
        <span class="balao__nome">O urubu diz</span>
        <span class="balao__texto" aria-hidden="true"><span data-dito></span><span class="balao__falta" data-falta>${esc(texto)}</span></span>
        <span class="visualmente-oculto">${esc(texto)}</span>
        <button type="button" class="balao__som" aria-pressed="${som}" aria-label="Efeitos sonoros do urubu">${iconeSom(som)}</button>
        <button type="button" class="balao__fechar" aria-label="Dispensar o urubu">${icone('fechar')}</button>
      </div>`);
    this.texto = texto; this.dito = this.el.querySelector('[data-dito]'); this.falta = this.el.querySelector('[data-falta]'); this.y = null; this.sobre = false;
    this.el.querySelector('.balao__fechar').addEventListener('click', () => this.aoFechar());
    const b = this.el.querySelector('.balao__som'); b.addEventListener('click', () => { const s = this.aoSom(); b.setAttribute('aria-pressed', String(s)); b.innerHTML = iconeSom(s); });
    this.casa.appendChild(this.el); this.l = this.el.offsetWidth; this.a = this.el.offsetHeight;
    if (anuncia) anunciar(texto);
    return this;
  }
  /** mostra as primeiras `n` letras; o resto já ocupa o lugar, para o balão não crescer enquanto ele fala */
  mostrar(n) { if (!this.el) return; this.dito.textContent = this.texto.slice(0, n); this.falta.textContent = this.texto.slice(n); }

  /** Acompanha a cabeça. `ponto` em pixels da casa; `area` = limites da janela, também em pixels da casa */
  seguir(ponto, area, { embaixo = false } = {}) {
    if (!this.el) return;
    const { l, a } = this, x = clamp(ponto.x - l / 2, area.esq + 8, Math.max(area.esq + 8, area.dir - l - 8));
    let y = embaixo ? ponto.y + 14 : ponto.y - a - 18; const cabe = embaixo || y >= area.topo + 8;
    if (!cabe) y = area.topo + 8;
    this.y = this.y === null ? y : this.y + (y - this.y) * 0.22;                                       // a cabeça balança, o balão não
    this.el.style.transform = `translate(${x.toFixed(1)}px, ${this.y.toFixed(1)}px)`;
    this.el.style.setProperty('--rabo-x', `${clamp(ponto.x - x, 24, l - 24).toFixed(1)}px`);
    this.el.classList.toggle('balao--embaixo', embaixo); this.el.classList.toggle('balao--sem-rabo', !cabe && this.y + a > ponto.y + 6);
  }

  fechar(imediato = false) {
    const b = this.el; this.el = null; this.sobre = false; if (!b) return;
    if (imediato || reduzMovimento.matches) { b.remove(); return; }
    b.classList.add('balao--indo'); setTimeout(() => b.remove(), 200);
  }
  liberar() { this.fechar(true); document.removeEventListener('pointermove', this._ponteiro); }
}
