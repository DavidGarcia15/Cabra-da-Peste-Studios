/* =====================================================================
   Expressões da cabra — compartilhadas entre os renders estáticos e o
   visualizador 3D do site.

   cabeca:     rotação da cabeça [x, y, z] em radianos
   olhar:      direção do olhar [x, y] (-1 … 1)
   sup:        abertura da pálpebra de cima por olho (1 aberta … 0 fechada)
   inf:        subida da pálpebra de baixo (0 recolhida … 1 encontra a de cima)
   costura:    onde as pálpebras se encontram ao fechar (negativo = arco "^^")
   inclinacao: inclinação das pálpebras (expressão de deboche)
   boca:       sorriso | neutra | deboche | aberta | o | gargalhada
   orelhas:    giro extra das orelhas
   barba:      giro extra do cavanhaque
   ("esq"/"dir" = lados da cabra; índice 0 = esquerdo, 1 = direito)
   ===================================================================== */
export const EXPRESSOES = {
  neutra:    { cabeca: [0.02, -0.12, 0.04], olhar: [0, 0], sup: [0.7, 0.7], inf: [0.12, 0.12], costura: [0.1, 0.1], inclinacao: [0, 0], boca: 'sorriso', orelhas: [0, 0], barba: 0 },
  piscar:    { cabeca: [0.02, -0.12, 0.04], olhar: [0, 0], sup: [0, 0], inf: [1, 1], costura: [0.15, 0.15], inclinacao: [0, 0], boca: 'sorriso', orelhas: [0, 0], barba: 0 },
  falando:   { cabeca: [-0.04, -0.12, 0.03], olhar: [0, 0], sup: [0.78, 0.78], inf: [0.1, 0.1], costura: [0.1, 0.1], inclinacao: [0, 0], boca: 'aberta', orelhas: [0.08, 0.08], barba: 0.12 },
  curiosa:   { cabeca: [0.05, -0.22, 0.22], olhar: [0.05, 0.05], sup: [1, 1], inf: [0, 0], costura: [0.1, 0.1], inclinacao: [0, 0], boca: 'neutra', orelhas: [0.32, 0.24], barba: -0.05 },
  debochada: { cabeca: [-0.08, -0.04, -0.08], olhar: [0.14, -0.04], sup: [0.2, 0.26], inf: [0.3, 0.3], costura: [0.1, 0.1], inclinacao: [-0.12, 0.1], boca: 'deboche', orelhas: [-0.18, 0.1], barba: 0.05 },
  surpresa:  { cabeca: [-0.06, -0.12, 0.0], olhar: [0, 0.03], sup: [1, 1], inf: [0, 0], costura: [0.1, 0.1], inclinacao: [0, 0], boca: 'o', orelhas: [0.44, 0.44], barba: -0.1 },
  feliz:     { cabeca: [-0.05, -0.12, -0.1], olhar: [0, 0], sup: [0, 0], inf: [1, 1], costura: [-0.5, -0.5], inclinacao: [0, 0], boca: 'gargalhada', orelhas: [0.2, 0.2], barba: 0.12 },
  piscando:  { cabeca: [0.0, -0.14, 0.12], olhar: [0.05, 0], sup: [0.85, 0], inf: [0.1, 1], costura: [0.1, -0.45], inclinacao: [0, 0], boca: 'deboche', orelhas: [0.12, -0.1], barba: 0 },
};

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const mix = (a, b, t) => a + (b - a) * t;

/* Ângulos (rotação X) das pálpebras para uma abertura/subida/costura */
export function angulosPalpebra(sup, inf, costura) {
  return { sup: mix(costura, -1.12, Math.pow(clamp(sup, 0, 1), 0.9)), inf: mix(1.0, costura, clamp(inf, 0, 1)) };
}

/* Enquadramento da câmera — o mesmo nos renders e no 3D ao vivo,
   para a troca da imagem estática pelo 3D ser imperceptível. */
export const ENQUADRAMENTO = {
  fov: 22,
  posicao: [2.05, 0.98, 8.6],
  alvo: [0.0, 0.1, 0.0],
  proporcao: 4 / 5,
};
