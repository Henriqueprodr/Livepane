# Livepane icon brief

**The app in one sentence:** a live wallpaper for the Mac whose main scenes are sunlight falling through a window onto a wall, moving with the real sun where you are (plus ambient, scene and pixel-art animations).

**Metaphors (from what it does):**
- a patch of window-shaped light drifting across a wall
- a window that is alive (a pane with a face)
- the sun's path through the day
- a sun seen through window bars
- dusk and night outside the pane

Siblings so far: OpenDerive = Character / ice, BetterDock = Glyph / ember. Avoid those pairs.

| # | Variant | Family | Palette | Material | Breaks the tile |
|---|---|---|---|---|---|
| 1 | Window light: four frosted panes of light, sheared as sunlight throws them | Glyph | tangerine | frosted white | tilt (shear) |
| 2 | Pane: an arched two-pane window with one eye in each pane | Character | lavender | glossy black | bleeds off the bottom |
| 3 | Sunrise: a frosted sun with soft rays and content eyes, rising from below | Character | bubblegum | frosted white | bleeds off the bottom |
| 4 | Day arc: the sun riding a thick arc, the arc's feet running off the tile | Glyph | silver | embossed white | bleed |
| 5 | Dusk window: a frosted window frame, a warm sun low in one pane, clouds | Object | dusk | frosted white | cloud bank over the sill |
| 6 | Wall light: warm sheared panes of light cast on a dark wall, glow top-right | Object | graphite | warm frost | tilt (shear) |
| 7 | Night pane: a frosted window frame with a crescent and stars behind it | Object | night | frosted white | oversize frame |
| 8 | Sunspot: a big flat sun cut by a window cross | Glyph | paper | one flat colour | oversize |

Coverage: 2 Character, 3 Glyph, 3 Object; 8 palettes; light tiles (lavender, silver, paper), dark tile (graphite). No tile-as-object, no sticker.

**Targets:** `desktop/assets/icon.icns` (packager `icon:`), `desktop/assets/icon-1024.png`, `desktop/assets/icon.iconset/*`. `desktop/make-icons.swift` draws the old icon and the tray template; after apply it must only draw the tray template. `src/icon.js` (menu-bar mark, preview page) stays: it is a mono template, not the app icon.
