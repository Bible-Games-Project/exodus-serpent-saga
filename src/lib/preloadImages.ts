// Loads images of the screen the player is about to open, in the background,
// so they are already in the browser cache when that screen appears
// (2026-12-01: shop pictures, the game's sand and the blessing icons used to
// pop in late). A few at a time, when the browser is idle, so the images of
// the current screen always go first.
const started = new Set<string>();

function whenIdle(fn: () => void) {
  if (typeof window.requestIdleCallback === "function") window.requestIdleCallback(fn, { timeout: 1500 });
  else window.setTimeout(fn, 150);
}

export function preloadImages(urls: Iterable<string | undefined>) {
  if (typeof window === "undefined") return;
  const todo = [...new Set(urls)].filter((u): u is string => !!u && !started.has(u));
  for (const u of todo) started.add(u);
  let i = 0;
  const next = () => {
    const batch = todo.slice(i, (i += 6));
    if (!batch.length) return;
    void Promise.all(batch.map((u) => {
      const img = new Image();
      img.decoding = "async";
      img.src = u;
      return img.decode().catch(() => undefined);
    })).then(() => whenIdle(next));
  };
  whenIdle(next);
}

/** Every picture of the shop (call from the Home screen). */
export function preloadShopImages() {
  import("./shopImageUrls").then((m) => preloadImages(m.SHOP_IMAGE_URLS)).catch(() => undefined);
}

/** The game's sand and the blessing / plague icons (call from the Shop, and when a run starts). */
export function preloadGameImages() {
  import("./gameImageUrls").then((m) => preloadImages(m.GAME_IMAGE_URLS)).catch(() => undefined);
}
