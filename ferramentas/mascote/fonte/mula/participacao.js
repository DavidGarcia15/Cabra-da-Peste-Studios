/* =====================================================================
   A MULA NO PALCO
   ---------------------------------------------------------------------
   O que ela traz consigo quando entra em cena: a labareda, as fagulhas,
   o foguinho em cada pisada, o chão tremendo e a sombra grande.
   O contrato está explicado em ../palco/convidados.js.
   ===================================================================== */
import { AtorMula } from './ator.js';
import { AnimadorMula } from './animador.js';
import { FogoDaMula } from './fogo.js';
import { Fagulhas, Foguinhos } from '../palco/particulas.js';
import { clamp, mix } from '../comum/ritmo.js';

export const MULA = {
  sombra: 1.75, area: { left: -4.6, right: 4.6, top: 3.8, bottom: -2.6 }, risco: { atras: 2.2, espalha: 2.2 },
  altura: (anim) => Math.max(0, anim.pose.corpoY) * 1.2,

  entrar(palco, modelo) {
    const { q, rnd, poeira } = palco, ator = new AtorMula(modelo), anim = new AnimadorMula(ator, { aleatorio: rnd });
    const fogo = new FogoDaMula({ fitas: q.fogo, aleatorio: rnd }); palco.cena.add(fogo.grupo); fogo.visivel = false;
    const fagulhas = palco.efeito('fagulhas', () => new Fagulhas({ max: q.fagulhas, aleatorio: rnd })), foguinhos = palco.efeito('foguinhos', () => new Foguinhos({ max: q.foguinhos, aleatorio: rnd }));
    let sobra = 0;

    const AVISOS = {
      casco(d, f, chao, dir) {
        if (d.px > -1 && d.px < palco.W + 1) palco.tremer(0.55 * f);
        poeira.baforada(d.px, chao, { n: f > 1.2 ? 9 : 3, forca: f * 1.15, dir: d.vel ? dir : 0, tam: 1.25 });
        fagulhas.soltar(d.px, chao + 0.08, 0.3, { n: f > 1.2 ? 16 : 5, v: [dir * (d.vel || 0) * 0.18, 2.4 * f, 0.3], abre: 2.2 * f });
        if (d.vel > 3 && rnd() < 0.85) foguinhos.acender(d.px, chao, { z: (rnd() - 0.5) * 0.4, tam: f });
      },
      raspa(d, f, chao) { palco.tremer(0.5); poeira.baforada(d.px, chao, { n: 5, forca: 1.1, dir: d.dir }); fagulhas.soltar(d.px, chao + 0.08, 0.4, { n: 7, v: [d.dir * 2.4, 1.8, 0.4], abre: 1.3 }); },
    };
    /** a labareda estoura e cospe fagulhas */
    const labareda = (jato, k) => { fogo.jato = jato; const c = fogo.centro; fagulhas.soltar(c.x, c.y, c.z, { n: 14, v: [anim.vx * 0.5 + anim.lado * k, 2.4, 0.4], abre: 2.4, leve: true, dura: 0.95, tam: 1.15 }); };
    Object.assign(AVISOS, { bote: () => labareda(1.15, 4), relincho: () => labareda(1.15, 0.6), bufo: () => labareda(0.7, 0.6) });

    return {
      ator, anim,
      aoEvento(nome, d) { AVISOS[nome]?.(d, d.forca ?? 1, anim.chao || 0, -Math.sign(anim.vx || anim.lado)); },
      aoMostrar(sim) { fogo.visivel = sim; if (sim) fogo.zerar(); },
      passo(dt) {
        modelo.updateMatrixWorld(true); fagulhas.chao = palco.urubu?.chao || 0;
        if (!modelo.visible) { fogo.passo(0, ator.nos.boca, palco.camera.position, {}); return; }
        fogo.passo(dt, ator.nos.boca, palco.camera.position, { forca: anim.pose.fogo, clarao: anim.pose.clarao, chao: anim.chao, teto: palco.H * 0.9 - 0.7 });
        ator.uBrasa.value = mix(0.75, 1.15, fogo.treme - 0.5) * (0.8 + 0.25 * anim.pose.fogo);
        sobra += dt * (5 + Math.abs(anim.vx) * 1.6) * anim.pose.fogo;
        while (sobra > 1) { sobra--; fagulhas.soltar(fogo.centro.x + (rnd() - 0.5) * 0.3, fogo.centro.y + rnd() * 0.3, fogo.centro.z, { n: 1, v: [anim.vx * 0.25, 1.5, 0.1], abre: 1.1, leve: true, dura: 1.0 }); }
        if (Math.abs(anim.vx) > 3 && anim.x > -2 && anim.x < palco.W + 2) palco.vento.alvo = clamp(anim.vx * 0.42, -4, 4);          // o vento da passagem dela leva as penas
      },
      /** mandaram todo mundo embora no meio: ela se desfaz em fagulhas */
      sumir() { fagulhas.soltar(anim.x, 1.5, 0.2, { n: 46, v: [0, 2.2, 0.4], abre: 3.4, leve: true, dura: 1.1, tam: 1.35 }); poeira.baforada(anim.x, 0, { n: 10, forca: 1.5 }); anim.frear(); },
      liberar() { fogo.liberar(); },
    };
  },
};
