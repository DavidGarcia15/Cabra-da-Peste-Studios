/* Rodapé: marca, navegação, redes, projetos, direitos (ano automático) e controles */
import { $, esc, ordenar } from '../nucleo/dom.js';
import { RAIZ, url, reduzMovimento } from '../nucleo/config.js';
import { icone } from '../nucleo/icones.js';
import { linkSecao, linksRedes } from './cabecalho.js';
import { urlJogo } from './jogos.js';
import { cabraSilenciada, silenciarCabra } from './mascote.js';
import { mostrarToast } from './toast.js';

export function iniciarRodape(site, jogos = []) {
  const r = $('#rodape');
  if (!r) return;
  const ano = new Date().getFullYear();
  const email = site.contato && site.contato.email;
  const projetos = ordenar(jogos).map((j) => `<li><a href="${esc(urlJogo(j))}">${esc(j.nome)}</a></li>`).join('');

  r.innerHTML = `
    <div class="rodape__horizonte" aria-hidden="true"></div>
    <div class="container">
      <div class="rodape__grade">
        <div class="rodape__marca">
          <a class="marca" href="${esc(RAIZ)}" aria-label="Cabra da Peste Studios — página inicial">
            <img class="marca__emblema" src="${url('assets/images/marca/emblema-ouro.svg')}" alt="" width="64" height="64" loading="lazy">
            <span class="marca__nome"><span class="marca__linha1">Cabra da Peste</span><span class="marca__linha2">Studios</span></span>
          </a>
          <p class="rodape__slogan">${esc(site.slogan || '')}</p>
          <div class="redes-icones">${linksRedes(site)}</div>
        </div>
        <nav aria-label="Rodapé">
          <p class="rodape__titulo">Navegue</p>
          <ul class="rodape__links">
            ${(site.navegacao || []).map((it) => `<li><a href="${esc(linkSecao(it.secao))}">${esc(it.rotulo)}</a></li>`).join('')}
          </ul>
        </nav>
        <div>
          <p class="rodape__titulo">Projetos</p>
          <ul class="rodape__links" style="grid-template-columns:1fr">
            ${projetos}
            <li><a href="${url('noticias/')}">Diário de desenvolvimento</a></li>
          </ul>
          ${email ? `<p class="rodape__titulo" style="margin-top:1.4rem">Contato</p><p><a href="mailto:${esc(email)}" style="color:var(--ouro-300)">${esc(email)}</a></p>` : ''}
        </div>
      </div>
      <div class="rodape__base">
        <p>© ${ano} Cabra da Peste Studios. Todos os direitos reservados.</p>
        <p class="rodape__piada">Feito no Nordeste. Revisado pela cabra. Nem sempre aprovado por ela.</p>
        <div class="rodape__controles">
          <button class="alternador" type="button" data-silenciar-cabra aria-pressed="false">
            <img src="${url('assets/mascote/renders/cabra-neutra-p.webp')}" alt="" width="320" height="400" loading="lazy">
            <span data-rotulo>Cabra falante</span>
          </button>
          <button class="botao-icone" type="button" data-topo aria-label="Voltar ao topo" title="Voltar ao topo — a cabra sobe mais rápido, mas tudo bem">${icone('arrow-up')}</button>
        </div>
      </div>
    </div>`;

  const alternar = $('[data-silenciar-cabra]', r);
  const pintar = () => {
    const quieta = cabraSilenciada();
    alternar.setAttribute('aria-pressed', String(quieta));
    $('[data-rotulo]', alternar).textContent = quieta ? 'Cabra quieta' : 'Cabra falante';
    alternar.title = quieta ? 'A cabra está quieta. Clique para ela voltar a falar.' : 'Clique para a cabra parar de puxar conversa.';
  };
  pintar();
  alternar.addEventListener('click', () => {
    const quieta = !cabraSilenciada();
    silenciarCabra(quieta);
    pintar();
    mostrarToast(quieta ? 'A cabra foi pastar em silêncio. Ela volta se você chamar.' : 'A cabra voltou. E tem muito a dizer.');
  });
  $('[data-topo]', r).addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: reduzMovimento.matches ? 'auto' : 'smooth' });
    const marca = $('#cabecalho .marca');
    if (marca) setTimeout(() => marca.focus({ preventScroll: true }), reduzMovimento.matches ? 0 : 600);
  });
}
