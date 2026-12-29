/* =====================================================================
   A MULA SEM CABEÇA — esqueleto em repouso
   ---------------------------------------------------------------------
   Usado pelo gerador do modelo (modelo.js) e pelo site (ator.js), para
   os dois concordarem. Ela olha para +Z, pisa em y = 0 e "esq" fica em +X
   (o mesmo lado do urubu). Os ossos nascem sem giro: cada um é só um
   deslocamento a partir do pai.
   ===================================================================== */
export const RIG = {
  tronco: [0, 1.98, 0],
  garupa: [0, 2.06, -0.66],
  peito: [0, 1.98, 0.4],
  pescoco_1: [0, 2.26, 0.92],
  pescoco_2: [0, 2.68, 1.18],
  boca: [0, 3.14, 1.33],                 // onde o pescoço acaba e o fogo começa
  cauda: [[0, 2.34, -1.34], [0, 2.32, -1.6], [0, 2.08, -1.83], [0, 1.74, -1.94], [0, 1.38, -1.96], [0, 0.98, -1.9]],
  /* pernas do lado esquerdo; o direito é o espelho */
  frente: { raiz: [0.37, 2.14, 0.72], cotovelo: [0.41, 1.5, 0.74], joelho: [0.41, 0.88, 0.87], boleto: [0.41, 0.35, 0.82], casco: [0.41, 0, 0.93] },
  tras: { raiz: [0.33, 2.04, -0.86], soldra: [0.43, 1.46, -0.62], jarrete: [0.41, 0.93, -1.13], boleto: [0.41, 0.35, -1.07], casco: [0.41, 0, -0.95] },
};
/** eixo do pescoço na ponta (para onde o fogo sai) */
export const EIXO_BOCA = (() => { const a = RIG.pescoco_2, b = RIG.boca, d = [0, b[1] - a[1], b[2] - a[2]], l = Math.hypot(d[1], d[2]); return [0, d[1] / l, d[2] / l]; })();
/** nome dos ossos de cada perna, da raiz para o chão */
export const PERNAS = {
  frente: ['braco', 'antebraco', 'canela', 'casco'],
  tras: ['coxa', 'perna', 'canelat', 'cascot'],
};
