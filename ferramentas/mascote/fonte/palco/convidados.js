/* =====================================================================
   CONVIDADOS — quem mais pode entrar em cena com o urubu
   ---------------------------------------------------------------------
   Para incluir um personagem: uma pasta em fonte/ com o que é dele e uma
   linha nesta lista. O nome usado aqui é o mesmo do arquivo do modelo
   (assets/mascote/<nome>.glb) e o das cenas (`convidados: ['mula']`).

   Cada um é um objeto com:
     entrar(palco, modelo)  monta o personagem, escondido, e devolve:
        ator       .modelo (o que aparece ou some)
        anim       o animador: x, vx, chao, pose { x, y }, passo(dt),
                   pararGestos(), frear() e as ordens próprias dele
        aoEvento(nome, dados, anim)   o que cada aviso dele vira no palco
        passo(dt)            efeitos que o acompanham (fogo, fumaça…)
        aoMostrar(sim)       apareceu ou sumiu
        sumir()              jeito de ir embora se a cena for cortada
        liberar()            devolve a memória do que ele criou
     sombra      raio da sombra no chão, em unidades
     area        até onde a sombra dele alcança (se for grande)
     risco       riscos de velocidade atrás dele: { atras, espalha }
     altura(a)   quanto o corpo está acima do chão, além de pose.y

   Só `entrar` (com ator e anim) e `sombra` são obrigatórios. Os avisos
   chegam ao site com o nome na frente: "mula_casco", "mula_relincho".
   Exemplo completo: ../mula/participacao.js
   ===================================================================== */
import { MULA } from '../mula/participacao.js';

export const CONVIDADOS = { mula: MULA };
