/* =====================================================================
   A CABRA MASCOTE
   ---------------------------------------------------------------------
   - Imagens por expressão (assets/mascote/renders/), trocadas sem piscar
   - Balões de fala com efeito de digitação (texto em data/mascote.json)
   - Reage ao passar o mouse e ao clicar; tem paciência limitada
   - Versão 3D interativa, carregada sob demanda só em computadores
     com WebGL e sem "reduzir movimento" (a imagem é a alternativa)
   - "Companheira": espia do canto da tela em momentos pontuais
     (apenas telas grandes — no celular nunca cobre conteúdo)
   - Pode ser silenciada pelo visitante (botão no rodapé)
   ===================================================================== */
import { url, reduzMovimento, ehComputador, pagina } from '../nucleo/config.js';
import { esc, sortear, memoria, quandoOcioso, esperar, criar } from '../nucleo/dom.js';
import { icone } from '../nucleo/icones.js';

const CHAVE_SILENCIO = 'cdp-cabra-silenciada';
const EXPRESSOES_REACAO = ['debochada', 'surpresa', 'piscando', 'feliz', 'curiosa'];
let DADOS = null;
let anunciador = null;
let companheira = null;
const instancias = [];

export const cabraSilenciada = () => memoria.ler(CHAVE_SILENCIO) === '1';
export function silenciarCabra(sim) {
  if (sim) memoria.gravar(CHAVE_SILENCIO, '1');
  else memoria.apagar(CHAVE_SILENCIO);
  if (sim) {
    instancias.forEach((c) => c.calar());
    if (companheira) companheira.esconder();
  }
}

/* avisa o resto do site do que a cabra falou (o urubu escuta e às vezes se mete) */
const avisar = (detalhe) => document.dispatchEvent(new CustomEvent('cabra:falou', { detail: detalhe }));

const falas = (contexto) => (DADOS && DADOS.falas && DADOS.falas[contexto]) || [];
const linha = (contexto) => {
  const f = falas(contexto);
  return Array.isArray(f) ? sortear(f) : f;
};

function srcExpressao(exp, pequena) {
  const im = (DADOS && DADOS.imagens) || { pasta: 'renders/', prefixo: 'cabra-' };
  return url(`assets/mascote/${im.pasta}${im.prefixo}${exp}${pequena ? '-p' : ''}.webp`);
}
const carregadas = new Map();
function precarregar(src) {
  if (!carregadas.has(src)) {
    const im = new Image();
    im.decoding = 'async';
    im.src = src;
    carregadas.set(src, (im.decode ? im.decode() : Promise.resolve()).catch(() => {}));
  }
  return carregadas.get(src);
}

function anunciar(texto) {
  if (!anunciador) {
    anunciador = document.createElement('div');
    anunciador.className = 'visualmente-oculto';
    anunciador.setAttribute('aria-live', 'polite');
    document.body.appendChild(anunciador);
  }
  anunciador.textContent = '';
  setTimeout(() => { anunciador.textContent = `A cabra diz: ${texto}`; }, 60);
}

function pode3D() {
  const cfg = DADOS && DADOS.modelo3D;
  if (!cfg || !cfg.ativo || !cfg.arquivo) return false;
  if (reduzMovimento.matches) return false;
  if (navigator.connection && navigator.connection.saveData) return false;
  if (!window.matchMedia('(min-width: 900px) and (pointer: fine)').matches) return false;
  if ((navigator.deviceMemory || 8) < 4 || (navigator.hardwareConcurrency || 8) < 4) return false;
  try {
    const c = document.createElement('canvas');
    if (!(c.getContext('webgl2') || c.getContext('webgl'))) return false;
  } catch { return false; }
  return true;
}

/* =====================================================================
   Uma cabra na página
   ===================================================================== */
