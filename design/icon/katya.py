#!/usr/bin/env python3
"""Shared drawing kit for app icons in Katya's style (see design-system.md in the katya-icon skill).

Vendored into each app repo as design/icon/katya.py. The app's design/icon/make.py only draws subjects:

    from katya import *

    @variant("slug", "Title", "Character", "lavender", "One line for the gallery.")
    def _():
        defs = lin("bg", PAL["lavender"]) + frost_fill("fw", "#F1ECFF") + frost("f", "#5B3BFF")
        body = '<path d="..." fill="url(#fw)" filter="url(#f)"/>' + eyes("oval", 512, 470)
        return tile("url(#bg)", defs, body)

    if __name__ == "__main__":
        main("AppName")

`python3 design/icon/make.py` writes variants/*.svg, gallery.html (for the owner) and review.html (a
contact sheet for self-review; render it with the skill's scripts/render.sh).

Canvas 1024; tile 824 at (100, 100), superellipse n=5. Every filter uses userSpaceOnUse over the full canvas
so blurs never clip.
"""
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "variants")

# ---------------------------------------------------------------- tile


def squircle(cx=512, cy=512, a=412, n=5.0, steps=240):
    pts = []
    for i in range(steps):
        t = 2 * math.pi * i / steps
        c, s = math.cos(t), math.sin(t)
        x = cx + a * math.copysign(abs(c) ** (2 / n), c)
        y = cy + a * math.copysign(abs(s) ** (2 / n), s)
        pts.append(f"{x:.1f} {y:.1f}")
    return "M" + " L".join(pts) + "Z"


SQ = squircle()
FULL = 'filterUnits="userSpaceOnUse" x="0" y="0" width="1024" height="1024"'


