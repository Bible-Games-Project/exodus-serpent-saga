import { useEffect, useRef, useState } from "react";

/**
 * Safety cap: if a picture never arrives (broken file, dead connection) the
 * screen still shows after this long (ms). The maintainer wants screens hidden
 * until their pictures are really there (2026-12-02), so this is only a backstop
 * (was 12 s; lowered 2026-12-23 because the dots looked like a hang).
 */
const MAX_WAIT = 5000;
/** One picture never holds the cover longer than this (ms): some browsers settle decode() very late. */
const PER_IMAGE = 2500;
/** The fade itself (maintainer request, 2026-12-01: 1 s, then halved to 0.5 s). */
const FADE_MS = 500;
/** After this long behind the cover, show small loading dots so it doesn't look frozen (ms). */
const DOTS_AFTER = 700;

/**
 * Resolves once the picture is downloaded and decoded, failed (never block on
 * a broken one) or PER_IMAGE has passed. decode() is raced with the load event
 * because some browsers settle it late (or never, for detached images).
 */
function imgReady(img: HTMLImageElement): Promise<unknown> {
  if (img.complete) return img.naturalWidth ? img.decode().catch(() => undefined).then(() => undefined) : Promise.resolve();
  return new Promise((ok) => {
    const done = () => ok(undefined);
    img.addEventListener("load", () => void img.decode().then(done, done), { once: true });
    img.addEventListener("error", done, { once: true });
    img.decode().then(done, () => undefined);
  });
}

const capped = (p: Promise<unknown>) => Promise.race([p, new Promise((ok) => window.setTimeout(ok, PER_IMAGE))]);

/** Kept referenced so the browser doesn't drop them before they settle. */
const warming = new Set<HTMLImageElement>();
function urlReady(url: string): Promise<unknown> {
  const img = new Image();
  warming.add(img);
  img.src = url;
  return imgReady(img).finally(() => warming.delete(img));
}

/** Lazy images outside the viewport never load on their own: don't wait for them. */
function onScreen(img: HTMLImageElement) {
  if (img.loading !== "lazy") return true;
  const r = img.getBoundingClientRect();
  return r.bottom > 0 && r.right > 0 && r.top < window.innerHeight && r.left < window.innerWidth;
}

const nextFrame = () => new Promise((ok) => requestAnimationFrame(() => ok(undefined)));

/**
 * Black cover that hides a screen until its pictures are downloaded and
 * decoded, then fades out over half a second. Put it as a direct child of the
 * screen's root element: it waits for the visible <img> elements in there
 * (including ones that render a moment later) plus any extra `images`
 * (pictures drawn on a canvas). MAX_WAIT is only a backstop.
 */
export function ScreenFadeIn({ images = [] }: { images?: string[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<"hold" | "fade" | "done">("hold");
  const [dots, setDots] = useState(false);

  useEffect(() => {
    let alive = true;
    const go = () => { if (alive) setPhase((p) => (p === "hold" ? "fade" : p)); };
    const root = ref.current?.parentElement;
    const seen = new Set<HTMLImageElement>();
    const fresh = () =>
      root ? [...root.querySelectorAll("img")].filter((i) => !seen.has(i) && onScreen(i)) : [];
    const waitAll = async () => {
      await Promise.all(images.map((u) => capped(urlReady(u))));
      // Keep looking until a pass finds no new pictures: some render after mount.
      for (let pass = 0; pass < 10 && alive; pass++) {
        await nextFrame();
        const batch = fresh();
        if (!batch.length && pass > 0) break;
        batch.forEach((i) => seen.add(i));
        await Promise.all(batch.map((i) => capped(imgReady(i))));
      }
    };
    void waitAll().then(go);
    const t = window.setTimeout(go, MAX_WAIT);
    const d = window.setTimeout(() => alive && setDots(true), DOTS_AFTER);
    return () => { alive = false; window.clearTimeout(t); window.clearTimeout(d); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (phase === "done") return null;
  return (
    <div
      ref={ref}
      aria-hidden="true"
      data-testid="screen-fade-in"
      className="pointer-events-none fixed inset-0 z-[60] flex items-end justify-center bg-black pb-[12vh]"
      style={phase === "fade" ? { animation: `screen-fade-out ${FADE_MS}ms ease-out forwards` } : undefined}
      onAnimationEnd={() => setPhase("done")}
    >
      {dots && phase === "hold" && (
        <div className="flex gap-2" data-testid="screen-loading-dots">
          {[0, 1, 2].map((i) => (
            <span
              key={i}
              className="block h-2 w-2 bg-amber-200/70"
              style={{ animation: `screen-loading-dot 1s ${i * 0.18}s ease-in-out infinite` }}
            />
          ))}
        </div>
      )}
    </div>
  );
}
