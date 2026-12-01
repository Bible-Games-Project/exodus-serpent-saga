import { useEffect, useRef, useState } from "react";

/** Longest wait for the screen's images before the fade starts anyway (ms). */
const MAX_WAIT = 2500;
/** The fade itself (maintainer request, 2026-12-01: 1 s, then halved to 0.5 s). */
const FADE_MS = 500;

function imgReady(img: HTMLImageElement): Promise<unknown> {
  if (img.complete) return Promise.resolve();
  return new Promise((ok) => {
    img.addEventListener("load", ok, { once: true });
    img.addEventListener("error", ok, { once: true });
  });
}

function urlReady(url: string): Promise<unknown> {
  const img = new Image();
  img.src = url;
  return img.decode().catch(() => undefined);
}

/** Lazy images outside the viewport never load on their own: don't wait for them. */
function onScreen(img: HTMLImageElement) {
  if (img.loading !== "lazy") return true;
  const r = img.getBoundingClientRect();
  return r.bottom > 0 && r.right > 0 && r.top < window.innerHeight && r.left < window.innerWidth;
}

/**
 * Black cover that hides a screen while its pictures load, then fades out over
 * half a second. Put it as a direct child of the screen's root element: it waits
 * for the visible <img> elements in there plus any extra `images` (pictures
 * drawn on a canvas), at most MAX_WAIT.
 */
export function ScreenFadeIn({ images = [] }: { images?: string[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<"hold" | "fade" | "done">("hold");

  useEffect(() => {
    let alive = true;
    const go = () => { if (alive) setPhase((p) => (p === "hold" ? "fade" : p)); };
    const root = ref.current?.parentElement;
    const imgs = root ? [...root.querySelectorAll("img")].filter(onScreen) : [];
    void Promise.all([...imgs.map(imgReady), ...images.map(urlReady)]).then(go);
    const t = window.setTimeout(go, MAX_WAIT);
    return () => { alive = false; window.clearTimeout(t); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (phase === "done") return null;
  return (
    <div
      ref={ref}
      aria-hidden="true"
      data-testid="screen-fade-in"
      className="pointer-events-none fixed inset-0 z-[60] bg-black"
      style={phase === "fade" ? { animation: `screen-fade-out ${FADE_MS}ms ease-out forwards` } : undefined}
      onAnimationEnd={() => setPhase("done")}
    />
  );
}
