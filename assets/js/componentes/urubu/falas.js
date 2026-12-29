/* =====================================================================
   O URUBU — Escolha das falas
   ---------------------------------------------------------------------
   Os textos ficam em data/urubu.json, separados por assunto. Uma fala é
   um texto simples ou um objeto:
     { "texto": "...", "exp": "deboche", "gesto": "negar", "depois": 240 }
   `depois`: só entra se o visitante já está há tantos segundos no site.
   ===================================================================== */
import { lembrar, anotar, daVisita } from './estado.js';

let GRUPOS = {};
export function definirFalas(grupos) { GRUPOS = grupos || {}; }

const arrumar = (f) => (typeof f === 'string' ? { texto: f } : f);
const marca = (f) => f.texto.slice(0, 48);
const um = (lista) => lista[Math.floor(Math.random() * lista.length)];

/**
 * Sorteia uma fala dos grupos pedidos, deixando de fora as que ele disse
 * há pouco. Primeiro sorteia o grupo, depois a fala: assim um grupo
 * pequeno (a galeria, por exemplo) não some no meio de um grande.
 * Se já disse todas, volta a que está há mais tempo sem uso.
 */
export function sortearFala(grupos) {
  const tempo = daVisita().ativo, ditas = lembrar().falas;
  const listas = [].concat(grupos).map((g) => (Array.isArray(GRUPOS[g]) ? GRUPOS[g] : []).map(arrumar).filter((f) => f && f.texto && !(f.depois > tempo))).filter((l) => l.length);
  if (!listas.length) return null;
  const novas = listas.map((l) => l.filter((f) => !ditas.includes(marca(f)))).filter((l) => l.length);
  const f = novas.length ? um(um(novas)) : listas.flat().sort((a, b) => ditas.indexOf(marca(a)) - ditas.indexOf(marca(b)))[0];
  anotar('falas', marca(f));
  return f;
}
