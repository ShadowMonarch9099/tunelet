// The timeline. Everything is a pure function of the beat (100 BPM, 18 frames a
// beat), so any frame can be rendered on its own: await seek(seconds).
const BEAT = 0.6, FPS = 30, END = 92;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const seg = (b, a, z) => clamp((b - a) / (z - a));
const mix = (a, b, p) => a + (b - a) * p;
const E = {
  io: (p) => (p < 0.5 ? 16 * p ** 5 : 1 - (-2 * p + 2) ** 5 / 2), out: (p) => 1 - (1 - p) ** 4, in: (p) => p ** 3, lin: (p) => p,
  back: (p) => 1 + 2.7 * (p - 1) ** 3 + 1.7 * (p - 1) ** 2,
  bounce: (p) => { const n = 7.5625, d = 2.75; if (p < 1 / d) return n * p * p; if (p < 2 / d) return n * (p -= 1.5 / d) * p + 0.75; if (p < 2.5 / d) return n * (p -= 2.25 / d) * p + 0.9375; return n * (p -= 2.625 / d) * p + 0.984375; },
};
const rnd = (i) => { const x = Math.sin(i * 127.1 + 3.7) * 43758.5453; return x - Math.floor(x); };

// ---- story: which window each screen shows ----
const ROOMS = ["dorm", "office", "kitchen", "studio"];
// [press, release, window shown after release]
const TABS = {
  dorm: [[18, 19.5, 1], [20.75, 21.1, 2], [21.6, 21.9, 3], [22.4, 22.7, 0]],
  office: [[24.2, 24.6, 1], [25, 25.2, 3], [25.4, 25.6, 0]],
  kitchen: [[26.15, 26.4, 1], [26.6, 26.8, 0]],
  studio: [[27.1, 27.3, 1], [27.45, 27.6, 2], [27.75, 27.9, 0]],
};
const CHAOS = [28.5, 32];
const clicks = [20.25, 24.8, 26.5, 27.38];
const PRESSES = [...Object.values(TABS).flat().map((x) => x[0])];
for (let b = CHAOS[0]; b < CHAOS[1]; b += 0.125) PRESSES.push(b);
PRESSES.sort((a, b) => a - b);

const M0 = 44; // montage start
const SHOTS = [
  { clip: "bubble", bg: K.blue, fg: K.cream, title: ["STAYS", "ON TOP"], sub: "Pause it while you keep typing." },
  { clip: "menu", bg: K.yellow, fg: K.ink, title: ["ONE", "CLICK"], sub: "Every control fans out." },
  { clip: "skip", bg: "#0f8f9c", fg: K.cream, title: ["SKIP"], sub: "The colours follow the cover.", keys: ["Alt", "D"], press: [18, 45] },
  { clip: "search", bg: K.cream, fg: K.ink, title: ["SEARCH"], sub: "Type it. Play it.", keys: ["Alt", "X"], press: [2] },
  { clip: "playlists", bg: K.orange, fg: K.ink, title: ["YOUR", "PLAYLISTS"], sub: "Two clicks from any song." },
  { clip: "lyrics", bg: K.ink, fg: K.yellow, title: ["LYRICS"], sub: "In time with the song." },
  { clip: "phone", bg: K.blue, fg: K.cream, title: ["LIKE IT.", "MOVE IT."], sub: "Send the music to your phone." },
  { clip: "bubble", bg: K.yellow, fg: K.ink, title: ["HIDE IT", "ANYTIME"], sub: "The same keys bring it back.", keys: ["Alt", "Z"], press: [22, 48], hide: true },
];
const CLIPN = { bubble: 144, menu: 72, skip: 72, search: 78, playlists: 72, lyrics: 72, phone: 72 };
const MEND = M0 + SHOTS.length * 4;

