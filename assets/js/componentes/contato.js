/* =====================================================================
   CONTATO E REDES: cada canal vem de data/site.json.
   Canal sem endereço aparece como "em breve" (sem link falso) ou fica
   oculto, conforme "exibirEspacosReservados".
   ===================================================================== */
import { esc, copiar } from '../nucleo/dom.js';
import { icone } from '../nucleo/icones.js';
import { mostrarToast } from './toast.js';

function arroba(rede) {
  if (rede.usuario) return rede.usuario;
  try {
    const u = new URL(rede.url);
    return u.hostname.replace(/^www\./, '') + u.pathname.replace(/\/$/, '');
  } catch { return rede.url; }
}

export function renderCanais(container, site) {
  const mostrarBreve = site.exibirEspacosReservados !== false;
  const email = site.contato && site.contato.email;
  const cards = (site.redes || []).map((r) => {
    if (r.url) {
      return `
        <a class="canal revelar" href="${esc(r.url)}" target="_blank" rel="noopener me">
          <span class="canal__icone">${icone(r.id)}</span>
          <span class="canal__nome">${esc(r.nome)}</span>
          <span class="canal__info">${esc(arroba(r))}${r.descricao ? ` — ${esc(r.descricao)}` : ''}</span>
          <svg class="canal__seta" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17 17 7M7 7h10v10"/></svg>
          <span class="visualmente-oculto">(abre em nova aba)</span>
        </a>`;
    }
    if (!mostrarBreve) return '';
    return `
      <div class="canal canal--breve revelar" aria-label="${esc(r.nome)}: em breve">
        <span class="canal__icone">${icone(r.id)}</span>
        <span class="canal__nome">${esc(r.nome)}</span>
        <span class="canal__info"><span class="selo selo--reservado">Em breve</span> ${r.descricao ? esc(r.descricao) : ''}</span>
      </div>`;
  });

  if (email) {
    cards.push(`
      <div class="canal revelar">
        <span class="canal__icone">${icone('mail')}</span>
        <span class="canal__nome">E-mail</span>
        <span class="canal__info"><a href="mailto:${esc(email)}" style="color:var(--ouro-300)">${esc(email)}</a>${site.contato.descricaoEmail ? ` — ${esc(site.contato.descricaoEmail)}` : ''}</span>
        <button class="botao botao--fantasma botao--pequeno canal__acao" type="button" data-copiar-email>${icone('copy')}Copiar e-mail</button>
      </div>`);
  } else if (mostrarBreve) {
    cards.push(`
      <div class="canal canal--breve revelar" aria-label="E-mail: em breve">
        <span class="canal__icone">${icone('mail')}</span>
        <span class="canal__nome">E-mail</span>
        <span class="canal__info"><span class="selo selo--reservado">Em breve</span> ${esc((site.contato && site.contato.descricaoEmail) || '')}</span>
      </div>`);
  }

  const html = cards.filter(Boolean).join('');
  container.innerHTML = html || '<div class="vazio"><p class="vazio__titulo">Os canais oficiais estão sendo preparados.</p></div>';
  const b = container.querySelector('[data-copiar-email]');
  if (b) b.addEventListener('click', async () => {
    const ok = await copiar(email);
    mostrarToast(ok ? 'E-mail copiado. A cabra aguarda sua mensagem.' : `Não deu para copiar. O e-mail é ${email}`);
  });
}
