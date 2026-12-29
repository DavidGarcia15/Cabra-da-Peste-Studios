# O urubu — como ampliar

O urubu é a participação especial do site: aparece de vez em quando, reclama, se mete na conversa da cabra e some. A dona da casa continua sendo ela.

**Quase tudo se muda em um arquivo só: `data/urubu.json`.** Falas, horários, conversas e o que acontece com cada vídeo estão lá, sem programação. Só é preciso mexer em código para inventar um movimento novo ou trazer outro personagem.

| Quero… | Onde | Precisa programar? |
|---|---|---|
| Escrever ou mudar uma fala | `data/urubu.json` → `falas` | não |
| Mudar quando e quanto ele aparece | `data/urubu.json` → `regras` | não |
| Escrever uma conversa com a cabra | `data/urubu.json` → `conversas` | não |
| Ligar um acontecimento a um vídeo novo | `data/urubu.json` → `episodios` | não |
| Mudar quantas penas ele tem | `data/urubu.json` → `plumagens` | não |
| Usar uma cena pronta de outro jeito | `data/urubu.json` → `aparicoes` | não |
| Inventar uma cena | `assets/js/componentes/urubu/cenas.js` | um pouco |
| Criar um gesto ou uma expressão | `ferramentas/mascote/fonte/urubu/` | sim |
| Trazer outro personagem do folclore | `ferramentas/mascote/fonte/` | sim |

Para tirar ele do ar sem apagar nada: `"ativo": false` no começo de `data/urubu.json`.