// ---- camera over the building ----
const cam = (room, dx = 0, dy = 0) => [ORIGIN[room][0] + 960 + dx, ORIGIN[room][1] + 540 + dy];
const OVER = [1950, 985];
const CAM = [
  [0, ...cam("dorm"), 1], [3.55, ...cam("dorm", 10, 0), 1.05], [4.3, ...cam("office"), 1], [7.55, ...cam("office", 10), 1.05], [8.3, ...cam("kitchen"), 1], [11.55, ...cam("kitchen", 10), 1.05],
  [12.3, ...cam("studio"), 1], [15.5, ...cam("studio", 10), 1.05], [16.3, ...cam("dorm"), 1.05], [16.6, ...cam("dorm"), 1.06], [17.6, ...cam("dorm", 116, -20), 1.74], [23.4, ...cam("dorm", 112, -20), 1.8],
  [24.1, ...cam("office", -24, -75), 1.72], [25.7, ...cam("office", -28, -75), 1.78], [26.1, ...cam("kitchen", 254, 0), 1.88], [26.85, ...cam("kitchen", 252, 0), 1.92], [27.05, ...cam("studio", 160, -80), 1.27], [27.9, ...cam("studio", 156, -80), 1.3],
  [29.2, 2480, 985, 0.36], [32, 2440, 1000, 0.375], [MEND - 0.01, ...OVER, 0.37], [MEND, ...cam("dorm", 0, 0), 1.0], [MEND + 1.2, ...cam("dorm", 0, 0), 1.02], [MEND + 3, ...OVER, 0.37], [END, ...OVER, 0.34],
];
function camera(b) {
  let i = 0; while (i < CAM.length - 2 && CAM[i + 1][0] <= b) i++;
  const A = CAM[i], Z = CAM[i + 1], p = seg(b, A[0], Z[0]);
  const jump = Math.hypot(A[1] - Z[1], A[2] - Z[2]) > 100 || Math.abs(Math.log(A[3] / Z[3])) > 0.2;
  const e = jump ? E.io(p) : p;
  // Zooming and panning together: pan in screen space so the target doesn't swing.
  const s = Math.exp(mix(Math.log(A[3]), Math.log(Z[3]), e));
  const q = Math.abs(A[3] - Z[3]) > 0.2 ? (1 / s - 1 / A[3]) / (1 / Z[3] - 1 / A[3]) : e;
  return [mix(A[1], Z[1], q), mix(A[2], Z[2], q), s];
}

