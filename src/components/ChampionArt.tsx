// Shop champion artwork. One aligned chest-up portrait per champion (shared
// 1024x1024 composition: same head height and bottom-to-head spacing); the
// sidebar face is a fixed crop of that same image, so no weapons appear.
import moses from "@/assets/shop-portrait-v3-moses.webp";

const PORTRAITS = import.meta.glob<string>("@/assets/shop-portrait-v3-*.webp", { eager: true, query: "?url", import: "default" });
const BY_ID: Record<string, string> = {};
for (const [path, mod] of Object.entries(PORTRAITS)) {
  const m = path.match(/shop-portrait-v3-([a-z]+)\.webp$/);
  if (m) BY_ID[m[1]] = mod;
}
export const MOSES_PORTRAIT = moses;
export const PORTRAIT_URLS = Object.values(PORTRAITS);

// Face crop inside the 1024 composition: x 352–672, y 190–510.
const FACE = { x: 352 / 1024, y: 190 / 1024, w: 320 / 1024 };
// Portraits whose face sits off-centre (to keep the held item in frame) get
// their own crop so the sidebar face stays centred.
const FACE_BY_ID: Record<string, typeof FACE> = {
  default: FACE,
  amram: { x: 397 / 1024, y: 190 / 1024, w: 320 / 1024 },
};

/** Champion id -> portrait URL (also used for the off-screen indicator faces). */
export const CHAMPION_PORTRAITS: Readonly<Record<string, string>> = BY_ID;
/** Face crops as fractions of the portrait; `default` unless the id has its own. */
export const CHAMPION_FACE_CROPS: Readonly<Record<string, typeof FACE>> = FACE_BY_ID;

export function ChampionArt({ id, url, alt = "", face, size }: { id?: string; url?: string; alt?: string; face?: boolean; size?: number }) {
  const src = url ?? (id ? BY_ID[id] : undefined) ?? MOSES_PORTRAIT;
  if (!face) return <img src={src} alt={alt} className="shop-stage-art" />;
  const s = size ?? 64;
  const crop = (id && FACE_BY_ID[id]) || FACE;
  const full = s / crop.w;
  return (
    <span className="shop-icon-box shop-face shrink-0" style={{ width: s, height: s }}>
      <img src={src} alt={alt} loading="lazy" style={{ width: full, height: full, left: -crop.x * full, top: -crop.y * full }} />
    </span>
  );
}
