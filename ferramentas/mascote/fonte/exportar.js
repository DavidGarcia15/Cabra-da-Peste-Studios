/* =====================================================================
   Monta os personagens fora do navegador e devolve o GLB (sem comprimir).
   Usado por ../construir.mjs.
   ===================================================================== */
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { criarUrubu } from './urubu/modelo.js';
import { empacotarPenas } from './urubu/penas.js';
import { criarMula } from './mula/modelo.js';

/* o exportador do three.js espera um FileReader, que só existe no navegador */
if (typeof globalThis.FileReader === 'undefined') {
  globalThis.FileReader = class { readAsArrayBuffer(b) { b.arrayBuffer().then((r) => { this.result = r; this.onloadend?.(); }); } };
}

/* um por personagem: devolve o modelo pronto, com os nós já nomeados */
const MODELOS = {
  urubu: (op) => { const m = criarUrubu(op); m.userData = { ...m.userData, penas: empacotarPenas(m.userData.penas) }; return m; },
  mula: (op) => { const m = criarMula(op); m.userData = {}; return m; },
};

export async function gerar(nome, opcoes) {
  if (!MODELOS[nome]) throw new Error(`Personagem desconhecido: ${nome}`);
  const m = MODELOS[nome](opcoes); m.updateMatrixWorld(true);
  return new GLTFExporter().parseAsync(m, { binary: true, onlyVisible: false });
}
