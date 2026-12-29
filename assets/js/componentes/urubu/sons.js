/* =====================================================================
   O URUBU — Efeitos sonoros
   ---------------------------------------------------------------------
   Todos feitos na hora, por síntese (nenhum arquivo de áudio é baixado).
   Começam DESLIGADOS: só tocam se o visitante ligar no balão ou no
   rodapé, e nunca antes do primeiro clique ou toque na página.
   Cada som responde a um aviso da animação ("asa", "pousou", "penas"),
   por isso sai no mesmo quadro do movimento.
   ===================================================================== */
import { lembrar } from './estado.js';

let ctx = null, saida = null, ruido = null, marrom = null, tocou = false, fogo = null;
const ultimo = {};                                                      // para o mesmo som não se amontoar

/** Volta a tocar só depois de o visitante interagir com esta página */
for (const ev of ['pointerdown', 'keydown']) window.addEventListener(ev, () => { tocou = true; if (ctx?.state === 'suspended' && lembrar().som && !document.hidden) ctx.resume(); }, { passive: true, capture: true });
document.addEventListener('visibilitychange', () => { if (!ctx) return; if (document.hidden) ctx.suspend(); else if (lembrar().som) ctx.resume(); });

function abrir() {
  if (ctx) return true; const AC = window.AudioContext || window.webkitAudioContext; if (!AC || !tocou) return false;
  ctx = new AC(); saida = ctx.createGain(); saida.gain.value = 0.5; const limite = ctx.createDynamicsCompressor(); limite.threshold.value = -14; limite.ratio.value = 6; saida.connect(limite).connect(ctx.destination);
  const n = ctx.sampleRate * 2, fazer = (f) => { const b = ctx.createBuffer(1, n, ctx.sampleRate); f(b.getChannelData(0)); return b; };
  ruido = fazer((d) => { for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; });
  marrom = fazer((d) => { let v = 0; for (let i = 0; i < n; i++) { v = (v + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = v * 3.5; } });
  return true;
}
/** liga ou desliga (o botão do balão e o do rodapé passam por aqui) */
export function ligar(sim) { tocou = true; if (sim && abrir()) { ctx.resume(); saida.gain.setTargetAtTime(0.5, ctx.currentTime, 0.02); guizos(ctx.currentTime + 0.03, 0.5, 0); } else if (ctx) { saida.gain.setTargetAtTime(0, ctx.currentTime, 0.03); apagarFogo(); } }

/* ---------- peças ---------- */
const lado = (pan) => { const p = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain(); if (p.pan) p.pan.value = Math.max(-0.85, Math.min(0.85, pan)); p.connect(saida); return p; };
/** curva de volume: sobe em `a`, cai 30 dB em `d` e some num rabinho de 40 ms (sem estalo no corte) */
const RABO = 0.04;
function volume(t, pico, a, d, pan) { const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(pico, t + a); g.gain.exponentialRampToValueAtTime(pico * 0.032, t + a + d); g.gain.linearRampToValueAtTime(0, t + a + d + RABO); g.connect(lado(pan)); return g; }
/** sopro: ruído por um filtro que desliza de f0 a f1 (`pico` já desconta o que o filtro tira) */
function sopro(t, { pico = 0.2, a = 0.01, d = 0.12, f0 = 900, f1 = f0, q = 0.8, tipo = 'bandpass', pan = 0, fonte = ruido } = {}) {
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(); s.buffer = fonte; s.loop = true; f.type = tipo; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + a + d);
  const cheio = 0.46 * Math.sqrt((ctx.sampleRate / 2) * q / Math.sqrt(f0 * f1));
  s.connect(f).connect(volume(t, pico * cheio, a, d, pan)); s.start(t, Math.random()); s.stop(t + a + d + RABO + 0.01);
}
/** nota: oscilador que desliza de f0 a f1 */
function nota(t, { pico = 0.2, a = 0.004, d = 0.15, f0 = 200, f1 = f0, forma = 'sine', pan = 0, rouco = 0, filtro = 0 } = {}) {
  const o = ctx.createOscillator(), v = volume(t, pico, a, d, pan); o.type = forma; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + a + d); let no = o;
  if (rouco) { const r = ctx.createOscillator(), rg = ctx.createGain(), am = ctx.createGain(); r.type = 'sawtooth'; r.frequency.value = rouco; rg.gain.value = 0.55; am.gain.value = 0.5; r.connect(rg).connect(am.gain); no.connect(am); no = am; r.start(t); r.stop(t + a + d + RABO + 0.01); }
  if (filtro) { const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = filtro; f.Q.value = 1.4; no.connect(f); no = f; }
  no.connect(v); o.start(t); o.stop(t + a + d + RABO + 0.01);
}
function guizos(t, k, pan) { for (const dt of [0, 0.09, 0.17, 0.46, 0.55]) { const f = 2900 + Math.random() * 700; for (const [m, v] of [[1, 1], [1.53, 0.6], [2.41, 0.35]]) nota(t + dt + Math.random() * 0.012, { pico: 0.05 * k * v, a: 0.002, d: 0.16 + 0.1 * Math.random(), f0: f * m, pan }); } }
/** voz de bicho: um tom que segue a curva `altura` (Hz, espaçada por igual em `d` segundos), por duas ressonâncias */
function voz(t, { pico = 0.2, d = 0.4, altura = [400, 300], rouco = 0, bocas = [900, 1900], sujo = 0.3, pan = 0 } = {}) {
  const o = ctx.createOscillator(), v = volume(t, pico, 0.018, d, pan), am = ctx.createGain(); o.type = 'sawtooth'; o.frequency.setValueCurveAtTime(new Float32Array(altura), t, d); o.connect(am); am.gain.value = rouco ? 0.55 : 1;
  if (rouco) { const r = ctx.createOscillator(), g = ctx.createGain(); r.type = 'sawtooth'; r.frequency.value = rouco; g.gain.value = 0.45; r.connect(g).connect(am.gain); r.start(t); r.stop(t + d + RABO); }
  bocas.forEach((f, i) => { const b = ctx.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = 2.2; const g = ctx.createGain(); g.gain.value = i ? 0.8 : 1.5; am.connect(b).connect(g).connect(v); });
  o.start(t); o.stop(t + d + RABO); if (sujo) sopro(t, { pico: pico * sujo, a: 0.02, d, f0: bocas[1] * 1.2, f1: bocas[0], q: 0.7, pan });
}
/** o tom sobe de `f0` a `f1` em `sobe` (0 a 1 do tempo) e desce até `f2`, tremendo `treme` vezes */
const curva = (f0, f1, f2, sobe, treme = 0, quanto = 0.1) => Array.from({ length: 64 }, (_, i) => { const u = i / 63, base = u < sobe ? f0 + (f1 - f0) * Math.sin((u / sobe) * Math.PI / 2) : f1 + (f2 - f1) * ((u - sobe) / (1 - sobe)) ** 0.8; return base * (1 + quanto * Math.sin(u * treme * Math.PI * 2) * Math.min(1, u * 5)); });
const grasnar = (t, k, pan) => voz(t, { pico: 0.48 * k, d: 0.3, altura: curva(300, 560, 270, 0.22), rouco: 58, bocas: [1050, 2350], sujo: 0.35, pan });

