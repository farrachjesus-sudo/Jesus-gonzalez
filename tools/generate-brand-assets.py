#!/usr/bin/env python3
"""
FARRACH PERFORMANCE · Generador de iconos y pantallas de bienvenida provisionales.

Crea los recursos Android de cada app con la identidad negro / dorado / blanco:
  - Clientes: monograma F dorado sobre negro.
  - ADMIN:    monograma F negro sobre dorado con corona (se distingue a simple vista).

Son recursos provisionales generados geométricamente (sin imágenes de terceros).
Sustitúyelos por el logotipo oficial cuando esté diseñado, manteniendo tamaños.

Uso: python3 tools/generate-brand-assets.py
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parent.parent
BLACK = (8, 8, 8, 255)
GOLD = (201, 166, 107, 255)
GOLD_LIGHT = (227, 197, 142, 255)
WHITE = (255, 255, 255, 255)
CLEAR = (0, 0, 0, 0)
FONT = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'


def monogram(d: ImageDraw.ImageDraw, cx: float, cy: float, s: float, fg, crown=False, ring=True):
    """F geométrica dentro de un doble anillo. s = radio del anillo exterior."""
    if ring:
        w = max(2, int(s * 0.045))
        d.ellipse([cx - s, cy - s, cx + s, cy + s], outline=fg, width=w)
        r2 = s * 0.86
        d.ellipse([cx - r2, cy - r2, cx + r2, cy + r2], outline=fg, width=max(1, w // 3))
    h = s * 1.0          # alto de la F
    t = s * 0.2          # grosor del trazo
    x0 = cx - s * 0.28
    y0 = cy - h / 2
    d.rectangle([x0, y0, x0 + t, y0 + h], fill=fg)                    # asta
    d.rectangle([x0, y0, x0 + s * 0.62, y0 + t], fill=fg)             # brazo superior
    d.rectangle([x0, y0 + h * 0.42, x0 + s * 0.48, y0 + h * 0.42 + t * 0.85], fill=fg)  # brazo medio
    # Detalle deportivo: barra inferior (fuerza) a la derecha de la asta
    d.rectangle([x0 + t * 1.6, y0 + h - t * 0.45, x0 + s * 0.62, y0 + h], fill=fg)
    if crown:
        cw, ch = s * 0.62, s * 0.26
        by = cy - s * 0.62
        pts = [(cx - cw / 2, by), (cx - cw / 2, by - ch), (cx - cw / 4, by - ch * 0.45), (cx, by - ch * 1.15),
               (cx + cw / 4, by - ch * 0.45), (cx + cw / 2, by - ch), (cx + cw / 2, by)]
        d.polygon(pts, fill=fg)


def save(img: Image.Image, path: Path):
    path.parent.mkdir(parents=True, exist_ok=True)
    img.save(path, optimize=True)
    print('  ', path.relative_to(ROOT))


def build(app: str, admin: bool):
    out = ROOT / 'apps' / app / 'assets'
    bg, fg = (GOLD, BLACK) if admin else (BLACK, GOLD)
    S = 1024

    # Icono principal (Play Store 512 se deriva del de 1024)
    img = Image.new('RGBA', (S, S), bg)
    d = ImageDraw.Draw(img)
    monogram(d, S / 2, S / 2 + (30 if admin else 0), 330, fg, crown=admin)
    save(img, out / 'icon.png')
    save(img.resize((512, 512), Image.LANCZOS), out / 'store' / 'icon-512.png')

    # Icono adaptativo: primer plano transparente dentro de la zona segura (66 %)
    fgimg = Image.new('RGBA', (S, S), CLEAR)
    monogram(ImageDraw.Draw(fgimg), S / 2, S / 2 + (20 if admin else 0), 250, fg, crown=admin)
    save(fgimg, out / 'android-icon-foreground.png')
    save(Image.new('RGBA', (S, S), bg), out / 'android-icon-background.png')
    mono = Image.new('RGBA', (S, S), CLEAR)
    monogram(ImageDraw.Draw(mono), S / 2, S / 2 + (20 if admin else 0), 250, WHITE, crown=admin)
    save(mono, out / 'android-icon-monochrome.png')

    # Icono de notificaciones (blanco sobre transparente, 96 px)
    n = Image.new('RGBA', (384, 384), CLEAR)
    monogram(ImageDraw.Draw(n), 192, 192, 170, WHITE, ring=False)
    save(n.resize((96, 96), Image.LANCZOS), out / 'notification-icon.png')

    # Imagen de la pantalla de bienvenida (centrada sobre fondo negro)
    sp = Image.new('RGBA', (1024, 1024), CLEAR)
    d = ImageDraw.Draw(sp)
    monogram(d, 512, 380, 200, GOLD, crown=admin)
    f1 = ImageFont.truetype(FONT, 96)
    f2 = ImageFont.truetype(FONT, 40)
    for text, font, y, color in (('FARRACH', f1, 660, WHITE), ('PERFORMANCE', f2, 780, GOLD),
                                 *((('ADMIN', f2, 850, GOLD_LIGHT),) if admin else ())):
        spaced = ' '.join(text) if font is f2 else text
        w = d.textlength(spaced, font=font)
        d.text((512 - w / 2, y), spaced, font=font, fill=color)
    save(sp, out / 'splash-icon.png')
    save(sp.resize((48, 48), Image.LANCZOS), out / 'favicon.png')

    # Gráfico destacado de Play Store (1024×500), solo app de clientes
    if not admin:
        fe = Image.new('RGBA', (1024, 500), BLACK)
        d = ImageDraw.Draw(fe)
        for i in range(0, 500, 2):  # degradado sutil
            a = int(28 * (1 - i / 500))
            d.line([(0, i), (1024, i)], fill=(201, 166, 107, a))
        monogram(d, 230, 250, 150, GOLD)
        d.text((430, 150), 'FARRACH', font=ImageFont.truetype(FONT, 88), fill=WHITE)
        d.text((436, 255), 'P E R F O R M A N C E', font=ImageFont.truetype(FONT, 30), fill=GOLD)
        d.text((436, 320), 'STRENGTH · CONTROL · PERFORMANCE', font=ImageFont.truetype(FONT, 22), fill=(163, 163, 163, 255))
        save(fe.convert('RGB'), out / 'store' / 'feature-graphic-1024x500.png')


def hero(app: str):
    """Fondo cinematográfico provisional (foco, cuerdas de ring y saco). Sustituir por fotografía propia."""
    W, H = 1080, 1920
    img = Image.new('RGB', (W, H), (8, 8, 8))
    glow = Image.new('L', (W, H), 0)
    g = ImageDraw.Draw(glow)
    for r in range(900, 0, -12):
        g.ellipse([W / 2 - r, 380 - r * 0.8, W / 2 + r, 380 + r * 0.8], fill=int(110 * (1 - r / 900) ** 1.6))
    img.paste(Image.new('RGB', (W, H), (201, 166, 107)), (0, 0), glow.filter(ImageFilter.GaussianBlur(40)))
    d = ImageDraw.Draw(img)
    for i, y in enumerate((1180, 1300, 1420)):  # cuerdas del ring
        d.line([(-50, y + 120), (W + 50, y - 160)], fill=(40, 36, 30), width=14 - i * 3)
        d.line([(-50, y + 116), (W + 50, y - 164)], fill=(120, 100, 66), width=2)
    # saco de boxeo en silueta
    d.line([(W * 0.68, 0), (W * 0.68, 520)], fill=(30, 30, 30), width=6)
    d.rounded_rectangle([W * 0.58, 520, W * 0.78, 1150], radius=90, fill=(16, 16, 16), outline=(70, 60, 44), width=3)
    d.rectangle([W * 0.58, 640, W * 0.78, 660], fill=(60, 52, 38))
    d.rectangle([W * 0.58, 1000, W * 0.78, 1020], fill=(60, 52, 38))
    vign = Image.new('L', (W, H), 0)
    v = ImageDraw.Draw(vign)
    for k in range(0, 300, 6):
        v.rectangle([k, k, W - k, H - k], outline=int(200 * (1 - k / 300)))
    img.paste(Image.new('RGB', (W, H), (0, 0, 0)), (0, 0), vign.filter(ImageFilter.GaussianBlur(60)))
    save(img, ROOT / 'apps' / app / 'assets' / 'images' / 'welcome.png')


if __name__ == '__main__':
    hero('farrach-performance-clientes')
    build('farrach-performance-clientes', admin=False)
    build('farrach-performance-admin', admin=True)
