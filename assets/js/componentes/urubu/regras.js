/* =====================================================================
   O URUBU — Regras das aparições
   ---------------------------------------------------------------------
   Contas puras, sem tocar na página: dada a situação do momento, quais
   aparições de data/urubu.json cabem e qual delas sai no sorteio.
   ===================================================================== */
export const entre = ([a, b], acaso = Math.random) => a + (b - a) * acaso();

/**
 * Esta aparição (ou conversa) cabe agora?
 * `s`: { pagina, secao, plumagem, ativo, parado, computador, cabra, vezes }
 */
export function cabe(a, s) {
  if (!a || a.ligada === false) return false;
  if (a.paginas && !a.paginas.includes(s.pagina)) return false;
  if (a.secoes && !a.secoes.includes(s.secao)) return false;
  if (a.plumagem && !a.plumagem.includes(s.plumagem)) return false;
  if (a.depois > s.ativo || a.parado > s.parado) return false;
  if ((a.computador && !s.computador) || (a.cabra && !s.cabra)) return false;
  return !(a.vezes && (s.vezes[a.id] || 0) >= a.vezes);
}

/** Sorteio com pesos. As cenas recentes ficam de fora; depois de muita conversa, prefere as caladas. */
export function sortear(lista, { recentes = [], falouPorUltimo = false, acaso = Math.random } = {}) {
  const novas = lista.filter((a) => !recentes.includes(a.id)), dai = novas.length ? novas : lista; if (!dai.length) return null;
  const peso = (a) => (a.peso ?? 1) * (falouPorUltimo && !a.falas && a.cena !== 'conversa' ? 1.7 : 1);
  let r = acaso() * dai.reduce((s, a) => s + peso(a), 0);
  for (const a of dai) { r -= peso(a); if (r <= 0) return a; }
  return dai.at(-1);
}