/* o fogo da mula é o único som contínuo: dura enquanto ela está na tela */
function acenderFogo(palco) {
  if (fogo) return; const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), p = lado(0); s.buffer = marrom; s.loop = true; f.type = 'lowpass'; f.frequency.value = 620; g.gain.value = 0.0001; g.gain.setTargetAtTime(0.32, ctx.currentTime, 0.25); s.connect(f).connect(g).connect(p); s.start();
  fogo = { s, g, relogio: setInterval(() => {
    const m = palco.mula, naTela = palco.mulaReg?.sombraVisivel && !document.hidden; if (!m || !naTela) { apagarFogo(); return; }
    const x = m.x / palco.W; if (p.pan) p.pan.setTargetAtTime(Math.max(-0.85, Math.min(0.85, x * 2 - 1)), ctx.currentTime, 0.08); g.gain.setTargetAtTime(0.32 * Math.max(0.15, 1 - Math.max(0, Math.abs(x - 0.5) - 0.5) * 1.6), ctx.currentTime, 0.1);
    if (Math.random() < 0.55) sopro(ctx.currentTime, { pico: 0.05 + Math.random() * 0.08, a: 0.001, d: 0.012 + Math.random() * 0.02, f0: 1400 + Math.random() * 2600, q: 2, pan: x * 2 - 1 });      // estalos
  }, 90) };
}
function apagarFogo() { if (!fogo) return; const { s, g, relogio } = fogo; fogo = null; clearInterval(relogio); g.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.12); s.stop(ctx.currentTime + 0.7); }

