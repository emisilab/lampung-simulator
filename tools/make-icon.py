"""Membuat ikon aplikasi (SVG): mahkota siger emas di atas merah tapis."""
spikes, tips = [], []
for i in range(-4, 5):
    a = abs(i)
    x = 512 + i * 76
    base = 600 - a * a * 8
    top = base - (330 - a * 30)
    tx = x + i * 14
    spikes.append(f'<path d="M{x-40} {base+30} L{tx} {top} L{x+40} {base+30} Z" fill="{"#ffd445" if i % 2 == 0 else "#f2a91a"}"/>')
    tips.append(f'<circle cx="{tx}" cy="{top-16}" r="19" fill="#fff3d6"/>')
stripes = "".join(
    f'<rect x="{x}" y="752" width="34" height="40" fill="#f2b928"/><rect x="{x+46}" y="752" width="22" height="40" fill="#d9822b"/>'
    for x in range(150, 840, 84))
svg = f'''<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
<defs><linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a8322a"/><stop offset="1" stop-color="#451011"/></linearGradient>
<clipPath id="r"><rect x="100" y="100" width="824" height="824" rx="185"/></clipPath></defs>
<g clip-path="url(#r)"><rect x="100" y="100" width="824" height="824" fill="url(#bg)"/>{stripes}
{"".join(spikes)}{"".join(tips)}
<path d="M160 480 Q512 650 864 480 L832 670 Q512 750 192 670 Z" fill="#f2b928"/>
<path d="M210 585 Q512 685 814 585" fill="none" stroke="#7a1f1f" stroke-width="24" stroke-dasharray="30 24"/>
<text x="512" y="884" text-anchor="middle" font-family="Avenir Next, Helvetica" font-weight="900" font-size="80" letter-spacing="10" fill="#fff3d6">LAMPUNG</text>
</g></svg>'''
open("tools/icon.svg", "w").write(svg)