**Sumário:** [1. Testar sem esperar](#1-testar-sem-esperar) · [2. Falas](#2-falas) · [3. Aparições](#3-aparições) · [4. Conversas](#4-conversas-com-a-cabra) · [5. Episódios](#5-episódios-o-vídeo-chega-ao-site) · [6. Plumagens](#6-plumagens) · [7. Horários](#7-horários) · [8. Cenas](#8-criar-uma-cena) · [9. Gestos e expressões](#9-gestos-e-expressões) · [10. Outro personagem](#10-outro-personagem) · [11. Sons](#11-sons) · [12. Sem 3D](#12-a-versão-em-figuras-sem-3d) · [13. O que fica guardado](#13-o-que-fica-guardado-no-navegador) · [14. Compilar](#14-compilar) · [15. Mapa dos arquivos](#15-mapa-dos-arquivos)

---

## 1. Testar sem esperar

Abra o site num servidor local (veja o `README.md` da raiz, item 3) e acrescente ao endereço:

| Endereço | O que faz |
|---|---|
| `?urubu=tropeca` | mostra essa cena na hora |
| `?urubu=pagamento` | mostra essa conversa com a cabra |
| `?urubu=perseguicao` | a Mula Sem Cabeça |
| `?urubu=empoleirado&plumagem=depenado` | a mesma cena com outra plumagem |
| `?urubu=lista` | escreve no console (F12) o nome de tudo o que existe |
| `?urubu=novo` | esquece tudo: vira um visitante que nunca viu o urubu |
| `?urubu=novo&plumagem=depenado` | esquece tudo, menos que ele está depenado |

As prévias não anotam nada: dá para repetir à vontade sem gastar o episódio nem depenar ninguém. Se a cena precisa de um lugar que não está na tela (um cartão para pousar, por exemplo), role a página: ela começa assim que couber.

Para ver um episódio acontecer de verdade, como um visitante veria, abra a página inicial com `?urubu=novo` e role até o vídeo em destaque.

Em qualquer página, **digitar `urubu`** chama ele, e **Esc** manda embora.

Para ver o personagem de perto, abra `ferramentas/mascote/ensaio.html`: tem botões para todas as expressões, gestos, plumagens e para a Mula, com câmera lenta.

## 2. Falas

Em `data/urubu.json`, `falas` é dividido por assunto. Para incluir uma, acrescente uma linha no grupo certo (atenção à vírgula entre elas):

```json
"galeria": [
  "Olhei tudo e não achei nem uma foto minha.",
  { "texto": "Essa aqui saiu tremida. Foi medo?", "exp": "deboche", "gesto": "apontar" }
]
```

| Campo | Para quê |
|---|---|
| `texto` | o que ele diz. Curto é melhor: até umas 80 letras |
| `exp` | a cara que ele faz (lista no item 9) |
| `gesto` | o movimento que acompanha (lista no item 9) |
| `depois` | só entra se o visitante já está no site há tantos segundos |
| `resto` | só na perseguição: a frase para em `texto` e termina em `resto`, depois do susto |

Grupos com o nome de uma seção (`inicio`, `jogos`, `videos`, `galeria`, `sobre`, `noticias`, `contato`) só saem quando ela está na tela. `normais` serve para qualquer lugar; `depenado` e `extremo`, para quando ele está sem penas.

Ele guarda as últimas 40 falas de cada visitante e não repete nenhuma enquanto houver outra que sirva.

## 3. Aparições

Cada linha de `aparicoes` é um jeito de ele surgir:

```json
{ "id": "reclama_da_galeria", "cena": "empoleirado", "lugar": ["poleiro", "chao"], "falas": ["galeria"], "secoes": ["galeria"], "peso": 4, "vezes": 1 }
```

| Campo | Para quê |
|---|---|
| `id` | nome único |
| `cena` | o que ele faz (`?urubu=lista` mostra os nomes) |
| `lugar` | onde: `chao`, `inteiro` (de ponta a ponta), `beirada`, `poleiro` (em cima de um cartão), `espia` (atrás de um cartão), `teto` (pendurado no menu), `ceu`. Vale o primeiro que couber |
| `falas` | grupos de falas. `@lugar` = a seção que está na tela; `@estado` = conforme a plumagem. Sem este campo, ele não diz nada |
| `peso` | quanto maior, mais comum (o normal é 1 a 3) |
| `calado` | chance de ficar quieto: `0.3` = três vezes em dez |
| `paginas` | só nestas: `inicio`, `jogo`, `noticias`, `erro404` |
| `secoes` | só nestas seções |
| `plumagem` | só com estas plumagens |
| `depois` / `parado` | só depois de tantos segundos no site / sem mexer em nada |
| `vezes` | no máximo tantas vezes por visita |
| `cabra` / `computador` | `true`: só com a cabra na tela / só em computador |
| `ligada` | `false` desliga sem apagar |

Antes de aparecer, ele lê a tela e escolhe o ponto que tapa menos texto e nenhum botão. Se nada servir, espera. Não aparece enquanto o visitante digita, rola a página, seleciona texto ou assiste a um vídeo.

## 4. Conversas com a cabra

```json
{
  "id": "racao",
  "quando": ["comeu"], "chance": 0.5, "chega": "correndo",
  "passos": [
    { "quem": "urubu", "texto": "E pra mim, não tem?", "exp": "indignacao", "para": "cabra" },
    { "quem": "cabra", "texto": "Tem conta pra pagar. Serve?", "exp": "debochada", "reacao": "surpresa" },
    { "quem": "urubu", "texto": "Perdi foi a fome.", "exp": "cansaco" }
  ]
}
```

Uma conversa começa de dois jeitos (pode ter os dois):

- **`quando`** — a cabra disse alguma coisa. É o motivo da fala dela: `ocioso` (falou sozinha), `clique`, `insistencia` (clicaram demais), `comeu` (deram palma a ela), `erro404` ou o nome de uma seção. Pode ser um só ou uma lista. Com `disse`, só vale se a fala dela tiver aquele trecho. `chance` vai de 0 a 1.
- **`aparece`** — entra no sorteio das aparições, e a cabra é chamada para a cena. Aceita `secoes`, `paginas`, `plumagem`, `peso` e `vezes`. Só em computador, onde a cabra acompanha a página.

`chega`: `andando`, `correndo` ou `subindo` (surge de trás da beirada). `espera: true` deixa a cabra terminar antes de ele entrar.

Em cada passo: `quem`, `texto`, `exp` e, se quiser, `gesto`, `pausa` (segundos), `para: "cabra"` (ele fala olhando para ela) e `reacao` (a cara do urubu enquanto ela fala). `interrompida: true` no primeiro passo faz a cabra ser cortada no meio.

As expressões da cabra são as de `data/mascote.json`: `neutra`, `falando`, `curiosa`, `debochada`, `surpresa`, `feliz`, `piscando`.

Se o visitante clicar na cabra durante a conversa, ela tem a palavra: o urubu se cala, e se houver resposta para o que ela disse, continua dali.

## 5. Episódios: o vídeo chega ao site

Um episódio liga um acontecimento a um vídeo de `data/videos.json`. Quando saiu o vídeo de retorno, o urubu fugiu da Mula Sem Cabeça; por isso, quem chega nesse vídeo no site vê a perseguição e, dali em diante, um urubu depenado.

**Vídeo novo sem história?** Não precisa fazer nada. Ele comenta a novidade uma vez (`video_novo`) e pronto.

**Vídeo novo com história:** acrescente uma linha em `episodios`. Exemplo, em que as penas voltam:

```json
{
  "video": "id-do-video-em-videos-json",
  "vale_para": ["depenado", "extremo"],
  "cena": "caminha_reclama",
  "falas": ["penas_novas"],
  "veste": "inteiro",
  "plumagem": "inteiro",
  "cabra": "Demorou, mas cresceu."
}
```

| Campo | Para quê |
|---|---|
| `video` | o `id` do vídeo em `data/videos.json` |
| `cena` | o que acontece |
| `falas` | grupos de falas para a cena (crie um novo, se quiser) |
| `plumagem` | como ele fica **depois**, dali em diante: `inteiro`, `depenado`, `extremo` ou outra que você criar |
| `veste` | opcional: com que plumagem ele já entra na cena. Sem isto, chega como estava |
| `vale_para` | opcional: só para quem conhece o urubu com uma destas plumagens. Os outros veem apenas o comentário de `video_novo` (quem nunca o viu depenado não entenderia "cresceu tudo de novo") |
| `cabra` | opcional: o que a cabra comenta quando a cena acaba, se ela estiver na tela |
| `volta` | opcional: `{ "cena": "volta_depenado", "falas": ["…"], "espera": [6, 12] }` — ele retorna alguns segundos depois para reclamar |

Como funciona:

- Vale o vídeo que está **em destaque** na seção de vídeos da página inicial: o que tem `"destaque": true` em `data/videos.json`. Passar o destaque para o vídeo novo já troca o episódio.
- Vídeo do próprio site ou incorporado (YouTube, Vimeo): dispara quando o visitante aperta o play, sem cobrir o player. Link externo (TikTok): dispara quando o visitante chega ao vídeo. O site **nunca** dá o play sozinho.
- Acontece **uma vez para cada visitante**. Quem fechar a página no meio encontra o resultado na próxima visita; quem apertar Esc antes do bote pode ver em outro dia.
- Os episódios antigos podem ficar na lista: não atrapalham e servem de histórico.

## 6. Plumagens

```json
"depenado": { "nivel": 0.43, "tortas": 3, "curativo": true, "falas": ["depenado", "depois_da_perseguicao"] }
```

`nivel` é quanto das penas sobrou (1 = todas; 0.1 = quase careca), `tortas` é quantas ficam fora do lugar e `curativo` põe o esparadrapo na cabeça. `falas` são os grupos que ele usa enquanto está assim; sem este campo, vale o grupo com o mesmo nome da plumagem.

Pode criar outras (`"crescendo": { "nivel": 0.7, "tortas": 1 }`) e usar o nome nos episódios. O corpo falha em manchas, e um fiapo do topete, uma pena da cauda e umas poucas das asas são sempre as últimas a cair: ele nunca deixa de parecer ele.

Na versão sem 3D só existem figuras para `inteiro`, `depenado` e `extremo`; outra plumagem usa a do `inteiro` até alguém gerar as imagens (item 12).

## 7. Horários

Tudo em segundos, contados só com a página à vista. `[menor, maior]` = sorteado entre os dois.

| Regra | Hoje | O que é |
|---|---|---|
| `primeira` | 24 a 45 | primeira aparição da visita |
| `intervalo` | 75 a 170 | de uma aparição para a outra |
| `ao_trocar_de_pagina` | 14 | mínimo depois de abrir outra página |
| `por_pagina` / `por_visita` | 4 / 10 | passou disso, vale `visita_longa` |
| `visita_longa` | 420 a 600 | intervalo para quem já viu bastante |
| `ausente` | 240 | sem ninguém mexer na página, ele não vem |
| `descanso` | 45 | mínimo entre ele sair e se meter numa fala espontânea da cabra |

O visitante também manda: fechar o balão duas vezes dá folga até a próxima visita, e o botão com o rosto dele, no rodapé, dá folga até segunda ordem.

## 8. Criar uma cena

As cenas ficam em `assets/js/componentes/urubu/cenas.js`. Uma cena é uma lista de ordens, na sequência, como quem dirige um ator:

```js
/** para no meio do caminho, desconfia do chão e sai de fininho */
desconfia_do_chao: { figura: ['desconfianca'], async f(c) {
  const { u } = c;
  await entra.andando(c);                          // vem do lado sorteado até o posto
  u.expressao('desconfianca'); await u.gesto('olhar_embaixo');
  await repara(c);                                 // só então percebe o visitante
  if (c.fala) { await c.falar(c.fala); c.calar(); }
  await sai.andando(c);
} },
```

Depois, cite a cena em `aparicoes` e teste com `?urubu=desconfia_do_chao`. Não é preciso compilar nada.

- **Medidas:** tudo em unidades; ele em pé mede 2,4. `c.X(3)` é "três unidades para dentro da tela, a contar do lado por onde ele entrou". Escreva a cena uma vez e ela serve para os dois lados.
- **Espaço:** em `chao` o palco é só uma faixa em volta dele. Cena em que alguém atravessa a tela pede `"lugar": ["inteiro"]`.
- **O que há em `c`:** está no começo de `roteiro.js`. **Chegadas e saídas prontas:** `entra` e `sai`, no começo de `cenas.js`.
- **Ordens do urubu (`c.u`):** `andarAte`, `correrAte`, `voarAte`, `fugir`, `mudarAltura`, `virar`, `olhar`, `expressao`, `gesto`, `resmungar`, `esperar`, `por`, `parar`. Com `await`, a cena espera acabar; sem `await`, segue adiante e as coisas acontecem juntas.
- **Efeitos (`c.palco`):** `soltarPenas`, `depenar`, `penaPerdida`, `fumaca`, `poeira.baforada`, `tremer`.
- **Não precisa tratar interrupção.** Se o visitante mandar embora, abrir um vídeo ou mudar de página, a cena para sozinha e tudo é recolhido.
- **Cena de episódio com ponto sem volta:** chame `c.marcar('aconteceu')` no instante em que a coisa acontece (na perseguição, o bote). A partir dali ele fica daquele jeito mesmo que a página seja fechada. Sem essa marca, vale chegar ao fim da cena.
- **`figura`** são as poses para quem não vê em 3D. Sem elas, a cena só existe em 3D.

Dicas de atuação que valeram para as cenas atuais: os olhos chegam antes da cabeça, e a cabeça antes do corpo; todo susto precisa de um instante parado antes; e a piada costuma estar na pausa, não no movimento.

## 9. Gestos e expressões

Todos podem ser usados nas falas, nas conversas e nas cenas. Veja cada um em `ferramentas/mascote/ensaio.html`.

**Expressões:** `neutra`, `irritacao`, `medo`, `desconfianca`, `surpresa`, `cansaco`, `deboche`, `desespero`, `alivio`, `arrependimento`, `indignacao`.

**Gestos:** `negar`, `concordar`, `olhar_lado`, `encarar`, `conferir`, `engolir`, `bocejar`, `suspirar`, `dar_de_ombros`, `bater_asas`, `sacudir`, `tremer`, `encolher`, `pular`, `pulo`, `susto`, `debrucar`, `relogio`, `tossir`, `mancar`, `catar`, `olhar_embaixo`, `mostrar`, `apontar`, `reclamar`, `vergonha`, `cintura`, `arrumar`, `espirrar`, `tropecar`, `perder_pena`.

Para criar outro, copie um parecido em `fonte/urubu/gestos.js` (ou `expressoes.js`), mude o nome e os números, e compile (item 14). O começo de cada arquivo explica os campos. Um gesto não toca no resto do corpo: ele se soma ao que o urubu já está fazendo, então dá para tossir andando.

## 10. Outro personagem

A Mula Sem Cabeça não é um caso especial: ela é uma *convidada*. Qualquer outro entra do mesmo jeito. Usando `nome` como exemplo:

1. **Modelo.** `fonte/nome/modelo.js`, com uma função que monta o personagem (as formas suaves estão em `fonte/formas.js`). Registre em `fonte/exportar.js` (`MODELOS`) e em `construir.mjs` (`PERSONAGENS`) e rode `npm run modelos -- nome`: sai `assets/mascote/nome.glb`. Se o modelo vier de outro programa, basta colocar o `.glb` nessa pasta, com licença que permita o uso.
2. **Movimento.** `fonte/nome/animador.js`: um objeto com `x`, `vx`, `chao`, `pose` (`x`, `y`), `passo(dt)`, `pararGestos()`, `frear()` e as ordens que ele souber obedecer. `fonte/comum/ritmo.js` tem molas e curvas prontas.
3. **Participação.** `fonte/nome/participacao.js`: o que ele traz para a cena (luz, fumaça, sombra). Os campos estão explicados em `fonte/palco/convidados.js`, e `fonte/mula/participacao.js` é um exemplo completo.
4. **Lista.** Uma linha em `CONVIDADOS`, em `fonte/palco/convidados.js`. Compile com `npm run pacotes`.
5. **Cena.** Em `cenas.js`: `minha_cena: { convidados: ['nome'], async f(c) { const n = await c.convidado('nome'); n.por({ x: c.X(-2) }); c.palco.mostrar('nome'); … } }`.
6. **Som** (opcional): os avisos do animador chegam como `nome_aviso`; dê um som a cada um em `sons.js`.
7. **Figura** (opcional): `assets/mascote/renders/nome.webp`, para a versão sem 3D, e `quieta(q)` na cena.

O arquivo do modelo só é baixado quando uma cena dele está para começar. Mire em até uns 300 KB e 40 mil triângulos.

## 11. Sons

São feitos na hora, por síntese, em `assets/js/componentes/urubu/sons.js`; nenhum arquivo de áudio é baixado. **Começam desligados** e só tocam se o visitante ligar no balão ou no rodapé.

Cada som responde a um aviso da animação (`passo`, `asa`, `pousou`, `susto`, `mula_casco`…), por isso sai no mesmo quadro do movimento. Para incluir um, acrescente uma função em `SONS` com o nome do aviso. Nada na história depende do som: o que se ouve também se vê (um "blém-blém" fora da tela aparece escrito na beirada).

## 12. A versão em figuras (sem 3D)

Quem pede menos movimento no sistema, economiza dados, tem um aparelho fraco ou sem WebGL recebe as mesmas falas e histórias com imagens paradas que aparecem e somem devagar. Nesse caso, nada de 3D é baixado.

O site também se ajusta sozinho: se os quadros começarem a atrasar, baixa a resolução do personagem; se nem assim melhorar, passa às figuras até o fim da visita.

Para refazer as imagens (mudou o modelo, a pose ou criou uma plumagem): ajuste `fonte/figuras.js`, abra `ferramentas/mascote/ensaio.html`, clique em **Baixar as figuras** e coloque os arquivos em `assets/mascote/renders/`.

## 13. O que fica guardado no navegador

Só no aparelho do visitante; nada é enviado a lugar nenhum.

- **`cdp-urubu`** (fica): plumagem, episódios já vistos (pelo id do vídeo), últimas falas e cenas, se está de folga e se o som está ligado. As listas têm limite e não crescem sem parar.
- **`cdp-urubu-visita`** (some ao fechar a aba): quantas vezes já apareceu e quanto falta para a próxima.

Registro estragado ou navegador sem armazenamento não causam erro: ele só esquece. Para apagar tudo: `?urubu=novo`.

## 14. Compilar

Só é necessário para mudanças em `ferramentas/mascote/fonte/`. Precisa do [Node.js](https://nodejs.org) 20 ou mais novo.

```bash
cd ferramentas/mascote
npm install
npm run pacotes
```

| Comando | Gera | Quando |
|---|---|---|
| `npm run pacotes` | `assets/js/mascote/*.min.js` | mudou animação, gesto, expressão, partícula ou palco |
| `npm run modelos` | `assets/mascote/urubu.glb` e `mula.glb` | mudou a forma ou a cor de um personagem |
| `npm run modelos -- urubu` | só um deles | idem |

O `comum-….min.js` leva o three.js e é dividido com a cabra: é baixado uma vez só. O número no nome muda quando o conteúdo muda; publique a pasta `assets/js/mascote/` inteira.

## 15. Mapa dos arquivos

```
data/urubu.json                     falas, horários, aparições, conversas, episódios
assets/js/componentes/urubu/        o que roda no site, sem compilar
├── diretor.js                      quando ele aparece; escuta a cabra e os vídeos
├── regras.js                       quais aparições cabem agora e o sorteio
├── falas.js                        escolha da fala, sem repetir
├── lugares.js                      lê a tela e acha onde ele não atrapalha
├── cenas.js                        o roteiro de cada cena
├── roteiro.js                      o que uma cena pode usar (`c`)
├── teatro.js                       o palco 3D dentro da página; carrega e libera a memória
├── figuras.js                      a versão sem 3D
├── balao.js  sons.js  controles.js  estado.js
assets/js/mascote/                  pacotes 3D compilados (não edite)
assets/mascote/                     urubu.glb, mula.glb e renders/
ferramentas/mascote/
├── ensaio.html                     ver tudo de perto e baixar as figuras
├── construir.mjs                   gera os modelos e os pacotes
└── fonte/
    ├── urubu/                      modelo, penas, expressões, gestos, passo e voo
    ├── mula/                       modelo, ossos, galope, fogo, participação
    ├── palco/                      câmera, luz, partículas, convidados
    ├── comum/ritmo.js              molas e curvas de movimento
    └── formas.js                   formas suaves usadas para modelar
```

Os sinais que ligam o urubu ao resto do site são dois eventos do documento: `cabra:falou` (de `mascote.js`) e `video:tocou` (de `player.js`). Uma novidade que precise saber dessas coisas pode escutar os mesmos.
