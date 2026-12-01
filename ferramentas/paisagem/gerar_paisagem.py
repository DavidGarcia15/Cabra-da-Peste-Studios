"""
Gera as camadas SVG da paisagem do sertão usada no topo do site (hero).
Arte original e procedural: serras com chapada, sol poente, vegetação de
Caatinga (mandacarus, xique-xique, galhos secos, umbuzeiros) e uma
porteira aberta — "Ideias sem porteira".

Uso (opcional — os arquivos já estão em assets/images/paisagem/):
    python3 ferramentas/paisagem/gerar_paisagem.py

Saídas (viewBox 1600 x 800, ancoradas na base):
    assets/images/paisagem/longe.svg   sol + serras distantes
    assets/images/paisagem/meio.svg    morros, árvores, porteira
    assets/images/paisagem/perto.svg   chão, mandacarus grandes
    assets/images/paisagem/pedra.svg   pedra onde a cabra observa o visitante
    assets/images/paisagem/ceu.svg     estrelas discretas
"""
import math
import random
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[2]
SAIDA = RAIZ / "assets" / "images" / "paisagem"
SAIDA.mkdir(parents=True, exist_ok=True)
W, H = 1600, 800


def f(v):
    return f"{v:.1f}".rstrip("0").rstrip(".")


def crista(x0, x1, base, amp, semente, oitavas=6, freq=1.2, n=260):
    rnd = random.Random(semente)
    fases = [rnd.uniform(0, 6.283) for _ in range(oitavas)]
    pts = []
    for i in range(n + 1):
        x = x0 + (x1 - x0) * i / n
        u = x / W
        y = base
        for k in range(oitavas):
            y += amp / (1.9 ** k) * math.sin(2 * math.pi * freq * (2 ** k) * u + fases[k])
        pts.append([x, y])
    return pts


def aplicar_chapada(pts, a, b, topo, rampa=70, ruido=2.5, semente=0):
    rnd = random.Random(semente)
    for p in pts:
        x = p[0]
        if a - rampa < x < b + rampa:
            if x < a:
                t = (x - (a - rampa)) / rampa
                alvo = topo + (1 - t) ** 1.7 * 140
            elif x > b:
                t = (x - b) / rampa
                alvo = topo + t ** 1.7 * 140
            else:
                alvo = topo + rnd.uniform(-ruido, ruido)
            p[1] = min(p[1], alvo)
    return pts


def poligono(pts, fundo=H):
    d = f"M{f(pts[0][0])},{fundo} " + " ".join(f"L{f(x)},{f(y)}" for x, y in pts) + f" L{f(pts[-1][0])},{fundo} Z"
    return d


def y_em(pts, x):
    for i in range(len(pts) - 1):
        if pts[i][0] <= x <= pts[i + 1][0]:
            t = (x - pts[i][0]) / (pts[i + 1][0] - pts[i][0] or 1)
            return pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t
    return pts[-1][1]


# ------------------------------------------------------------ vegetação
def arvore_seca(x, y, alt, semente, cor):
    rnd = random.Random(semente)
    paths = []

    def galho(x, y, ang, comp, larg, nivel):
        if nivel == 0 or larg < 0.45:
            return
        x2 = x + math.cos(ang) * comp
        y2 = y - math.sin(ang) * comp
        cx = (x + x2) / 2 + rnd.uniform(-1, 1) * comp * 0.22
        cy = (y + y2) / 2 + rnd.uniform(-1, 1) * comp * 0.15
        paths.append(f'<path d="M{f(x)},{f(y)} Q{f(cx)},{f(cy)} {f(x2)},{f(y2)}" stroke-width="{f(larg)}"/>')
        filhos = rnd.choice([2, 2, 3]) if nivel > 1 else rnd.choice([1, 2])
        for i in range(filhos):
            abertura = rnd.uniform(0.25, 0.75) * (1 if i % 2 == 0 else -1)
            nang = ang + abertura + rnd.uniform(-0.15, 0.15)
            nang = max(0.15, min(math.pi - 0.15, nang))
            galho(x2, y2, nang, comp * rnd.uniform(0.62, 0.82), larg * rnd.uniform(0.58, 0.7), nivel - 1)

    galho(x, y, math.pi / 2 + rnd.uniform(-0.18, 0.18), alt * 0.34, alt * 0.055, 7)
    return f'<g fill="none" stroke="{cor}" stroke-linecap="round">' + "".join(paths) + "</g>"


