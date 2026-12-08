# Demo data

`scripts/demo.sh` runs the built app on a fresh copy of `demo/settings.json` in a temporary folder
(`LIVEPANE_DATA_DIR`), so screenshots and recordings never show anyone's own place or settings.

- The demo starts on **Komorebi** in Lisbon, following the sun.
- A run on another data folder never touches the desktop picture, Wallpaper settings, the screen saver,
  the login item or the ⌃⌥⌘L shortcut; those stay with your everyday Livepane.
- Quit your everyday Livepane first, so the two wallpapers don't stack on the desktop.

Examples while it runs: pick another wallpaper from its menu-bar panel, or start it on a scene with
`LIVEPANE_DEMO_SCENE=nebula scripts/demo.sh`.