// ---- build the page ----
const v = document.getElementById("v");
const key = (id, s, x, y, w = 190) => at(x, y, G(id, R(-w / 2, -62, w, 140, "#cbb894", 24, `stroke="${K.ink}" stroke-width="5"`) + G(id + "-c", R(-w / 2, -76, w, 136, K.cream, 24, `stroke="${K.ink}" stroke-width="5"`) + T(0, 14, s, 62, K.ink, 'text-anchor="middle" font-weight="700"'))));
const logoBars = (f, cls) => R(-73, -42, 37, 89, f, 18, `class="${cls}"`) + R(-18, -84, 37, 168, f, 18, `class="${cls}"`) + R(37, -26, 37, 63, f, 18, `class="${cls}"`);
const record = (id) => G(id, C(0, 0, 300, K.ink) + rep(13, (i) => C(0, 0, 135 + i * 12, "none", 'stroke="#3a332a" stroke-width="3"')) + P("M0 0L-90 -285A300 300 0 0 1 90 -285ZM0 0L90 285A300 300 0 0 1 -90 285Z", K.white, 'opacity=".07"') + C(0, 0, 112, K.orange)) ;
const cursor = P("M0 0V46L11 36L19 54L28 50L20 33H35Z", K.white, `stroke="${K.ink}" stroke-width="3.5" stroke-linejoin="round"`);
v.innerHTML = `<g id="world">${building()}</g>
<rect id="dim" width="1920" height="1080" fill="${K.ink}" opacity="0"/>
${G("tally", R(1520, 60, 350, 330, K.ink, 24) + T(1695, 146, "ALT+TAB", 78, K.cream, 'class="d" text-anchor="middle"') + T(1695, 340, "", 196, K.yellow, 'class="d" text-anchor="middle" id="tallyN"'), 'opacity="0"')}
${G("tabkeys", key("k-alt", "Alt", 1602, 520, 165) + key("k-tab", "Tab", 1788, 520, 165), 'opacity="0"')}
${G("skipcur", cursor, 'opacity="0"')}
${G("punch", R(0, 0, 1920, 1080, K.ink) + ["ALL THAT", "TO SKIP", "ONE SONG."].map((s, i) => G("pu" + i, T(960, 372 + i * 268, s, 290, i === 2 ? K.yellow : K.cream, 'class="d" text-anchor="middle"'))).join(""), 'opacity="0"')}
${G("reveal", R(0, 0, 1920, 1080, K.ink) + C(960, 540, 1, K.orange, 'id="rc0"') + C(960, 540, 1, K.yellow, 'id="rc1"') + C(960, 540, 1, K.blue, 'id="rc2"') + G("rec", C(0, 0, 318, "none", `id="recring" stroke="${K.cream}" stroke-width="30"`) + record("recspin") + G("recbars", logoBars(K.cream, "rbar"))) + G("wm", [..."TUNELET"].map((c, i) => T(0, 0, c, 296, K.cream, `class="d wl"`)).join("")) + T(1130, 730, "Your music, without leaving your work.", 47, K.cream, 'id="tag" font-weight="700"'), 'opacity="0"')}
${G("montage", R(0, 0, 1920, 1080, K.blue, 0, 'id="mbg"') + C(0, 0, 0, K.blue, 'id="mwipe"') + G("doc", R(0, 0, 1050, 760, "#0b1460", 22, 'opacity=".35" transform="translate(16 20)"') + `<clipPath id="docclip"><rect width="1050" height="760" rx="22"/></clipPath><g clip-path="url(#docclip)">${WIN.notes(800, 580, "m").replace(/^/, '<g transform="scale(1.3125)">')}</g></g>`) +
  G("mtext", T(120, 0, "", 250, K.cream, 'class="d" id="mt0"') + T(120, 0, "", 250, K.cream, 'class="d" id="mt1"') + T(126, 0, "", 46, K.cream, 'id="ms" font-weight="700"')) + G("mkeys", key("mk0", "Alt", 215, 0) + key("mk1", "D", 410, 0, 150)) +
  G("phoneart", R(0, 0, 300, 600, K.ink, 44) + R(14, 14, 272, 572, "#8f3f34", 34) + R(110, 26, 80, 18, K.ink, 9) + R(50, 110, 200, 200, "#F59E0B", 14) + C(150, 240, 48, "#FDE68A") + P("M50 240H250V296a14 14 0 0 1 -14 14H64a14 14 0 0 1 -14 -14Z", "#BE185D", 'opacity=".75"') + T(150, 366, "Golden Hour", 30, K.white, 'text-anchor="middle" font-weight="700"') + T(150, 398, "Mira Sol", 22, "#f3d3c8", 'text-anchor="middle"') + R(50, 430, 200, 6, "#c78a80", 3) + R(50, 430, 40, 6, K.white, 3) + C(150, 496, 32, K.white) + R(139, 483, 8, 26, K.ink) + R(153, 483, 8, 26, K.ink)) +
  `<image id="clip" x="0" y="0" width="10" height="10"/>` + G("mcur", cursor), 'opacity="0"')}
${G("end", R(0, 0, 1920, 1080, K.blue) + G("endrec", record("endspin") + logoBars(K.cream, "ebar"), 'transform="translate(470 540)"') + T(880, 505, "TUNELET", 290, K.cream, 'class="d"') + T(888, 590, "Your music, without leaving your work.", 45, K.cream, 'font-weight="700"') + G("endcta", R(888, 645, 400, 92, K.yellow, 16) + T(1088, 706, "Free for Windows", 42, K.ink, 'text-anchor="middle" font-weight="700"')) + T(890, 812, "tunelet-site.vercel.app", 42, K.yellow, 'font-weight="700"'), 'opacity="0"')}
${C(960, 540, 0, K.yellow, 'id="iris"')}`;

const $ = (id) => document.getElementById(id);
const set = (el, o) => { el = typeof el === "string" ? $(el) : el; for (const k in o) if (el["_" + k] !== o[k]) el.setAttribute(k, (el["_" + k] = o[k])); };
const all = {}; const qa = (s) => (all[s] ||= [...document.querySelectorAll(s)]);
const vis = (id, on) => set(id, { opacity: on === true ? 1 : on || 0, display: on ? "inline" : "none" });
const tf = (x, y, s = 1, r = 0, sy = s) => `translate(${x} ${y}) rotate(${r}) scale(${s} ${sy})`;

// ---- pictures: preload so each frame is complete before it's shot ----
const cache = new Map();
async function pic(url) { if (!cache.has(url)) { const i = new Image(); i.src = url; cache.set(url, i.decode().catch(() => { throw new Error("missing " + url); })); if (cache.size > 40) cache.delete(cache.keys().next().value); } await cache.get(url); return url; }
const shot = (clip, f) => `shots/${clip}/${String(clamp(Math.floor(f), 0, CLIPN[clip] - 1)).padStart(3, "0")}.png`;
const META = {};

