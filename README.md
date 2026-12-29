# Cabra da Peste Studios — site oficial

> Jogos feitos no Nordeste. Ideias sem porteira.

Site estático (HTML, CSS e JavaScript puros), pronto para o **GitHub Pages**. Não tem servidor, banco de dados nem etapa de "build": todo o conteúdo editável fica em arquivos `.json` e `.md`. Salvou e publicou, o site está atualizado.

---

## Sumário

1. [O que tem no site](#1-o-que-tem-no-site)
2. [Estrutura de pastas](#2-estrutura-de-pastas)
3. [Como executar localmente](#3-como-executar-localmente)
4. [Como publicar no GitHub Pages](#4-como-publicar-no-github-pages)
5. [Como adicionar vídeos](#5-como-adicionar-vídeos)
6. [Como adicionar imagens](#6-como-adicionar-imagens)
7. [Como cadastrar novos jogos](#7-como-cadastrar-novos-jogos)
8. [Como editar as notícias (diário)](#8-como-editar-as-notícias-diário)
9. [Como alterar redes sociais e e-mail](#9-como-alterar-redes-sociais-e-e-mail)
10. [Como substituir a mascote](#10-como-substituir-a-mascote)
11. [Espaços reservados e o verificador](#11-espaços-reservados-e-o-verificador)
12. [Outros ajustes (textos, cores, falas da cabra)](#12-outros-ajustes)
13. [Arquivos que você precisa fornecer](#13-arquivos-que-você-precisa-fornecer)
14. [Solução de problemas](#14-solução-de-problemas)
15. [Ideias para depois](#15-ideias-para-depois)
16. [Créditos e licenças](#16-créditos-e-licenças)

---

## 1. O que tem no site

| Página | Endereço | Conteúdo |
|---|---|---|
| Início | `index.html` | Hero cinematográfico com a cabra, Jogos (destaque de Terra de Brasa), Vídeos, Galeria, Sobre, Notícias e Contato |
| Página do jogo | `jogos/terra-de-brasa/` | Página completa de Terra de Brasa (arte, descrição, pilares, ficha técnica, trailer e vídeos, galeria, notícias) |
| Qualquer jogo | `jogos/?id=id-do-jogo` | Mesma página, para qualquer jogo cadastrado (não precisa criar arquivo) |
| Diário | `noticias/` e `noticias/?id=...` | Lista com filtros e cada publicação |
| Erro | `404.html` | "Essa vereda não dá em lugar nenhum." |
| Verificador | `ferramentas/verificar.html` | Confere os dados e os arquivos (uso interno) |

Recursos: menu adaptável (com menu próprio no celular), vídeos locais ou externos (YouTube, Vimeo, TikTok, Google Drive, link direto) tocando no próprio site, galeria com ampliação e navegação por teclado e gesto, mascote com falas e expressões (3D interativa em computadores), o urubu, que aparece de vez em quando para reclamar e guarda na memória o que aconteceu com ele nos vídeos, animações suaves que respeitam a opção "reduzir movimento" do sistema, navegação por teclado com foco visível, textos alternativos, compartilhamento (Open Graph), favicon e ícones de aplicativo.

## 2. Estrutura de pastas

```
├── index.html                  página inicial (textos fixos: hero, sobre, títulos das seções)
├── 404.html                    página de erro
├── jogos/
│   ├── index.html              página genérica de jogo (jogos/?id=...)
│   └── terra-de-brasa/         página com endereço próprio de Terra de Brasa
├── noticias/index.html         diário (lista e publicação)
├── data/                       ← CONTEÚDO EDITÁVEL
│   ├── site.json               nome, redes sociais, e-mail, menu, frases da faixa, espaços reservados
│   ├── jogos.json              jogos
│   ├── videos.json             vídeos e categorias
│   ├── galeria.json            imagens da galeria
│   ├── noticias.json           publicações do diário e categorias
│   ├── mascote.json            falas e configuração da cabra
│   └── urubu.json              falas, horários, conversas e acontecimentos do urubu
├── conteudo/
│   ├── noticias/               textos das publicações (.md)
│   └── jogos/                  textos longos dos jogos (.md, opcional)
├── assets/
│   ├── videos/                 ← seus vídeos (.mp4)
│   │   └── thumbnails/         ← miniaturas dos vídeos
│   ├── images/
│   │   ├── jogos/terra-de-brasa/   ← capa (key art) e logo do jogo
│   │   ├── galeria/terra-de-brasa/ ← capturas de tela
│   │   ├── noticias/               ← imagens das publicações
│   │   ├── marca/                  emblema e imagens de compartilhamento
│   │   ├── paisagem/               ilustração do topo (sertão em camadas)
│   │   └── texturas/               grão, papel, couro e a arte provisória "chão em brasa"
│   ├── mascote/                imagens (renders/) e modelos 3D da cabra, do urubu e da Mula Sem Cabeça
│   ├── css/                    base.css, componentes.css, paginas.css
│   ├── js/                     código do site (main.js, nucleo/, componentes/, paginas/)
│   ├── fonts/                  fontes (licença OFL)
│   └── icons/                  favicon e ícones
├── ferramentas/                verificador, definir_url.py, fontes das mascotes e da paisagem
├── site.webmanifest, robots.txt, .nojekyll
└── README.md
```

## 3. Como executar localmente

Os navegadores bloqueiam a leitura dos arquivos de dados quando o `index.html` é aberto com dois cliques. Use um servidor local — escolha **uma** opção:

- **Python** (já vem no Linux/macOS; no Windows instale pelo site python.org ou pela Microsoft Store). Na pasta do projeto:
  ```bash
  python -m http.server 8000
  ```
  Abra **http://localhost:8000**.
- **Node.js**: `npx serve .` e abra o endereço mostrado.
- **VS Code**: instale a extensão *Live Server* e clique em "Go Live".

Se aparecer o aviso "Quase lá!" no rodapé da tela, você abriu o arquivo direto — use uma das opções acima.

## 4. Como publicar no GitHub Pages

1. Crie um repositório no GitHub (ex.: `cabra-da-peste-studios`). Pode ser público.
2. Envie **todo o conteúdo desta pasta** para a raiz do repositório (pelo botão *Add file → Upload files*, arrastando as pastas, ou com `git`). O arquivo `.nojekyll` precisa ir junto (ele é oculto em alguns sistemas — se usar o upload pelo navegador e ele não aparecer, crie-o no GitHub: *Add file → Create new file*, nome `.nojekyll`, vazio).
3. No repositório: **Settings → Pages → Build and deployment → Source: Deploy from a branch → Branch: `main` / `(root)` → Save**.
4. Em 1 ou 2 minutos o site estará em `https://SEU-USUARIO.github.io/NOME-DO-REPOSITORIO/`.
5. **Depois da primeira publicação**, rode no seu computador (na pasta do projeto):
   ```bash
   python ferramentas/definir_url.py https://SEU-USUARIO.github.io/NOME-DO-REPOSITORIO/
   ```
   e envie de novo os arquivos alterados. Isso deixa perfeitos os cartões de compartilhamento (WhatsApp, Discord, X, Facebook), cria o `sitemap.xml` e ajusta a página 404.

O site funciona em qualquer endereço porque todos os caminhos são relativos — tanto em `usuario.github.io/repositorio/` quanto em domínio próprio.

**Domínio próprio (opcional):** em *Settings → Pages → Custom domain*, informe o domínio e configure o DNS conforme a documentação do GitHub. Depois rode o `definir_url.py` com o novo endereço.

**Atualizações:** o GitHub Pages guarda cópias por alguns minutos. Se uma mudança não aparecer, espere um pouco e recarregue com *Ctrl+F5* (ou *Cmd+Shift+R*).

## 5. Como adicionar vídeos

Todos os vídeos ficam cadastrados em **`data/videos.json`**. Os itens marcados com `"reservado": true` são só espaços de demonstração — apague-os (ou troque pelos seus) quando tiver os vídeos.

### Vídeo local (arquivo no próprio site)

1. Coloque o arquivo em `assets/videos/` (ex.: `terra-de-brasa-trailer.mp4`).
2. Coloque a miniatura em `assets/videos/thumbnails/` (ex.: `terra-de-brasa-trailer.jpg`, 1280×720).
3. Cadastre:

```json
{
  "id": "trailer-anuncio",
  "titulo": "Terra de Brasa — trailer de anúncio",
  "descricao": "Primeiro olhar sobre o sertão de 1929.",
  "categoria": "trailers",
  "jogo": "terra-de-brasa",
  "arquivo": "terra-de-brasa-trailer.mp4",
  "url": "",
  "miniatura": "terra-de-brasa-trailer.jpg",
  "duracao": "1:42",
  "data": "2026-12-20",
  "proporcao": "16:9",
  "ordem": 1,
  "destaque": true
}
```

### Vídeo externo (YouTube, Vimeo, TikTok, Google Drive ou link direto)

Deixe `"arquivo": ""` e cole o link em `"url"` — o site reconhece sozinho:

- YouTube: `https://www.youtube.com/watch?v=XXXXXXXXXXX`, `https://youtu.be/XXXXXXXXXXX` ou `https://www.youtube.com/shorts/XXXXXXXXXXX` (a miniatura é automática; usa o modo de privacidade reforçada do YouTube)
- Vimeo: `https://vimeo.com/123456789`
- TikTok: `https://www.tiktok.com/@perfil/video/1234567890123456789`
- Google Drive: `https://drive.google.com/file/d/XXXX/view` (o arquivo precisa estar compartilhado como "qualquer pessoa com o link")
- Link direto para `.mp4`/`.webm` hospedado em outro lugar
- Qualquer outro endereço de incorporação (iframe)

### Campos

| Campo | Para que serve |
|---|---|
| `id` | identificador único, sem espaços nem acentos (vira link: `?video=id`) |
| `categoria` | um dos ids da lista `categorias` (trailers, gameplay, fauna-e-flora, bastidores, noticias-do-sertao, humor-e-bugs — pode criar outras) |
| `jogo` | id do jogo em `data/jogos.json` (faz o vídeo aparecer na página do jogo) |
| `ordem` | menor aparece primeiro |
| `destaque` | `true` = vídeo principal da seção (só um) |
| `proporcao` | `"16:9"` (padrão) ou `"9:16"` para vídeos verticais |
| `legendas` | opcional: `[{ "arquivo": "trailer.vtt", "idioma": "pt-BR", "rotulo": "Português" }]` (arquivo .vtt em `assets/videos/`) |

Os vídeos **não são carregados** até o visitante clicar — a página continua leve.
O vídeo em destaque é também o assunto do urubu: ele comenta a novidade uma vez, e dá para ligar um acontecimento a um vídeo (veja a seção 10).
Para usar um vídeo como trailer de um jogo, coloque o `id` dele no campo `"trailer"` do jogo em `data/jogos.json`.

### Tamanho e formato (importante para o GitHub)

O GitHub **não aceita arquivos acima de 100 MB** e o GitHub Pages tem limite de ~1 GB por site. Use **MP4 (H.264 + AAC)**, que toca em todos os navegadores. Para comprimir com o [ffmpeg](https://ffmpeg.org):

```bash
ffmpeg -i original.mov -c:v libx264 -preset slow -crf 24 -vf "scale=-2:1080" -c:a aac -b:a 128k -movflags +faststart terra-de-brasa-trailer.mp4
```

E para tirar uma miniatura do segundo 5:

```bash
ffmpeg -ss 5 -i terra-de-brasa-trailer.mp4 -frames:v 1 -vf "scale=1280:-2" -q:v 3 assets/videos/thumbnails/terra-de-brasa-trailer.jpg
```

Vídeos longos ou muitos vídeos: publique no YouTube e use o campo `"url"`. Não use Git LFS — o GitHub Pages não serve arquivos LFS.

## 6. Como adicionar imagens

### Galeria (`data/galeria.json`)

1. Coloque a imagem em `assets/images/galeria/terra-de-brasa/` (uma pasta por jogo).
2. Cadastre:

```json
{
  "id": "povoado-ao-entardecer",
  "arquivo": "terra-de-brasa/povoado.webp",
  "miniatura": "",
  "legenda": "Um povoado ao entardecer",
  "alt": "Casas de taipa iluminadas pelo sol baixo, com a Caatinga ao fundo",
  "jogo": "terra-de-brasa",
  "proporcao": "16:9",
  "ordem": 1
}
```

- `proporcao` (16:9, 21:9, 4:3, 3:2, 1:1, 4:5, 9:16...) monta o mosaico sem "pulos"; se ficar vazia, o site descobre sozinho.
- `alt` descreve a imagem para quem usa leitor de tela — preencha sempre.
- `miniatura` (opcional): versão menor para a grade; a ampliação usa o `arquivo`.
- Use só imagens reais do jogo.

**Recomendado:** `.webp` ou `.jpg`, até 1920 px de largura, até ~400 KB. Para converter e reduzir, o site gratuito [squoosh.app](https://squoosh.app) resolve.

### Imagem principal (key art) e logo do jogo

Coloque `capa.webp` (ou `.jpg`) em `assets/images/jogos/terra-de-brasa/` e em `data/jogos.json` preencha `"capa": "capa.webp"` e `"capaAlt": "descrição da imagem"`. Logo com fundo transparente: `"logo": "logo.png"` (substitui o título em texto). Enquanto `capa` estiver vazio, o site mostra uma **arte provisória abstrata identificada como tal** ("Arte provisória do site · imagem oficial em breve").

### Imagens das notícias

Em `assets/images/noticias/`, usadas no campo `"imagem"` da publicação ou dentro do texto.

## 7. Como cadastrar novos jogos

Em `data/jogos.json`, copie o bloco de Terra de Brasa, cole depois dele (separando com vírgula) e altere. Campos principais:

| Campo | Exemplo / observação |
|---|---|
| `id` | `"novo-jogo"` (minúsculas, sem acento, com hífens) |
| `nome`, `slogan`, `chamadaCurta`, `resumo` | textos de apresentação |
| `descricao` | lista de parágrafos |
| `descricaoArquivo` | opcional: texto longo em `conteudo/jogos/novo-jogo.md` |
| `status` | `em-desenvolvimento`, `em-breve`, `lancado`, `pausado` ou `conceito` |
| `destaque` | `true` em apenas um jogo (o destaque grande da página inicial) |
| `capa`, `logo` | arquivos em `assets/images/jogos/novo-jogo/` |
| `trailer` | id de um vídeo de `data/videos.json` |
| `pilares` | itens com `icone` (mandacaru, casa, pegada, chapeu, ampulheta, bussola, controle, camadas, frasco, brilho, mundo, gente, brasa), `titulo` e `texto` |
| `ficha` | linhas `rotulo`/`valor` (deixe "A anunciar" no que ainda não foi anunciado) |
| `links` | loja, lista de desejos, press kit (só aparecem se tiverem `url`) |
| `pagina` | opcional, ver abaixo |

**Página do jogo:** sem fazer mais nada, o jogo já tem página em `jogos/?id=novo-jogo`. Para um endereço bonito (melhor para compartilhar), copie a pasta `jogos/terra-de-brasa/` para `jogos/novo-jogo/`, abra o `index.html` copiado e troque: `data-jogo="terra-de-brasa"` → `data-jogo="novo-jogo"`, o `<title>`, as descrições e a imagem de compartilhamento. Depois preencha `"pagina": "jogos/novo-jogo/"` no JSON.

Os vídeos, imagens e notícias com `"jogo"`/`"projeto": "novo-jogo"` aparecem automaticamente na página dele.

## 8. Como editar as notícias (diário)

Cada publicação é um item em `data/noticias.json`:

```json
{
  "id": "novos-animais-da-caatinga",
  "titulo": "Novos animais chegaram à Caatinga",
  "data": "2026-12-15",
  "categoria": "fauna",
  "projeto": "terra-de-brasa",
  "imagem": "novos-animais.webp",
  "resumo": "Uma frase que aparece no card.",
  "arquivo": "novos-animais-da-caatinga.md"
}
```

O texto fica em `conteudo/noticias/novos-animais-da-caatinga.md` (ou, para textos curtos, direto no campo `"texto"`). Formatação aceita:

```markdown
Parágrafo normal com **negrito**, *itálico* e [link](https://exemplo.com).

## Subtítulo

- item de lista
- outro item

> Citação de destaque

![Descrição da imagem](assets/images/noticias/foto.webp "Legenda opcional")

[[video:id-do-video]]
```

- As mais recentes aparecem primeiro (pela `data`, formato AAAA-MM-DD).
- Categorias disponíveis (pode criar outras na lista `categorias`): recursos, graficos, fauna, ambientes, gameplay, bastidores, marcos.
- A página inicial mostra as 3 mais recentes; `noticias/` mostra todas, com filtros.
- O arquivo `conteudo/noticias/modelo-de-publicacao.md` é um exemplo completo de formatação.

## 9. Como alterar redes sociais e e-mail

Tudo em **`data/site.json`**:

```json
"contato": { "email": "contato@seudominio.com", "descricaoEmail": "..." },
"redes": [
  { "id": "tiktok", "nome": "TikTok", "url": "https://www.tiktok.com/@seuperfil", "usuario": "@seuperfil", "descricao": "..." },
  ...
]
```

- Canal com `"url": ""` aparece como **"Em breve"** (sem link falso). Com `"exibirEspacosReservados": false`, ele some.
- A ordem da lista é a ordem no site. Ícones disponíveis (o `id` define o ícone): `tiktok`, `instagram`, `youtube`, `github`, `x`, `discord`, `twitch`, `steam`, `bluesky`, `facebook`, `threads`, `itchio`, `reddit`, `patreon`. Para incluir um canal novo, copie um item da lista e troque os dados.
- Os mesmos dados alimentam a seção Contato, o rodapé e o menu do celular.

## 10. Como substituir a mascote

Resumo (o passo a passo completo está em **`ferramentas/mascote/LEIA-ME.md`**):

- **Imagens:** substitua os arquivos de `assets/mascote/renders/` mantendo os nomes (`cabra-<expressão>.webp` em 640×800 e `cabra-<expressão>-p.webp` em 320×400, fundo transparente).
- **3D:** substitua `assets/mascote/cabra.glb` ou desligue em `data/mascote.json` → `"modelo3D": { "ativo": false }`.
- **Falas:** edite `data/mascote.json` → `"falas"`.
- **Desligar as falas automáticas:** `"ativa": false` em `data/mascote.json`. (Os visitantes também podem silenciar a cabra pelo botão no rodapé.)

Comportamento: a cabra cumprimenta uma vez por visita (só em telas maiores), reage ao passar o mouse e ao clicar, e — apenas na página inicial em computadores — espia do canto da tela no máximo duas vezes. No celular ela nunca cobre botões: só fala quando tocada. A versão 3D só carrega em computadores com WebGL, depois que a página termina de abrir; nos demais, ficam as imagens.

### O urubu (participação especial)

Ele aparece de vez em quando, em computadores e celulares, onde não cubra texto nem botão. O que ele diz, quando aparece, as conversas com a cabra e o que acontece com ele em cada vídeo ficam em **`data/urubu.json`**, sem programação. O guia completo está em **`ferramentas/mascote/URUBU.md`**. O essencial:

- **Falas novas:** `data/urubu.json` → `"falas"`, no grupo do assunto.
- **Ver uma cena na hora:** abra o site com `?urubu=perseguicao` no endereço (`?urubu=lista` mostra os nomes no console; `?urubu=novo` faz de conta que é a primeira visita).
- **Vídeo novo que mexe com ele:** uma linha em `"episodios"`, com o `id` do vídeo.
- **Desligar:** `"ativo": false`. Os visitantes também podem dar folga a ele e ligar os sons dele (desligados de início) pelos botões no rodapé.

## 11. Espaços reservados e o verificador

Nesta entrega não há vídeos, capturas de tela nem notícias reais — no lugar, há **espaços reservados claramente identificados** (com o selo "Espaço reservado"). Quando publicar seu conteúdo:

1. Apague os itens com `"reservado": true` de `videos.json`, `galeria.json` e `noticias.json` (ou substitua-os pelos seus);
2. ou simplesmente mude `"exibirEspacosReservados": false` em `data/site.json` — os reservados somem e as seções vazias mostram mensagens elegantes ("A sala de projeção está sendo montada…").

**Verificador:** com o servidor local rodando, abra `http://localhost:8000/ferramentas/verificar.html`. Ele aponta erros de digitação nos JSON (com linha e coluna), ids repetidos, categorias inexistentes e arquivos que faltam. Use sempre depois de editar.

## 12. Outros ajustes

- **Textos fixos** (hero, sobre, títulos e subtítulos das seções): em `index.html`, procure pelo texto e edite.
- **Frases da faixa** que corre abaixo do topo: `"faixa"` em `data/site.json`.
- **Menu:** `"navegacao"` em `data/site.json` (cada item aponta para o `id` de uma seção do `index.html`).
- **Cores e fontes:** no topo de `assets/css/base.css` (variáveis `--brasa-500`, `--ouro-400`, `--areia-200`...).
- **Abertura "Consultando os sábios do sertão…"**: aparece só na primeira visita da sessão. Para desligar, em `index.html` troque `data-intro="sim"` por `data-intro="nao"`.
- **Surpresas:** digite `bug` em qualquer página. É um recurso surpresa. Digitar `urubu` chama quem você está pensando.

## 13. Arquivos que você precisa fornecer

| O quê | Onde colocar | Onde cadastrar |
|---|---|---|
| Vídeos (trailers, gameplay, fauna e flora, bastidores, Notícias do Sertão, humor e bugs) | `assets/videos/` (ou YouTube/Vimeo/TikTok) | `data/videos.json` |
| Miniaturas dos vídeos (1280×720) | `assets/videos/thumbnails/` | campo `miniatura` |
| Imagem principal de Terra de Brasa (key art, 21:9 ou 16:9, ≥1920 px) | `assets/images/jogos/terra-de-brasa/capa.webp` | `"capa"` em `data/jogos.json` |
| Logo de Terra de Brasa (opcional, PNG transparente) | `assets/images/jogos/terra-de-brasa/logo.png` | `"logo"` |
| Capturas de tela reais | `assets/images/galeria/terra-de-brasa/` | `data/galeria.json` |
| Endereços das redes (TikTok, Instagram, YouTube, GitHub) e e-mail | — | `data/site.json` |
| Publicações do diário (texto, data, imagem) | `conteudo/noticias/` e `assets/images/noticias/` | `data/noticias.json` |
| Plataformas e data de lançamento (quando forem anunciadas) | — | `"ficha"` em `data/jogos.json` |

Depois que tiver a key art oficial, você pode também refazer `assets/images/marca/og-terra-de-brasa.jpg` (1200×630) para os compartilhamentos.

## 14. Solução de problemas

| Problema | Solução |
|---|---|
| Página aparece sem vídeos/notícias e com aviso "Quase lá!" | Você abriu o arquivo direto. Use um servidor local (seção 3). |
| Uma seção mostra "A cabra tropeçou num arquivo" | Erro no JSON indicado (vírgula sobrando, aspas, chave). A mensagem traz linha e coluna; o verificador também. |
| Vídeo mostra "O vídeo não quis aparecer" | O arquivo não está em `assets/videos/` com o mesmo nome do JSON (maiúsculas contam!) ou o formato não é suportado — use MP4 H.264. |
| "Imagem não encontrada" | Confira o caminho e o nome (maiúsculas/minúsculas importam no GitHub Pages). |
| O urubu não aparece | Ele demora de propósito. Digite `urubu` ou abra com `?urubu=novo`. Se nada acontecer, confira `"ativo": true` em `data/urubu.json` e se ele não está de folga (botão no rodapé). |
| Mudança não aparece no site publicado | Aguarde 1–2 minutos e recarregue com Ctrl+F5. |
| 404 no GitHub Pages | Confira se `index.html` está na raiz do repositório e se o Pages aponta para `main` / `(root)`. |
| Página 404 sem estilo num domínio próprio ou repositório `usuario.github.io` | Em `404.html`, troque `content="auto"` por `content="/"` (o `definir_url.py` faz isso sozinho). |

## 15. Ideias para depois

Coisas vistas durante o trabalho do urubu e deixadas de lado para não desviar o foco. Nenhuma impede o site de funcionar.

- **Verificador:** este guia cita `ferramentas/verificar.html`, mas o arquivo não está no repositório.
- **Sobras na raiz:** `styles.css` e `script.js` não são usados por nenhuma página.
- **Vídeo em destaque, no celular:** enquanto o vídeo usa a capa provisória, o botão de tocar cobre parte do título dela. Uma capa de verdade (campo `miniatura` em `data/videos.json`) resolve; a que foi feita para o vídeo de dezembro serve.
- **Vídeo em destaque, em telas de 1280 a 1440 px:** a cabra companheira cobre um pedaço do texto ao lado do vídeo.
- **Página `jogos/`, no celular:** a capa dos cartões ocupa só metade da largura.

## 16. Créditos e licenças

- Fontes: **Big Shoulders Display**, **Fraunces** e **Figtree** — SIL Open Font License (veja `assets/fonts/LICENCAS.txt`).
- Ícones de interface: **Lucide** (licença ISC); ícones das redes: **Simple Icons** (CC0).
- 3D: **three.js** (MIT), compressão **meshoptimizer** (MIT).
- Mascotes (a cabra, o urubu e a Mula Sem Cabeça), emblema, ilustração do sertão, texturas e arte provisória: criados para o Cabra da Peste Studios (originais, gerados por código — fontes em `ferramentas/`).

---

*Feito no Nordeste. Revisado pela cabra. Nem sempre aprovado por ela.*
