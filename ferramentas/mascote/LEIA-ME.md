# A cabra mascote — como trocar, ajustar ou regenerar

> O **urubu** e a **Mula Sem Cabeça** têm guia próprio: [URUBU.md](URUBU.md).

A cabra do Cabra da Peste Studios foi modelada em 3D por código (formas matemáticas suaves), inspirada na **cabra Moxotó**, raça nativa do sertão: pelagem creme e a "máscara" de listras escuras no rosto. Ela usa chapéu de couro com a aba da frente virada em meia-lua e estrela, e lenço de bolinhas.

O site usa a cabra de duas formas:

| Onde | Arquivos | Quando aparece |
|---|---|---|
| Imagens (todas as telas) | `assets/mascote/renders/cabra-<expressão>.webp` (640×800) e `cabra-<expressão>-p.webp` (320×400) | sempre |
| 3D interativo | `assets/mascote/cabra.glb` + `assets/js/mascote/visualizador-3d.min.js` | só no topo da página inicial, em computadores com WebGL e sem "reduzir movimento"; carregado depois que a página termina de abrir |

Expressões: `neutra`, `piscar`, `falando`, `curiosa`, `debochada`, `surpresa`, `feliz`, `piscando`.

---

## 1. Trocar a mascote por outra arte (o caminho mais simples)

1. Prepare 8 imagens com **fundo transparente**, proporção **4:5**, com a personagem "apoiada" na borda de baixo (ela espia por cima de pedras e bordas).
2. Exporte cada uma em dois tamanhos: 640×800 (`cabra-neutra.webp`) e 320×400 (`cabra-neutra-p.webp`). WebP com transparência é o ideal; qualidade ~85.
3. Substitua os arquivos em `assets/mascote/renders/` **mantendo os nomes**.
4. Se a nova arte não for 3D, desligue o modelo em `data/mascote.json`: `"modelo3D": { "ativo": false, ... }`.

> Quer outro prefixo ou pasta? Ajuste `"imagens"` em `data/mascote.json`.

## 2. Trocar o modelo 3D

Coloque o novo arquivo em `assets/mascote/` e indique o nome em `data/mascote.json` → `"modelo3D": { "arquivo": "novo.glb" }`.

O visualizador anima, **se existirem**, os nós com estes nomes (os que faltarem são ignorados, nada quebra):

- `cabeca` (segue o mouse), `corpo` (respiração), `barba`
- `globo_esq` / `globo_dir` (olhar), `palpebra_esq` / `palpebra_dir` e `palpebra_inf_esq` / `palpebra_inf_dir` (piscar — giram no eixo X)
- `inclinacao_esq` / `inclinacao_dir`, `orelha_esq` / `orelha_dir`, `brilho_esq` / `brilho_dir`
- bocas alternativas `boca_sorriso`, `boca_aberta`, `boca_o`, `boca_deboche`, `boca_gargalhada`, `boca_neutra` (só uma fica visível por vez)

Se o GLB tiver uma animação chamada `idle` ou `parado`, ela é tocada em loop.
A câmera e as luzes ficam em `fonte/expressoes.js` (`ENQUADRAMENTO`) e `fonte/cena-estudio.js`.

## 3. Ajustar a cabra atual e gerar tudo de novo

1. Edite `fonte/modelo-cabra.js` (cores na constante `COR`, formas nas funções `sdfCabeca`, `criarChapeu` etc.) e/ou as expressões em `fonte/expressoes.js`.
2. Rode um servidor local **na pasta do projeto** (`python -m http.server`) e abra `http://localhost:8000/ferramentas/mascote/estudio.html` (precisa de internet para baixar o three.js da CDN).
3. Clique em **Baixar as 16 imagens** e mova-as para `assets/mascote/renders/`.
4. Clique em **Baixar modelo 3D** para obter `cabra-bruta.glb`. Para comprimir (recomendado):

```bash
cd ferramentas/mascote
npm install
npx gltfpack -i cabra-bruta.glb -o ../../assets/mascote/cabra.glb -kn -c
```

(`-kn` mantém os nomes dos nós que o site anima; `-c` comprime — o visualizador já sabe descomprimir.)

## 4. Recompilar o visualizador (só se mudar o código dele)

O site usa a versão empacotada `assets/js/mascote/visualizador-3d.min.js`. O three.js fica à parte, em `comum-….min.js`, dividido com o urubu: é baixado uma vez só. Depois de editar `fonte/visualizador-3d.js`, `fonte/cena-estudio.js` ou `fonte/expressoes.js`:

```bash
cd ferramentas/mascote
npm install
npm run visualizador
```

O comando refaz também o pacote do urubu. O número no nome do `comum-….min.js` muda quando o conteúdo muda: publique a pasta `assets/js/mascote/` inteira.

## Créditos técnicos

- three.js (licença MIT) — https://threejs.org
- meshoptimizer/gltfpack (licença MIT) — compressão do modelo
- Modelagem, expressões e iluminação: originais, feitas para o Cabra da Peste Studios.
