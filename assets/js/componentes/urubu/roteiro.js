/* =====================================================================
   O URUBU — Roteiro: o que uma cena recebe para trabalhar
   ---------------------------------------------------------------------
   Cada cena (./cenas.js) é uma função que recebe `c`:

     c.u          o urubu: andarAte, voarAte, expressao, gesto, olhar…
     c.palco      partículas, penas, tremor (ferramentas/mascote/fonte)
     c.W, c.H     tamanho do palco em unidades
     c.lado       +1 ele entra pela esquerda, -1 pela direita
     c.posto      a que distância da entrada fica o lugar dele parar
     c.X(d)       posição a `d` unidades da entrada (já resolve o lado)
     c.fala       a fala sorteada para esta aparição (pode ser nula)
     c.outra(g)   sorteia mais uma fala do grupo g
     c.falar(f)   balão + boca + expressão e gesto da fala; espera a leitura
     c.calar()    fecha o balão
     c.esperar(s) espera no relógio da cena
     c.junto(f)   faz outra coisa ao mesmo tempo
     c.convidado('mula')  outro personagem, já carregado (e o nome dele
                  em `convidados`, na cena, para baixar antes da hora)
     c.cabra      a cabra que está na tela (ou null)
     c.barulho(t) um barulho fora da tela, escrito miudinho na beirada
     c.balancar() dá um tranco no cartão em que ele está pisando
     c.marcar(x)  avisa a história: 'depenado', por exemplo
     c.plumagem   nome da plumagem de agora; c.curto: palco estreito;
                  c.celular: tela pequena

   Tudo o que passa por `c` para sozinho se o visitante dispensar o
   urubu, abrir um vídeo ou mudar de página: a cena não precisa conferir.
   ===================================================================== */
export class Interrompida extends Error { constructor() { super('cena interrompida'); } }

const DE_VERDADE = Symbol('original');
class Corte {
  constructor() { this.cortado = false; this.esperando = new Set(); }
  conferir() { if (this.cortado) throw new Interrompida(); }
  /** a promessa, ou o corte, o que vier primeiro */
  corrida(p) { const r = new Promise((ok, nao) => { const sai = () => nao(new Interrompida()); this.esperando.add(sai); p.then((v) => { this.esperando.delete(sai); if (this.cortado) sai(); else ok(v); }, nao); }); r.catch(() => {}); return r; }                                                // o catch vazio: ordens que ninguém esperou não viram erro no console
  cortar() { this.cortado = true; for (const f of [...this.esperando]) f(); this.esperando.clear(); }
}
/** O mesmo objeto, mas cada ordem dada depois do corte é recusada */
function vigiar(alvo, corte) {
  const prontas = new Map();
  const vigia = new Proxy(alvo, {
    get(o, nome) {
      if (nome === DE_VERDADE) return o;
      const v = o[nome]; if (typeof v !== 'function') return v;
      if (!prontas.has(nome)) prontas.set(nome, (...a) => {
        corte.conferir(); const r = o[nome](...a.map((x) => (x && x[DE_VERDADE]) || x));
        return r === o ? vigia : r instanceof Promise ? corte.corrida(r) : r;
      });
      return prontas.get(nome);
    },
    set(o, nome, v) { corte.conferir(); o[nome] = v; return true; },
  });
  return vigia;
}

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const MOSTRA = new Set(['mostrar', 'apontar']);
/** Quanto tempo um texto pede para ser lido com calma depois de escrito */
export const tempoDeLeitura = (texto) => clamp(0.9 + texto.length * 0.032, 1.4, 3.7);