/* ---------- um som para cada aviso da animação ---------- */
const SONS = {
  asa: (t, k, p) => { sopro(t, { pico: 0.16 * k, a: 0.03, d: 0.12, f0: 820, f1: 260, pan: p }); sopro(t, { pico: 0.16 * k, a: 0.025, d: 0.1, f0: 240, f1: 110, q: 0.6, pan: p }); },
  decolou: (t, k, p) => { nota(t, { pico: 0.2, d: 0.1, f0: 130, f1: 60, pan: p }); for (let i = 0; i < 3; i++) sopro(t + i * 0.085, { pico: 0.2, a: 0.025, d: 0.1, f0: 900, f1: 260, pan: p }); },
  pousou: (t, k, p) => { nota(t, { pico: 0.24, d: 0.1, f0: 150, f1: 62, pan: p }); sopro(t, { pico: 0.07, a: 0.002, d: 0.03, f0: 2600, q: 1.5, pan: p }); },
  passo: (t, k, p) => { k = 0.45 + 0.55 * k; sopro(t, { pico: 0.13 * k, a: 0.001, d: 0.032, f0: 1500 + Math.random() * 700, q: 2.2, pan: p }); nota(t, { pico: 0.05 * k, a: 0.001, d: 0.035, f0: 230, f1: 120, pan: p }); },
  pulo: (t, k, p) => nota(t, { pico: 0.1, a: 0.01, d: 0.1, f0: 210, f1: 360, pan: p }),
  caiu: (t, k, p) => { nota(t, { pico: 0.4, d: 0.16, f0: 170, f1: 48, pan: p }); sopro(t + 0.03, { pico: 0.12, a: 0.02, d: 0.4, f0: 1100, f1: 420, pan: p }); },
  tropeco: (t, k, p) => nota(t, { pico: 0.17, a: 0.01, d: 0.3, f0: 520, f1: 170, forma: 'triangle', pan: p }),
  penas: (t, k, p) => { for (let i = 0; i < 3; i++) sopro(t + i * 0.05, { pico: 0.07, a: 0.03, d: 0.12, f0: 3600, f1: 2400, q: 1.2, pan: p }); },
  depenando: (t, k, p) => { for (let i = 0; i < 5; i++) sopro(t + i * 0.034, { pico: 0.32, a: 0.008, d: 0.05, f0: 2500 - i * 160, q: 1, pan: p }); },
  sacudiu: (t, k, p) => { for (let i = 0; i < 7; i++) sopro(t + i * 0.055, { pico: 0.21, a: 0.01, d: 0.04, f0: 1900 + (i % 2) * 500, q: 1.1, pan: p }); },
  susto: (t, k, p) => grasnar(t, 1, p),
  suspiro: (t, k, p) => sopro(t, { pico: 0.095, a: 0.12, d: 0.5, f0: 900, f1: 420, pan: p }),
  espirro: (t, k, p) => { sopro(t, { pico: 0.32, a: 0.006, d: 0.16, f0: 2600, f1: 1100, q: 0.6, pan: p }); nota(t, { pico: 0.14, d: 0.09, f0: 300, f1: 140, forma: 'sawtooth', rouco: 50, filtro: 900, pan: p }); },
  tosse: (t, k, p) => { sopro(t, { pico: 0.28 * k, a: 0.005, d: 0.1, f0: 900, f1: 500, q: 0.7, pan: p }); nota(t, { pico: 0.14 * k, d: 0.08, f0: 190, f1: 120, forma: 'sawtooth', rouco: 42, filtro: 700, pan: p }); },
  bicada: (t, k, p) => nota(t, { pico: 0.24, a: 0.001, d: 0.045, f0: 900, f1: 520, forma: 'triangle', pan: p }),
  guizos: (t, k, p) => guizos(t, k, p),
  mula_casco: (t, k, p) => { nota(t, { pico: 0.42 * k, a: 0.002, d: 0.14, f0: 118, f1: 40, pan: p }); sopro(t, { pico: 0.13 * k, a: 0.001, d: 0.04, f0: 760, q: 0.8, pan: p }); },
  mula_raspa: (t, k, p) => sopro(t, { pico: 0.27, a: 0.03, d: 0.2, f0: 420, f1: 900, pan: p }),
  mula_bufo: (t, k, p) => sopro(t, { pico: 0.34, a: 0.06, d: 0.4, f0: 300, f1: 900, q: 0.5, pan: p }),
  mula_bote: (t, k, p) => sopro(t, { pico: 0.5, a: 0.07, d: 0.45, f0: 260, f1: 1300, q: 0.5, pan: p }),
  mula_relincho: (t, k, p) => { voz(t, { pico: 0.3, d: 0.95, altura: curva(420, 1050, 380, 0.16, 12, 0.13), rouco: 31, bocas: [1200, 2600], sujo: 0.45, pan: p }); sopro(t, { pico: 0.3, a: 0.08, d: 0.7, f0: 380, f1: 900, q: 0.5, pan: p }); },
};
const ESPERA = { asa: 60, passo: 55, penas: 90, mula_casco: 38, depenando: 120 };

/** Chamado pelo palco a cada acontecimento */
export function tocar(nome, dados = {}, quem = null, palco = null) {
  const f = SONS[nome]; if (!f || !lembrar().som || !abrir()) return;
  const agora = performance.now(); if (agora - (ultimo[nome] || 0) < (ESPERA[nome] || 0)) return; ultimo[nome] = agora;
  const x = dados.px ?? dados.x ?? quem?.x ?? 0, pan = palco?.W ? (x / palco.W) * 2 - 1 : 0, k = Math.min(1.4, dados.forca ?? 1);
  if (nome.startsWith('mula_') && palco) acenderFogo(palco);
  f(ctx.currentTime + 0.005, k, dados.longe ? Math.sign(pan || 1) * 0.85 : pan);
}
/** nomes de todos os sons (para testes) */
export const nomesDosSons = Object.keys(SONS);
