Este texto é um **exemplo**. Ele existe só para mostrar o formato das publicações do diário de desenvolvimento: parágrafos, subtítulos, listas, citações, imagens e até vídeos incorporados.

## O que pode aparecer por aqui

- Novos recursos implementados
- Melhorias gráficas
- Novos animais e novos ambientes
- Atualizações de gameplay
- Bastidores e mudanças importantes no desenvolvimento

> A cabra informa: seguimos trabalhando.

## Como publicar

Cada publicação é cadastrada em `data/noticias.json`. O texto pode ficar num arquivo como este, dentro de `conteudo/noticias/`, escrito em Markdown simples. Não é preciso reconstruir o site: salvou, publicou, apareceu.

Para incorporar um vídeo cadastrado em `data/videos.json`, escreva numa linha sozinha:

`[[video:id-do-video]]`

Para inserir uma imagem:

`![Descrição da imagem](assets/images/noticias/nome-da-imagem.jpg "Legenda opcional")`

Quando a primeira atualização de verdade estiver pronta, apague este exemplo (ou mude `"exibirEspacosReservados"` para `false` em `data/site.json`).
