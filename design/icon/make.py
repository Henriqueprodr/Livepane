#!/usr/bin/env python3
"""Livepane icon variants in Katya's style. python3 design/icon/make.py → variants/*.svg, gallery.html, review.html"""
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from katya import *


def panes(cx, cy, pw, ph, gap, r, skew, fill, extra=""):
    """Four window panes (2×2) centred on (cx, cy), sheared like light thrown on a wall."""
    x0, y0 = -(pw + gap / 2), -(ph + gap / 2)
    rects = "".join(rr(x0 + i * (pw + gap), y0 + j * (ph + gap), pw, ph, r, f'fill="{fill}"') for i in (0, 1) for j in (0, 1))
    return f'<g transform="translate({cx} {cy}) skewX({skew})" {extra}>{rects}</g>'


def window_frame(cx, cy, w, h, bar, r, fill):
    """A window frame with a cross mullion, as one even-odd path (the panes are holes)."""
    x, y = cx - w / 2, cy - h / 2
    pw, ph = (w - 3 * bar) / 2, (h - 3 * bar) / 2
    pr = max(r - bar, 14)
    def rrp(x, y, w, h, r):
        return f"M{x + r} {y}H{x + w - r}A{r} {r} 0 0 1 {x + w} {y + r}V{y + h - r}A{r} {r} 0 0 1 {x + w - r} {y + h}H{x + r}A{r} {r} 0 0 1 {x} {y + h - r}V{y + r}A{r} {r} 0 0 1 {x + r} {y}Z"
    d = rrp(x, y, w, h, r)
    for i in (0, 1):
        for j in (0, 1):
            d += rrp(x + bar + i * (pw + bar), y + bar + j * (ph + bar), pw, ph, pr)
    return f'<path d="{d}" fill-rule="evenodd" fill="{fill}"/>'


@variant("window-light", "Window light", "Glyph", "tangerine", "Four frosted panes of sunlight, sheared the way the sun throws a window onto a wall.")
def _():
    p = PAL["tangerine"]
    defs = lin("bg", p) + frost_fill("fw", "#FFE9D6") + frost("f", p["tint"], .3, .5)
    body = f'<g filter="url(#f)">{panes(528, 500, 210, 236, 34, 34, -14, "url(#fw)")}</g>'
    return tile("url(#bg)", defs, body)


@variant("pane", "Pane", "Character", "lavender", "An arched two-pane window that looks back at you, one eye in each pane, rising from the bottom edge.")
def _():
    p = PAL["lavender"]
    defs = lin("bg", p) + ink_fill("ink") + gloss("g", "#D2C0FF", "#5B3BFF")
    w, top, gap = 500, 236, 30
    l, rgt, mid = 512 - w / 2, 512 + w / 2, 512
    arch = f'M{l} 1000V{top + w / 2}A{w / 2} {w / 2} 0 0 1 {rgt} {top + w / 2}V1000Z'
    mask = (f'<mask id="mull" maskUnits="userSpaceOnUse" x="0" y="0" width="1024" height="1024"><rect width="1024" height="1024" fill="#fff"/>'
            f'<rect x="{mid - gap / 2}" y="{top + 70}" width="{gap}" height="800" rx="{gap / 2}" fill="#000"/></mask>')
    body = (f'<g filter="url(#g)"><path d="{arch}" fill="url(#ink)" mask="url(#mull)"/></g>'
            + eyes("oval", 512, 560, gap=250, w=100, h=146))
    return tile("url(#bg)", defs + mask, body)


@variant("sunrise", "Sunrise", "Character", "bubblegum", "A frosted sun with soft rays and content eyes, rising up from below the edge.")
def _():
    p = PAL["bubblegum"]
    defs = lin("bg", p) + frost_fill("fw", "#FFEAF9") + frost("f", p["tint"], .3, .5)
    cx, cy, r = 512, 900, 300
    rays = ""
    for a in (-62, -31, 0, 31, 62):
        rays += f'<rect x="{cx - 30}" y="{cy - r - 150}" width="60" height="112" rx="30" transform="rotate({a} {cx} {cy})"/>'
    body = (f'<g filter="url(#f)" fill="url(#fw)"><circle cx="{cx}" cy="{cy}" r="{r}"/>{rays}</g>'
            + eyes("content", 512, 760, color=p["tint"], gap=190, w=112, h=150, stroke=11))
    return tile("url(#bg)", defs, body)