def umbuzeiro(x, y, alt, semente, cor):
    rnd = random.Random(semente)
    s = [f'<path d="M{f(x - alt*0.03)},{f(y)} Q{f(x)},{f(y - alt*0.3)} {f(x + rnd.uniform(-4,4))},{f(y - alt*0.55)}" stroke="{cor}" stroke-width="{f(alt*0.06)}" fill="none" stroke-linecap="round"/>']
    cx, cy = x, y - alt * 0.62
    larg = alt * 0.85
    for _ in range(14):
        ox = rnd.uniform(-0.5, 0.5) * larg
        oy = rnd.uniform(-0.22, 0.12) * alt - abs(ox) * 0.12
        r = rnd.uniform(0.13, 0.22) * alt
        s.append(f'<circle cx="{f(cx + ox)}" cy="{f(cy + oy)}" r="{f(r)}" fill="{cor}"/>')
    return "".join(s)


def mandacaru(x, y, alt, semente, cor):
    rnd = random.Random(semente)
    w = alt * rnd.uniform(0.085, 0.11)
    s = [f'<rect x="{f(x - w/2)}" y="{f(y - alt)}" width="{f(w)}" height="{f(alt + 4)}" rx="{f(w/2)}" fill="{cor}"/>']
    bracos = rnd.choice([2, 3, 3, 4])
    lados = [1, -1, 1, -1]
    rnd.shuffle(lados)
    for i in range(bracos):
        lado = lados[i]
        h0 = y - alt * rnd.uniform(0.28, 0.62)
        dx = w * rnd.uniform(0.9, 1.7)
        sobe = alt * rnd.uniform(0.22, 0.48)
        lw = w * rnd.uniform(0.72, 0.86)
        x1 = x + lado * (w * 0.2 + dx)
        topo = max(y - alt * 0.95, h0 - sobe)
        s.append(f'<path d="M{f(x)},{f(h0)} H{f(x1 - lado*lw*0.5)} Q{f(x1)},{f(h0)} {f(x1)},{f(h0 - lw*0.6)} V{f(topo)}" stroke="{cor}" stroke-width="{f(lw)}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>')
    # costelas (frestas claras bem discretas)
    return "".join(s)


def xiquexique(x, y, tam, semente, cor):
    rnd = random.Random(semente)
    s = []
    for _ in range(rnd.randint(5, 8)):
        ang = rnd.uniform(0.35, 2.8)
        comp = tam * rnd.uniform(0.5, 1.0)
        x2 = x + math.cos(ang) * comp * 1.3
        y2 = y - abs(math.sin(ang)) * comp * 0.5 - comp * 0.15
        x3 = x2 + math.cos(ang) * comp * 0.2
        y3 = y2 - comp * rnd.uniform(0.35, 0.7)
        s.append(f'<path d="M{f(x)},{f(y)} Q{f(x2)},{f(y2 + comp*0.2)} {f(x3)},{f(y3)}" stroke-width="{f(tam*0.16)}"/>')
    return f'<g fill="none" stroke="{cor}" stroke-linecap="round">' + "".join(s) + "</g>"


def capim(x, y, tam, semente, cor):
    rnd = random.Random(semente)
    s = []
    for _ in range(rnd.randint(4, 9)):
        dx = rnd.uniform(-1, 1) * tam * 0.6
        s.append(f'<path d="M{f(x)},{f(y)} q{f(dx*0.3)},{f(-tam*0.5)} {f(dx)},{f(-tam*rnd.uniform(0.6,1))}" stroke-width="{f(max(0.8, tam*0.05))}"/>')
    return f'<g fill="none" stroke="{cor}" stroke-linecap="round">' + "".join(s) + "</g>"


