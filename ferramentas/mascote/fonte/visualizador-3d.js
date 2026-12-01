/* =====================================================================
   CABRA DA PESTE STUDIOS — Visualizador 3D da cabra mascote
   ---------------------------------------------------------------------
   Este é o código-fonte. O site usa a versão empacotada:
     assets/js/mascote/visualizador-3d.min.js
   (gerada com esbuild — veja ferramentas/mascote/LEIA-ME.md)

   Carregado SOB DEMANDA, apenas em computadores com WebGL e sem a
   preferência de movimento reduzido. Em qualquer falha, o site mantém
   a imagem estática da cabra.

   O modelo (assets/mascote/cabra.glb) pode ser substituído. Os nós
   abaixo são opcionais — se não existirem, a animação correspondente
   é simplesmente ignorada:
     cabeca, globo_esq/dir, palpebra_esq/dir, palpebra_inf_esq/dir,
     inclinacao_esq/dir, orelha_esq/dir, barba, corpo, boca_<tipo>,
     brilho_esq/dir, brilho2_esq/dir
   Se o GLB tiver uma animação chamada "idle" ou "parado", ela é tocada.
   ===================================================================== */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { criarLuzes } from './cena-estudio.js';
import { EXPRESSOES, angulosPalpebra, ENQUADRAMENTO } from './expressoes.js';

const LADOS = ['esq', 'dir'];
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const aproximar = (atual, alvo, dt, vel) => atual + (alvo - atual) * (1 - Math.exp(-vel * dt));
const copiarExp = (e) => JSON.parse(JSON.stringify(e));