def tile(bg, defs, body, under=""):
    """The tile: drop shadow, fill, `under` (atmosphere), `body` (subject), sheen, light/dark rim. All clipped."""
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">
<defs>
<clipPath id="tile"><path d="{SQ}"/></clipPath>
<filter id="tileShadow" {FULL}><feDropShadow dx="0" dy="26" stdDeviation="22" flood-opacity=".2"/><feDropShadow dx="0" dy="9" stdDeviation="8" flood-opacity=".26"/></filter>
<linearGradient id="rimLight" gradientUnits="userSpaceOnUse" x1="0" y1="100" x2="0" y2="924"><stop offset="0" stop-color="#fff" stop-opacity=".8"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/></linearGradient>
<linearGradient id="rimDark" gradientUnits="userSpaceOnUse" x1="0" y1="100" x2="0" y2="924"><stop offset=".45" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".3"/></linearGradient>
<radialGradient id="sheen" gradientUnits="userSpaceOnUse" cx="512" cy="40" r="620"><stop offset="0" stop-color="#fff" stop-opacity=".16"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
{defs}
</defs>
<path d="{SQ}" fill="{bg}" filter="url(#tileShadow)"/>
<g clip-path="url(#tile)">
{under}
{body}
<rect x="0" y="0" width="1024" height="1024" fill="url(#sheen)"/>
<path d="{SQ}" fill="none" stroke="url(#rimLight)" stroke-width="9"/>
<path d="{SQ}" fill="none" stroke="url(#rimDark)" stroke-width="9"/>
</g>
</svg>
'''


# ---------------------------------------------------------------- gradients & palettes


def lin(id, stops, x1=0, y1=0, x2=0, y2=1):
    """Linear gradient. `stops` is [(offset, colour, opacity|None)], or a PAL entry (then direction comes from it)."""
    if isinstance(stops, dict):
        p = stops
        stops = [(0, p["top"], None), (1, p["bottom"], None)]
        if p.get("diagonal"):
            x1, y1, x2, y2 = 0, 0, 1, 1
    s = "".join(f'<stop offset="{o}" stop-color="{c}"{"" if a is None else f" stop-opacity=\"{a}\""}/>' for o, c, a in stops)
    return f'<linearGradient id="{id}" x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}">{s}</linearGradient>'


def radial(id, cx, cy, r, stops):
    s = "".join(f'<stop offset="{o}" stop-color="{c}"{"" if a is None else f" stop-opacity=\"{a}\""}/>' for o, c, a in stops)
    return f'<radialGradient id="{id}" gradientUnits="userSpaceOnUse" cx="{cx}" cy="{cy}" r="{r}">{s}</radialGradient>'


# design-system.md §4. `tint` is the hue used for frosted whites and shadows on that field.
PAL = {
    "lavender":  dict(top="#E9E1FF", bottom="#A98BFF", tint="#5B3BFF"),
    "violet":    dict(top="#B3A8FF", bottom="#5B3BFF", diagonal=True, tint="#3A1BB8"),
    "orchid":    dict(top="#D9B8FF", bottom="#9B3CFF", diagonal=True, tint="#6A1FC0"),
    "bubblegum": dict(top="#FFA6EC", bottom="#FF4FD6", tint="#E0179E"),
    "cherry":    dict(top="#FF3D7A", bottom="#FF1E3C", tint="#B0002A", corner="#FF4FD0"),
    "tangerine": dict(top="#FF7A00", bottom="#FF4A00", tint="#B33000"),
    "ice":       dict(top="#D8F1FF", bottom="#3E8BFF", tint="#2E6BE6"),
    "lagoon":    dict(top="#9EF0E2", bottom="#1FA3B8", tint="#0F7488"),
    "silver":    dict(top="#D7DAE0", bottom="#9A9EA8", tint="#5E636E"),
    "graphite":  dict(top="#3B3D44", bottom="#1E1F24", tint="#000000"),
    "ink":       dict(top="#141418", bottom="#050507", tint="#000000"),
    "paper":     dict(top="#FFFFFF", bottom="#F1F2F5", tint="#8A90A0", accent="#0A6CF0"),
    "night":     dict(top="#7B6BFF", bottom="#3A1BB8", tint="#24107A"),
    "dusk":      dict(top="#B79BE8", bottom="#6C7BEA", diagonal=True, tint="#3E3FC8"),
    "chalk":     dict(top="#FFFFFF", bottom="#ECEDEF", tint="#7C8090"),
    # dark bases; add their colour with edge_aurora() / aurora()
    "aurora":    dict(top="#07060A", bottom="#07060A", tint="#000000", blobs=["#FF3B1F", "#FFB000", "#2F5BFF", "#B35CFF"]),
    "ember":     dict(top="#07060A", bottom="#07060A", tint="#7A1A00", blobs=["#FF2A1A", "#FF8A00", "#FFC400", "#FF3B1F"]),
}
ACCENTS = dict(green="#34C759", red="#FF453A", yellow="#FFD60A", blue="#0A84FF")


def mix(a, b, t):
    """Blend two #RRGGBB colours; t=0 → a, t=1 → b. Use it to tint whites/shadows by the field."""
    pa = [int(a[i:i + 2], 16) for i in (1, 3, 5)]
    pb = [int(b[i:i + 2], 16) for i in (1, 3, 5)]
    return "#" + "".join(f"{round(x + (y - x) * t):02X}" for x, y in zip(pa, pb))


def frost_fill(id, tint="#F1ECFF"):
    """Milk-glass fill: white at the top, 3–6 % of the field hue at the bottom."""
    return lin(id, [(0, "#FFFFFF", None), (1, tint, None)])


def ink_fill(id, top="#1E1734", bottom="#2B1E55"):
    """Glossy-black fill: lit top, near-black middle, a hint of the field hue at the bottom."""
    return lin(id, [(0, top, None), (.5, "#09080F", None), (1, bottom, None)])


def iridescent(id, x1=300, y1=260, x2=720, y2=800, stops=("#BFE3FF", "#F4ECFF", "#FFC9A3")):
    """Iridescent stroke gradient along the glyph's diagonal (pearl / PP monogram material)."""
    s = "".join(f'<stop offset="{i / (len(stops) - 1):g}" stop-color="{c}"/>' for i, c in enumerate(stops))
    return f'<linearGradient id="{id}" gradientUnits="userSpaceOnUse" x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}">{s}</linearGradient>'


# ---------------------------------------------------------------- material filters


def frost(id, tint, shade_opacity=0.35, glow=0.45):
    """Frosted white: tinted shade inside the bottom edge, faint white glow outside."""
    return f'''<filter id="{id}" {FULL}>
  <feComponentTransfer in="SourceAlpha" result="inv"><feFuncA type="table" tableValues="1 0"/></feComponentTransfer>
  <feOffset in="inv" dy="-16"/><feGaussianBlur stdDeviation="14" result="o"/>
  <feFlood flood-color="{tint}" flood-opacity="{shade_opacity}"/><feComposite in2="o" operator="in"/>
  <feComposite in2="SourceAlpha" operator="in" result="shade"/>
  <feGaussianBlur in="SourceAlpha" stdDeviation="12" result="g"/>
  <feFlood flood-color="#FFFFFF" flood-opacity="{glow}"/><feComposite in2="g" operator="in" result="glow"/>
  <feOffset in="SourceAlpha" dy="14"/><feGaussianBlur stdDeviation="16" result="d"/>
  <feFlood flood-color="{tint}" flood-opacity=".28"/><feComposite in2="d" operator="in" result="drop"/>
  <feMerge><feMergeNode in="drop"/><feMergeNode in="glow"/><feMergeNode in="SourceGraphic"/><feMergeNode in="shade"/></feMerge>
