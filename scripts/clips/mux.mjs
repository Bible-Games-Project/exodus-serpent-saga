// Usage: node scripts/clips/mux.mjs <scene> <out.mp4> <music.mp3> <musicStart>: mixes the logged game sounds over the music and encodes a 5 s 1080p H.264 clip.
import { readFileSync, existsSync } from "fs";
import { execFileSync } from "child_process";
const [scene, out, music, mstart = "0"] = process.argv.slice(2);
const dir = `/work/.tmp-gen/clips/${scene}`;
const { t0, events } = JSON.parse(readFileSync(`${dir}/audio.json`, "utf8"));
const DUR = 5;
let ev = events.map((e) => ({ ...e, rel: e.t - t0, file: "/work/.output/public" + new URL(e.u).pathname })).filter((e) => e.rel >= -0.05 && e.rel < DUR - 0.05 && existsSync(e.file));
const voice = ev.filter((e) => /\/assets\/(intro|x\d+|ramses|moses|god)-|dialogue/.test(e.u));
// thin crowded hits: at most one sound per file every 60 ms, 48 sounds overall
const seen = new Map(); ev = ev.filter((e) => { const k = e.file, l = seen.get(k) ?? -1; if (e.rel - l < 0.06) return false; seen.set(k, e.rel); return true; });
if (ev.length > 48) { const v = ev.filter((e) => voice.includes(e)); const o = ev.filter((e) => !voice.includes(e)).sort((a, b) => b.gain - a.gain).slice(0, 48 - v.length); ev = [...v, ...o]; }
const args = ["-y", "-loglevel", "error", "-framerate", "30", "-i", `${dir}/f%04d.jpg`];
const fl = [];
args.push("-ss", mstart, "-t", String(DUR), "-i", music);
const mVol = voice.length ? 0.22 : 0.42;
fl.push(`[1:a]aformat=sample_rates=48000:channel_layouts=stereo,volume=${mVol}[m]`);
const labels = ["[m]"];
ev.forEach((e, i) => {
  args.push("-i", e.file);
  const ms = Math.max(0, Math.round(e.rel * 1000));
  const g = voice.includes(e) ? 1.25 : Math.min(1, e.gain) * 0.85;
  fl.push(`[${i + 2}:a]atrim=start=${Math.max(0, e.off).toFixed(3)},asetpts=PTS-STARTPTS,aformat=sample_rates=48000:channel_layouts=stereo,volume=${g.toFixed(3)},adelay=${ms}|${ms}[e${i}]`);
  labels.push(`[e${i}]`);
});
fl.push(`${labels.join("")}amix=inputs=${labels.length}:normalize=0:duration=first,alimiter=limit=0.92,afade=t=in:d=0.15,afade=t=out:st=${DUR - 0.35}:d=0.35[a]`);
fl.push(`[0:v]trim=end_frame=150,setpts=PTS-STARTPTS,fade=t=in:d=0.2,fade=t=out:st=${DUR - 0.25}:d=0.25,format=yuv420p[v]`);
args.push("-filter_complex", fl.join(";"), "-map", "[v]", "-map", "[a]", "-c:v", "libx264", "-preset", "slow", "-crf", "21", "-r", "30", "-c:a", "aac", "-b:a", "160k", "-t", String(DUR), "-movflags", "+faststart", out);
execFileSync("ffmpeg", args, { stdio: "inherit" });
console.log(scene, "sounds:", ev.length, "voice:", voice.length);