@variant("arch-light", "Arch light", "Glyph", "silver", "The patch of light an arched window throws on a pale wall, slanting down off the bottom edge.")
def _():
    p = PAL["silver"]
    w, top, gap = 380, 150, 34
    arch = f'M{-w / 2} 900V{top + w / 2 - 512}A{w / 2} {w / 2} 0 0 1 {w / 2} {top + w / 2 - 512}V900Z'
    mask = (f'<mask id="mullA" maskUnits="userSpaceOnUse" x="-1024" y="-1024" width="3072" height="3072"><rect x="-1024" y="-1024" width="3072" height="3072" fill="#fff"/>'
            f'<rect x="{-gap / 2}" y="-300" width="{gap}" height="1400" fill="#000"/><rect x="-600" y="60" width="1200" height="{gap}" fill="#000"/></mask>')
    defs = lin("bg", p) + emboss("e", p["tint"], .22)
    body = f'<g filter="url(#e)"><g transform="translate(560 512) skewX(-20)"><path d="{arch}" fill="#fff" mask="url(#mullA)"/></g></g>'
    return tile("url(#bg)", defs + mask, body)


@variant("dusk-window", "Dusk window", "Object", "dusk", "A frosted window frame at dusk: a warm sun low in one pane and a cloud bank over the sill.")
def _():
    p = PAL["dusk"]
    cd, cu = cloud_bank("cloud", .5, 905)
    defs = lin("bg", p) + frost_fill("fw", "#F1EEFF") + frost("f", p["tint"], .3, .5) + shadow("ss", "#C2410C", 8, 18, .35) + cd
    sun = '<circle cx="632" cy="624" r="92" fill="#FFC44D" filter="url(#ss)"/>'
    frame = f'<g filter="url(#f)">{window_frame(512, 500, 560, 600, 50, 70, "url(#fw)")}</g>'
    return tile("url(#bg)", defs, sun + frame + cu)


@variant("wall-light", "Wall light", "Object", "graphite", "Warm sheared panes of sunlight on a dark wall, with the sun's glow coming in from the top right.")
def _():
    p = PAL["graphite"]
    gd, gu = corner_glow("glow", "tr", "#8A4A16", .85, 620)
    defs = (lin("bg", p) + gd + lin("warm", [(0, "#FFF1D6", None), (1, "#FFC27A", None)])
            + blur("soft", 3) + shadow("glowDrop", "#FF9A3C", 0, 30, .55))
    light = panes(520, 540, 200, 226, 32, 26, -16, "url(#warm)")
    body = f'<g filter="url(#glowDrop)"><g filter="url(#soft)">{light}</g></g>'
    return tile("url(#bg)", defs, body, under=gu)


@variant("night-pane", "Night pane", "Object", "night", "A frosted window frame with a crescent moon and stars behind the glass.")
def _():
    p = PAL["night"]
    sd, su = night_sky(18, seed=11, moon=False)
    md, mu = crescent(410, 410, 58, "#fff", .95, mask_id="moon")
    defs = lin("bg", p) + frost_fill("fw", "#EEEAFF") + frost("f", p["tint"], .35, .4) + sd + md
    frame = f'<g filter="url(#f)">{window_frame(512, 524, 600, 640, 52, 74, "url(#fw)")}</g>'
    return tile("url(#bg)", defs, mu + frame, under=su)


@variant("blinds", "Blinds", "Glyph", "paper", "A flat warm sun seen through tilted blinds: one disc cut into slats.")
def _():
    p = PAL["paper"]
    slats = "".join(f'<rect x="0" y="{y}" width="1024" height="{h}" fill="#000"/>' for y, h in ((430, 26), (520, 34), (612, 42), (706, 50)))
    cut = ('<mask id="slats" maskUnits="userSpaceOnUse" x="0" y="0" width="1024" height="1024"><rect width="1024" height="1024" fill="#fff"/>'
           f'<g transform="rotate(-10 512 512)">{slats}</g></mask>')
    defs = lin("bg", p) + shadow("d", "#FF6A00", 14, 22, .25) + lin("sun", [(0, "#FF9A1F", None), (1, "#FF5A1F", None)]) + cut
    body = f'<g filter="url(#d)"><circle cx="512" cy="520" r="290" fill="url(#sun)" mask="url(#slats)"/></g>'
    return tile("url(#bg)", defs, body)


if __name__ == "__main__":
    main("Livepane")
