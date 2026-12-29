// Shoots the real Tunelet UI for the montage: transparent PNGs at 3x, one exact
// frame at a time (see vclock.js). Clips -> shots/<name>/000.png + shots/<name>.json
// (where the pointer clicked, so the film can draw a matching cursor).
//
//   (repo root) npm run dev          # serves the UI on :1420
//   node film/capture.mjs [clip ...] # from promo/
import puppeteer from "puppeteer-core";
import { mkdirSync, rmSync, writeFileSync, readFileSync, existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
const HERE = dirname(fileURLToPath(import.meta.url));
const EDGE = ["C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Microsoft/Edge/Application/msedge.exe"].find(existsSync);
const DT = 1000 / 30;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// The shared mock backend, with lyrics every 2 beats and a working hand-off to the phone.
let mock = readFileSync(resolve(HERE, "../stage/mock.js"), "utf8");
const swap = (a, b) => { if (!mock.includes(a)) throw new Error("mock changed: " + a); mock = mock.replace(a, b); };
swap("].map(([ms, text]) => ({ ms, text }));", "].map(([ms, text]) => ({ ms: Math.round(ms * 0.2857), text }));");
swap("spotify_transfer: () => null,", "spotify_transfer: ({ deviceId }) => { dev = deviceId; },");
swap("spotify_set_liked: () => null,", "spotify_set_liked: ({ liked: v }) => { v ? liked.add(cur) : liked.delete(cur); },");
swap("total: SONGS.length,", "total: 27,");
swap("let cur = 0,", "let dev = 'pc', cur = 0,");
mock = mock.replaceAll('id: "pc", name: "My Laptop", kind: "Computer", active: true', 'id: "pc", name: "My Laptop", kind: "Computer", active: dev === "pc"')
  .replace('kind: "Smartphone", active: false', 'kind: "Smartphone", active: dev === "ph"');

const CARD = { x: 572, y: 150, width: 460, height: 480 };
const CLIPS = {
  bubble: { n: 144, clip: { x: 900, y: 500, width: 120, height: 120 }, setup: (k) => k.app(() => { __mock.play(0); __mock.seek(60000); }),
    at: { 40: (k) => k.click(".bob", "right"), 58: (k) => k.click(".bob", "right"), 66: (k) => k.page.mouse.move(200, 760) } },
  menu: { n: 72, clip: { x: 790, y: 390, width: 340, height: 340 }, setup: (k) => k.app(() => { __mock.play(0); __mock.seek(60000); }),
    at: { 10: (k) => k.click(".bob"), 40: (k) => k.hover('[aria-label="Search"]'), 54: (k) => k.hover('[aria-label="Lyrics"]') } },
  skip: { n: 72, clip: CARD, setup: async (k) => { await k.app(() => __mock.play(4)); await k.open("player"); },
    at: { 18: (k) => k.app(() => __mock.hotkey("next")), 45: (k) => k.app(() => __mock.hotkey("next")) } },
  search: { n: 78, clip: CARD, setup: (k) => k.app(() => __mock.play(0)),
    at: { 2: (k) => k.app(() => __mock.hotkey("search")), ...Object.fromEntries([..."golden"].map((c, i) => [13 + i * 2, (k) => k.page.keyboard.type(c)])), 58: (k) => k.page.keyboard.press("Enter") } },
  playlists: { n: 72, clip: CARD, setup: (k) => k.app(() => __mock.play(2)),
    at: { 0: (k) => k.app(() => { __tunelet.open("playlists"); }), 36: (k) => k.click(".result:nth-child(3), .results > *:nth-child(3)") } },
  lyrics: { n: 72, clip: CARD, setup: async (k) => { await k.app(() => { __mock.play(0); }); await k.open("lyrics"); await k.app(() => __mock.seek(4650)); }, at: {} },
  phone: { n: 72, clip: CARD, setup: async (k) => { await k.app(() => { __mock.play(1); }); await k.open("player"); },
    at: { 8: (k) => k.clickText("like"), 18: (k) => k.app(() => { const n = document.querySelector(".now"); n.scrollTo({ top: n.scrollHeight, behavior: "smooth" }); }), 33: (k) => k.clickText("phone") } },
};

const want = process.argv.slice(2);
for (const [name, c] of Object.entries(CLIPS)) {
  if (want.length && !want.includes(name)) continue;
  const t0 = Date.now();
  const browser = await puppeteer.launch({ executablePath: EDGE, headless: true, args: ["--allow-file-access-from-files", "--disable-web-security", "--hide-scrollbars"] });
  const page = await browser.newPage();
  await page.setViewport({ width: 1180, height: 800, deviceScaleFactor: 3 });
  await page.evaluateOnNewDocument(readFileSync(resolve(HERE, "vclock.js"), "utf8"));
  await page.evaluateOnNewDocument(mock);
  page.on("pageerror", (e) => console.log(name, "[page]", e.message));
  // Serve the stage from the app's own address: a cross-site iframe gets clipped at 3x.
  await page.setRequestInterception(true);
  page.on("request", (r) => r.url().endsWith("/__stage")
    ? r.respond({ contentType: "text/html", body: readFileSync(resolve(HERE, "stage.html"), "utf8") }) : r.continue());
  await page.goto("http://localhost:1420/__stage", { waitUntil: "load" });
  let f;
  for (let i = 0; i < 150 && !f; i++) {
    f = page.frames().find((x) => x !== page.mainFrame() && x.url().startsWith("http://localhost:1420"));
    if (f && !(await f.evaluate(() => !!window.__tunelet).catch(() => false))) f = null;
    if (!f) await sleep(200);
  }
  if (!f) throw new Error("Tunelet UI didn't load. Is `npm run dev` running?");
  await sleep(1200);
  await f.evaluate(() => window.__tunelet.moveTo(960, 560));
  const clicks = [];
  let frame = 0;
  const centre = async (h) => { const b = await h.boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
  const note = (p, kind) => clicks.push({ f: frame, x: p.x - c.clip.x, y: p.y - c.clip.y, kind });
  const go = async (h, kind) => {
    if (!h) throw new Error(`${name}: nothing to ${kind} at frame ${frame}`);
    const p = await centre(h); note(p, kind); await page.mouse.move(p.x, p.y);
    if (kind !== "hover") await page.mouse.click(p.x, p.y, { button: kind === "right" ? "right" : "left" });
  };
  const k = {
    page, app: (fn) => f.evaluate(fn), open: async (card) => { await f.evaluate((x) => window.__tunelet.open(x), card); await sleep(1200); },
    click: async (s, b = "left") => go(await f.$(s), b), hover: async (s) => go(await f.$(s), "hover"),
    clickText: async (t) => go((await f.evaluateHandle((t) => {
      const all = [...document.querySelectorAll(".card button, .card [role=button]")];
      return t === "like" ? all.find((b) => /like/i.test(b.getAttribute("aria-label") || b.title || "")) : all.filter((b) => b.textContent.trim().toLowerCase().startsWith(t)).pop();
    }, t)).asElement(), "left"),
  };
  // The app's window trims soft shadows at its edges; tighten them so no cut shows at 3x.
  await f.addStyleTag({ content: `.card{box-shadow:0 3px 12px rgba(0,0,0,.35)!important}
    .bob-wrap:not(.open) .bob{box-shadow:0 0 0 1.5px rgba(255,255,255,.18),0 1px 9px 0 color-mix(in srgb,var(--c1) 70%,transparent)!important}` });
  await page.mouse.move(200, 760);
  await c.setup(k);
  await sleep(1000);
  await f.evaluate(() => window.__vt.arm());
  const dir = resolve(HERE, "shots", name);
  rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true });
  for (; frame < c.n; frame++) {
    if (c.at[frame]) await c.at[frame](k);
    await f.evaluate((d) => window.__vt.step(d), DT);
    await page.screenshot({ path: `${dir}/${String(frame).padStart(3, "0")}.png`, clip: c.clip, omitBackground: true, optimizeForSpeed: true, captureBeyondViewport: false });
  }
  writeFileSync(resolve(HERE, "shots", name + ".json"), JSON.stringify({ n: c.n, ...c.clip, clicks }));
  await browser.close();
  console.log(name, c.n, "frames", ((Date.now() - t0) / 1000).toFixed(0) + "s", JSON.stringify(clicks.map((x) => [x.f, Math.round(x.x), Math.round(x.y), x.kind])));
}
