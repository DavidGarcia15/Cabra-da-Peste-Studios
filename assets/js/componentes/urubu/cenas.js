const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
/** espera até a condição valer (ou o tempo acabar) */
const ate = async (c, cond, max = 6) => { for (let t = 0; t < max && !cond(); t += 1 / 60) await c.esperar(1 / 60); };

export const CENAS = {
  /* =================================================================
     A PERSEGUIÇÃO
     ================================================================= */
  perseguicao: {
    async f(c) {
      const { palco, u, W, lado: d } = c, m = await c.mula(), X = (x) => (d > 0 ? x : W - x);
      const posto = clamp(W * 0.36, 2.7, 6.6), curto = W < 11, fala = c.fala('antes');

      /* chega andando e fala como se nada fosse */
      u.por({ x: X(-1.3), gira: d * 0.92 }); u.olhar('frente'); u.expressao('deboche');
      await u.andarAte(X(posto), { vel: 2.1 });
      u.olhar('visitante'); await u.virar('visitante', { espera: 0.25 });
      const dizendo = c.falar(fala.texto, { ler: 0 }); u.gesto('mostrar', { lado: d });

      /* o indício: um clarão na beirada, os guizos, o chão tremendo */
      await c.esperar(fala.texto.length * 0.034 * 0.62);
      m.por({ x: X(-2.95), lado: d }); m.clarear(3); palco.mostrarMula(); m.gesto('raspar');
      let aviso = true; (async () => { while (aviso) { palco.fagulhas.soltar(X(-0.15), 0.7 + palco.rnd() * 2, 0.3, { n: 2, v: [d * (1.6 + palco.rnd() * 4), 0.4, 0.1], abre: 0.8, leve: true, dura: 1.2, tam: 1.2 }); await c.esperar(0.08); } })();
      await dizendo;                                            // a frase para no meio
      u.inquietude = 0; u.expressao('surpresa', { forca: 0.7 }); await c.esperar(0.28);

      /* olha para trás: primeiro os olhos, depois a cabeça */
      u.olhar({ x: X(-2), y: 2.3, z: 0.9 }); await c.esperar(0.58);
      u.expressao('medo'); u.gesto('tremer', { dur: 1.5, forca: 0.8 }); await c.esperar(0.34);
      u.olhar('visitante'); await c.esperar(0.2); u.gesto('engolir'); await c.esperar(0.5);
      await c.falar(fala.resto, { ritmo: 0.05, ler: 0.3 });

      /* ela vem */
      aviso = false; c.calar(); m.pararGestos(); m.clarear(1); m.gesto('bufar'); palco.tremer(1); u.inquietude = 1; u.olhar(m); u.gesto('susto', { altura: 0.6 });
      const atraso = (6.6 - posto) / 9; if (atraso > 0.03) await c.esperar(atraso);
      m.perseguir(u, { dist: 0.9, max: curto ? 8 : 9.6 }); await c.esperar(0.52 - atraso * 0.5);
      const foge = u.correrAte(X(W + 2.6), { vel: curto ? 5.4 : 6.9, patina: 0.44, frear: false }); u.olhar('frente');

      /* o bote: um sopro de fogo e lá se vão as penas */
      await ate(c, () => (u.x - X(0)) * d > W * (curto ? 0.5 : 0.56));
      m.gesto('bote'); await c.esperar(0.16);
      palco.depenar(c.depois.nivel, { dur: 0.6, forca: 1.6, sopro: [d * 3.2, 1.6] }); u.gesto('susto', { altura: 0.9 }); if (u.ordem) u.ordem.vel = curto ? 6.6 : 8.8;
      let fuma = true; (async () => { while (fuma) { palco.poeira.baforada(u.x - d * 0.75, u.y + 0.85, { n: 1, forca: 0.55, dir: -d, cor: '#2a211c', sobe: 1.6, tam: 1.1 }); await c.esperar(0.05); } })();
      await foge; fuma = false; m.correrAte(X(W + 6), { vel: 9.6 });
      await ate(c, () => (m.x - X(0)) * d > W + 4.4); palco.mostrarMula(false); m.frear();

      /* sobra uma pena, que ninguém veio buscar */
      await c.esperar(0.35); palco.penaPerdida(X(W * 0.6), 2.3, { dura: 3.6 }); await c.esperar(3.4);
    },
  },
};