export function criarRoteiro({ teatro, lugar, plumagem, depois, fala, sortear, cabra = null, aoMarcar = () => {}, anuncia = false }) {
  const corte = new Corte(), { palco, balao } = teatro, u = vigiar(palco.urubu, corte), P = vigiar(palco, corte), W = palco.W;
  const c = {
    u, palco: P, W, H: palco.H, lado: lugar.lado, posto: lugar.posto, lugar, curto: W < 11, celular: lugar.escala < 50, plumagem, depois, fala, cabra,
    X: (d) => (lugar.lado > 0 ? d : W - d),
    outra: (grupos) => sortear(grupos),
    esperar: (seg) => u.esperar(seg),
    junto(f) { Promise.resolve().then(f).catch((e) => { if (!(e instanceof Interrompida)) console.error('[urubu]', e); }); },
    async convidado(nome) { corte.conferir(); await corte.corrida(teatro.carregar({ convidados: [nome] })); return vigiar(palco[nome], corte); },
    async falar(f, { ritmo = 0.034, ler, gesto = true } = {}) {
      const dita = typeof f === 'string' ? { texto: f } : f; if (!dita) return false; corte.conferir();
      if (dita.exp) u.expressao(dita.exp); if (gesto && dita.gesto) u.gesto(dita.gesto, dita.lado || MOSTRA.has(dita.gesto) ? { lado: dita.lado || lugar.lado } : {});     // mostra para o lado da página, não para fora
      balao.abrir(dita.texto, { anuncia }); teatro.guiarBalao();
      const inteira = await u.dizer(dita.texto, { ritmo, aoLetra: (t) => balao.mostrar(t.length) });
      for (let falta = inteira ? ler ?? tempoDeLeitura(dita.texto) : 0; falta > 0 && balao.aberto; falta -= 0.15) await c.esperar(Math.min(0.15, falta));   // se mandaram ele calar, não há o que ler
      for (let k = 0; k < 40 && balao.sobre; k++) await c.esperar(0.25);                               // o ponteiro está no balão: ainda estão lendo
      return inteira;
    },
    calar() { u.calar(); balao.fechar(); },
    /** deixa a cabra terminar: espera dar tempo de ler o que ela falou (um texto, ou segundos), ou ela se calar */
    async vez(ate = '') { const max = typeof ate === 'number' ? ate : Math.min(2.4, ate.length * 0.024) + tempoDeLeitura(ate) - 0.8; for (let t = 0; t < max && cabra && cabra.falando(); t += 0.2) await c.esperar(0.2); },
    /** a cabra diz uma fala e a cena espera a leitura */
    async cabraDiz(texto, exp = 'debochada', { ler } = {}) {
      if (!cabra) return; corte.conferir(); const fica = ler ?? tempoDeLeitura(texto); cabra.falar(texto, exp, texto.length * 0.024 + fica + 0.6);
      await c.esperar(Math.min(2.4, texto.length * 0.024) + fica); cabra.calar();
    },
    /** onde está a cabeça da cabra, para ele olhar para ela */
    pontoDaCabra() { const r = cabra && cabra.lugar(); return r ? teatro.noMundo((r.left + r.right) / 2, r.top + r.height * 0.42) : { x: W * 0.5, y: 1.7, z: 1 }; },
    /** Quem está sem som também percebe o barulho: ele aparece escrito na beirada da tela */
    async barulho(texto, { lado = lugar.lado, som = 'guizos', dura = 1.1 } = {}) {
      corte.conferir(); teatro.aoEvento(som, { forca: 1, longe: true }, palco.urubu); teatro.rabisco(texto, lado); await c.esperar(dura);
    },
    balancar(forca = 1) { corte.conferir(); teatro.balancar(forca); },
    marcar: (x) => { corte.conferir(); aoMarcar(x); },
    [Symbol.for('corte')]: corte,
  };
  // a cena pode deixar uma fala correndo e esperar por ela depois; se cortarem no meio, o corte não vira erro solto
  for (const k of ['falar', 'cabraDiz', 'barulho', 'vez', 'convidado']) { const f = c[k]; c[k] = (...a) => { const r = f(...a); r.catch(() => {}); return r; }; }
  return { c, cortar: () => corte.cortar() };
}
