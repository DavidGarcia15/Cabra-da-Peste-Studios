/* =====================================================================
   Figuras paradas do urubu e da Mula, para quem pediu menos movimento
   ou está num aparelho sem 3D. São fotos do mesmo modelo que anda pelo
   site, tiradas num instante escolhido de cada gesto.

   Para mudar uma pose: troque o gesto ou o instante (t, em segundos),
   abra ferramentas/mascote/ensaio.html e baixe as figuras de novo.
   ===================================================================== */
const POSES = {
  neutra: { exp: 'neutra', t: 1.6, gira: 0.2 },
  deboche: { exp: 'deboche', gesto: 'olhar_lado', t: 0.75, gira: 0.3, lado: -1 },
  irritacao: { exp: 'irritacao', gesto: 'cintura', t: 1.0 },
  desconfianca: { exp: 'desconfianca', gesto: 'encarar', t: 1.0, gira: 0.16, lado: -1 },
  surpresa: { exp: 'surpresa', gesto: 'dar_de_ombros', t: 0.52 },
  medo: { exp: 'medo', gesto: 'tremer', t: 0.9 },
  cansaco: { exp: 'cansaco', gesto: 'suspirar', t: 1.18, gira: 0.18 },
};
const FIGURAS = { inteiro: Object.keys(POSES), depenado: Object.keys(POSES), extremo: ['medo', 'cansaco'] };
POSES.rosto = { exp: 'deboche', t: 0.1 };

/** pixels por unidade nas figuras de 400 × 400; o site usa 400 / ESCALA para saber o tamanho dele na página */
const ESCALA = 116;

/** sorteio fixo: a mesma figura sai sempre igual */
const semente = (a) => () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

/** Copia o canvas 3D para uma imagem comum. O brilho do fogo só soma luz e não tem transparência
    própria: aqui ele ganha uma, senão sumiria do arquivo. */
function fotografar(palco, largura, altura) {
  const gl = palco.r.getContext(), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, cru = new Uint8Array(w * h * 4); palco.desenhar(); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, cru);
  const cheia = document.createElement('canvas'); cheia.width = w; cheia.height = h; const c = cheia.getContext('2d'), img = c.createImageData(w, h), d = img.data;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = ((h - 1 - y) * w + x) * 4, o = (y * w + x) * 4, a = Math.max(cru[i], cru[i + 1], cru[i + 2], cru[i + 3]); if (!a) continue; for (let k = 0; k < 3; k++) d[o + k] = Math.min(255, (cru[i + k] * 255) / a); d[o + 3] = a; }
  c.putImageData(img, 0, 0);
  let de = cheia; while (de.width > largura * 2) { const m = document.createElement('canvas'); m.width = de.width >> 1; m.height = de.height >> 1; const k = m.getContext('2d'); k.imageSmoothingQuality = 'high'; k.drawImage(de, 0, 0, m.width, m.height); de = m; }
  const s = document.createElement('canvas'); s.width = largura; s.height = altura; const k = s.getContext('2d'); k.imageSmoothingQuality = 'high'; k.drawImage(de, 0, 0, largura, altura); return s;
}
/** só a parte de baixo da foto (o palco pode ser mais alto que a figura, para a labareda ter espaço) */
const deBaixo = (foto, altura) => { const s = document.createElement('canvas'); s.width = foto.width; s.height = altura; s.getContext('2d').drawImage(foto, 0, altura - foto.height); return s; };
const webp = (canvas, q = 0.86) => new Promise((ok) => canvas.toBlob(ok, 'image/webp', q));

export async function gerarFiguras({ Palco, carregarModelo, plumagens, pasta, aviso = () => {} }) {
  const caixa = document.createElement('div'); caixa.style.cssText = 'position:fixed;left:-9999px;top:0'; document.body.append(caixa); const lista = [];
  const palco = new Palco(caixa, { qualidade: 'alta', aleatorio: semente(11), guardarQuadro: true }), u = palco.porUrubu(await carregarModelo(`${pasta}urubu.glb`)), m = palco.porConvidado('mula', await carregarModelo(`${pasta}mula.glb`));
  Object.defineProperty(palco.q, 'dpr', { value: 2 }); palco.r.setPixelRatio(2); const enquadrar = (e) => { palco.enquadrar(e); palco.r.setPixelRatio(2); palco.r.setSize(e.largura, e.altura, false); };
  const correr = (seg) => { for (let t = 0; t < seg; t += 1 / 60) palco.passo(1 / 60); };
  const posar = (plumagem, nome, x) => { const p = POSES[nome]; palco.limpar(); palco.vestir(plumagens[plumagem]); u.por({ x, gira: p.gira || 0 }); u.inquietude = 0; u.olhar('visitante'); u.expressao(p.exp); u.piscada.t = -1; u.piscada.em = 60; correr(1.4); if (p.gesto) u.gesto(p.gesto, { dur: Math.max(p.t + 0.6, 1.9), lado: p.lado || 1 }); correr(p.t); u.piscada.t = -1; palco._camera(0); };
  try {
    for (const [plumagem, nomes] of Object.entries(FIGURAS)) for (const nome of nomes) {
      aviso(`Posando: ${plumagem}, ${nome}…`); enquadrar({ largura: 400, altura: 400, chao: 14, escala: ESCALA }); posar(plumagem, nome, palco.W / 2);
      lista.push({ nome: `urubu-${plumagem}-${nome}.webp`, blob: await webp(fotografar(palco, 400, 400)) }); await new Promise((ok) => setTimeout(ok));
    }
    aviso('O rosto do botão…'); enquadrar({ largura: 168, altura: 210, chao: -205, escala: 146 }); posar('inteiro', 'rosto', palco.W / 2); lista.push({ nome: 'urubu-rosto.webp', blob: await webp(fotografar(palco, 84, 105), 0.9) });
    aviso('A Mula…'); enquadrar({ largura: 640, altura: 860, chao: 18, escala: 112 }); palco.limpar(); u.por({ x: -30 }); palco.urubuReg.conta = false; m.por({ x: palco.W * 0.43, lado: 1 }); m.clarear(1); palco.mostrar('mula'); correr(1.5); m.gesto('raspar'); correr(0.62); lista.push({ nome: 'mula.webp', blob: await webp(deBaixo(fotografar(palco, 640, 860), 560)) });
  } finally { palco.liberar(); caixa.remove(); }
  aviso(''); return lista;
}