def porteira(x, y, esc, cor):
    """Porteira aberta: dois mourões, folha aberta em perspectiva e cerca."""
    e = esc
    s = []
    # mourões
    for px in (x, x + 92 * e):
        s.append(f'<rect x="{f(px - 4*e)}" y="{f(y - 74*e)}" width="{f(8*e)}" height="{f(78*e)}" rx="{f(1.5*e)}" fill="{cor}"/>')
        s.append(f'<rect x="{f(px - 6*e)}" y="{f(y - 76*e)}" width="{f(12*e)}" height="{f(5*e)}" rx="{f(2*e)}" fill="{cor}"/>')
    # folha aberta (presa no mourão esquerdo, girada para frente)
    bx, by = x + 3 * e, y - 6 * e
    tx, ty = x - 38 * e, y + 10 * e  # canto de fora (mais perto da câmera)
    alt = 54 * e
    g = f'<g fill="none" stroke="{cor}" stroke-linecap="round" stroke-width="{f(4.2*e)}">'
    for k in range(4):
        t = k / 3
        g += f'<path d="M{f(bx)},{f(by - alt*t)} L{f(tx)},{f(ty - alt*1.1*t)}"/>'
    g += f'<path d="M{f(bx)},{f(by)} L{f(bx)},{f(by - alt)}"/><path d="M{f(tx)},{f(ty)} L{f(tx)},{f(ty - alt*1.1)}"/>'
    g += f'<path d="M{f(bx)},{f(by)} L{f(tx)},{f(ty - alt*1.1)}"/>'
    g += "</g>"
    s.append(g)
    # cerca de arame à direita
    cerca = f'<g stroke="{cor}" fill="none">'
    for i in range(1, 7):
        px = x + 92 * e + i * 64 * e
        py = y + i * 3 * e
        cerca += f'<path d="M{f(px)},{f(py + 2*e)} L{f(px + rnd_off(i)*e)},{f(py - 50*e)}" stroke-width="{f(4*e)}" stroke-linecap="round"/>'
    for fio in (16, 32, 46):
        cerca += f'<path d="M{f(x + 92*e)},{f(y - fio*e)} Q{f(x + 92*e + 200*e)},{f(y - fio*e + 9*e)} {f(x + 92*e + 6*64*e)},{f(y + 18*e - fio*e)}" stroke-width="{f(1.1*e)}"/>'
    cerca += "</g>"
    s.append(cerca)
    return "".join(s)


def rnd_off(i):
    return [0, 2, -1, 1, -2, 1, 0][i % 7]


def svg(conteudo, defs="", extra=""):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" preserveAspectRatio="xMidYMax slice" {extra}>'
            f'<defs>{defs}</defs>{conteudo}</svg>\n')


# ============================================================ LONGE
longe_defs = (
    '<radialGradient id="brilho" cx="0.5" cy="0.5" r="0.5">'
    '<stop offset="0" stop-color="#ffb35c" stop-opacity=".55"/><stop offset=".35" stop-color="#e2682a" stop-opacity=".25"/>'
    '<stop offset="1" stop-color="#b9471b" stop-opacity="0"/></radialGradient>'
    '<radialGradient id="sol" cx="0.5" cy="0.42" r="0.6"><stop offset="0" stop-color="#ffe3a6"/><stop offset=".55" stop-color="#ffb867"/><stop offset="1" stop-color="#f0823a"/></radialGradient>'
    '<linearGradient id="serra1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5a2a17"/><stop offset="1" stop-color="#2e170e"/></linearGradient>'
    '<linearGradient id="serra2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3c1d11"/><stop offset="1" stop-color="#1f110b"/></linearGradient>'
    '<linearGradient id="bruma" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e0702c" stop-opacity="0"/><stop offset=".6" stop-color="#d2602a" stop-opacity=".22"/><stop offset="1" stop-color="#8f3a17" stop-opacity="0"/></linearGradient>'
)
sx, sy = 1130, 545
longe = []
longe.append(f'<circle cx="{sx}" cy="{sy}" r="420" fill="url(#brilho)"/>')
longe.append(f'<circle cx="{sx}" cy="{sy}" r="96" fill="url(#sol)"/>')
# faixas de nuvem riscando o sol
for i, (dy, ww, op) in enumerate([(-18, 300, .5), (14, 380, .35), (40, 240, .3)]):
    longe.append(f'<rect x="{sx - ww/2 + i*30}" y="{sy + dy}" width="{ww}" height="5" rx="2.5" fill="#7a2c12" opacity="{op}"/>')
s1 = crista(0, W, 548, 26, 11, freq=1.1)
s1 = aplicar_chapada(s1, 120, 640, 488, rampa=90, ruido=0.6, semente=3)
longe.append(f'<path d="{poligono(s1)}" fill="url(#serra1)"/>')
longe.append('<path d="' + "M" + " L".join(f"{f(x)},{f(y)}" for x, y in s1) + '" fill="none" stroke="#ff9a52" stroke-opacity=".12" stroke-width="1.5"/>')
longe.append(f'<rect x="0" y="520" width="{W}" height="140" fill="url(#bruma)"/>')
s2 = crista(0, W, 600, 22, 21, freq=1.6)
longe.append(f'<path d="{poligono(s2)}" fill="url(#serra2)"/>')
(SAIDA / "longe.svg").write_text(svg("".join(longe), longe_defs), encoding="utf-8")

