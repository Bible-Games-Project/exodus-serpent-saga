import { useEffect, useRef } from "react";
import mask from "@/assets/home-waves-mask.png";

/**
 * Gentle motion for the two walls of water on the home cover: a copy of the
 * cover, cut to the water by home-waves-mask.png (soft edges, Moses left out),
 * drawn in thin rows that sway a couple of pixels from side to side.
 * Sits exactly over `.cover-bg`; off when the player prefers reduced motion.
 */
export function HomeWaves({ src }: { src: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const W = canvas.width, H = canvas.height;
    let raf = 0, stopped = false, layer: HTMLCanvasElement | null = null, last = 0;
    const load = (url: string) => new Promise<HTMLImageElement>((ok, fail) => { const i = new Image(); i.onload = () => ok(i); i.onerror = fail; i.src = url; });
    Promise.all([load(src), load(mask)]).then(([img, m]) => {
      if (stopped) return;
      layer = document.createElement("canvas");
      layer.width = W; layer.height = H;
      const l = layer.getContext("2d")!;
      l.drawImage(img, 0, 0, W, H);
      l.globalCompositeOperation = "destination-in";
      l.imageSmoothingEnabled = true;
      l.drawImage(m, 0, 0, W, H);
      raf = requestAnimationFrame(frame);
    }).catch(() => {});
    const ROW = 3;
    function frame(now: number) {
      if (stopped || !layer) return;
      raf = requestAnimationFrame(frame);
      if (now - last < 33) return; // ~30 fps is plenty for a slow sway
      last = now;
      const t = now / 1000;
      ctx!.clearRect(0, 0, W, H);
      for (let y = 0; y < H; y += ROW) {
        const dx = 2.2 * Math.sin(y * 0.03 - t * 1.2) + 0.9 * Math.sin(y * 0.09 + t * 1.9);
        ctx!.drawImage(layer, 0, y, W, ROW, dx, y, W, ROW);
      }
    }
    return () => { stopped = true; cancelAnimationFrame(raf); };
  }, [src]);
  return <canvas ref={ref} width={1920} height={1080} aria-hidden="true" className="cover-bg pointer-events-none" />;
}