class Cabra {
  constructor(el, contexto) {
    this.el = el;
    this.contexto = contexto;
    this.palco = el.querySelector('.mascote-palco');
    this.img = el.querySelector('.mascote-img');
    this.botao = el.querySelector('.mascote-botao');
    this.exp = 'neutra';
    this.falando = false;
    this.viewer = null;
    this.cliques = 0;
    this.token = 0;
    this.balao = null;
    this.timers = {};
    const largura = (this.palco && this.palco.clientWidth) || el.clientWidth || 200;
    this.pequena = largura * (window.devicePixelRatio || 1) <= 340;
    if (this.img) {
      const src = srcExpressao('neutra', this.pequena);
      if (this.img.currentSrc !== src) {
        this.img.removeAttribute('srcset');
        this.img.removeAttribute('sizes');
        this.img.src = src;
      }
      this.img.addEventListener('error', () => { this.el.hidden = true; }, { once: true });
    }
    if (this.botao) {
      this.botao.addEventListener('click', () => this.aoClicar());
      this.botao.addEventListener('pointerenter', () => this.aoPassar(true));
      this.botao.addEventListener('pointerleave', () => this.aoPassar(false));
      this.botao.addEventListener('focus', () => this.aoPassar(true));
      this.botao.addEventListener('blur', () => this.aoPassar(false));
    }
    quandoOcioso(() => ['piscar', 'falando', 'curiosa'].forEach((e) => precarregar(srcExpressao(e, this.pequena))), 4000);
    this.agendarPiscada();
    instancias.push(this);
  }

  async mostrar(exp) {
    if (!this.img) return;
    const token = ++this.token;
    const src = srcExpressao(exp, this.pequena);
    await precarregar(src);
    if (token !== this.token) return;
    this.img.src = src;
    this.exp = exp;
  }

  expressao(exp, duracao = 0) {
    clearTimeout(this.timers.exp);
    this.expAlvo = exp;
    if (this.viewer) this.viewer.expressao(exp, duracao);
    else this.mostrar(exp);
    if (duracao) this.timers.exp = setTimeout(() => { this.expAlvo = 'neutra'; if (!this.viewer) this.mostrar('neutra'); }, duracao);
  }

  agendarPiscada() {
    clearTimeout(this.timers.piscar);
    this.timers.piscar = setTimeout(async () => {
      if (!this.viewer && !this.falando && this.exp === 'neutra' && !document.hidden && this.el.isConnected) {
        await this.mostrar('piscar');
        setTimeout(() => { if (this.exp === 'piscar') this.mostrar('neutra'); }, 140);
      }
      if (this.el.isConnected) this.agendarPiscada();
    }, 2300 + Math.random() * 4300);
  }

  aoPassar(dentro) {
    if (this.falando) return;
    if (dentro) this.expressao('curiosa');
    else if (this.expAlvo === 'curiosa') this.expressao('neutra');
  }

  aoClicar() {
    this.cliques += 1;
    if (this.palco) {
      this.palco.classList.remove('mascote-pulo');
      void this.palco.offsetWidth;
      if (!reduzMovimento.matches) this.palco.classList.add('mascote-pulo');
    }
    if (this.viewer) this.viewer.sacudir();
    if (this.cliques % 7 === 0 && DADOS && DADOS.falas.insistencia) {
      this.falar(DADOS.falas.insistencia, { exp: 'feliz', duracao: 5200, motivo: 'insistencia' });
      return;
    }
    const doContexto = this.cliques === 1 ? linha(this.contexto) : '';
    const texto = doContexto || linha('clique') || 'Bééé.';
    this.falar(texto, { exp: sortear(EXPRESSOES_REACAO), duracao: 4800, motivo: 'clique' });
  }

