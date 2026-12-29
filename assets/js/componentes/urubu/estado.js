/* =====================================================================
   O URUBU — O que ele lembra
   ---------------------------------------------------------------------
   Um registro só, no armazenamento do navegador do visitante:
     plumagem   'inteiro' | 'depenado' (os nomes vêm de data/urubu.json)
     episodios  vídeos cuja história já aconteceu, pelo id do vídeo
     devendo    cena que ficou para a próxima vez (voltar sem as penas)
     falas      últimas falas ditas, para não repetir
     cenas      últimas aparições, para não repetir
     folga      o visitante pediu para ele não aparecer
     som        efeitos sonoros ligados
   E outro que dura só esta visita (sessão): quantas vezes ele já veio e
   quanto falta para a próxima.

   Sem armazenamento (navegação privada, por exemplo) tudo continua
   funcionando: ele só esquece quando a página é fechada.
   ===================================================================== */
import { memoria } from '../../nucleo/dom.js';

const CHAVE = 'cdp-urubu', CHAVE_VISITA = 'cdp-urubu-visita', VERSAO = 1;
const NOVO = () => ({ v: VERSAO, plumagem: 'inteiro', episodios: {}, devendo: null, falas: [], cenas: [], encontros: 0, folga: false, som: false });
const VISITA = () => ({ aparicoes: 0, falta: null, ativo: 0, cenas: {}, figuras: false, dispensado: false, adiado: null });
const LIMITE = { falas: 40, cenas: 8, episodios: 12 };                  // nada cresce sem parar

const objeto = (x) => x && typeof x === 'object' && !Array.isArray(x);
function abrir(chave, novo, sessao) {
  try { const x = JSON.parse(memoria.ler(chave, sessao)); return objeto(x) ? x : novo; } catch { return novo; }
}
/** Só entra o que tem o formato certo: um registro estragado nunca quebra a página */
function conferir(x) {
  const n = NOVO();
  if (x.v !== VERSAO) return n;                                         // formato antigo: começa de novo
  if (typeof x.plumagem === 'string') n.plumagem = x.plumagem;
  if (objeto(x.episodios)) n.episodios = Object.fromEntries(Object.entries(x.episodios).slice(-LIMITE.episodios));
  if (objeto(x.devendo) && typeof x.devendo.cena === 'string') n.devendo = x.devendo;
  for (const lista of ['falas', 'cenas']) if (Array.isArray(x[lista])) n[lista] = x[lista].filter((i) => typeof i === 'string').slice(-LIMITE[lista]);
  n.encontros = Number(x.encontros) || 0; n.folga = x.folga === true; n.som = x.som === true;
  return n;
}

let dados = null, visita = null;
const ouvintes = new Set();

/** O que ele lembra (lido uma vez por página) */
export const lembrar = () => (dados ||= conferir(abrir(CHAVE, {}, false)));
export const daVisita = () => (visita ||= { ...VISITA(), ...abrir(CHAVE_VISITA, {}, true) });

/** Muda uma parte e guarda: guardar({ plumagem: 'depenado' }) */
export function guardar(parte) {
  Object.assign(lembrar(), parte); memoria.gravar(CHAVE, JSON.stringify(dados));
  for (const f of ouvintes) f(dados);
}
export function guardarVisita(parte = {}) { Object.assign(daVisita(), parte); memoria.gravar(CHAVE_VISITA, JSON.stringify(visita), true); }

/** Põe no fim da lista e corta o começo (a mais antiga sai) */
export function anotar(lista, item) {
  const l = lembrar()[lista].filter((i) => i !== item); l.push(item); guardar({ [lista]: l.slice(-LIMITE[lista]) });
}
export function anotarEpisodio(id) {
  const e = { ...lembrar().episodios }; delete e[id]; e[id] = Date.now();
  guardar({ episodios: Object.fromEntries(Object.entries(e).slice(-LIMITE.episodios)) });
}
/** Avisa quando algo muda (os botões do rodapé usam) */
export const aoMudar = (f) => { ouvintes.add(f); return () => ouvintes.delete(f); };
/** Apaga tudo: para testar como visitante novo */
export function esquecer() { dados = NOVO(); visita = VISITA(); memoria.apagar(CHAVE); memoria.apagar(CHAVE_VISITA, true); for (const f of ouvintes) f(dados); }
