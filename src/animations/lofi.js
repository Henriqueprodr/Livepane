// Midnight Lo-Fi Studio: a pixel-art room at night (lamps, plants, a record player, fog drifting past the window), from the
// T3 Code skin "Midnight Lo-Fi Studio - Reference Edition" (t3skins.dev). Its layers are CSS backgrounds placed in pixels for
// a pane about 1000px tall, so kinds.js lays it out at that height and scales it to the screen.
import { LOFI_SKIN_CSS } from "./lofi-art.js";   // (its LOFI_PROPS, the animated custom properties, are registered by kinds.js)

export const LOFI_CSS = `.room { position: absolute; inset: 0; overflow: hidden; image-rendering: pixelated; }\n${LOFI_SKIN_CSS}`;
export const LOFI_HTML = `<div class="room"></div>`;
