/* =====================================================================
   Carrega um personagem (GLB comprimido) para o palco.
   ===================================================================== */
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

export async function carregarModelo(url) {
  const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
  const cena = (await loader.loadAsync(url)).scene;
  cena.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return cena;
}
