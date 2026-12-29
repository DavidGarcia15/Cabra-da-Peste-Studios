/* =====================================================================
   CABRA DA PESTE STUDIOS — Palco 3D (urubu e Mula Sem Cabeça)
   ---------------------------------------------------------------------
   Este é o código-fonte. O site usa a versão empacotada:
     assets/js/mascote/palco-3d.min.js
   (gerada com `npm run pacotes` — veja ferramentas/mascote/LEIA-ME.md)

   Só o que precisa do three.js mora aqui: modelos, animação e partículas.
   Falas, cenas e regras de aparição são arquivos comuns do site, em
   assets/js/componentes/urubu/ e data/urubu.json.
   ===================================================================== */
import { EXPRESSOES_URUBU } from './urubu/expressoes.js';
import { GESTOS as GESTOS_URUBU } from './urubu/gestos.js';
export { Palco, QUALIDADES } from './palco/palco.js';
export { carregarModelo } from './palco/modelos.js';
export { CONVIDADOS } from './palco/convidados.js';
/* nomes que podem ser usados em data/urubu.json e nas cenas (a página ensaio.html mostra todos) */
export const EXPRESSOES = Object.keys(EXPRESSOES_URUBU);
export const GESTOS = Object.keys(GESTOS_URUBU);
