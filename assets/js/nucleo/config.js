/* =====================================================================
   Configuração central de caminhos.
   Cada página declara onde fica a raiz do site em <html data-raiz="...">
   ("./" na página inicial, "../" em noticias/, "../../" em jogos/x/).
   Assim o site funciona em qualquer endereço do GitHub Pages
   (usuario.github.io/repositorio/) ou em domínio próprio.
   ===================================================================== */
const raizRelativa = document.documentElement.dataset.raiz || './';

/** Endereço absoluto da raiz do site, sempre terminado em "/" */
export const RAIZ = new URL(raizRelativa, document.baseURI).href;

/** Converte um caminho relativo à raiz do site em endereço absoluto */
export const url = (caminho = '') => new URL(String(caminho).replace(/^\.?\//, ''), RAIZ).href;

/** Pastas padrão (quando o JSON traz só o nome do arquivo) */
export const PASTAS = {
  videos: 'assets/videos/',
  miniaturas: 'assets/videos/thumbnails/',
  galeria: 'assets/images/galeria/',
  noticias: 'assets/images/noticias/',
  jogos: 'assets/images/jogos/',
  mascote: 'assets/mascote/',
  textosNoticias: 'conteudo/noticias/',
  textosJogos: 'conteudo/jogos/',
};

export const pagina = document.body.dataset.pagina || 'inicio';
export const reduzMovimento = window.matchMedia('(prefers-reduced-motion: reduce)');
export const ehComputador = () => window.matchMedia('(min-width: 1024px) and (pointer: fine)').matches;
