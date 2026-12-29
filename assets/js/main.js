/* =====================================================================
   CABRA DA PESTE STUDIOS — ponto de entrada do site
   Cada página informa quem é em <body data-pagina="...">:
     inicio | jogo | noticias | erro404
   ===================================================================== */
import { pagina } from './nucleo/config.js';
import { carregarJSON } from './nucleo/dados.js';
import { iniciarCabecalho } from './componentes/cabecalho.js';
import { iniciarRodape } from './componentes/rodape.js';
import { iniciarMascote } from './componentes/mascote.js';
import { observarRevelar } from './componentes/revelar.js';
import { iniciarSurpresas } from './componentes/surpresas.js';
import { quandoOcioso } from './nucleo/dom.js';

window.__cdpPronto = true;

const PADRAO = {
  nome: 'Cabra da Peste Studios',
  slogan: 'Jogos feitos no Nordeste. Ideias sem porteira.',
  exibirEspacosReservados: true,
  contato: { email: '' },
  redes: [],
  navegacao: [
    { rotulo: 'Início', secao: 'inicio' }, { rotulo: 'Jogos', secao: 'jogos' }, { rotulo: 'Vídeos', secao: 'videos' },
    { rotulo: 'Galeria', secao: 'galeria' }, { rotulo: 'Sobre', secao: 'sobre' }, { rotulo: 'Notícias', secao: 'noticias' },
    { rotulo: 'Contato', secao: 'contato' },
  ],
};

/* Abertura: some assim que as fontes chegam (mínimo ~0,9 s, máximo ~1,6 s) */
function encerrarIntro() {
  const intro = document.querySelector('.intro');
  if (!intro || !document.documentElement.classList.contains('com-intro')) { if (intro) intro.remove(); return; }
  const fontes = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
  Promise.race([fontes, new Promise((r) => setTimeout(r, 1600))]).then(() => {
    setTimeout(() => {
      intro.classList.add('saindo');
      setTimeout(() => { document.documentElement.classList.remove('com-intro'); intro.remove(); }, 650);
    }, Math.max(0, 900 - performance.now()));
  });
}

async function iniciar() {
  encerrarIntro();
  let site = PADRAO;
  try {
    site = { ...PADRAO, ...(await carregarJSON('site')) };
  } catch (e) {
    console.error('[Cabra da Peste Studios]', e);
  }
  iniciarCabecalho(site);

  const [rJogos, rMascote] = await Promise.allSettled([carregarJSON('jogos'), carregarJSON('mascote')]);
  iniciarRodape(site, rJogos.status === 'fulfilled' ? rJogos.value.jogos || [] : []);

  const modulos = { inicio: './paginas/inicio.js', jogo: './paginas/jogo.js', noticias: './paginas/noticias.js' };
  if (modulos[pagina]) {
    try {
      const m = await import(modulos[pagina]);
      await m.iniciar({ site });
    } catch (e) {
      console.error('[Cabra da Peste Studios] Erro ao montar a página:', e);
    }
  }

  if (rMascote.status === 'fulfilled') iniciarMascote(rMascote.value);
  else console.error('[Cabra da Peste Studios]', rMascote.reason);

  observarRevelar();
  iniciarSurpresas();
  // o urubu: participação especial, carregada depois de tudo e sem atrapalhar nada
  quandoOcioso(() => import('./componentes/urubu/diretor.js').then((m) => m.iniciarUrubu()).catch((e) => console.info('[Cabra da Peste] O urubu não veio hoje.', e && e.message)), 4000);
}

iniciar();
