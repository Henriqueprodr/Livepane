// Koi Pond as page content: the pond picture with its vignette, and (optionally) the frog sitting on a lily pad.
import { POND_SVG, FROG_SVG } from "./koipond-art.js";

// The frog sprite: frames 0-3 are idle (sit, blink, look, breathe), 4-6 a hop. Its theme switched frames with background
// positions on a 36x27 box; here the whole strip slides inside a 24x18 window, with the same timings.
const frogInner = FROG_SVG.replace(/^<svg[^>]*>/, "").replace(/<\/svg>\s*$/, "");
const FROG = `<g class='fgb'><svg x='213' y='88' width='24' height='18' viewBox='0 0 24 18' overflow='hidden'><g class='fgs'>${frogInner}</g></svg></g>`;

export const KOI_CSS = `
.bg { position: absolute; inset: 0; background: #1a4d57; image-rendering: pixelated; }
.bg > svg { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
.bg::after { content: ""; position: absolute; inset: 0; pointer-events: none;
  background:
    radial-gradient(ellipse 58% 48% at 30% 24%, rgba(110, 230, 215, 0.08), transparent 70%),
    radial-gradient(ellipse 85% 85% at 50% 50%, transparent 48%, rgba(3, 12, 20, 0.42) 100%); }
.fgb { transform-box: fill-box; transform-origin: 50% 100%; animation: fg-breathe 2.1s ease-in-out infinite alternate; }
.fgs { animation: fg-idle 4.2s step-end infinite; }
@keyframes fg-idle {
  0% { transform: translateX(0); } 30% { transform: translateX(-24px); } 36% { transform: translateX(-48px); }
  50% { transform: translateX(-24px); } 56% { transform: translateX(0); } 80% { transform: translateX(-72px); } 84% { transform: translateX(0); }
}
@keyframes fg-breathe { to { transform: scale(1.02, 0.98); } }
`;

export const koiHtml = opts => `<div class="bg">${POND_SVG.replace("<!--FROG-->", opts && opts.frog === false ? "" : FROG)}</div>`;
