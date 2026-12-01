/* =====================================================================
   Carregamento dos arquivos de dados (data/*.json) e textos (.md).
   Erros de digitação nos JSON viram mensagens claras, com linha e
   coluna, no lugar da seção — e no console do navegador.
   ===================================================================== */
import { url } from './config.js';
import { esc } from './dom.js';

const cache = new Map();

export class ErroDados extends Error {
  constructor(arquivo, mensagem, detalhe = '') {
    super(`${arquivo}: ${mensagem}${detalhe ? ` (${detalhe})` : ''}`);
    this.arquivo = arquivo;
    this.mensagem = mensagem;
    this.detalhe = detalhe;
  }
}

/**
 * Diz ONDE está o erro de um JSON inválido, com uma dica em português.
 * (Os navegadores nem sempre informam a posição — este leitor confere
 * o texto passo a passo e aponta linha, coluna e o provável motivo.)
 * Retorna null se o JSON estiver correto.
 */
export function diagnosticarJSON(texto) {
  const t = String(texto).replace(/^﻿/, '');
  const n = t.length;
  let i = 0;
  const falha = (dica, pos = i) => { const e = new Error(dica); e.pos = pos; throw e; };
  const espacos = () => { while (i < n && ' \t\r\n'.includes(t[i])) i++; };
  const texto_ = () => {
    i++;
    while (i < n) {
      if (t[i] === '\\') { i += 2; continue; }
      if (t[i] === '"') { i++; return; }
      if (t[i] === '\n') falha('aspas abertas e não fechadas nesta linha');
      i++;
    }
    falha('aspas abertas e não fechadas');
  };
  const valor = () => {
    espacos();
    const c = t[i];
    if (c === '{') return objeto();
    if (c === '[') return lista();
    if (c === '"') return texto_();
    if (c === "'") falha('use aspas duplas (") em vez de aspas simples');
    if (c === '-' || (c >= '0' && c <= '9')) {
      const m = /^-?\d+(\.\d+)?([eE][+-]?\d+)?/.exec(t.slice(i));
      if (!m) falha('número inválido');
      i += m[0].length;
      return;
    }
    for (const p of ['true', 'false', 'null']) if (t.startsWith(p, i)) { i += p.length; return; }
    if (i >= n) falha('o arquivo terminou antes da hora — faltou fechar alguma chave } ou colchete ]');
    falha(`valor inesperado "${c}" — textos precisam estar entre aspas duplas`);
  };
  const objeto = () => {
    i++; espacos();
    if (t[i] === '}') { i++; return; }
    let virgula = -1;
    for (;;) {
      espacos();
      if (t[i] === '}' && virgula >= 0) falha('vírgula sobrando: o último campo antes de "}" não leva vírgula', virgula);
      if (t[i] !== '"') falha(t[i] === "'" ? 'use aspas duplas (") nos nomes dos campos' : 'esperava o nome de um campo entre aspas duplas (ou faltou fechar "}")');
      texto_(); espacos();
      if (t[i] !== ':') falha('faltaram os dois-pontos (:) depois do nome do campo');
      i++; valor(); espacos();
      if (t[i] === ',') { virgula = i; i++; continue; }
      if (t[i] === '}') { i++; return; }
      if (i >= n) falha('o arquivo terminou antes da hora — faltou fechar "}"');
      falha('faltou uma vírgula entre dois campos (ou sobrou algum caractere)');
    }
  };
  const lista = () => {
    i++; espacos();
    if (t[i] === ']') { i++; return; }
    for (;;) {
      valor(); espacos();
      if (t[i] === ',') {
        const virgula = i; i++; espacos();
        if (t[i] === ']') falha('vírgula sobrando: o último item antes de "]" não leva vírgula', virgula);
        continue;
      }
      if (t[i] === ']') { i++; return; }
      if (i >= n) falha('o arquivo terminou antes da hora — faltou fechar "]"');
      falha('faltou uma vírgula entre dois itens da lista');
    }
  };
  try {
    valor(); espacos();
    if (i < n) falha('há algo sobrando depois do fim do arquivo');
    return null;
  } catch (e) {
    const pos = Math.min(e.pos ?? i, n);
    const antes = t.slice(0, pos);
    return { linha: antes.split('\n').length, coluna: pos - antes.lastIndexOf('\n'), dica: e.message };
  }
}

function localizarErroJSON(texto, erro) {
  const d = diagnosticarJSON(texto);
  if (d) return `linha ${d.linha}, coluna ${d.coluna}: ${d.dica}`;
  return String(erro && erro.message || erro);
}

async function buscar(caminho) {
  let resposta;
  try {
    resposta = await fetch(url(caminho), { cache: 'no-cache' });
  } catch (e) {
    const local = location.protocol === 'file:';
    throw new ErroDados(caminho, local ? 'o navegador bloqueia arquivos abertos direto do computador' : 'não foi possível carregar', local ? 'use um servidor local — veja o README' : e.message);
  }
  if (!resposta.ok) throw new ErroDados(caminho, resposta.status === 404 ? 'arquivo não encontrado' : `o servidor respondeu ${resposta.status}`);
  return resposta.text();
}

/** Carrega data/<nome>.json (com cache por página) */
export function carregarJSON(nome) {
  const caminho = `data/${nome}.json`;
  if (!cache.has(caminho)) {
    cache.set(caminho, buscar(caminho).then((texto) => {
      try {
        return JSON.parse(texto);
      } catch (e) {
        throw new ErroDados(caminho, 'erro de formatação', localizarErroJSON(texto, e));
      }
    }));
  }
  return cache.get(caminho);
}

/** Carrega um arquivo de texto (ex.: conteudo/noticias/x.md) */
export function carregarTexto(caminho) {
  if (!cache.has(caminho)) cache.set(caminho, buscar(caminho));
  return cache.get(caminho);
}

/** Mostra um aviso de erro amigável dentro de um container */
export function mostrarErro(container, erro) {
  console.error('[Cabra da Peste Studios]', erro);
  if (!container) return;
  const arquivo = erro && erro.arquivo ? `<code>${esc(erro.arquivo)}</code>` : 'um arquivo de dados';
  const detalhe = erro && erro.mensagem ? `${esc(erro.mensagem)}${erro.detalhe ? ` — ${esc(erro.detalhe)}` : ''}` : esc(erro && erro.message || erro);
  container.innerHTML = `<div class="erro-dados" role="alert"><strong>A cabra tropeçou num arquivo.</strong> Não foi possível ler ${arquivo}: ${detalhe}.</div>`;
}
