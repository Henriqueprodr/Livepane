# Third-party notices

Livepane's own code is MIT-licensed (see [LICENSE](LICENSE)). These parts come from other people and keep their own terms. Licence texts are in [LICENSES/](LICENSES/).

| Component | Source | Licence | Files |
|---|---|---|---|
| Liquid Orb shader | [Open WebUI](https://github.com/open-webui/open-webui), `VoiceOrb.svelte` | Open WebUI License ([text](LICENSES/Open-WebUI-License.txt)) | `src/animations/orb.js` |
| Hillside video | [Open WebUI](https://github.com/open-webui/open-webui), `static/assets/welcome.mp4` (re-encoded, 720p) | Open WebUI License | `src/animations/media/hillside.mp4`, `hillside.webp` |
| Nyx, Rainy Window, Midnight Lo-Fi Studio, Pixel Cats | T3 Code skins shared on [t3skins.dev](https://www.t3skins.dev) | No licence published; adapted with credit. They will be removed if their authors ask. | `src/animations/{nyx,nyx-art,rainywindow,rainywindow-art,lofi,lofi-art,pixelcats,pixelcats-art}.js`, `src/animations/media/pixelowe-koty.webp`, `dev/convert-skins.mjs` |
| Instrument Sans | [google/fonts](https://github.com/google/fonts/tree/main/ofl/instrumentsans) | SIL OFL 1.1 ([text](LICENSES/OFL-InstrumentSans.txt)) | `src/fonts/InstrumentSans.woff2` |
| Hedvig Letters Serif | [google/fonts](https://github.com/google/fonts/tree/main/ofl/hedviglettersserif) | SIL OFL 1.1 ([text](LICENSES/OFL-HedvigLettersSerif.txt)) | `src/fonts/HedvigLettersSerif.woff2` |
| Electron | [electron/electron](https://github.com/electron/electron) | MIT | the packaged app (not in this repo) |
| Weather data | [Open-Meteo](https://open-meteo.com) API, fetched only when Settings › Weather › Live overcast is on (or Check Now is pressed) | CC BY 4.0 (data) | — |

Nebula, Midnight Halftone and Koi Pond are adapted from themes Livepane's author made for Open WebUI; they are the author's own work and are MIT-licensed here.

The Open WebUI License asks that redistributions keep its copyright notice and licence and do not remove "Open WebUI" branding. Livepane credits Open WebUI by name next to these animations in Settings → About and shows the full licence there.
