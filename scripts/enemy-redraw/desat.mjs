// node desat.mjs in.png out.png k — scale saturation around luma by k (<1 = calmer colours), alpha untouched.
// Used on 2026-11-30 for the shield soldier (k 0.85): the 1.3 grade read a little too saturated.
import fs from "fs"; import { PNG } from "pngjs";
const [inp, out, k = 0.85] = process.argv.slice(2).map((v, i) => (i < 2 ? v : +v));
const im = PNG.sync.read(fs.readFileSync(inp));
for (let i = 0; i < im.data.length; i += 4) { if (!im.data[i + 3]) continue;
  const [r, g, b] = [im.data[i], im.data[i + 1], im.data[i + 2]];
  const y = 0.299 * r + 0.587 * g + 0.114 * b;
  [r, g, b].forEach((c, j) => { im.data[i + j] = Math.round(Math.max(0, Math.min(255, y + (c - y) * k))); }); }
fs.writeFileSync(out, PNG.sync.write(im));
