/* =====================================================================
   O URUBU — Expressões
   ---------------------------------------------------------------------
   Cada expressão é um pedaço de pose (os canais estão em ./ator.js).
   O que não for citado volta ao descanso.

   sup/inf:  pálpebra de cima (1 aberta … 0 fechada) e de baixo (0 … 1)
   incl:     inclinação da pálpebra      sob: altura da sobrancelha
   sobI:     inclinação da sobrancelha (+ brava, - triste/assustada)
   E = lado esquerdo dele, D = direito
   ===================================================================== */
export const EXPRESSOES_URUBU = {
  neutra:       { supE: 0.6, supD: 0.6, infE: 0.14, infD: 0.14, sobIE: 0.18, sobID: 0.18, pescoco: 0.5 },
  piscar:       { supE: 0, supD: 0, infE: 1, infD: 1, sobIE: 0.18, sobID: 0.18 },
  irritacao:    { supE: 0.5, supD: 0.5, infE: 0.34, infD: 0.34, inclE: 0.34, inclD: 0.34, sobE: -0.55, sobD: -0.55, sobIE: 0.95, sobID: 0.95, pescoco: 0.5, cabX: 0.1, arrepio: 0.22, colar: 0.35, bico: 0.08, inclina: 0.24 },
  medo:         { supE: 1, supD: 1, infE: 0, infD: 0, pupila: 0.62, sobE: 1.05, sobD: 1.05, sobIE: -0.8, sobID: -0.8, pescoco: 0.1, bico: 0.22, arrepio: 0.85, colar: 0.9, cabX: -0.05, inclina: -0.04, achata: -0.05 },
  desconfianca: { supE: 0.3, supD: 0.78, infE: 0.42, infD: 0.16, inclE: 0.14, inclD: 0, sobE: -0.5, sobD: 0.85, sobIE: 0.55, sobID: -0.1, cabZ: 0.16, cabY: 0.2, olhoX: -0.35, pescoco: 0.55, inclina: 0.2 },
  surpresa:     { supE: 1, supD: 1, infE: 0, infD: 0, pupila: 0.85, sobE: 1.2, sobD: 1.2, sobIE: -0.1, sobID: -0.1, pescoco: 0.95, bico: 0.5, colar: 0.45, arrepio: 0.3, inclina: 0 },
  cansaco:      { supE: 0.24, supD: 0.2, infE: 0.3, infD: 0.34, inclE: -0.2, inclD: -0.2, sobE: -0.15, sobD: -0.2, sobIE: -0.6, sobID: -0.6, olhoY: -0.35, pescoco: 0.12, cabX: 0.22, cabZ: -0.08, soltaE: 0.4, soltaD: 0.4, inclina: 0.26, achata: -0.05 },
  deboche:      { supE: 0.36, supD: 0.24, infE: 0.36, infD: 0.4, inclE: 0.04, inclD: -0.06, sobE: 0.75, sobD: -0.25, sobIE: -0.18, sobID: 0.22, olhoX: 0.3, cabX: -0.13, cabZ: -0.14, bico: 0.1, pescoco: 0.62, inclina: 0.02 },
  desespero:    { supE: 1, supD: 1, infE: 0.05, infD: 0.05, pupila: 0.45, sobE: 1.2, sobD: 1.2, sobIE: -1, sobID: -1, bico: 1, pescoco: 1.1, arrepio: 1, colar: 1, cabX: -0.18, inclina: 0.1 },
  alivio:       { supE: 0, supD: 0, infE: 1, infD: 1, costura: 0.42, sobE: 0.55, sobD: 0.55, sobIE: -0.7, sobID: -0.7, bico: 0.42, cabX: -0.24, pescoco: 0.3, soltaE: 0.3, soltaD: 0.3, achata: -0.06, inclina: 0.12 },
  arrependimento: { supE: 0.5, supD: 0.5, infE: 0.12, infD: 0.12, inclE: -0.3, inclD: -0.3, sobE: 0.35, sobD: 0.35, sobIE: -1, sobID: -1, olhoX: -0.4, olhoY: -0.5, cabX: 0.3, cabY: -0.22, cabZ: 0.1, pescoco: 0.05, soltaE: 0.15, soltaD: 0.15, inclina: 0.24 },
  indignacao:   { supE: 0.86, supD: 0.86, infE: 0.2, infD: 0.2, inclE: 0.3, inclD: 0.3, pupila: 0.8, sobE: 0.05, sobD: 0.05, sobIE: 0.85, sobID: 0.85, bico: 0.55, pescoco: 0.85, colar: 0.75, arrepio: 0.35, cabX: -0.16, inclina: -0.06, achata: 0.05 },
};
/* nomes para mostrar (legendas, ferramenta de estúdio) */
export const NOMES_EXPRESSOES = {
  neutra: 'Neutra', irritacao: 'Irritação', medo: 'Medo', desconfianca: 'Desconfiança', surpresa: 'Surpresa', cansaco: 'Cansaço',
  deboche: 'Deboche', desespero: 'Desespero', alivio: 'Alívio', arrependimento: 'Arrependimento', indignacao: 'Indignação',
};
