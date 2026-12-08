# Livepane: corrections to the site entry (`~/projects/open_source/src/data/apps.ts`, slug `livepane`)

The current entry describes a different app (a video/Metal wallpaper engine). What the code actually is:

| Field | Site says | Should say |
|---|---|---|
| name, repo.name | LivePane | **Livepane** (the app, its data folder, saver and repo all use this) |
| category | Wallpaper Engine | Wallpaper |
| tagline / description / valueProp | video loops, live Metal shaders, multi-display sync | Sunlight on a wall that follows the real sun, plus ambient, scene and pixel-art wallpapers; screen saver and lock screen (see `app.json`) |
| arch | Apple Silicon & Intel | Universal (one app) |
| minMacOS | macOS 14+ | **macOS 13+** (LSMinimumSystemVersion 13.0) |
| capabilities | Videos and shaders · Multiple displays "kept in sync" · Pauses behind full-screen apps / covered desktop · Hardware video decoding | There's one video wallpaper (Hillside), and WebGL is used for Liquid Orb; there are no Metal shaders. Each display gets its own wallpaper, but nothing stretches or syncs a scene across screens. Livepane pauses on sleep and screen lock, and "Hold still on battery" is an option. It doesn't check for full-screen apps or occlusion. |
| underTheHood | NSWindow + AVFoundation + VideoToolbox + Metal + CADisplayLink + IOKit | Electron windows at desktop level, canvas/CSS/SVG/WebGL/video, NOAA sun position, Swift `.saver` + helper, Open-Meteo |
| fallback | "In development" | 0.1.0 release notes (see `app.json`) |
