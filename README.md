<p align="center">
  <img src="docs/media/icon.png" width="96" height="96" alt="Livepane icon">
</p>

<h1 align="center">Livepane</h1>
<p align="center">Live wallpapers for your Mac: sunlight on a wall that follows the real sun.</p>
<p align="center">
  <a href="https://github.com/Henriqueprodr/Livepane/releases/latest"><img alt="Release" src="https://img.shields.io/github/v/release/Henriqueprodr/Livepane"></a>
  <img alt="macOS" src="https://img.shields.io/badge/macOS-13%2B-black">
  <img alt="License" src="https://img.shields.io/badge/license-MIT-blue">
</p>

<p align="center"><img src="docs/media/demo.gif" alt="Livepane demo" width="800"></p>

Livepane puts a living picture behind your desktop icons. Its main scenes are sunlight falling through a window onto a plaster wall. The patch of light moves, warms and fades with the real sun where you are, and it turns soft when the sky is overcast. There are also slow ambient pieces, small moving scenes and pixel-art rooms. The same picture can be your screen saver and lock screen.

> **Unofficial rebuild.** Livepane is an independent, open-source project inspired by [Sunstill](https://sunstill.app/). It is not affiliated with or endorsed by Sunstill, and it contains none of Sunstill's code or assets. See [DISCLAIMER.md](DISCLAIMER.md).

## Features
- **26 wallpapers in four collections:**
  - *Light & Shadow* (16 sunlit windows: blinds, shoji, a jali lattice, leaves, a prism, rain on the pane…)
  - *Ambient* (Nebula, Midnight Halftone, Liquid Orb)
  - *Scenes* (Koi Pond, Hillside)
  - *Pixel* (Midnight Lo-Fi Studio, Rainy Window, Nyx, Pixel Cats, Lighthouse)
- **Follows the sun.**
  - The light is placed from the sun's real position for your place and time, using NOAA's solar equations; that covers polar days and nights.
  - A slider in the menu shows the wall at any minute of the day.
- **Weather:** "Live overcast" checks the cloud cover where you are every 30 minutes and softens the light when it's cloudy.
- **Menu-bar panel:** pick a wallpaper, scrub through the day, toggle overcast.
- **Settings:**
  - frame rate and render quality
  - brightness, warmth, shadow softness, plaster grain and motion speed
  - a different wallpaper per display
  - rotation (hourly, daily or at login, optionally shuffled)
  - hold still on battery
- **Screen saver and lock screen:**
  - an optional screen saver showing the current picture
  - "Lock with wallpaper" (⌃⌥⌘L) starts it and locks the Mac behind it
- **System Settings integration:**
  - an optional "Livepane" section in System Settings › Wallpaper, so the lock screen can show the same picture
  - an option to keep macOS's own desktop picture in step, so switching Spaces never flashes another image
- **Light on resources:** moving wallpapers draw at 20 fps by default, still ones far less often, and drawing pauses while the Mac sleeps or the screen is locked.

## Install
```sh
brew install --cask henriqueprodr/tap/livepane
```
Or download `Livepane-<version>.zip` from [Releases](https://github.com/Henriqueprodr/Livepane/releases/latest) and drag **Livepane.app** to Applications. It's one universal app for Apple silicon and Intel.

**First launch:** builds are ad-hoc signed, not notarized, so macOS will say it "can't verify the developer". Right-click the app → **Open** → **Open**, or run:
```sh
xattr -dr com.apple.quarantine /Applications/Livepane.app
```
Livepane lives in the menu bar (no Dock icon). Open its menu to pick a wallpaper, or open **Settings…** from there.

## Permissions
| Permission | Why | Without it |
|---|---|---|
| Location (optional) | "Use My Location" in Settings › Time & Place, to put the sun where you are | Livepane guesses a city from your time zone; you can pick any city or enter coordinates |
| Screen saver (you choose it) | System Settings › Screen Saver must have Livepane selected for the screen saver and "Lock with wallpaper" | Apple's screen saver plays instead. Settings shows a **Choose…** button that opens the right pane. |

Livepane needs no Accessibility, Screen Recording or Automation access.

## Configuration
Everything is in **Settings**:

| Pane | What's in it |
|---|---|
| General | Open at login, clock, Wallpaper-settings section, desktop picture, screen saver, Lock with wallpaper, frame rate, render quality, hold still on battery |
| Wallpaper | Every wallpaper and its own options, Overcast |
| Adjust | Brightness, warmth, softness, grain, speed |
| Displays | A wallpaper per display |
| Time & Place | Follow the sun, the time shown, city or coordinates |
| Weather | Live overcast and its threshold |
| Rotation | Change the wallpaper hourly, daily or at login, and which wallpapers take part |
| About | Credits and licences |

`LIVEPANE_DEBUG=1` writes a debug log to `~/Library/Application Support/Livepane/debug.log`.

## Privacy
Livepane has no account, no analytics and no tracking.

**Network:** the only request it ever makes is to [Open-Meteo](https://open-meteo.com) for cloud cover. That happens only while **Live overcast** is on, or when you press **Check Now**. The request sends your place's coordinates, rounded to about a kilometre.

**Files it keeps:**
| What | Where |
|---|---|
| Settings and the stills it shows | `~/Library/Application Support/Livepane` |
| One picture per wallpaper, while "Show in Wallpaper settings" is on | `~/Pictures/Livepane` |
| The screen saver, while it is on | `~/Library/Screen Savers/Livepane.saver` |

**System Settings:**
- While "Show in Wallpaper settings" is on, Livepane adds its own entry to the Wallpaper settings. It keeps a backup of the wallpaper index first.
- Turning the screen saver off removes the saver and gives Apple's default screen saver back.

## Build from source
Requirements: macOS 13+, Node 20+, and Xcode or the Command Line Tools (for `swiftc`).
```sh
git clone https://github.com/Henriqueprodr/Livepane.git
cd Livepane
npm run build                  # → release/Livepane-darwin-<arch>/Livepane.app (installs desktop/ deps on first run)
npm run build -- --universal --zip   # what the release workflow runs → release/Livepane-<version>.zip
npm run build -- --install           # also copies the app to /Applications
```
`npm run build` also writes `dist/`, a browser preview of the wallpaper and its menu panel. Serve it with `python3 dev/serve.py` (port 5178) and open `http://127.0.0.1:5178/src/`. `dev/animations.html?id=<animation>` shows one animation full screen.

Signing defaults to ad hoc. To sign with your own identity: `CODESIGN_IDENTITY="Apple Development: …" npm run build`.

## Contributing
See [CONTRIBUTING.md](CONTRIBUTING.md). Bugs and ideas → [Issues](https://github.com/Henriqueprodr/Livepane/issues).

## Credits
- **Liquid Orb** (shader) and **Hillside** (video) are adapted from [Open WebUI](https://github.com/open-webui/open-webui) under the Open WebUI License.
- **Nyx, Rainy Window, Midnight Lo-Fi Studio and Pixel Cats** are adapted from T3 Code skins shared on [t3skins.dev](https://www.t3skins.dev).
- Fonts: Instrument Sans and Hedvig Letters Serif (SIL OFL), used on the preview page.
- Weather by [Open-Meteo](https://open-meteo.com).

Details and licences: [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

## License
MIT © 2026 Henrique Rodrigues, for Livepane's own code and artwork. Third-party parts keep their own licences (see above).
