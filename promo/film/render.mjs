// Renders film.html to MP4: headless Edge steps the timeline, ffmpeg encodes.
//   node film/render.mjs --stills 1,8,12 [--out dir]   PNGs of those BEATS
//   node film/render.mjs [--workers 4]                 full film -> out/tunelet-building.mp4
import puppeteer from "puppeteer-core";
import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync, existsSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
const HERE = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2), arg = (k, d) => { const i = args.indexOf("--" + k); return i < 0 ? d : args[i + 1]; };
const EDGE = ["C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Microsoft/Edge/Application/msedge.exe"].find(existsSync);
const open = async () => {
  const browser = await puppeteer.launch({ executablePath: EDGE, headless: true, args: ["--allow-file-access-from-files", "--hide-scrollbars"] });
  const page = await browser.newPage(); page.on("pageerror", (e) => console.log("[page]", e.message));
  await page.setViewport({ width: 1920, height: 1080 });
  await page.goto(pathToFileURL(resolve(HERE, "film.html")).href, { waitUntil: "load" });
  await page.evaluate(() => window.ready);
  return { browser, page };
};
const first = await open();
const { D, F, EV } = await first.page.evaluate(() => ({ D: window.DURATION, F: window.FPS, EV: window.EVENTS }));
mkdirSync(resolve(HERE, "../out"), { recursive: true });
writeFileSync(resolve(HERE, "../out/events.json"), JSON.stringify(EV));
if (arg("stills")) {
  const out = arg("out", resolve(HERE, "../out"));
  for (const s of arg("stills").split(",")) { await first.page.evaluate((t) => window.seek(t), Number(s) * EV.beat); await first.page.screenshot({ path: `${out}/b${s}.png` }); }
  await first.browser.close(); process.exit(0);
}
const N = Math.round(D * F), W = Number(arg("workers", 4)), dir = resolve(HERE, "frames"), t0 = Date.now();
rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true });
await Promise.all(Array.from({ length: W }, async (_, w) => {
  const { browser, page } = w ? await open() : first;
  for (let f = Math.floor((N * w) / W); f < Math.floor((N * (w + 1)) / W); f++) {
    await page.evaluate((t) => window.seek(t), f / F);
    await page.screenshot({ path: `${dir}/${String(f).padStart(5, "0")}.jpg`, type: "jpeg", quality: 94 });
  }
  await browser.close();
}));
console.log(`${N} frames in ${((Date.now() - t0) / 1000).toFixed(0)}s`);
const wav = resolve(HERE, "../out/music.wav");
execFileSync("ffmpeg", ["-y", "-v", "error", "-framerate", String(F), "-i", `${dir}/%05d.jpg`, ...(existsSync(wav) ? ["-i", wav, "-c:a", "aac", "-b:a", "192k", "-shortest"] : []),
  "-vf", "scale=in_range=full:out_range=tv,format=yuv420p", "-c:v", "libx264", "-preset", "medium", "-crf", "17", "-movflags", "+faststart", resolve(HERE, "../out/tunelet-building.mp4")]);
console.log("done: out/tunelet-building.mp4");
