import { useEffect, useRef } from "react";
import mask from "@/assets/home-cover-water.png";

/**
 * Living home cover (sits exactly over `.cover-bg`, 1920x1080 stage space):
 * - the two walls of water, cut out by home-cover-water.png (soft alpha, Moses
 *   and the sky left out), drawn in thin rows that sway side to side;
 * - dark fish silhouettes swimming inside the walls (clipped to the mask);
 * - glints twinkling on the water and spray blown off the crests;
 * - wind: sand grains blowing along the ground and faint gusts in the sky.
 * ~30 fps; off when the player prefers reduced motion.
 */
const W = 1920, H = 1080;
const rand = (a: number, b: number) => a + Math.random() * (b - a);

type Fish = { x: number; y: number; vx: number; size: number; phase: number; wob: number; zone: number; alpha: number };
type Dot = { x: number; y: number; vx: number; vy: number; life: number; max: number; size: number };

// Where fish swim: [x0, x1, y0, y1] of each wall (the mask hides what falls outside the water).
const ZONES: [number, number, number, number][] = [
  [-60, 300, 90, 660],
  [560, 1130, 430, 820],
  [1380, 1980, 430, 850],
];

export function HomeWaves({ src }: { src: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let raf = 0, stopped = false, last = 0;
    let water: HTMLCanvasElement | null = null, maskImg: HTMLImageElement | null = null;
    const fishLayer = document.createElement("canvas");
    fishLayer.width = W / 2; fishLayer.height = H / 2;
    const fctx = fishLayer.getContext("2d")!;
    let wet: [number, number][] = []; // solid water points (glints)
    let crests: [number, number][] = []; // top edge of each wall (spray)
    const ROW = 4;
    const rows: [number, number, number][] = []; // [y, x0, x1] of each row that has water

    const load = (url: string) => new Promise<HTMLImageElement>((ok, fail) => { const i = new Image(); i.onload = () => ok(i); i.onerror = fail; i.src = url; });
    Promise.all([load(src), load(mask)]).then(([img, m]) => {
      if (stopped) return;
      maskImg = m;
      water = document.createElement("canvas");
      water.width = W; water.height = H;
      const l = water.getContext("2d")!;
      l.drawImage(img, 0, 0, W, H);
      l.globalCompositeOperation = "destination-in";
      l.drawImage(m, 0, 0, W, H);
      // One read of the small mask to know where the water is.
      const probe = document.createElement("canvas");
      probe.width = m.width; probe.height = m.height;
      const p = probe.getContext("2d", { willReadFrequently: true })!;
      p.drawImage(m, 0, 0);
      const a = p.getImageData(0, 0, m.width, m.height).data, k = W / m.width;
      for (let y = 0; y < m.height; y += 6) for (let x = 0; x < m.width; x += 6) if (a[(y * m.width + x) * 4 + 3] > 240) wet.push([x * k, y * k]);
      for (let x = 0; x < m.width; x += 4) {
        for (let y = 0; y < m.height * 0.85; y++) {
          if (a[(y * m.width + x) * 4 + 3] > 200) { if (y > 4) crests.push([x * k, y * k]); break; }
        }
      }
      for (let y = 0; y < H; y += ROW) {
        const my = Math.min(m.height - 1, Math.floor(y / k));
        let x0 = -1, x1 = -1;
        for (let x = 0; x < m.width; x++) if (a[(my * m.width + x) * 4 + 3] > 8) { if (x0 < 0) x0 = x; x1 = x; }
        if (x0 >= 0) rows.push([y, Math.max(0, x0 * k - 8), Math.min(W, (x1 + 1) * k + 8)]);
      }
      raf = requestAnimationFrame(frame);
    }).catch(() => {});

    const newFish = (zone: number, anywhere: boolean): Fish => {
      const [x0, x1, y0, y1] = ZONES[zone];
      const right = Math.random() < 0.5;
      const size = Math.random() < 0.18 ? rand(56, 84) : rand(22, 42);
      return {
        zone, size, phase: rand(0, 6.28), wob: rand(2, 4.5),
        x: anywhere ? rand(x0, x1) : right ? x0 - 60 : x1 + 60,
        y: rand(y0, y1),
        vx: (right ? 1 : -1) * rand(22, 48) * (size > 45 ? 0.6 : 1),
        alpha: rand(0.38, 0.55),
      };
    };
    const fish: Fish[] = [];
    for (let i = 0; i < 15; i++) fish.push(newFish(i % 3, true));

    const sand: Dot[] = [];
    const spray: Dot[] = [];
    const glints: Dot[] = [];
    const gusts: { x: number; y: number; len: number; life: number; max: number; curl: number }[] = [];
    const spawnSand = (anywhere: boolean): Dot => ({
      x: anywhere ? rand(0, W) : rand(-80, -10), y: rand(800, 1075), vx: rand(110, 260), vy: rand(-12, 6),
      life: 0, max: rand(4, 9), size: rand(1.2, 2.8),
    });
    for (let i = 0; i < 70; i++) sand.push(spawnSand(true));

    function drawFish(f: Fish, t: number) {
      const s = f.size / 2, dir = f.vx > 0 ? 1 : -1;
      const x = f.x / 2, y = (f.y + Math.sin(t * 0.8 + f.phase) * 8) / 2;
      const tail = Math.sin(t * f.wob * 2 + f.phase) * 0.35;
      fctx.save();
      fctx.translate(x, y);
      fctx.scale(dir, 1);
      fctx.globalAlpha = f.alpha;
      fctx.fillStyle = "#0b2a40";
      fctx.beginPath();
      fctx.ellipse(0, 0, s, s * 0.36, 0, 0, Math.PI * 2);
      fctx.fill();
      fctx.rotate(tail);
      fctx.beginPath();
      fctx.moveTo(-s * 0.8, 0);
      fctx.lineTo(-s * 1.45, -s * 0.38);
      fctx.lineTo(-s * 1.3, 0);
      fctx.lineTo(-s * 1.45, s * 0.38);
      fctx.closePath();
      fctx.fill();
      fctx.restore();
    }

    function frame(now: number) {
      if (stopped || !water || !maskImg) return;
      raf = requestAnimationFrame(frame);
      if (now - last < 33) return;
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 0.033;
      last = now;
      const t = now / 1000;
      const c = ctx!;
      c.clearRect(0, 0, W, H);

      // 1. Water sway.
      for (const [y, x0, x1] of rows) {
        const dx = 2.6 * Math.sin(y * 0.028 - t * 1.25) + 1.1 * Math.sin(y * 0.085 + t * 2.0);
        c.drawImage(water, x0, y, x1 - x0, ROW, x0 + dx, y, x1 - x0, ROW);
      }

      // 2. Fish inside the walls, clipped to the water.
      fctx.globalCompositeOperation = "source-over";
      fctx.clearRect(0, 0, W / 2, H / 2);
      for (let i = 0; i < fish.length; i++) {
        const f = fish[i];
        f.x += f.vx * dt;
        const [x0, x1] = ZONES[f.zone];
        if (f.x < x0 - 90 || f.x > x1 + 90) { fish[i] = newFish(f.zone, false); continue; }
        drawFish(f, t);
      }
      fctx.globalAlpha = 1;
      fctx.globalCompositeOperation = "destination-in";
      fctx.drawImage(maskImg, 0, 0, W / 2, H / 2);
      c.drawImage(fishLayer, 0, 0, W, H);

      // 3. Glints on the water.
      if (wet.length && glints.length < 26 && Math.random() < 0.5) {
        const [gx, gy] = wet[(Math.random() * wet.length) | 0];
        glints.push({ x: gx, y: gy, vx: 0, vy: 0, life: 0, max: rand(0.6, 1.4), size: rand(6, 12) });
      }
      c.fillStyle = "#ffffff";
      for (let i = glints.length - 1; i >= 0; i--) {
        const g = glints[i];
        g.life += dt;
        if (g.life > g.max) { glints.splice(i, 1); continue; }
        const k = Math.sin((g.life / g.max) * Math.PI);
        c.globalAlpha = 0.8 * k;
        const r = g.size * k;
        c.beginPath();
        c.moveTo(g.x - r, g.y); c.lineTo(g.x, g.y - r * 0.25); c.lineTo(g.x + r, g.y); c.lineTo(g.x, g.y + r * 0.25);
        c.closePath(); c.fill();
        c.fillRect(g.x - 0.7, g.y - r * 0.6, 1.4, r * 1.2);
      }

      // 4. Spray blown off the crests by the wind.
      if (crests.length && spray.length < 160) {
        for (let n = 0; n < 5; n++) {
          const [sx, sy] = crests[(Math.random() * crests.length) | 0];
          spray.push({ x: sx + rand(-6, 6), y: sy + rand(0, 10), vx: rand(60, 160), vy: rand(-70, -20), life: 0, max: rand(1, 2.2), size: rand(2.2, 4.8) });
        }
      }
      c.fillStyle = "#f4fbff";
      for (let i = spray.length - 1; i >= 0; i--) {
        const p = spray[i];
        p.life += dt;
        if (p.life > p.max) { spray.splice(i, 1); continue; }
        p.vy += 40 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
        c.globalAlpha = 0.85 * (1 - p.life / p.max);
        c.beginPath(); c.arc(p.x, p.y, p.size, 0, Math.PI * 2); c.fill();
      }

      // 5. Wind: gusts in the sky and sand along the ground.
      if (gusts.length < 4 && Math.random() < 0.035) gusts.push({ x: rand(560, 1250), y: rand(25, 145), len: rand(140, 260), life: 0, max: rand(2.4, 3.6), curl: rand(0.6, 1.4) });
      c.strokeStyle = "#fff7e6";
      c.lineCap = "round";
      c.lineWidth = 2.5;
      for (let i = gusts.length - 1; i >= 0; i--) {
        const g = gusts[i];
        g.life += dt;
        if (g.life > g.max) { gusts.splice(i, 1); continue; }
        // A soft streak that fades in at its head and out at its tail.
        const p = g.life / g.max, head = g.x + p * 520, fade = Math.sin(p * Math.PI);
        let px = head - g.len, py = g.y;
        for (let s = 0.1; s <= 1.001; s += 0.1) {
          const nx = head - g.len * (1 - s), ny = g.y + Math.sin(s * 4 + t * 1.6) * 6 * g.curl - s * s * 10 * g.curl;
          c.globalAlpha = 0.32 * fade * Math.sin(s * Math.PI * 0.95);
          c.beginPath(); c.moveTo(px, py); c.lineTo(nx, ny); c.stroke();
          px = nx; py = ny;
        }
      }
      c.fillStyle = "#f1d7a4";
      for (let i = 0; i < sand.length; i++) {
        const d = sand[i];
        d.life += dt;
        d.x += d.vx * dt; d.y += (d.vy + Math.sin(t * 3 + i) * 10) * dt;
        if (d.x > W + 20 || d.life > d.max) { sand[i] = spawnSand(Math.random() < 0.6); continue; }
        c.globalAlpha = 0.55 * Math.min(1, d.life * 3) * Math.min(1, (d.max - d.life) * 2);
        c.fillRect(d.x, d.y, d.size * 3.5, d.size * 0.8);
      }
      c.globalAlpha = 1;
    }
    return () => { stopped = true; cancelAnimationFrame(raf); };
  }, [src]);
  return <canvas ref={ref} width={W} height={H} aria-hidden="true" className="cover-bg pointer-events-none" />;
}
