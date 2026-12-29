/* =====================================================================
   O URUBU — Botões no rodapé, ao lado do botão da cabra:
   dar folga a ele e ligar os efeitos sonoros.
   ===================================================================== */
import { $, criar } from '../../nucleo/dom.js';
import { url } from '../../nucleo/config.js';
import { mostrarToast } from '../toast.js';
import { lembrar, guardar, aoMudar } from './estado.js';

export const iconeSom = (ligado) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6.5 8.8H3v6.4h3.5L11 19z"/>${ligado ? '<path d="M15 9.2a4 4 0 0 1 0 5.6M17.8 6.4a8 8 0 0 1 0 11.2"/>' : '<path d="m15.5 9.5 5 5M20.5 9.5l-5 5"/>'}</svg>`;

export function montarControles({ aoSom }) {
  const caixa = $('.rodape__controles'); if (!caixa) return;
  const folga = criar(`<button class="alternador" type="button" data-folga-urubu><img src="${url('assets/mascote/renders/urubu-inteiro-neutra-p.webp')}" alt="" width="320" height="400" loading="lazy"><span data-rotulo></span></button>`);
  const som = criar('<button class="botao-icone" type="button" data-som-urubu></button>');
  ($('[data-silenciar-cabra]', caixa) || caixa.lastElementChild).after(folga, som);
  const pintar = () => {
    const e = lembrar();
    folga.setAttribute('aria-pressed', String(e.folga)); $('[data-rotulo]', folga).textContent = e.folga ? 'Urubu de folga' : 'Urubu à solta'; folga.title = e.folga ? 'O urubu está de folga. Clique para ele voltar a aparecer.' : 'Clique para dar folga ao urubu: ele para de aparecer.';
    som.setAttribute('aria-pressed', String(e.som)); som.innerHTML = iconeSom(e.som); som.setAttribute('aria-label', 'Efeitos sonoros do urubu'); som.title = e.som ? 'Efeitos sonoros ligados. Clique para desligar.' : 'Efeitos sonoros desligados. Clique para ligar.'; som.hidden = e.folga;
  };
  pintar(); aoMudar(pintar);
  folga.addEventListener('click', () => { const f = !lembrar().folga; guardar({ folga: f }); mostrarToast(f ? 'O urubu foi dispensado. Saiu dizendo que já ia embora mesmo.' : 'O urubu voltou. Já chegou reclamando.'); });
  som.addEventListener('click', () => { const s = aoSom(); mostrarToast(s ? 'Efeitos sonoros ligados.' : 'Efeitos sonoros desligados.'); });
}
