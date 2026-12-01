// After a new version is deployed, a page that was already open still asks for
// the previous version's code files when it opens another screen. They no
// longer exist (the host answers with an HTML page instead), the screen fails
// and the "sandstorm" error page appeared (2026-12-01). The fix is a full
// reload, which picks up the new version: done automatically, at most once a
// minute so a real, lasting error can't cause a reload loop.
const KEY = "exodus-survivors:stale-build-reload";

const PATTERNS = [
  /Failed to fetch dynamically imported module/i, // Chrome
  /error loading dynamically imported module/i, // Firefox
  /Importing a module script failed/i, // Safari
  /Unable to preload CSS/i, // Vite
  /is not a valid JavaScript MIME type/i,
  /Expected a JavaScript.*module script/i,
];

export function isStaleBuildError(error: unknown): boolean {
  const msg = error instanceof Error ? `${error.name}: ${error.message}` : String(error ?? "");
  return PATTERNS.some((p) => p.test(msg));
}

/** Reloads the page unless it already did so in the last minute; true when it reloads. */
export function reloadForNewVersion(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const last = Number(window.sessionStorage.getItem(KEY) ?? 0);
    if (Date.now() - last < 60_000) return false;
    window.sessionStorage.setItem(KEY, String(Date.now()));
  } catch {
    // Storage blocked: still reload once for this page.
  }
  window.location.reload();
  return true;
}

/** Vite reports failed code preloads with this event; reload instead of failing the screen. */
export function installStaleBuildReload() {
  if (typeof window === "undefined") return;
  window.addEventListener("vite:preloadError", (event) => {
    if (reloadForNewVersion()) event.preventDefault();
  });
}
