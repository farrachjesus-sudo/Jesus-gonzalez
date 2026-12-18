"""Genera web/privacidad.html a partir de PRIVACY_POLICY.md (sin dependencias)."""
import html, re, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
md = (root / 'PRIVACY_POLICY.md').read_text(encoding='utf-8')
def inline(t):
    t = html.escape(t)
    t = re.sub(r'\*\*(.+?)\*\*', r'<strong>\1</strong>', t)
    return re.sub(r'`(.+?)`', r'<code>\1</code>', t)
out, inlist = [], False
for line in md.splitlines():
    if line.startswith('- '):
        if not inlist: out.append('<ul>'); inlist = True
        out.append(f'<li>{inline(line[2:])}</li>'); continue
    if inlist: out.append('</ul>'); inlist = False
    if line.startswith('# '): out.append(f'<h1>{inline(line[2:])}</h1>')
    elif line.startswith('## '): out.append(f'<h2>{inline(line[3:])}</h2>')
    elif line.strip(): out.append(f'<p>{inline(line)}</p>')
if inlist: out.append('</ul>')
page = f"""<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Política de privacidad · FARRACH PERFORMANCE</title><link rel="stylesheet" href="styles.css"></head>
<body><header><a class="brand" href="index.html">FARRACH <span>PERFORMANCE</span></a></header>
<main>
{chr(10).join(out)}
<p class="muted"><a href="eliminar-cuenta.html">Solicitar la eliminación de mi cuenta</a></p>
</main><footer>STRENGTH · CONTROL · PERFORMANCE</footer></body></html>
"""
(root / 'web' / 'privacidad.html').write_text(page, encoding='utf-8')
print('web/privacidad.html generado')
