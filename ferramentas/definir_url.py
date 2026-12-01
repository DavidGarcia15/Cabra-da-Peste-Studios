"""
Define o endereço público do site depois de publicado.

Uso (na pasta do projeto):
    python ferramentas/definir_url.py https://seu-usuario.github.io/seu-repositorio/

O que ele faz (pode rodar de novo quando quiser trocar o endereço):
  - deixa as imagens de compartilhamento (og:image) com endereço completo,
    exigido por WhatsApp, Facebook, X, Discord etc.;
  - adiciona og:url e link canonical nas páginas;
  - preenche "urlPublica" em data/site.json;
  - ajusta a raiz da página 404.html;
  - gera sitemap.xml e atualiza robots.txt.

Não precisa instalar nada além do Python 3.
"""
import json
import re
import sys
from datetime import date
from pathlib import Path
from urllib.parse import urlparse

RAIZ = Path(__file__).resolve().parents[1]
PAGINAS = {
    "index.html": "",
    "noticias/index.html": "noticias/",
    "jogos/index.html": None,  # página dinâmica (jogos/?id=...): sem canonical fixo
}


def normalizar(endereco: str) -> str:
    endereco = endereco.strip()
    if not re.match(r"^https?://", endereco):
        sys.exit("Informe o endereço completo, começando com https:// — ex.: https://usuario.github.io/repositorio/")
    return endereco if endereco.endswith("/") else endereco + "/"


def trocar_meta(html: str, prop: str, valor: str, depois_de: str) -> str:
    tag = f'<meta property="{prop}" content="{valor}">'
    padrao = re.compile(rf'<meta property="{re.escape(prop)}" content="[^"]*">')
    if padrao.search(html):
        return padrao.sub(tag, html)
    return html.replace(depois_de, depois_de + "\n  " + tag, 1)


def ajustar_pagina(arquivo: Path, base: str, caminho_pagina):
    html = arquivo.read_text(encoding="utf-8")
    # og:image → endereço completo
    def imagem_absoluta(m):
        valor = m.group(1)
        i = valor.find("assets/")
        return f'<meta property="og:image" content="{base}{valor[i:]}">' if i >= 0 else m.group(0)
    html = re.sub(r'<meta property="og:image" content="([^"]*)">', imagem_absoluta, html)
    if caminho_pagina is not None:
        endereco = base + caminho_pagina
        html = trocar_meta(html, "og:url", endereco, '<meta property="og:type" content="website">')
        canonical = f'<link rel="canonical" href="{endereco}">'
        if re.search(r'<link rel="canonical" href="[^"]*">', html):
            html = re.sub(r'<link rel="canonical" href="[^"]*">', canonical, html)
        else:
            html = html.replace('<meta name="theme-color"', canonical + '\n  <meta name="theme-color"', 1)
    arquivo.write_text(html, encoding="utf-8")
    print("  ✓", arquivo.relative_to(RAIZ))


def main():
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    base = normalizar(sys.argv[1])
    caminho_base = urlparse(base).path or "/"
    print(f"Endereço do site: {base}")

    paginas = dict(PAGINAS)
    jogos = json.loads((RAIZ / "data/jogos.json").read_text(encoding="utf-8")).get("jogos", [])
    for j in jogos:
        if j.get("pagina"):
            pasta = j["pagina"].rstrip("/") + "/"
            if (RAIZ / pasta / "index.html").exists():
                paginas[pasta + "index.html"] = pasta

    print("Páginas:")
    for rel, caminho_pagina in paginas.items():
        arq = RAIZ / rel
        if arq.exists():
            ajustar_pagina(arq, base, caminho_pagina)

    # 404: raiz exata
    p404 = RAIZ / "404.html"
    html = p404.read_text(encoding="utf-8")
    html = re.sub(r'<meta name="cdp-raiz" content="[^"]*">', f'<meta name="cdp-raiz" content="{caminho_base}">', html)
    p404.write_text(html, encoding="utf-8")
    print(f"  ✓ 404.html (raiz {caminho_base})")

    # data/site.json → urlPublica (preserva o resto do arquivo)
    site = RAIZ / "data/site.json"
    texto = site.read_text(encoding="utf-8")
    texto = re.sub(r'"urlPublica":\s*"[^"]*"', f'"urlPublica": "{base}"', texto)
    site.write_text(texto, encoding="utf-8")
    print("  ✓ data/site.json (urlPublica)")

    # sitemap.xml
    hoje = date.today().isoformat()
    urls = [base, base + "noticias/"] + [base + c for c in paginas.values() if c]
    vistos = []
    for u in urls:
        if u not in vistos:
            vistos.append(u)
    try:
        noticias = json.loads((RAIZ / "data/noticias.json").read_text(encoding="utf-8")).get("publicacoes", [])
        for n in noticias:
            if n.get("id") and not n.get("reservado"):
                vistos.append(f"{base}noticias/?id={n['id']}")
    except Exception:
        pass
    itens = "\n".join(f"  <url><loc>{u.replace('&', '&amp;')}</loc><lastmod>{hoje}</lastmod></url>" for u in vistos)
    (RAIZ / "sitemap.xml").write_text(
        f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n{itens}\n</urlset>\n',
        encoding="utf-8")
    print(f"  ✓ sitemap.xml ({len(vistos)} endereços)")

    robots = (
        "# Cabra da Peste Studios — a cabra deixa todo mundo passar.\n"
        "User-agent: *\nAllow: /\n\n"
        f"Sitemap: {base}sitemap.xml\n"
    )
    (RAIZ / "robots.txt").write_text(robots, encoding="utf-8")
    print("  ✓ robots.txt")
    print("\nPronto! Envie as alterações para o GitHub. A cabra aprovou.")


if __name__ == "__main__":
    main()