// ---- typing ----
const NOTES = [
  [0, 5, "1. The cell copies its DNA."], [3, 17, "2. The two copies line up in the mid"], [22.9, 24, "2. The two copies... where was I?"],
];
function typeInto(id, lines, b, blink) {
  let last = 0, w = 0;
  lines.forEach((s, i) => { const el = $(`${id}-l${i}`); if (el.textContent !== s) el.textContent = s; if (s) last = i; });
  for (let i = lines.length; i < 5; i++) { const el = $(`${id}-l${i}`); if (el && el.textContent) el.textContent = ""; }
  w = lines[last] ? $(`${id}-l${last}`).getComputedTextLength() : 0;
  set(`${id}-caret`, { x: 62 + w, y: 147 + last * 46, opacity: blink ? 1 : 0 });
}
const typed = (s, p) => s.slice(0, Math.round(s.length * clamp(p)));

// ---- one room's life ----
const AREA = { dorm: [800, 480], office: [800, 470], kitchen: [720, 440], studio: [1080, 480] };
function room(id, b, calm) {
  const n = ROOMS.indexOf(id), beat = b % 1, pulse = (1 - beat) ** 2;
  const [W, H] = AREA[id];
  const chaos = b >= CHAOS[0] && b < CHAOS[1];
  let win = 0, sw = false, hi = 0;
  for (const [a, z, w] of TABS[id]) { if (b >= z) win = w; if (b >= a && b < z) { sw = true; hi = 1 + Math.floor(((b - a) / (z - a)) * (a === 18 ? 3 : 2)); if (a === 18) hi = [3, 2, 1][Math.min(2, hi - 1)]; } }
  if (chaos) { const k = Math.floor((b - CHAOS[0]) * 4 + n); win = (k * 7 + n) % 4; sw = k % 2 === 0; hi = k % 5; }
  for (let i = 0; i < 4; i++) vis(`${id}-w${i}`, i === win);
  vis(`${id}-sw`, sw); set(`${id}-hi`, { x: 8 + hi * 106 });
  vis(`${id}-toast`, id === "dorm" && b > 16.7 && b < 18 ? E.out(seg(b, 16.7, 17)) : 0);
  // the work
  const blink = Math.floor(b * 2) % 2 === 0 || b < 17;
  if (id === "dorm") {
    if (calm) typeInto("dorm", ["1. The cell copies its DNA.", "2. The two copies line up in the middle.", typed("3. Each side pulls one copy across.", (b - MEND) / 4)], b, true);
    else if (b < 23) typeInto("dorm", b < 2.2 ? [typed(NOTES[0][2], (b + 1.2) / 3.2)] : [NOTES[0][2], b < 5 ? typed(NOTES[1][2], (b - 2.2) / 4) : typed(NOTES[1][2], 0.62 + (b - 16) / 5)], b, blink);
    else typeInto("dorm", [NOTES[0][2], "2. The two copies line up in the mid", typed("...what was I writing?", (b - 22.9) / 0.9)], b, true);
  }
  const wb = calm ? b - MEND + 8 : b;
  if (id === "office") {
    qa(".office-cell").forEach((c, i) => set(c, { opacity: wb - 4.2 > i * 0.11 ? 1 : 0 }));
    qa(".office-col").forEach((c, i) => { const h = 270 * (0.35 + rnd(i + 2) * 0.6) * E.back(seg(wb, 4.6 + i * 0.3, 5.4 + i * 0.3)); set(c, { y: 400 - h, height: Math.max(0, h) }); });
  }
  if (id === "kitchen") { set("kitchen-route", { "stroke-dashoffset": 600 * (1 - E.out(seg(wb, 8.6, 11))) }); qa(".kitchen-pin").forEach((p, i) => { const s = E.back(seg(wb, 8.4 + i * 0.9, 8.9 + i * 0.9)); set(p.firstChild.parentNode, { opacity: s > 0.05 ? 1 : 0 }); }); }
  if (id === "studio") set("studio-head", { transform: `translate(${60 + ((calm ? b - MEND : b - 11) * 95) % (W - 120)} 0)` });
  // music in the room: rings on every beat while it's going well
  const good = calm || b < 16.7;
  qa(`.${id}-wave`).forEach((w, i) => { const p = (beat + i) / 3; set(w, { r: 40 + p * 150, opacity: good ? (1 - p) * 0.85 : 0 }); });
  // frustration, or not
  const mad = calm ? 0 : chaos ? 1 : Math.max(0, ...TABS[id].slice(1).map(([a, z]) => (b >= a && b < z + 0.25 ? 0.7 : 0)));
  const jx = mad ? (rnd(Math.floor(b * 18) + n * 9) - 0.5) * 16 * mad : 0, jy = mad ? (rnd(Math.floor(b * 18) + 50 + n) - 0.5) * 10 * mad : 0;
  set("room-" + id, { transform: `translate(${jx.toFixed(1)} ${jy.toFixed(1)})` });
}
function props(b, calm) {
  const beat = b % 1, chaos = !calm && b >= CHAOS[0];
  const fl = chaos ? (rnd(Math.floor(b * 9)) > 0.45 ? 1 : 0.08) : 1;
  set("lamp-d", { opacity: fl }); set("lightbar", { opacity: chaos ? (rnd(Math.floor(b * 9) + 7) > 0.5 ? 1 : 0.15) : 1 });
  qa(".bulb").forEach((c, i) => set(c, { opacity: chaos ? (rnd(Math.floor(b * 8) + i) > 0.5 ? 1 : 0.2) : (Math.floor(b) + i) % 3 === 0 ? 1 : 0.55 }));
  qa(".cone").forEach((c, i) => { c._r0 ||= +c.getAttribute("r"); const good = calm || b < 16.7; set(c, { r: (c._r0 * (1 + (good ? 0.16 * (1 - beat) ** 2 : 0))).toFixed(2) }); });
  qa(".steam").forEach((c, i) => { const s = Math.sin(b * 0.9 + i) * 7; set(c, { transform: `translate(${s.toFixed(2)} ${(-8 * Math.sin(b * 0.6 + i * 2)).toFixed(2)})`, opacity: (0.35 + 0.2 * Math.sin(b + i * 1.7)).toFixed(2) }); });
  for (let i = 0; i < 4; i++) { const p = chaos ? seg(b, 29.2 + i * 0.5, 31 + i * 0.5) : 0; set("sticky" + i, { transform: `translate(${Math.sin(p * 9 + i) * 40 * p} ${E.in(p) * 620}) rotate(${p * 30 * (i % 2 ? 1 : -1)} 1240 ${280 + i * 78})` }); }
  // the cat: asleep, woken, off
  const up = chaos && b > 29.6, off = E.in(seg(b, 30.9, 32));
  vis("cat-sleep", !up); vis("cat-up", up);
  const br = 1 + 0.02 * Math.sin(b * Math.PI * 0.5);
  set("cat", { transform: `translate(${380 - (up ? off * 900 : 0)} ${DESK - (up ? Math.sin(off * Math.PI) * 180 : 0)}) scale(${up ? -1 : 1} ${up ? 1 + 0.12 * (1 - E.out(seg(b, 29.6, 29.9))) : br.toFixed(4)})` });
}

