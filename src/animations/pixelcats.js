// Pixel Cats: two pixel-art cats in a sunny room (an animated WebP, 32 frames of half a second), from the T3 Code skin
// "pixelowe-koty" (t3skins.dev). Frames are decoded one at a time, only when the picture changes, onto a canvas that covers the
// screen, so it follows the wallpaper's clock, speed and pauses. Where ImageDecoder is missing (the screen saver's WebKit) the
// picture plays by itself instead.
import { CATS_WEBP } from "./pixelcats-art.js";

const bytes = () => Uint8Array.from(atob(CATS_WEBP), c => c.charCodeAt(0));

function cover(ctx, img, iw, ih) {
  const W = ctx.canvas.width, H = ctx.canvas.height, k = Math.max(W / iw, H / ih);
  ctx.drawImage(img, (W - iw * k) / 2, (H - ih * k) / 2, iw * k, ih * k);
}

export const CATS = {
  pixel: true,
  async setup(ctx, W, H, opts, env) {
    if (typeof ImageDecoder === "function") {
      const dec = new ImageDecoder({ data: bytes(), type: "image/webp" });
      await dec.tracks.ready;
      const n = dec.tracks.selectedTrack.frameCount, starts = [];
      let total = 0;
      for (let i = 0; i < n; i++) { const { image } = await dec.decode({ frameIndex: i, completeFramesOnly: true }); starts.push(total); total += (image.duration || 500000) / 1e6; image.close(); }
      return { dec, starts, total, shown: -1, busy: false, close: () => dec.close() };
    }
    const img = new Image(); img.src = "data:image/webp;base64," + CATS_WEBP;
    await img.decode().catch(() => {});
    return { img };
  },
  draw(s, ctx, t) {
    if (s.img) { cover(ctx, s.img, s.img.naturalWidth || 960, s.img.naturalHeight || 540); return; }
    const at = t % s.total;
    let i = s.starts.length - 1; while (i > 0 && s.starts[i] > at) i--;
    if (i === s.shown || s.busy) return;
    s.busy = true;
    s.dec.decode({ frameIndex: i }).then(({ image }) => {
      cover(ctx, image, image.displayWidth, image.displayHeight); image.close(); s.shown = i;
    }).catch(() => {}).finally(() => { s.busy = false; });
  },
};
