/* =====================================================================
   Ritmo — pequenas contas de animação usadas pelos personagens
   ===================================================================== */
export const TAU = Math.PI * 2;
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const mix = (a, b, t) => a + (b - a) * t;
export const suave = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };
export const frac = (x) => x - Math.floor(x);
/** curvas de 0 a 1 */
export const curva = {
  entra: (t) => t * t * t,
  sai: (t) => 1 - Math.pow(1 - t, 3),
  vaivem: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  seno: (t) => 0.5 - 0.5 * Math.cos(Math.PI * t),
  passa: (t) => { const c = 1.9; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); },   // passa do ponto e volta
};
/** sobe em `a` segundos, fica, e desce nos últimos `b` */
export const envelope = (t, dur, a, b) => suave(0, a, t) * (1 - suave(dur - b, dur, t));
/** trecho entre t0 e t1, de 0 a 1 */
export const trecho = (t, t0, t1) => clamp((t - t0) / (t1 - t0), 0, 1);
/** pulso que sobe rápido e volta com balanço (para pancadas e pousos) */
export const pancada = (t, f = 2.6, amort = 6) => (t < 0 ? 0 : Math.exp(-amort * t) * Math.sin(TAU * f * t));

/** Linha do tempo: pares [tempo, valor] com passagem suave entre eles */
export function linha(t, pontos, forma = curva.seno) {
  if (t <= pontos[0][0]) return pontos[0][1];
  for (let i = 1; i < pontos.length; i++) {
    const [t1, v1, f] = pontos[i];
    if (t <= t1) { const [t0, v0] = pontos[i - 1]; return mix(v0, v1, (f || forma)((t - t0) / (t1 - t0))); }
  }
  return pontos[pontos.length - 1][1];
}

/** Mola: segue um alvo com peso, passa um pouco do ponto e assenta. f em Hz; z < 1 balança. */
export class Mola {
  constructor(v = 0, f = 3, z = 0.7) { this.v = v; this.d = 0; this.f = f; this.z = z; }
  ir(alvo, dt, f = this.f, z = this.z) {
    const w = TAU * f, n = Math.max(1, Math.ceil(dt * f * 7)), h = dt / n;
    for (let i = 0; i < n; i++) { this.d += ((alvo - this.v) * w * w - 2 * z * w * this.d) * h; this.v += this.d * h; }
    return this.v;
  }
  por(v) { this.v = v; this.d = 0; return v; }
}

/** Sorteio com semente (as gravações de teste saem sempre iguais) */
export function sorteio(semente) {
  let a = semente >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