  /** Mostra um balão de fala com efeito de digitação */
  async falar(texto, { exp = 'neutra', opcoes = null, duracao = 5200, anunciarFala = true, motivo = '' } = {}) {
    if (!texto) return;
    this.calar(true);
    clearTimeout(this.timers.fechar);
    const balao = criar(`
      <div class="balao${motivo === 'conversa' ? ' balao--conversa' : ''}" role="group" aria-label="Fala da cabra">
        <span class="balao__nome">A cabra diz</span>
        <span class="balao__texto" aria-hidden="true"></span>
        <span class="visualmente-oculto">${esc(texto)}</span>
        ${opcoes ? `<div class="balao__opcoes">${opcoes.map((o, i) => `<button type="button" class="balao__opcao" data-i="${i}">${esc(o.rotulo)}</button>`).join('')}</div>` : ''}
        <button type="button" class="balao__fechar" aria-label="Fechar a fala da cabra">${icone('fechar')}</button>
      </div>`);
    this.balao = balao;
    this.el.appendChild(balao);
    this.ajustarBalao(balao);
    balao.querySelector('.balao__fechar').addEventListener('click', () => this.calar());
    if (opcoes) {
      balao.querySelectorAll('.balao__opcao').forEach((b) => b.addEventListener('click', () => {
        const op = opcoes[+b.dataset.i];
        if (op && op.acao) op.acao(b);
      }));
    }
    balao.addEventListener('pointerenter', () => clearTimeout(this.timers.fechar));
    balao.addEventListener('pointerleave', () => { this.timers.fechar = setTimeout(() => this.calar(), 2600); });
    if (anunciarFala) anunciar(texto);
    avisar({ motivo, texto, contexto: this.contexto });

    // digitação + boca mexendo
    const alvo = balao.querySelector('.balao__texto');
    this.falando = true;
    const ms = reduzMovimento.matches ? 0 : Math.min(2400, texto.length * 24);
    if (this.viewer) { this.viewer.expressao(exp === 'neutra' ? 'neutra' : exp); this.viewer.falar(ms + 300); }
    if (ms === 0) {
      alvo.textContent = texto;
    } else {
      const inicio = performance.now();
      let boca = false;
      let ultimaBoca = 0;
      await new Promise((fim) => {
        const passo = (agora) => {
          if (this.balao !== balao) return fim();
          const n = Math.min(texto.length, Math.ceil(((agora - inicio) / ms) * texto.length));
          alvo.textContent = texto.slice(0, n);
          if (!this.viewer && agora - ultimaBoca > 115) { boca = !boca; ultimaBoca = agora; this.mostrar(boca ? 'falando' : 'neutra'); }
          if (n < texto.length) requestAnimationFrame(passo); else fim();
        };
        requestAnimationFrame(passo);
      });
    }
    if (this.balao !== balao) return;
    this.falando = false;
    this.expressao(exp, exp !== 'neutra' ? Math.max(1800, duracao - 600) : 0);
    this.timers.fechar = setTimeout(() => this.calar(), duracao);
  }

  /** Garante que o balão não saia da tela no celular */
  ajustarBalao(balao) {
    requestAnimationFrame(() => {
      const r = balao.getBoundingClientRect();
      const margem = 8;
      let dx = 0;
      if (r.left < margem) dx = margem - r.left;
      else if (r.right > window.innerWidth - margem) dx = window.innerWidth - margem - r.right;
      if (dx) balao.style.translate = `${Math.round(dx)}px 0`;
    });
  }

  calar(imediato = false) {
    const b = this.balao;
    this.balao = null;
    this.falando = false;
    clearTimeout(this.timers.fechar);
    if (!b) return;
    if (imediato || reduzMovimento.matches) { b.remove(); return; }
    b.classList.add('balao--saindo');
    setTimeout(() => b.remove(), 260);
  }

  async ativar3D() {
    if (this.viewer || !pode3D() || !this.palco) return;
    try {
      const mod = await import(url('assets/js/mascote/visualizador-3d.min.js'));
      this.viewer = await mod.criarVisualizador({ container: this.palco, urlModelo: url(`assets/mascote/${DADOS.modelo3D.arquivo}`) });
      requestAnimationFrame(() => this.el.classList.add('mascote--3d'));
    } catch (e) {
      console.info('[Cabra da Peste] Versão 3D indisponível — usando a imagem.', e && e.message);
    }
  }
}

/* =====================================================================
   Alimentar a cabra (com palma — a comida oficial do sertão)
   ===================================================================== */
const PALMA = '<svg viewBox="0 0 40 52" aria-hidden="true"><ellipse cx="20" cy="27" rx="15" ry="23" fill="#7d8450"/><ellipse cx="16" cy="21" rx="7" ry="11" fill="#9aa067" opacity=".55"/><g fill="#e9dcc3"><circle cx="12" cy="18" r="1.2"/><circle cx="24" cy="14" r="1.2"/><circle cx="27" cy="27" r="1.2"/><circle cx="15" cy="33" r="1.2"/><circle cx="23" cy="40" r="1.2"/><circle cx="20" cy="24" r="1.2"/></g></svg>';