</filter>'''


def gloss(id, rim, drop="#2A1560", blur=8, dy=12, strength=.9, drop_blur=18, drop_dy=18, drop_opacity=.45):
    """Glossy black: coloured specular rim along the top edge, soft tinted drop."""
    return f'''<filter id="{id}" {FULL}>
  <feComponentTransfer in="SourceAlpha" result="inv"><feFuncA type="table" tableValues="1 0"/></feComponentTransfer>
  <feOffset in="inv" dy="{dy}"/><feGaussianBlur stdDeviation="{blur}" result="o"/>
  <feFlood flood-color="{rim}" flood-opacity="{strength}"/><feComposite in2="o" operator="in"/>
  <feComposite in2="SourceAlpha" operator="in" result="rim"/>
  <feOffset in="SourceAlpha" dy="{drop_dy}"/><feGaussianBlur stdDeviation="{drop_blur}" result="d"/>
  <feFlood flood-color="{drop}" flood-opacity="{drop_opacity}"/><feComposite in2="d" operator="in" result="drop"/>
  <feMerge><feMergeNode in="drop"/><feMergeNode in="SourceGraphic"/><feMergeNode in="rim"/></feMerge>
</filter>'''


def shadow(id, color="#000", dy=10, blur=12, opacity=0.35):
    return f'''<filter id="{id}" {FULL}><feDropShadow dx="0" dy="{dy}" stdDeviation="{blur}" flood-color="{color}" flood-opacity="{opacity}"/></filter>'''


def inset(id, opacity=0.55):
    """Inner shadow from the top: makes a shape read as a recessed well."""
    return f'''<filter id="{id}" {FULL}>
  <feComponentTransfer in="SourceAlpha" result="inv"><feFuncA type="table" tableValues="1 0"/></feComponentTransfer>
  <feOffset in="inv" dy="10"/><feGaussianBlur stdDeviation="12" result="o"/>
  <feFlood flood-color="#000" flood-opacity="{opacity}"/><feComposite in2="o" operator="in"/>
  <feComposite in2="SourceAlpha" operator="in" result="in"/>
  <feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="in"/></feMerge>
