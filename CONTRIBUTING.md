# Contributing to Livepane

Thanks for helping! Small, focused pull requests are easiest to review.

## Setup
```sh
git clone https://github.com/Henriqueprodr/Livepane.git && cd Livepane
npm run build          # installs desktop/ dependencies on first run, then builds dist/ and the app
python3 dev/serve.py   # browser preview at http://127.0.0.1:5178/src/
```
Builds are ad-hoc signed by default. After each rebuild, macOS may ask again for Location because the signature changed. Signing with your own `CODESIGN_IDENTITY` avoids that.

## Project layout
| Path | What it is |
|---|---|
| `src/` | Everything you see. It's plain ES modules with no framework and no bundler, and it's shared by the app, the browser preview and the screen saver. |
| `src/render.js`, `sun.js`, `scenes.js`, `wall.js` | The Light & Shadow renderer: the sun's position, the sixteen window "gobos", and the wall |
| `src/animations/` | Every other wallpaper. `catalog.js` lists them as data; `kinds.js` maps each one to the code that draws it. |
| `src/settings.*`, `panel*`, `app-*.js` | The Settings window, the menu-bar panel and the wallpaper window |
| `desktop/main.mjs` | The Electron main process: wallpaper windows per display, the tray, settings storage, rotation, weather, screen saver and desktop-picture handling |
| `desktop/native/` | `LivepaneSaver.swift` (the `.saver` bundle) and `desktop-picture.swift` (a helper for desktop pictures and the Wallpaper/Screen Saver stores) |
| `scripts/build.mjs` | Builds `dist/`, the screen saver (with a small bundler for the shared modules), the helper, and the app |
| `dev/` | The preview server, `animations.html`, `sheet.html`, CPU measurement scripts, and the T3 skin converter |
| `design/icon/` | The app icon: `make.py` draws the variants and `Livepane.svg` is the master |

To add a wallpaper:
1. Add an entry to `src/animations/catalog.js`.
2. Add its drawing code to `src/animations/kinds.js`. The build fails if a catalog entry has no drawing code.
3. Check it in `dev/animations.html?id=<id>`.

## Guidelines
- Run `npm run build` before opening a PR. CI runs the same command.
- Keep CPU use low: `dev/cpu.sh <id>…` measures what a wallpaper costs.
- Keep personal data out of commits.
- Credit third-party art in `THIRD_PARTY_NOTICES.md`, and only add it if its licence allows redistribution.
- Describe user-visible changes in `CHANGELOG.md` under *Unreleased*.
- UI changes: include a screenshot or short clip in the PR.

## Releasing (maintainers)
1. Bump `version` in `desktop/package.json`. It's the only version source; the app and the screen saver both read it. Move the *Unreleased* notes in `CHANGELOG.md`.
2. `git tag vX.Y.Z && git push origin vX.Y.Z`. The release workflow builds the universal zip and attaches it with `SHA256SUMS.txt`.
3. Update `version` and `sha256` in `Casks/livepane.rb` in `henriqueprodr/homebrew-tap` (template: `packaging/homebrew/livepane.rb`).