async function alimentar(cabra, botao) {
  cabra.calar(true);
  if (!reduzMovimento.matches && botao && cabra.palco) {
    const de = botao.getBoundingClientRect();
    const para = cabra.palco.getBoundingClientRect();
    const palma = criar(`<div style="position:fixed;z-index:120;width:30px;height:39px;left:${de.left + de.width / 2 - 15}px;top:${de.top - 10}px;pointer-events:none">${PALMA}</div>`);
    document.body.appendChild(palma);
    const dx = para.left + para.width * 0.48 - (de.left + de.width / 2);
    const dy = para.top + para.height * 0.5 - de.top;
    await palma.animate([
      { transform: 'translate(0,0) rotate(0) scale(1)' },
      { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - 90}px) rotate(200deg) scale(1.1)`, offset: 0.5 },
      { transform: `translate(${dx}px, ${dy}px) rotate(380deg) scale(0.3)`, opacity: 0.2 },
    ], { duration: 820, easing: 'cubic-bezier(.3,.6,.3,1)' }).finished.catch(() => {});
    palma.remove();
  }
  cabra.falar(DADOS.falas.respostaAlimentar, { exp: 'feliz', duracao: 6000, motivo: 'comeu' });
}

/* =====================================================================
   Companheira: espia do canto da tela de vez em quando (telas grandes)
   ===================================================================== */
class Companheira {
  constructor() {
    this.el = criar(`
      <div class="companheira mascote" data-mascote="companheira" aria-hidden="true">
        <div class="mascote-palco"><img class="mascote-img" src="${srcExpressao('neutra', true)}" alt="" width="320" height="400"></div>
        <button class="mascote-botao" type="button" aria-label="Conversar com a cabra" tabindex="-1"></button>
        <button class="botao-icone companheira__dispensar" type="button" aria-label="Dispensar a cabra" tabindex="-1">${icone('fechar')}</button>
      </div>`);
    document.body.appendChild(this.el);
    this.cabra = new Cabra(this.el, 'clique');
    this.visivel = false;
    this.aparicoes = 0;
    this.ultima = 0;
    this.el.querySelector('.companheira__dispensar').addEventListener('click', () => this.esconder());
    this.el.addEventListener('pointerenter', () => clearTimeout(this.timer));
    this.el.addEventListener('pointerleave', () => { if (this.visivel) this.timer = setTimeout(() => this.esconder(), 3000); });
  }

  pode() {
    if (document.querySelector('.palco-urubu:not([hidden]), .figura-urubu')) return false; // o urubu está em cena: um de cada vez no canto
    return !cabraSilenciada() && ehComputador() && !this.visivel && this.aparicoes < 2 && Date.now() - this.ultima > 30000 && !(heroVisivel && heroVisivel());
  }

  /** entra em cena, sem falar */
  entrar() {
    this.ultima = Date.now();
    this.visivel = true;
    this.el.removeAttribute('aria-hidden');
    this.el.querySelectorAll('button').forEach((b) => b.removeAttribute('tabindex'));
    this.el.classList.add('visivel');
  }

  aparecer(texto, exp = 'curiosa', motivo = '') {
    if (!texto || !this.pode()) return;
    this.aparicoes += 1;
    this.entrar();
    setTimeout(() => this.cabra.falar(texto, { exp, duracao: 6500, anunciarFala: false, motivo }), 520);
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.esconder(), 7800);
  }

  esconder() {
    clearTimeout(this.timer);
    this.cabra.calar();
    this.el.classList.remove('visivel');
    this.el.setAttribute('aria-hidden', 'true');
    this.el.querySelectorAll('button').forEach((b) => b.setAttribute('tabindex', '-1'));
    this.visivel = false;
  }
}

let heroVisivel = null;

function vigiarSecoes() {
  if (!('IntersectionObserver' in window)) return;
  const vistas = new Set();
  const obs = new IntersectionObserver((ents) => {
    ents.forEach((e) => {
      const ctx = e.target.dataset.cabraFala;
      if (!e.isIntersecting || vistas.has(ctx)) return;
      vistas.add(ctx);
      setTimeout(() => companheira && companheira.aparecer(linha(ctx), 'curiosa', ctx), 900);
    });
  }, { threshold: 0.35 });
  document.querySelectorAll('[data-cabra-fala]').forEach((s) => obs.observe(s));

  // visitante parado há um tempo
  let ocioso = 0;
  const reiniciar = () => { clearTimeout(ocioso); ocioso = setTimeout(() => companheira && companheira.aparecer(linha('ocioso'), 'debochada', 'ocioso'), 45000); };
  ['scroll', 'pointermove', 'keydown', 'touchstart'].forEach((ev) => window.addEventListener(ev, reiniciar, { passive: true }));
  reiniciar();
}

/* =====================================================================
   Para conversar com o urubu (componentes/urubu): quem é a cabra que o
   visitante está vendo, e como falar por ela sem mexer nas falas dela.
   ===================================================================== */
function paraConversa(c) {
  const comp = companheira && companheira.cabra === c ? companheira : null;
  return {
    el: c.el,
    lugar: () => c.palco.getBoundingClientRect(),
    falando: () => !!c.balao,
    presente: () => (comp ? comp.visivel : c.el.isConnected),
    falar: (texto, exp, seg = 4) => c.falar(texto, { exp, duracao: seg * 1000, anunciarFala: false, motivo: 'conversa' }),
    calar: () => c.calar(),
    expressao: (exp, ms = 0) => c.expressao(exp, ms),
    /** a companheira fica no canto da tela por mais `ms` */
    segurar(ms) { if (comp) { clearTimeout(comp.timer); comp.timer = setTimeout(() => comp.esconder(), ms); } },
  };
}

/** A cabra que está na tela agora, ou null (também se foi silenciada) */
export function cabraEmCena() {
  if (cabraSilenciada() || !DADOS || DADOS.ativa === false) return null;
  if (companheira && companheira.visivel) return paraConversa(companheira.cabra);
  const c = instancias.find((x) => {
    if (!x.palco || (companheira && x === companheira.cabra)) return false;
    const r = x.palco.getBoundingClientRect();
    return r.width > 0 && r.top + r.height * 0.5 > 60 && r.top + r.height * 0.5 < window.innerHeight - 20;
  });
  return c ? paraConversa(c) : null;
}

/** Traz a cabra para o canto da tela, para uma conversa (só no computador) */
export async function chamarCabra() {
  if (cabraSilenciada() || !DADOS || DADOS.ativa === false || !ehComputador()) return null;
  if (!companheira) companheira = new Companheira();
  if (!companheira.visivel) { companheira.entrar(); await esperar(620); }
  return paraConversa(companheira.cabra);
}

/* =====================================================================
   Inicialização
   ===================================================================== */
export function iniciarMascote(dados) {
  DADOS = dados;
  const ativa = !!(dados && dados.ativa !== false);
  document.querySelectorAll('[data-mascote]').forEach((el) => {
    const ctx = el.dataset.mascote;
    if (ctx === 'companheira') return;
    const cabra = new Cabra(el, ctx);
    if (ctx === 'hero') iniciarHero(cabra, ativa);
    if (ctx === 'erro404' && ativa && !cabraSilenciada()) setTimeout(() => cabra.falar(linha('erro404'), { exp: 'surpresa', duracao: 9000, motivo: 'erro404' }), 900);
  });
  // a companheira só aparece na página inicial (nas internas já há cabras no conteúdo)
  if (ativa && ehComputador() && pagina === 'inicio') {
    companheira = new Companheira();
    vigiarSecoes();
  }
}

function iniciarHero(cabra, ativa) {
  const hero = cabra.el.closest('section') || cabra.el;
  let visivel = true;
  if ('IntersectionObserver' in window) {
    new IntersectionObserver((ents) => { visivel = ents[0].isIntersecting; }, { threshold: 0.15 }).observe(hero);
  }
  heroVisivel = () => visivel;

  // versão 3D: depois que tudo carregou e o navegador estiver ocioso
  const tentar3D = () => quandoOcioso(() => { if (visivel) cabra.ativar3D(); else setTimeout(tentar3D, 3000); }, 2500);
  if (document.readyState === 'complete') tentar3D();
  else window.addEventListener('load', tentar3D, { once: true });

  // boas-vindas (uma vez por visita; em telas menores a cabra só fala quando tocada, para nunca cobrir texto ou botões)
  if (!ativa || cabraSilenciada() || memoria.ler('cdp-cabra-saudou', true)) return;
  if (!window.matchMedia('(min-width: 1180px)').matches) return; // só onde há espaço livre ao lado do texto
  const F = DADOS.falas;
  const atraso = document.documentElement.classList.contains('com-intro') ? 3300 : 1900;
  esperar(atraso).then(() => {
    if (!visivel || window.scrollY > window.innerHeight * 0.45 || cabraSilenciada()) return;
    memoria.gravar('cdp-cabra-saudou', '1', true);
    cabra.falar(F.boasVindas, {
      exp: 'curiosa',
      duracao: 15000,
      anunciarFala: false,
      opcoes: [
        { rotulo: F.opcaoJogos, acao: () => {
          cabra.falar(F.respostaJogos, { exp: 'piscando', duracao: 2400 });
          setTimeout(() => import('./cabecalho.js').then((m) => m.irParaSecao('jogos')), 1300);
        } },
        { rotulo: F.opcaoAlimentar, acao: (botao) => alimentar(cabra, botao) },
      ],
    });
  });
}