// ---- keycaps ----
const press = (id, b, times, span = 0.22) => { const on = times.some((t) => b >= t && b < t + span); set(id + "-c", { transform: `translate(0 ${on ? 14 : 0})` }); };

let fitted = false;
function fit() {
  const w = [...qa(".wl")].map((e) => e.getComputedTextLength()); let x = 930; WLX = w.map((k) => { const at = x; x += k + 4; return at; }); fitted = true;
}
let WLX = [];

async function montage(b) {
  const i = Math.min(SHOTS.length - 1, Math.floor((b - M0) / 4)), sh = SHOTS[i], lb = b - M0 - i * 4, f = Math.round(lb * 18);
  const inn = E.out(seg(lb, 0, 0.55)), outp = E.in(seg(lb, 3.72, 4));
  const prev = i ? SHOTS[i - 1].bgEnd || SHOTS[i - 1].bg : K.orange;
  let bg = sh.bg;
  // Skip: the whole poster takes the cover's colour, like the app does.
  let wipeC = sh.bg, wr = E.io(seg(lb, -0.25, 0.6)) * 2300, base = prev, wx = i % 2 ? 0 : 1920, wy = 1080;
  if (sh.clip === "skip" && lb >= 1) { base = lb < 2.5 ? sh.bg : "#5a2fc4"; wipeC = lb < 2.5 ? "#5a2fc4" : "#e0772a"; wr = E.out(seg(lb, lb < 2.5 ? 1 : 2.5, lb < 2.5 ? 1.9 : 3.4)) * 2300; wx = 1330; wy = 540; }
  if (sh.clip === "skip") sh.bgEnd = "#e0772a";
  set("mbg", { fill: base }); set("mwipe", { cx: wx, cy: wy, r: wr, fill: wipeC });
  // type
  const two = sh.title.length > 1, size = sh.size ||= (() => { let s = 330; for (const [k, t] of sh.title.entries()) { const el = $("mt" + k); el.textContent = t; el.setAttribute("font-size", 100); s = Math.min(s, (sh.clip === "menu" || sh.clip === "bubble" ? 630 : 720) / (el.getComputedTextLength() / 100)); el._fs = null; } return Math.min(330, s); })();
  const lh = size * 0.86, hasK = !!sh.keys, block = sh.title.length * lh + 80 + (hasK ? 190 : 0), top = 540 - block / 2 + lh * 0.9;
  const stage1 = sh.clip === "bubble" && !sh.hide;
  for (let k = 0; k < 2; k++) { const el = $("mt" + k); el.textContent = sh.title[k] || ""; const p = E.out(seg(lb, 0.1 + k * 0.18, 0.75 + k * 0.18)); el.setAttribute("font-size", size); set(el, { x: 120 - (1 - p) * 420 - outp * 300, y: top + k * lh, fill: sh.fg, opacity: p * (1 - outp) }); }
  const sp = E.out(seg(lb, 0.5, 1.1)); $("ms").textContent = sh.sub; set("ms", { x: 126, y: top + (sh.title.length - 1) * lh + 86 + (1 - sp) * 30, fill: sh.fg, opacity: sp * (1 - outp) });
  if (hasK) { $("mk1-c").lastChild.textContent = sh.keys[1]; const ky = top + (sh.title.length - 1) * lh + 215; const kp = E.back(seg(lb, 0, 0.5)); set("mkeys", { transform: `translate(0 ${ky + (1 - kp) * 60})` }); vis("mkeys", clamp(kp) * (1 - outp)); const pt = sh.press.map((x) => x / 18 - 0.08); press("mk0", lb, pt, 0.35); press("mk1", lb, pt, 0.35); } else vis("mkeys", 0);
  // picture
  const m = META[sh.clip]; let s = sh.clip === "menu" ? 3.05 : 2.12, cx = 1370, cy = 540;
  if (sh.clip === "bubble") { s = sh.hide ? 6.2 : 3.6; cx = sh.hide ? 1370 : 1640; cy = sh.hide ? 540 : 800; }
  if (sh.clip === "menu") cx = 1300;
  const grow = E.back(seg(lb, 0.05, 0.7)), drift = 1 + lb * 0.006;
  let S2 = s * mix(0.7, 1, grow) * drift, op = seg(lb, 0.05, 0.25) * (1 - outp);
  let y0 = cy + (1 - inn) * 160 - outp * 80;
  let cf = f;
  if (sh.hide) { cf = 80 + f * 0.85; const a = 22 / 18, z = 48 / 18; const gone = lb < z ? E.in(seg(lb, a, a + 0.18)) : 1 - E.back(seg(lb, z, z + 0.4)); S2 *= 1 - gone * 0.96; op *= gone > 0.97 ? 0 : 1; }
  const w = m.width * S2, h = m.height * S2;
  set("clip", { href: await pic(shot(sh.clip, cf)), x: cx - w / 2, y: y0 - h / 2, width: w, height: h }); vis("clip", op);
  // the document behind the bubble, still being typed in
  vis("doc", stage1 ? 1 - outp : 0);
  if (stage1) { set("doc", { transform: `translate(${820 + (1 - inn) * 900} 130)` }); typeInto("m", ["1. The cell copies its DNA.", "2. The two copies line up in the middle.", typed("3. Each side pulls one copy across.", (lb - 0.4) / 1.8), ...(lb > 2.2 ? [typed("4. One cell is now two.", (lb - 2.2) / 1.4)] : [])], b, true); }
  // phone gets the music
  const ph = sh.clip === "phone" ? E.back(seg(lb, 2.1, 2.7)) : 0; vis("phoneart", ph > 0 ? 1 - outp : 0);
  if (ph) set("phoneart", { transform: `translate(1560 ${1100 - ph * 860}) rotate(${6 - ph * 2})` });
  // pointer
  const cl = sh.hide ? [] : m.clicks; vis("mcur", cl.length && lb > 0.15 ? 1 - outp : 0);
  if (cl.length) {
    const pos = (c) => [cx - w / 2 + c.x * S2, y0 - h / 2 + c.y * S2]; let from = [cx + 260, 1150], p = 1, to = pos(cl[0]);
    let n = cl.findIndex((c) => c.f > f); if (n < 0) { to = pos(cl[cl.length - 1]); if (stage1) { const q = E.io(seg(f, 62, 72)); to = [to[0] + q * 170, to[1] + q * 190]; } }
    else { const st = n ? cl[n - 1].f + 3 : 3; p = E.io(seg(f, Math.max(st, cl[n].f - 14), cl[n].f)); if (n) from = pos(cl[n - 1]); const g = pos(cl[n]); to = [mix(from[0], g[0], p), mix(from[1], g[1], p)]; }
    const dn = cl.some((c) => c.kind !== "hover" && f >= c.f - 1 && f < c.f + 3) ? 0.82 : 1; set("mcur", { transform: tf(to[0], to[1], 1.5 * dn) });
  }
}