</filter>'''


def bevel(id, edge="#000", edge_opacity=0.3):
    """Cut-out glyph: darker inner edge bottom-right, thin white highlight top-left, soft drop."""
    return f'''<filter id="{id}" {FULL}>
  <feComponentTransfer in="SourceAlpha" result="inv"><feFuncA type="table" tableValues="1 0"/></feComponentTransfer>
  <feOffset in="inv" dx="-5" dy="-7"/><feGaussianBlur stdDeviation="4" result="o"/>
  <feFlood flood-color="{edge}" flood-opacity="{edge_opacity}"/><feComposite in2="o" operator="in"/>
  <feComposite in2="SourceAlpha" operator="in" result="edge"/>
  <feOffset in="inv" dx="3" dy="4"/><feGaussianBlur stdDeviation="1.5" result="h"/>
  <feFlood flood-color="#fff" flood-opacity=".9"/><feComposite in2="h" operator="in"/>
  <feComposite in2="SourceAlpha" operator="in" result="hi"/>
  <feOffset in="SourceAlpha" dy="16"/><feGaussianBlur stdDeviation="18" result="d"/>
  <feFlood flood-color="#000" flood-opacity=".45"/><feComposite in2="d" operator="in" result="drop"/>
  <feMerge><feMergeNode in="drop"/><feMergeNode in="SourceGraphic"/><feMergeNode in="edge"/><feMergeNode in="hi"/></feMerge>
</filter>'''


def emboss(id, tint="#000", opacity=0.18):
    """Embossed white (silver tiles): soft drop and a faint top highlight."""
    return f'''<filter id="{id}" {FULL}>
  <feComponentTransfer in="SourceAlpha" result="inv"><feFuncA type="table" tableValues="1 0"/></feComponentTransfer>
  <feOffset in="inv" dy="6"/><feGaussianBlur stdDeviation="4" result="h"/>
  <feFlood flood-color="#fff" flood-opacity=".9"/><feComposite in2="h" operator="in"/>
  <feComposite in2="SourceAlpha" operator="in" result="hi"/>
  <feOffset in="inv" dy="-8"/><feGaussianBlur stdDeviation="8" result="o"/>
  <feFlood flood-color="{tint}" flood-opacity=".12"/><feComposite in2="o" operator="in"/>
  <feComposite in2="SourceAlpha" operator="in" result="sh"/>
  <feOffset in="SourceAlpha" dy="10"/><feGaussianBlur stdDeviation="14" result="d"/>
  <feFlood flood-color="{tint}" flood-opacity="{opacity}"/><feComposite in2="d" operator="in" result="drop"/>
  <feMerge><feMergeNode in="drop"/><feMergeNode in="SourceGraphic"/><feMergeNode in="sh"/><feMergeNode in="hi"/></feMerge>
