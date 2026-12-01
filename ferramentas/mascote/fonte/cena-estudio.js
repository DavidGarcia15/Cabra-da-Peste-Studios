/* =====================================================================
   Cena de estúdio da cabra — iluminação usada nos renders estáticos.
   O visualizador 3D do site usa a mesma configuração de luz
   (veja assets/js/mascote/visualizador-3d.fonte.js).
   ===================================================================== */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export function criarLuzes(scene, renderer, { sombras = true } = {}) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.34;

  const hemi = new THREE.HemisphereLight('#f6e3c4', '#3a2416', 0.4);
  scene.add(hemi);

  const chave = new THREE.DirectionalLight('#ffe0b5', 3.0);
  chave.position.set(-3.2, 4.2, 5.0);
  if (sombras) {
    chave.castShadow = true;
    chave.shadow.mapSize.set(2048, 2048);
    chave.shadow.camera.left = -2.2; chave.shadow.camera.right = 2.2;
    chave.shadow.camera.top = 2.4; chave.shadow.camera.bottom = -2.4;
    chave.shadow.camera.near = 1; chave.shadow.camera.far = 16;
    chave.shadow.bias = -0.0006;
    chave.shadow.normalBias = 0.02;
    chave.shadow.radius = 5;
  }
  scene.add(chave);

  const contra = new THREE.DirectionalLight('#ff8a3d', 4.2); // luz de brasa por trás
  contra.position.set(3.5, 2.0, -4.0);
  scene.add(contra);

  const contra2 = new THREE.DirectionalLight('#ffb070', 1.2);
  contra2.position.set(-3.5, 1.0, -3.0);
  scene.add(contra2);

  const preench = new THREE.DirectionalLight('#9fb2d9', 0.35);
  preench.position.set(-4, -1, 2);
  scene.add(preench);

  return { hemi, chave, contra, contra2, preench };
}