window.DURATION = END * BEAT; window.FPS = FPS; window.BEATS = END;
window.EVENTS = { beat: BEAT, end: END, presses: PRESSES, clicks, montage: M0, mend: MEND, shots: SHOTS.map((s) => s.clip), keys: SHOTS.flatMap((s, i) => (s.press || []).map((p) => M0 + i * 4 + p / 18)) };
window.ready = (async () => {
  await Promise.all(["900 100px 'Big Shoulders Display'", "500 20px Karla", "700 20px Karla"].map((f) => document.fonts.load(f)));
  if (!document.fonts.check("900 100px 'Big Shoulders Display'")) throw new Error("fonts didn't load");
  for (const c of Object.keys(CLIPN)) META[c] = await (await fetch(`shots/${c}.json`)).json();
  window.EVENTS.mclicks = SHOTS.flatMap((s, i) => (s.hide ? [] : META[s.clip].clicks.filter((c) => c.kind !== "hover").map((c) => M0 + i * 4 + c.f / 18)));
  fit();
})();

window.seek = async (time) => {
  const b = time / BEAT, calm = b >= MEND;
  const inWorld = b < 32 || (calm && b < 86);
  vis("world", inWorld);
  if (inWorld) {
    const [x, y, s] = camera(b); set("world", { transform: `translate(960 540) scale(${s}) translate(${-x} ${-y})` });
    ROOMS.forEach((r) => room(r, b, calm)); props(b, calm);
    for (const [n, r] of ROOMS.entries()) {
      const t0 = MEND + [0.45, 2.6, 3.1, 3.6][n], p = calm ? E.back(seg(b, t0, t0 + 0.6)) : 0; vis(r + "-bub", p > 0);
      if (p > 0) { const [W, H] = AREA[r], z = 200 * Math.max(0.01, p) * (1 + 0.05 * (1 - (b % 1)) ** 2); set(r + "-bub", { href: await pic(shot("bubble", Math.floor((b * 9 + n * 6) % 38))), x: W - 100 - z / 2, y: H - 100 - z / 2, width: z, height: z }); }
    }
  }
  // Alt+Tab, counted
  const n = PRESSES.filter((p) => p <= b).length, inTab = b >= 17.6 && b < 32;
  vis("tally", inTab && n > 0 ? 1 : 0);
  if (inTab && n) { $("tallyN").textContent = "×" + n; const last = PRESSES[n - 1], k = 1 + 0.09 * (1 - seg(b, last, last + 0.2)); set("tally", { transform: `translate(1695 225) scale(${k}) translate(-1695 -225)` }); }
  vis("tabkeys", b >= 17.55 && b < 32 ? E.out(seg(b, 17.55, 17.85)) * (1 - seg(b, 31.8, 32)) : 0);
  set("tabkeys", { transform: `translate(0 ${(1 - E.back(seg(b, 17.55, 17.95))) * -300})` });
  if (inTab) { const on = Object.values(TABS).flat().some(([a, z]) => b >= a && b < z) || b >= CHAOS[0]; set("k-alt-c", { transform: `translate(0 ${on ? 14 : 0})` }); press("k-tab", b, [18.5, 19, ...PRESSES], b > CHAOS[0] ? 0.06 : 0.18); }
  // pointer that skips the song in Spotify
  const ck = clicks[0]; vis("skipcur", b > 19.6 && b < 20.75 ? seg(b, 19.6, 19.7) : 0);
  if (b > 19.6 && b < 20.75) { const [x, y, s] = camera(b), tx = 960 + (560 + 400 + 55 - x) * s, ty = 540 + (DESK - 30 - 40 - y) * s, p = E.io(seg(b, 19.65, ck - 0.05)); set("skipcur", { transform: tf(mix(1380, tx, p), mix(420, ty, p), b >= ck && b < ck + 0.15 ? 1.3 : 1.6) }); }
  // stop
  vis("punch", b >= 32 && b < 36.3);
  [32.5, 33.5, 34.5].forEach((t, i) => { const p = seg(b, t, t + 0.16); vis("pu" + i, p > 0 ? 1 : 0); set("pu" + i, { transform: `translate(960 ${280 + i * 268}) scale(${mix(1.5, 1, E.out(p))}) translate(-960 ${-(280 + i * 268)})` }); });
  // reveal
  const rv = b >= 36 && b < M0 + 0.6; vis("reveal", rv);
  if (rv) {
    [[37.8, K.orange], [38, K.yellow], [38.2, K.blue]].forEach(([t], i) => set("rc" + i, { r: E.out(seg(b, t, t + 1.1)) * 1300 }));
    const drop = E.bounce(seg(b, 36.1, 37.7)), big = E.back(seg(b, 38, 38.8)), slide = E.io(seg(b, 39, 40.1));
    const rs = mix(0.34, 1.12, big), out = E.in(seg(b, 43.05, 43.95));
    const px = mix(960, 500, slide), py = mix(-120, 540, drop);
    set("rec", { transform: tf(mix(px, 960, out), py, rs * (1 + out * 10.5)) }); set("recbars", { opacity: 1 - seg(b, 43.6, 43.85) }); set("recring", { opacity: 1 - seg(b, 38, 38.5) }); set("recspin", { transform: `rotate(${b < 38 ? 0 : (b - 38) * 60 + 200 * E.out(seg(b, 38, 39.5))})` });
    qa(".rbar").forEach((r, i) => { const h = [89, 168, 63][i], cy = [2.5, 0, 5.5][i], q = b > 38 ? 0.8 + 0.35 * Math.sin(b * Math.PI * 2 + i * 1.7) : 0.6; set(r, { y: (cy - (h * q) / 2).toFixed(2), height: (h * q).toFixed(2) }); });
    qa(".wl").forEach((l, i) => { const p = E.back(seg(b, 39.5 + i * 0.09, 40.1 + i * 0.09)); set(l, { x: WLX[i], y: 610 + (1 - p) * 420, opacity: seg(b, 39.5 + i * 0.09, 39.65 + i * 0.09) * (1 - out) }); });
    set("tag", { opacity: E.out(seg(b, 40.6, 41.2)) * (1 - out), x: 938, y: 706 });
  }
  const inM = b >= M0 && b < MEND; vis("montage", inM); if (inM) { vis("reveal", 0); await montage(b); }
  // end card
  vis("end", b >= 84.4);
  if (b >= 84.4) {
    set("endspin", { transform: `rotate(${(b - 84) * 45})` }); const p = E.back(seg(b, 84.5, 85.3)); set("endrec", { transform: tf(490, 540, 1.08 * clamp(p, 0, 2)) });
    qa(".ebar").forEach((r, i) => { const h = [89, 168, 63][i], cy = [2.5, 0, 5.5][i], q = 0.8 + 0.35 * Math.sin(b * Math.PI * 2 + i * 1.7); set(r, { y: (cy - (h * q) / 2).toFixed(2), height: (h * q).toFixed(2) }); });
  }
  // iris: closes over the building, opens on the end card
  const c1 = E.io(seg(b, 83.6, 84.4)), c2 = E.io(seg(b, 84.4, 85)); const c0 = E.io(seg(b, MEND, MEND + 0.8));
  vis("iris", (b >= MEND && b < MEND + 0.8) || (b > 83.6 && b < 85));
  // After the montage the yellow shrinks into the bubble on the dorm laptop.
  if (b < 80) set("iris", { cx: 1260, cy: 660, r: 1500 * (1 - c0) }); else set("iris", { cx: 960, cy: 540, r: b < 84.4 ? c1 * 1150 : 1150 * (1 - c2) });
};