</filter>'''


def blur(id, std):
    return f'<filter id="{id}" {FULL}><feGaussianBlur stdDeviation="{std}"/></filter>'


# ---------------------------------------------------------------- shapes


def rr(x, y, w, h, r, extra=""):
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" {extra}/>'


def sparkle(x, y, r, opacity=.8, fill="#fff"):
    """Four-point sparkle with pinched sides."""
    return f'<path d="M{x} {y - r}Q{x} {y} {x + r} {y}Q{x} {y} {x} {y + r}Q{x} {y} {x - r} {y}Q{x} {y} {x} {y - r}Z" fill="{fill}" opacity="{opacity}"/>'


def crescent(cx, cy, r, fill="#fff", opacity=1, cut=(0.42, -0.28), mask_id="cres"):
    """Thin crescent moon: a circle with an offset circle masked out. Returns (defs, element)."""
    dx, dy = cut[0] * r, cut[1] * r
    defs = (f'<mask id="{mask_id}" maskUnits="userSpaceOnUse" x="0" y="0" width="1024" height="1024">'
            f'<rect width="1024" height="1024" fill="#fff"/><circle cx="{cx + dx:.1f}" cy="{cy + dy:.1f}" r="{r * .9:.1f}" fill="#000"/></mask>')
    return defs, f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="{fill}" opacity="{opacity}" mask="url(#{mask_id})"/>'


def eyes(kind, cx, cy, color="#fff", gap=174, w=113, h=164, stroke=10, look=(0, 0)):
    """Character eyes centred on (cx, cy). kind: oval | sleepy | content | cyclops (design-system §6).

    Defaults are 0.11 × 0.16 of the tile, 0.17 tile apart. `look` nudges pupils/ovals (dx, dy).
    """
    lx, rx = cx - gap / 2 + look[0], cx + gap / 2 + look[0]
    y = cy + look[1]
    if kind == "oval":
        return f'<ellipse cx="{lx}" cy="{y}" rx="{w / 2}" ry="{h / 2}" fill="{color}"/><ellipse cx="{rx}" cy="{y}" rx="{w / 2}" ry="{h / 2}" fill="{color}"/>'
    if kind == "sleepy":  # half-moon, flat on top
        half = lambda x: f'<path d="M{x - w / 2} {y}H{x + w / 2}A{w / 2} {h * .38} 0 0 1 {x - w / 2} {y}Z" fill="{color}"/>'
        return half(lx) + half(rx)
    if kind == "content":  # closed arcs, smiling
        arc = lambda x: f'<path d="M{x - w / 2.4} {y}Q{x} {y + h * .3} {x + w / 2.4} {y}" fill="none" stroke="{color}" stroke-width="{stroke * 2.2}" stroke-linecap="round"/>'
        return arc(lx) + arc(rx)
    if kind == "cyclops":
        return f'<ellipse cx="{cx + w * .35 + look[0]}" cy="{y}" rx="{w * .62}" ry="{h * .5}" fill="{color}"/>'
    raise ValueError(kind)


def well(id, x, y, w, h, r=None, fill="#141519", lip=.12, opacity=.6):
    """Inset well (objects): a recessed pill with an inner shadow and a light bottom lip. Returns (defs, element)."""
    r = h / 2 if r is None else r
    defs = inset(id, opacity)
    el = (rr(x, y, w, h, r, f'fill="{fill}" filter="url(#{id})"')
          + rr(x, y + 2, w, h, r, f'fill="none" stroke="#fff" stroke-opacity="{lip}" stroke-width="3"'))
    return defs, el


# ---------------------------------------------------------------- atmosphere (pass as `under`)


def cloud_bank(id="cloud", opacity=.42, y=930):
    """2–3 blurred white ellipses across the bottom fifth. Returns (defs, under)."""
    return (blur(id, 40),
            f'<g filter="url(#{id})" fill="#fff" opacity="{opacity}"><ellipse cx="230" cy="{y}" rx="280" ry="100"/>'
            f'<ellipse cx="760" cy="{y + 30}" rx="320" ry="110"/><ellipse cx="520" cy="{y + 80}" rx="300" ry="80"/></g>')


def edge_aurora(colors=None, id="aurora", base="#07060A", std=80):
    """Colour pooled at the top and bottom rims, black centre (ember look). Returns (defs, under)."""
    c = colors or PAL["ember"]["blobs"]
    return (blur(id, std),
            f'<rect width="1024" height="1024" fill="{base}"/><g filter="url(#{id})">'
            f'<ellipse cx="640" cy="40" rx="420" ry="150" fill="{c[0]}"/><ellipse cx="880" cy="110" rx="200" ry="120" fill="{c[1]}"/>'
            f'<ellipse cx="200" cy="1000" rx="380" ry="160" fill="{c[2]}"/><ellipse cx="620" cy="1010" rx="360" ry="140" fill="{c[3]}"/></g>')


def aurora(colors=None, id="mesh", base="#07060A", std=90):
    """Full mesh: hot blobs melting into black from three corners (paper-plane look). Returns (defs, under)."""
    c = colors or PAL["aurora"]["blobs"]
    return (blur(id, std),
            f'<rect width="1024" height="1024" fill="{base}"/><g filter="url(#{id})">'
            f'<ellipse cx="140" cy="760" rx="260" ry="320" fill="{c[0]}"/><ellipse cx="260" cy="980" rx="280" ry="160" fill="{c[1]}"/>'
            f'<ellipse cx="940" cy="140" rx="300" ry="260" fill="{c[2]}"/><ellipse cx="820" cy="900" rx="260" ry="200" fill="{c[3]}" opacity=".8"/></g>')


def corner_glow(id="glow", corner="tr", color="#7A3A12", opacity=.9, r=560):
    """One radial glow in a single corner of an ink/graphite tile. Returns (defs, under)."""
    cx, cy = {"tl": (94, 90), "tr": (930, 90), "bl": (94, 934), "br": (930, 934)}[corner]
    return (radial(id, cx, cy, r, [(0, color, opacity), (1, color, 0)]),
            f'<rect width="1024" height="1024" fill="url(#{id})"/>')


def night_sky(n=16, seed=7, avoid=None, moon=True):
    """Tiny sparkles and dots at 40–70 % white, plus an optional crescent top-left. Returns (defs, under).

    `avoid` = (cx, cy, r): keep stars out of the subject's silhouette.
    """
    s, out = seed, []
    def rnd():
        nonlocal s
        s = (s * 1103515245 + 12345) & 0x7FFFFFFF
        return s / 0x7FFFFFFF
    tries = 0
    while len(out) < n and tries < n * 30:
        tries += 1
        x, y = 150 + rnd() * 724, 140 + rnd() * 520
        if avoid and math.hypot(x - avoid[0], y - avoid[1]) < avoid[2]:
            continue
        if moon and x < 330 and y < 330:
            continue
        r, op = 3 + rnd() * 10, .4 + rnd() * .3
        out.append(sparkle(round(x), round(y), round(r), round(op, 2)) if rnd() > .45 else f'<circle cx="{x:.0f}" cy="{y:.0f}" r="{r / 3.5:.1f}" fill="#fff" opacity="{op:.2f}"/>')
    defs, m = crescent(250, 250, 50, "#fff", .9, mask_id="skyMoon") if moon else ("", "")
    return defs, "".join(out) + m


# ---------------------------------------------------------------- variants + gallery

V = []


def variant(slug, title, family, palette, note, round=1):
    """Register a variant. `family` is Character | Glyph | Object; `palette` is a PAL name (or a short mix)."""
    def wrap(fn):
        V.append(dict(slug=slug, title=title, family=family, palette=palette, note=note, round=round, svg=fn()))
        return fn
    return wrap


GALLERY = """<!doctype html><html><head><meta charset="utf-8"><title>{app} icon variants</title>
<style>
:root{{font:15px/1.45 -apple-system,BlinkMacSystemFont,sans-serif;color:#e9e9ee;background:#0d0d10}}
body{{margin:0;padding:40px 48px 80px}}
h1{{font-size:28px;margin:0 0 4px}} p.lead{{color:#9b9ba6;margin:0 0 32px;max-width:900px}}
h3{{font-size:15px;color:#9b9ba6;font-weight:600;margin:36px 0 14px}}
.grid{{display:grid;grid-template-columns:repeat(auto-fill,minmax(520px,1fr));gap:28px}}
.card{{background:#17171c;border:1px solid #26262d;border-radius:22px;padding:24px}}
.card h2{{font-size:19px;margin:0}} .tag{{display:inline-block;font-size:12px;color:#c9c9d6;background:#26262e;border-radius:99px;padding:2px 10px;margin:6px 6px 0 0}}
.card p{{color:#a7a7b3;margin:10px 0 16px}}
.row{{display:flex;align-items:flex-end;gap:18px}}
.big{{width:256px;height:256px}}
.sizes{{display:flex;align-items:flex-end;gap:14px}}
.dock{{display:flex;align-items:center;gap:14px;margin-top:18px;padding:12px 18px;border-radius:24px}}
.dock.light{{background:linear-gradient(135deg,#f3e8ff,#d7e6ff 60%,#fde7d6)}}
.dock.dark{{background:linear-gradient(135deg,#1d1b2e,#0e1726 60%,#26150f)}}
.dock .slot{{width:64px;height:64px;border-radius:15px;background:rgba(255,255,255,.18)}}
.dock.dark .slot{{background:rgba(255,255,255,.08)}}
.num{{font:700 13px ui-monospace,monospace;color:#7d7d8a}}
.wall{{display:grid;grid-template-columns:repeat(4,1fr);gap:24px;margin:8px 0 40px;padding:28px;border-radius:22px;background:#000}}
.wall figure{{margin:0;text-align:center;color:#7d7d8a;font:600 13px ui-monospace,monospace}}
.wall img{{width:100%;display:block}}
</style></head><body>
<h1>{app}: icon variants</h1>
<p class="lead">Drawn in Katya's style (<code>katya-icon</code> skill, <code>references/design-system.md</code>). Every one is original, generated from <code>design/icon/make.py</code>.
Each card shows the icon at 256, 64, 32 and 16&nbsp;px and in a light and a dark Dock. Tell Claude the number you want, or mix and match (e.g. "3, but in the ice palette").</p>
<div class="wall">{wall}</div>
{rounds}
</body></html>"""

CARD = """<div class="card"><span class="num">#{n}</span><h2>{title}</h2>
<span class="tag">{family}</span><span class="tag">{palette}</span><p>{note}</p>
<div class="row"><img class="big" src="variants/{slug}.svg"><div class="sizes">
<img src="variants/{slug}.svg" width="64"><img src="variants/{slug}.svg" width="32"><img src="variants/{slug}.svg" width="16"></div></div>
<div class="dock light"><div class="slot"></div><img src="variants/{slug}.svg" width="64"><div class="slot"></div><div class="slot"></div></div>
<div class="dock dark"><div class="slot"></div><img src="variants/{slug}.svg" width="64"><div class="slot"></div><div class="slot"></div></div>
</div>"""

# Self-review sheet: each variant big, then 64/32/16 on light and dark. Rendered to one PNG for Claude to look at.
REVIEW = """<!doctype html><html><head><meta charset="utf-8"><style>
body{{margin:0;padding:24px;background:#000;font:600 22px ui-monospace,monospace;color:#bbb;width:{width}px}}
.g{{display:grid;grid-template-columns:repeat(2,1fr);gap:24px}}
.c{{display:flex;gap:18px;align-items:center;background:#111;padding:16px;border-radius:18px}}
.c>img{{width:300px;height:300px}}
.s{{display:flex;flex-direction:column;gap:10px}}
.st{{display:flex;gap:14px;align-items:center;padding:10px 14px;border-radius:14px}}
.l{{background:#e9e4f2}} .d{{background:#1b1b22}}
</style></head><body><div class="g">{cells}</div></body></html>"""

CELL = """<div class="c"><img src="variants/{slug}.svg"><div class="s"><div>#{n} {slug}</div>
<div class="st l"><img src="variants/{slug}.svg" width="64"><img src="variants/{slug}.svg" width="32"><img src="variants/{slug}.svg" width="16"></div>
<div class="st d"><img src="variants/{slug}.svg" width="64"><img src="variants/{slug}.svg" width="32"><img src="variants/{slug}.svg" width="16"></div></div></div>"""


def main(app):
    os.makedirs(OUT, exist_ok=True)
    only = sys.argv[1:]  # optional slugs to (re)write; the gallery always lists everything
    for v in V:
        if not only or v["slug"] in only:
            with open(os.path.join(OUT, v["slug"] + ".svg"), "w") as f:
                f.write(v["svg"])
    numbered = [dict(v, n=i + 1) for i, v in enumerate(V)]
    rounds = sorted({v["round"] for v in V}, reverse=True)
    blocks = []
    for r in rounds:
        cards = "".join(CARD.format(**v) for v in numbered if v["round"] == r)
        head = f"<h3>Round {r}</h3>" if len(rounds) > 1 else ""
        blocks.append(f'{head}<div class="grid">{cards}</div>')
    wall = "".join(f'<figure><img src="variants/{v["slug"]}.svg" title="#{v["n"]} {v["title"]}"><figcaption>#{v["n"]} {v["title"]}</figcaption></figure>' for v in numbered)
    with open(os.path.join(HERE, "gallery.html"), "w") as f:
        f.write(GALLERY.format(app=app, wall=wall, rounds="".join(blocks)))
    width = 1560
    with open(os.path.join(HERE, "review.html"), "w") as f:
        f.write(REVIEW.format(width=width, cells="".join(CELL.format(**v) for v in numbered)))
    height = 48 + ((len(V) + 1) // 2) * 356
    print(f"{len(V)} variants -> {OUT}")
    print(f"review sheet: review.html ({width + 48}x{height})")
    for v in numbered:
        print(f"  #{v['n']} {v['title']} — {v['family']} / {v['palette']} — {v['note']}")


if __name__ == "__main__":
    print(__doc__)
