// Renders the film scene by scene and joins the parts: nine WebGL stages in one page starve the GPU.
// Each pass loads a copy of index.html that mounts only its own scene, at its own film time.
//   node render.mjs                 all scenes, then film.mp4 with sound
//   node render.mjs s6-menu         one scene again, then join
//   DRAFT=1 node render.mjs         fast preview quality
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";

const html = readFileSync("index.html", "utf8");
const scenes = [...html.matchAll(/data-composition-src="compositions\/([\w-]+)\.html" data-start="([\d.]+)" data-duration="([\d.]+)"/g)].map(([, id, a, d]) => ({ id, a: +a, b: +a + +d }));
const only = process.argv.slice(2), dir = process.env.OUT || "renders";
mkdirSync(dir, { recursive: true });
const run = (cmd, args) => { const r = spawnSync(cmd, args, { stdio: ["ignore", "ignore", "pipe"], encoding: "utf8" }); if (r.status) { console.error(r.stderr.slice(-1500)); process.exit(1); } };

for (const s of scenes) {
  const out = `${dir}/${s.id}.mp4`;
  if (only.length ? !only.includes(s.id) : false) { if (existsSync(out)) continue; }
  const t0 = Date.now(), page = `one-${s.id}.html`;
  writeFileSync(page, html.split("\n").filter((l) => !l.includes("<audio") && (!l.includes("data-composition-src") || l.includes(`/${s.id}.html"`))).join("\n"));
  run("node_modules/.bin/hyperframes", ["render", "-c", page, "--fps", "30", ...(process.env.DRAFT ? ["--quality", "draft"] : ["--crf", "8"]), "--workers", process.env.WORKERS || "2", "--start", s.a, "--end", s.b, "-o", out].map(String));
  unlinkSync(page);
  console.log(s.id, `${s.a}-${s.b}s`, `${Math.round((Date.now() - t0) / 1000)}s`);
}
writeFileSync(`${dir}/list.txt`, scenes.map((s) => `file '${s.id}.mp4'`).join("\n"));
run("ffmpeg", ["-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", `${dir}/list.txt`, "-i", "assets/audio/mix.wav", "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-shortest", `${dir}/film.mp4`]);
console.log(`${dir}/film.mp4`);
