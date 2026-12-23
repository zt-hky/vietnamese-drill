// Renders the film in short parts and joins them: all WebGL stages in one page starve the GPU, and a long
// run on a small GPU can hang it, which leaves blank or repeated pictures in the rest of that run.
// Each part loads a copy of index.html that mounts only its own scene, at its own film time.
// Final quality draws 240 pictures per second and averages every 4 into one of 60: real motion blur, sharp stills.
//   DRAFT=1 node render.mjs         60 fps preview without the averaging; the final checks itself against it
//   node render.mjs                 all scenes (finished parts are kept), then film.mp4 with sound
//   node render.mjs c1-skill        these scenes again, then join
//   NOJOIN=1 node render.mjs b1-mark e1-end      only these scenes, no film
//   JOBS=1 WORKERS=2 PART=2         parts side by side, browsers per part, seconds per part
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from "node:fs";

const FPS = 60, SUB = process.env.DRAFT ? 1 : 4, PART = +(process.env.PART || (SUB > 1 ? 2 : 30));
const html = readFileSync("index.html", "utf8");
const scenes = [...html.matchAll(/data-composition-src="compositions\/([\w-]+)\.html" data-start="([\d.]+)" data-duration="([\d.]+)"/g)].map(([, id, a, d]) => ({ id, a: +a, b: +a + +d }));
const only = process.argv.slice(2), draft = "renders/draft", dir = SUB > 1 ? "renders/final" : draft;
mkdirSync(dir, { recursive: true });

const parts = scenes.flatMap((s) => {
  const out = [];
  for (let a = s.a, i = 0; a < s.b; a += PART, i++) out.push({ id: s.id, scene: s, a, b: Math.min(a + PART, s.b), file: PART >= s.b - s.a ? `${dir}/${s.id}.mp4` : `${dir}/${s.id}.${i}.mp4` });
  return out;
});

const run = (cmd, args) => new Promise((ok, fail) => {
  const p = spawn(cmd, args, { stdio: ["ignore", "ignore", "pipe"], env: { ...process.env, HYPERFRAMES_RENDER_LOCK: "off" } });
  let err = "";
  p.stderr.on("data", (d) => { err += d; });
  p.on("close", (code) => (code ? fail(new Error(`${cmd} ${args.join(" ")}\n${err.slice(-1500)}`)) : ok()));
});

const W = 96, H = 54;
const thumbs = (file, from, n) => spawnSync("ffmpeg", ["-v", "error", "-i", file, "-vf", `select=between(n\\,${from}\\,${from + n - 1}),scale=${W}:${H}`, "-fps_mode", "passthrough", "-f", "rawvideo", "-pix_fmt", "gray", "-"], { maxBuffer: 1 << 28 }).stdout;

// film times whose picture is far from the draft's (blank, repeated or torn)
function suspects(p, file) {
  const ref = `${draft}/${p.id}.mp4`, n = Math.round((p.b - p.a) * FPS), S = W * H, bad = [];
  if (!existsSync(ref)) return bad;
  const x = thumbs(file, 0, n), y = thumbs(ref, Math.round((p.a - p.scene.a) * FPS), n);
  for (let f = 0; f < n; f++) {
    let mean = 0, diff = 0, dev = 0;
    for (let i = f * S; i < (f + 1) * S; i++) { mean += y[i]; diff += Math.abs((x[i] ?? 0) - y[i]); }
    mean /= S;
    for (let i = f * S; i < (f + 1) * S; i++) dev += Math.abs(y[i] - mean);
    if (diff / S > Math.max(4, (0.5 * dev) / S)) bad.push((p.a + f / FPS).toFixed(2));
  }
  return bad;
}

async function render(p) {
  const t0 = Date.now(), tag = p.file.split("/").pop().replace(".mp4", ""), page = `one-${tag}.html`, raw = `${dir}/${tag}.raw.mp4`, tmp = `${dir}/${tag}.tmp.mp4`;
  writeFileSync(page, html.split("\n").filter((l) => !l.includes("<audio") && (!l.includes("data-composition-src") || l.includes(`/${p.id}.html"`))).join("\n"));
  let bad = [], last = "";
  for (let go = 0; go < 3; go++) {
    await run("node_modules/.bin/hyperframes", ["render", "-c", page, "--fps", FPS * SUB, ...(SUB > 1 ? ["--crf", "6"] : ["--quality", "draft"]), "--workers", process.env.WORKERS || "2", "--start", p.a, "--end", p.b, "-o", SUB > 1 ? raw : tmp].map(String));
    if (SUB > 1) {
      await run("ffmpeg", ["-v", "error", "-y", "-i", raw, "-vf", `tmix=frames=${SUB},select=eq(mod(n\\,${SUB})\\,${SUB - 1}),setpts=N/${FPS}/TB`, "-r", FPS, "-frames:v", Math.round((p.b - p.a) * FPS), "-c:v", "libx264", "-preset", "slow", "-crf", "13", "-pix_fmt", "yuv420p", "-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709", tmp].map(String));
      unlinkSync(raw);
      bad = suspects(p, tmp);
    }
    if (!bad.length || String(bad) === last) break; // the same pictures twice: a real difference (fast motion), not a broken run
    last = String(bad);
  }
  unlinkSync(page);
  renameSync(tmp, p.file);
  console.log(tag, `${p.a}-${p.b}s`, `${Math.round((Date.now() - t0) / 1000)}s`, bad.length ? `look at ${bad[0]}..${bad.at(-1)} (${bad.length})` : "");
}

const queue = parts.filter((p) => (only.includes(p.id) || (!only.length || !process.env.NOJOIN) && !existsSync(p.file)));
await Promise.all(Array.from({ length: +(process.env.JOBS || 1) }, async () => { for (let p; (p = queue.shift()); ) await render(p); }));

if (process.env.NOJOIN) process.exit(0);
writeFileSync(`${dir}/list.txt`, parts.map((p) => `file '${p.file.split("/").pop()}'`).join("\n"));
const join = spawnSync("ffmpeg", ["-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", `${dir}/list.txt`, "-i", "assets/audio/mix.wav", "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "aac", "-b:a", "256k", "-movflags", "+faststart", `${dir}/film.mp4`], { encoding: "utf8" });
if (join.status) { console.error(join.stderr); process.exit(1); }
console.log(`${dir}/film.mp4`);