# ============================================================ MEIO
COR_MEIO = "#1a0e08"
meio_defs = '<linearGradient id="morro" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#241309"/><stop offset="1" stop-color="#140a06"/></linearGradient>'
m = crista(0, W, 650, 16, 31, freq=0.9)
meio = [f'<path d="{poligono(m)}" fill="url(#morro)"/>']
rnd = random.Random(5)
x = 10
while x < W:
    y = y_em(m, x) + 3
    tipo = rnd.random()
    if tipo < 0.22:
        meio.append(umbuzeiro(x, y, rnd.uniform(34, 52), rnd.randint(0, 9999), COR_MEIO))
    elif tipo < 0.5:
        meio.append(arvore_seca(x, y, rnd.uniform(40, 70), rnd.randint(0, 9999), COR_MEIO))
    elif tipo < 0.7:
        meio.append(mandacaru(x, y, rnd.uniform(30, 52), rnd.randint(0, 9999), COR_MEIO))
    else:
        meio.append(xiquexique(x, y, rnd.uniform(8, 14), rnd.randint(0, 9999), COR_MEIO))
    x += rnd.uniform(26, 70)
meio.append(porteira(1052, y_em(m, 1052) + 6, 0.62, COR_MEIO))
(SAIDA / "meio.svg").write_text(svg("".join(meio), meio_defs), encoding="utf-8")

# ============================================================ PERTO
COR_PERTO = "#0c0705"
p = crista(0, W, 742, 12, 41, freq=0.7)
perto = [f'<path d="{poligono(p)}" fill="{COR_PERTO}"/>']
# grandes silhuetas emoldurando as bordas
perto.append(arvore_seca(70, y_em(p, 70) + 4, 250, 1929, COR_PERTO))
perto.append(mandacaru(205, y_em(p, 205) + 4, 210, 77, COR_PERTO))
perto.append(mandacaru(1488, y_em(p, 1488) + 4, 260, 12, COR_PERTO))
perto.append(arvore_seca(1560, y_em(p, 1560) + 4, 170, 404, COR_PERTO))
rnd = random.Random(8)
x = 0
while x < W:
    y = y_em(p, x) + 3
    r = rnd.random()
    if r < 0.4:
        perto.append(capim(x, y, rnd.uniform(10, 22), rnd.randint(0, 9999), COR_PERTO))
    elif r < 0.62:
        perto.append(xiquexique(x, y, rnd.uniform(12, 22), rnd.randint(0, 9999), COR_PERTO))
    x += rnd.uniform(22, 56)
(SAIDA / "perto.svg").write_text(svg("".join(perto)), encoding="utf-8")

# ============================================================ PEDRA (mirante da cabra)
pedra = ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 200" preserveAspectRatio="xMidYMax meet">'
         '<defs><linearGradient id="pd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1d110b"/><stop offset=".35" stop-color="#110a06"/><stop offset="1" stop-color="#0c0705"/></linearGradient></defs>'
         '<path d="M6,200 C 4,150 14,108 40,78 C 62,52 92,40 128,34 C 156,29 178,22 212,22 C 248,22 276,28 304,36 C 342,46 372,66 392,96 C 410,124 416,160 416,200 Z" fill="url(#pd)"/>'
         '<path d="M58,70 C 90,48 140,36 212,32 C 270,30 330,44 372,80" fill="none" stroke="#ff9a52" stroke-opacity=".16" stroke-width="2.5" stroke-linecap="round"/>'
         '<path d="M150,60 C 160,90 150,120 170,160 M282,52 C 272,84 290,110 280,150 M96,96 C 110,120 100,150 112,190" fill="none" stroke="#060302" stroke-width="3" stroke-linecap="round" opacity=".8"/>'
         '<path d="M-20,200 C 0,182 20,176 40,184 M380,190 C 400,178 430,180 440,200" stroke="#0c0705" stroke-width="10" fill="none"/>'
         '</svg>\n')
(SAIDA / "pedra.svg").write_text(pedra, encoding="utf-8")

# ============================================================ CÉU (estrelas discretas)
rnd = random.Random(1930)
est = []
for _ in range(150):
    x, y = rnd.uniform(0, 1600), rnd.uniform(0, 520) ** 1.0
    y = y * rnd.uniform(0.3, 1.0)
    r = rnd.choice([0.6, 0.7, 0.8, 0.9, 1.1, 1.4])
    op = max(0.12, min(0.85, (1 - y / 560) * rnd.uniform(0.35, 1)))
    est.append(f'<circle cx="{f(x)}" cy="{f(y)}" r="{r}" fill="#f6e7c8" opacity="{op:.2f}"/>')
ceu = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 560" preserveAspectRatio="xMidYMin slice">{"".join(est)}</svg>\n'
(SAIDA / "ceu.svg").write_text(ceu, encoding="utf-8")

for arq in ("longe.svg", "meio.svg", "perto.svg", "pedra.svg", "ceu.svg"):
    print(arq, (SAIDA / arq).stat().st_size // 1024, "KB")
