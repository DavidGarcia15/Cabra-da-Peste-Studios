/* =====================================================================
   Monta os personagens fora do navegador e devolve o GLB (sem comprimir).
   Usado por ../exportar.mjs.
   ===================================================================== */
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { criarUrubu } from './urubu/modelo.js';
import { empacotarPenas } from './urubu/penas.js';
import { criarMula } from './mula/modelo.js';

/* o exportador do three.js espera um FileReader, que só existe no navegador */
if (typeof globalThis.FileReader === 'undefined') {
  globalThis.FileReader = class { readAsArrayBuffer(b) { b.arrayBuffer().then((r) => { this.result = r; this.onloadend?.(); }); } };
}

export async function gerar(nome, opcoes) {
  let m;
  if (nome === 'urubu') { m = criarUrubu(opcoes); m.userData = { ...m.userData, penas: empacotarPenas(m.userData.penas) }; }
  else if (nome === 'mula') { m = criarMula(opcoes); m.userData = {}; }
  else throw new Error(`Personagem desconhecido: ${nome}`);
  m.updateMatrixWorld(true);
  return new GLTFExporter().parseAsync(m, { binary: true, onlyVisible: false });
}