export async function criarVisualizador({ container, urlModelo, dprMax = 1.5 } = {}) {
  if (!container) throw new Error('Container ausente');

  /* ---------- renderizador ---------- */
  const canvas = document.createElement('canvas');
  canvas.className = 'mascote-3d__canvas';
  canvas.setAttribute('aria-hidden', 'true');
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
  } catch (e) {
    throw new Error('WebGL indisponível');
  }
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setClearColor(0x000000, 0);

  const cena = new THREE.Scene();
  const luzes = criarLuzes(cena, renderer, { sombras: true });
  luzes.chave.shadow.mapSize.set(1024, 1024); // sombra mais leve no 3D ao vivo
  const camera = new THREE.PerspectiveCamera(ENQUADRAMENTO.fov, ENQUADRAMENTO.proporcao, 0.1, 100);
  camera.position.set(...ENQUADRAMENTO.posicao);
  camera.lookAt(...ENQUADRAMENTO.alvo);

  /* ---------- modelo ---------- */
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  const gltf = await loader.loadAsync(urlModelo);
  const modelo = gltf.scene;
  modelo.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  cena.add(modelo);

  const no = (nome) => modelo.getObjectByName(nome) || null;
  const nos = {
    cabeca: no('cabeca'), corpo: no('corpo'), barba: no('barba'),
    globo: LADOS.map((l) => no(`globo_${l}`)),
    sup: LADOS.map((l) => no(`palpebra_${l}`)),
    inf: LADOS.map((l) => no(`palpebra_inf_${l}`)),
    incl: LADOS.map((l) => no(`inclinacao_${l}`)),
    orelha: LADOS.map((l) => no(`orelha_${l}`)),
    brilho: LADOS.map((l) => [no(`brilho_${l}`), no(`brilho2_${l}`)]),
  };
  const baseOrelha = nos.orelha.map((o) => (o ? o.rotation.clone() : null));
  const baseCorpo = nos.corpo ? nos.corpo.scale.clone() : null;
  const bocas = {};
  modelo.traverse((o) => { const m = /^boca_(\w+)$/.exec(o.name); if (m) bocas[m[1]] = o; });
  const mostrarBoca = (tipo) => {
    if (!bocas[tipo]) return;
    for (const [t, o] of Object.entries(bocas)) o.visible = t === tipo;
  };
  mostrarBoca('sorriso');

  let mixer = null;
  const clipe = gltf.animations.find((a) => /idle|parado/i.test(a.name));
  if (clipe) { mixer = new THREE.AnimationMixer(modelo); mixer.clipAction(clipe).play(); }

  /* ---------- estado da animação ---------- */
  let expAlvo = copiarExp(EXPRESSOES.neutra);
  const atual = copiarExp(EXPRESSOES.neutra);
  let timerExp = null;
  const ponteiro = { x: 0, y: 0, alvoX: 0, alvoY: 0, ultimo: 0 };
  const piscada = { proxima: 1.5 + Math.random() * 3, t: -1 };
  const orelhada = { proxima: 4 + Math.random() * 5, t: -1, lado: 0 };
  const fala = { ate: 0, troca: 0, aberta: false };
  const sacudida = { t: -1 };
  let tempo = 0;

  function definirExpressao(nome, duracao = 0) {
    const e = EXPRESSOES[nome];
    if (!e) return;
    expAlvo = copiarExp(e);
    clearTimeout(timerExp);
    if (duracao > 0) timerExp = setTimeout(() => { expAlvo = copiarExp(EXPRESSOES.neutra); }, duracao);
  }

  /* ---------- ponteiro: a cabra acompanha o visitante ---------- */
  function aoMoverPonteiro(ev) {
    const r = container.getBoundingClientRect();
    const hx = r.left + r.width * 0.5, hy = r.top + r.height * 0.36;
    ponteiro.alvoX = clamp((ev.clientX - hx) / (window.innerWidth * 0.55), -1, 1);
    ponteiro.alvoY = clamp((ev.clientY - hy) / (window.innerHeight * 0.6), -1, 1);
    ponteiro.ultimo = tempo;
  }
  window.addEventListener('pointermove', aoMoverPonteiro, { passive: true });

  /* ---------- tamanho ---------- */
  function redimensionar() {
    const w = Math.max(1, container.clientWidth), h = Math.max(1, container.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprMax));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  const ro = new ResizeObserver(redimensionar);
  ro.observe(container);
  redimensionar();

  /* ---------- visibilidade: só anima quando aparece na tela ---------- */
  let visivel = true, rodando = false, raf = 0;
  const io = new IntersectionObserver((ents) => { visivel = ents[0].isIntersecting; agendar(); }, { threshold: 0.01 });
  io.observe(container);
  const aoMudarAba = () => agendar();
  document.addEventListener('visibilitychange', aoMudarAba);

  const relogio = new THREE.Clock();
  function agendar() {
    const deveRodar = visivel && !document.hidden;
    if (deveRodar && !rodando) { rodando = true; relogio.getDelta(); raf = requestAnimationFrame(quadro); }
    if (!deveRodar && rodando) { rodando = false; cancelAnimationFrame(raf); }
  }

  // quando nada acontece (sem mouse, fala ou piscada), desenha a 30 quadros/s para poupar GPU e bateria
  let pular = false;
  function quadro() {
    if (!rodando) return;
    raf = requestAnimationFrame(quadro);
    const calmo = tempo - ponteiro.ultimo > 2.5 && fala.ate < tempo && piscada.t < 0 && orelhada.t < 0 && sacudida.t < 0;
    pular = !pular;
    if (calmo && pular) return;
    const dt = Math.min(relogio.getDelta(), 0.1);
    tempo += dt;
    atualizar(dt);
    renderer.render(cena, camera);
  }

  function atualizar(dt) {
    if (mixer) mixer.update(dt);
    // olhar ocioso: depois de um tempo sem mexer o mouse, a cabra olha em volta
    if (tempo - ponteiro.ultimo > 4) {
      ponteiro.alvoX = Math.sin(tempo * 0.35) * 0.35;
      ponteiro.alvoY = Math.sin(tempo * 0.23) * 0.12 - 0.05;
    }
    ponteiro.x = aproximar(ponteiro.x, ponteiro.alvoX, dt, 5);
    ponteiro.y = aproximar(ponteiro.y, ponteiro.alvoY, dt, 5);

    // interpola valores numéricos da expressão
    const v = 9;
    for (const k of ['cabeca', 'olhar', 'sup', 'inf', 'costura', 'inclinacao', 'orelhas']) {
      for (let i = 0; i < atual[k].length; i++) atual[k][i] = aproximar(atual[k][i], expAlvo[k][i], dt, v);
    }
    atual.barba = aproximar(atual.barba, expAlvo.barba, dt, v);

    // piscadas espontâneas
    piscada.proxima -= dt;
    if (piscada.proxima <= 0 && piscada.t < 0) { piscada.t = 0; piscada.proxima = 2.2 + Math.random() * 4.5; }
    let fechar = 0;
    if (piscada.t >= 0) {
      piscada.t += dt;
      const d = 0.16;
      fechar = piscada.t < d ? Math.sin((piscada.t / d) * Math.PI) : 0;
      if (piscada.t >= d) piscada.t = -1;
    }

    // orelhas que mexem sozinhas
    orelhada.proxima -= dt;
    if (orelhada.proxima <= 0 && orelhada.t < 0) { orelhada.t = 0; orelhada.lado = Math.random() < 0.5 ? 0 : 1; orelhada.proxima = 4 + Math.random() * 6; }
    let extraOrelha = [0, 0];
    if (orelhada.t >= 0) {
      orelhada.t += dt;
      const d = 0.45;
      extraOrelha[orelhada.lado] = orelhada.t < d ? Math.sin((orelhada.t / d) * Math.PI * 2) * 0.22 * (1 - orelhada.t / d) : 0;
      if (orelhada.t >= d) orelhada.t = -1;
    }

    // sacudida (reação a clique)
    let shake = 0;
    if (sacudida.t >= 0) {
      sacudida.t += dt;
      const d = 0.55;
      shake = sacudida.t < d ? Math.sin(sacudida.t * 28) * 0.12 * (1 - sacudida.t / d) : 0;
      if (sacudida.t >= d) sacudida.t = -1;
    }

    // fala: alterna boca aberta/fechada
    if (fala.ate > tempo) {
      if (tempo >= fala.troca) { fala.aberta = !fala.aberta; fala.troca = tempo + 0.09 + Math.random() * 0.1; }
      mostrarBoca(fala.aberta ? 'aberta' : expAlvo.boca);
    } else {
      mostrarBoca(expAlvo.boca);
    }

    // aplica nos nós
    const resp = Math.sin(tempo * 1.9);
    if (nos.cabeca) {
      nos.cabeca.rotation.set(
        atual.cabeca[0] + ponteiro.y * 0.28 + resp * 0.012,
        atual.cabeca[1] + ponteiro.x * 0.5 + shake,
        atual.cabeca[2] - ponteiro.x * 0.06,
      );
    }
    if (nos.corpo && baseCorpo) nos.corpo.scale.set(baseCorpo.x * (1 + resp * 0.006), baseCorpo.y * (1 + resp * 0.01), baseCorpo.z * (1 + resp * 0.006));
    LADOS.forEach((lado, i) => {
      const g = nos.globo[i];
      if (g) g.rotation.set(-atual.olhar[1] * 0.6 + ponteiro.y * 0.35, atual.olhar[0] * 0.6 + ponteiro.x * 0.45, 0);
      const sup = clamp(atual.sup[i] * (1 - fechar), 0, 1);
      const inf = clamp(atual.inf[i] + (1 - atual.inf[i]) * fechar, 0, 1);
      const ang = angulosPalpebra(sup, inf, atual.costura[i]);
      if (nos.sup[i]) nos.sup[i].rotation.x = ang.sup;
      if (nos.inf[i]) nos.inf[i].rotation.x = ang.inf;
      if (nos.incl[i]) nos.incl[i].rotation.z = (lado === 'esq' ? -1 : 1) * atual.inclinacao[i];
      const o = nos.orelha[i], b = baseOrelha[i];
      if (o && b) o.rotation.set(b.x, b.y, b.z + (lado === 'esq' ? 1 : -1) * (atual.orelhas[i] + extraOrelha[i]));
      for (const br of nos.brilho[i]) if (br) br.visible = sup > 0.08;
    });
    if (nos.barba) nos.barba.rotation.x = 0.2 + atual.barba + (fala.ate > tempo ? Math.sin(tempo * 30) * 0.04 : 0);
  }

  // primeiro quadro (já na pose neutra) antes de mostrar
  atualizar(0.016);
  renderer.render(cena, camera);
  container.appendChild(canvas);
  agendar();

  return {
    canvas,
    expressao: definirExpressao,
    falar(ms = 1800) { fala.ate = tempo + ms / 1000; },
    sacudir() { sacudida.t = 0; },
    destruir() {
      rodando = false;
      cancelAnimationFrame(raf);
      clearTimeout(timerExp);
      window.removeEventListener('pointermove', aoMoverPonteiro);
      document.removeEventListener('visibilitychange', aoMudarAba);
      ro.disconnect(); io.disconnect();
      cena.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) [].concat(o.material).forEach((m) => m.dispose());
      });
      renderer.dispose();
      canvas.remove();
    },
  };
}
