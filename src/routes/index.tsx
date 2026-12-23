import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { preloadShopImages } from "@/lib/preloadImages";
import { ScreenFadeIn } from "@/components/ScreenFadeIn";
import { hasDevAccess } from "@/lib/devAccess";
import { GameSettingsDialog } from "@/components/GameSettingsDialog";
import { PixelIcon, GEAR_ART } from "@/components/PixelIcon";
import cover from "@/assets/home-cover.webp";
import { HomeWaves } from "@/components/HomeWaves";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Exodus Survivors — Survive the Plagues of Egypt" },
      {
        name: "description",
        content:
          "Play as Moses in a calm, painterly bullet-heaven set in Ancient Egypt. Unleash the plagues, gather companions, outlast the desert.",
      },
      { property: "og:title", content: "Exodus Survivors — Survive the Plagues of Egypt" },
      {
        property: "og:description",
        content:
          "A pixel-art bullet-heaven in Ancient Egypt. Play as Moses, unleash the ten plagues, outlast the desert.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: MainMenu,
});

/**
 * The menu buttons are painted on the cover (home-cover.webp); these are the
 * invisible click areas over them, placed in the picture's 1920x1080 pixels.
 */
function CoverHotspot({ to, label, x, y, w, h }: { to: string; label: string; x: number; y: number; w: number; h: number }) {
  return (
    <Link
      to={to}
      aria-label={label}
      className="cover-hot"
      style={{ "--hx": x / 1920, "--hy": y / 1080, "--hw": w / 1920, "--hh": h / 1080 } as React.CSSProperties}
    >
      <span className="sr-only">{label}</span>
    </Link>
  );
}

function MainMenu() {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [devAccess, setDevAccess] = useState(false);
  useEffect(() => setDevAccess(hasDevAccess()), []);
  // The shop comes next: fetch its pictures while the player looks at the menu.
  useEffect(() => preloadShopImages(), []);

  // Keep the title screen at its intended composition and scale: block
  // ctrl+wheel zoom, pinch-zoom and Safari zoom gestures while mounted.
  useEffect(() => {
    const onWheel = (ev: WheelEvent) => {
      if (ev.ctrlKey || ev.metaKey) ev.preventDefault();
    };
    const onKey = (ev: KeyboardEvent) => {
      if ((ev.ctrlKey || ev.metaKey) && ["+", "-", "=", "_", "0"].includes(ev.key)) ev.preventDefault();
    };
    const onGesture = (ev: Event) => ev.preventDefault();
    const onTouch = (ev: TouchEvent) => {
      if (ev.touches.length > 1) ev.preventDefault();
    };
    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("keydown", onKey);
    document.addEventListener("gesturestart", onGesture as EventListener);
    document.addEventListener("gesturechange", onGesture as EventListener);
    document.addEventListener("gestureend", onGesture as EventListener);
    document.addEventListener("touchmove", onTouch as EventListener, { passive: false });
    return () => {
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("gesturestart", onGesture as EventListener);
      document.removeEventListener("gesturechange", onGesture as EventListener);
      document.removeEventListener("gestureend", onGesture as EventListener);
      document.removeEventListener("touchmove", onTouch as EventListener);
    };
  }, []);

  return (
    <main className="cover-screen fixed inset-0 overflow-hidden">
      <img src={cover} alt="Exodus Survivors — Moses parts the sea" width={1920} height={1080} className="cover-bg" />
      <HomeWaves src={cover} />
      <ScreenFadeIn />
      <nav aria-label="Main menu">
        <CoverHotspot to="/shop" label="Play" x={1125} y={556} w={250} h={94} />
        <CoverHotspot to="/leaderboard" label="Leaderboard" x={1002} y={657} w={240} h={80} />
        <CoverHotspot to="/more-games" label="More Games" x={1258} y={657} w={237} h={80} />
      </nav>
      <button aria-label="Settings" title="Settings" onClick={() => setSettingsOpen(true)} className="cover-gear cover-gear-btn pixel-btn-press absolute right-5 top-5 z-20 flex h-10 w-10 shrink-0 items-center justify-center p-0 sm:right-7 sm:top-7">
        <PixelIcon art={GEAR_ART} size={24} />
      </button>
      {devAccess && (
        <Link to="/test-map" className="pixel-btn pixel-btn-press fixed bottom-3 left-3 z-30 bg-secondary px-3 py-2 font-display text-[10px] uppercase text-secondary-foreground">Test Map</Link>
      )}
      <GameSettingsDialog open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </main>
  );
}
