// Drawing: helpers, the windows on people's screens, the four rooms, the building.
const K = { blue: "#2338d9", deep: "#1a2aa6", night: "#101c78", yellow: "#ffc93c", gold: "#eda91b", orange: "#ff6a3d", rust: "#d94a20", cream: "#fff4e0", sand: "#f1e3c8", tan: "#d9c39a", ink: "#17140f", soft: "#2c271f", green: "#1ed760", leaf: "#1f8a5b", wood: "#a85a32", white: "#fffdf8" };
const R = (x, y, w, h, f, r = 0, a = "") => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${f}" ${a}/>`;
const C = (x, y, r, f, a = "") => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" ${a}/>`;
const P = (d, f, a = "") => `<path d="${d}" fill="${f}" ${a}/>`;
const L = (d, s, w, a = "") => `<path d="${d}" fill="none" stroke="${s}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${a}/>`;
const T = (x, y, s, size, f, a = "") => `<text x="${x}" y="${y}" font-size="${size}" fill="${f}" ${a}>${s}</text>`;
const G = (id, s, a = "") => `<g id="${id}" ${a}>${s}</g>`;
const at = (x, y, s, a = "") => `<g transform="translate(${x} ${y})" ${a}>${s}</g>`;
const rep = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join("");

// ---- windows, drawn into a W×H screen ----
const bar = (W, name, bg, fg) => R(0, 0, W, 34, bg) + T(16, 23, name, 16, fg, 'font-weight="700"') + rep(3, (i) => C(W - 22 - i * 24, 17, 6, fg, 'opacity=".35"'));
const WIN = {
  notes: (W, H, id) => R(0, 0, W, H, K.white) + bar(W, "Biology notes", K.sand, K.ink) + T(60, 104, "Cell division", 38, K.ink, 'class="d"') + R(60, 118, 150, 5, K.orange) +
    rep(5, (i) => T(60, 170 + i * 46, "", 25, K.ink, `id="${id}-l${i}"`)) + R(0, 0, 3, 30, K.blue, 0, `id="${id}-caret"`),
  sheet: (W, H, id) => R(0, 0, W, H, K.white) + bar(W, "Q3 budget", K.leaf, K.white) + R(0, 34, W, 34, "#e3efe6") + rep(6, (i) => R(0, 68 + i * 0, 0, 0, "none")) +
    rep(Math.floor((H - 68) / 40), (r) => L(`M0 ${68 + r * 40}H${W}`, "#dcd6c8", 1.5)) + rep(6, (c) => L(`M${(c * W) / 6} 34V${H}`, "#dcd6c8", 1.5) + T((c * W) / 6 + W / 12 - 6, 58, "ABCDEF"[c], 17, K.leaf, 'font-weight="700"')) +
    rep(30, (i) => { const c = i % 3, r = Math.floor(i / 3); return 78 + r * 40 + 20 > H ? "" : R((c * W) / 6 + 14, 80 + r * 40, c ? 50 + ((i * 37) % 40) : 84, 15, c ? K.tan : K.ink, 4, `class="${id}-cell" opacity="0"`); }) +
    R(W / 2 + 14, 90, W / 2 - 40, H - 130, K.cream, 8) + rep(6, (i) => R(W / 2 + 40 + i * ((W / 2 - 90) / 6), 0, (W / 2 - 90) / 6 - 14, 10, i % 2 ? K.orange : K.blue, 3, `class="${id}-col"`)),
  trip: (W, H, id) => R(0, 0, W, H, "#9fd3e8") + P(`M0 ${H * 0.2}Q${W * 0.2} ${H * 0.1} ${W * 0.33} ${H * 0.34}T${W * 0.62} ${H * 0.45}L${W * 0.62} ${H}H0Z`, "#cfe3b4") + P(`M${W * 0.08} ${H * 0.62}q${W * 0.1} -50 ${W * 0.2} 0t${W * 0.16} 70L0 ${H}V${H * 0.7}Z`, "#b5d494") +
    L(`M${W * 0.12} ${H * 0.42}Q${W * 0.26} ${H * 0.4} ${W * 0.3} ${H * 0.6}T${W * 0.5} ${H * 0.72}`, K.orange, 6, `id="${id}-route" stroke-dasharray="600" stroke-dashoffset="600"`) +
    [[0.12, 0.42], [0.3, 0.6], [0.5, 0.72]].map(([x, y]) => at(W * x, H * y, P("M0 0C-26 -30 -20 -56 0 -56S26 -30 0 0Z", K.blue) + C(0, -36, 8, K.white), `class="${id}-pin"`)).join("") +
    bar(W, "Long weekend", K.blue, K.white) + R(W * 0.62, 34, W * 0.38, H, K.white) + T(W * 0.62 + 24, 90, "Lisbon", 40, K.ink, 'class="d"') +
    ["Fri: tram 28", "Sat: Sintra", "Sun: pastéis"].map((s, i) => T(W * 0.62 + 24, 140 + i * 78, s, 21, K.ink, 'font-weight="700"') + R(W * 0.62 + 24, 154 + i * 78, W * 0.26, 9, K.tan, 4) + R(W * 0.62 + 24, 170 + i * 78, W * 0.18, 9, K.tan, 4)).join(""),
  edit: (W, H, id) => R(0, 0, W, H, "#221e18") + bar(W, "Mountain cut 4", "#322c23", K.cream) + R(W * 0.27, 52, W * 0.46, H * 0.46, "#5fb4d6") + C(W * 0.6, 52 + H * 0.12, 26, K.yellow) + P(`M${W * 0.27} ${52 + H * 0.46}L${W * 0.42} ${52 + H * 0.14}L${W * 0.53} ${52 + H * 0.34}L${W * 0.6} ${52 + H * 0.24}L${W * 0.73} ${52 + H * 0.46}Z`, K.deep) +
    rep(5, (i) => R(22, 58 + i * 36, W * 0.2, 24, i === 1 ? K.orange : "#3b342a", 5) + R(W * 0.77, 58 + i * 36, W * 0.2, 10, "#4a4236", 5) + R(W * 0.77, 58 + i * 36, W * 0.2 * (0.3 + ((i * 7) % 6) / 10), 10, K.yellow, 5)) +
    R(0, H * 0.62, W, H, "#1a1712") + rep(4, (r) => rep(6, (c) => { const x = 14 + c * (W / 6.1) + r * 9, w = W / 6.1 - 8 - ((c * r * 13) % 40); return R(x, H * 0.66 + r * H * 0.08, w, H * 0.065, [K.blue, K.orange, K.leaf, K.gold][r], 5); })) + G(id + "-head", R(-1.5, H * 0.62, 3, H * 0.38, K.cream) + P(`M-10 ${H * 0.62}h20l-10 14z`, K.cream)),
  music: (W, H) => R(0, 0, W, H, "#141414") + bar(W, "Spotify", "#000", K.white) + R(0, 34, W * 0.24, H, "#0b0b0b") + rep(6, (i) => R(20, 62 + i * 40, 28, 28, ["#7C3AED", "#F59E0B", "#10B981", "#EF4444", "#22D3EE", "#a3a3a3"][i], 5) + R(58, 71 + i * 40, W * 0.24 - 82, 10, "#3a3a3a", 5)) +
    R(W * 0.24, 34, W * 0.76, 120, "#2f5d42") + R(W * 0.28, 54, 80, 80, "#7f8f86", 6) + T(W * 0.28 + 100, 112, "Waiting Room Hits", 40, K.white, 'class="d"') +
    rep(5, (i) => R(W * 0.28, 178 + i * 38, 150 + ((i * 61) % 110), 11, i === 1 ? K.green : "#8a8a8a", 5) + R(W * 0.88, 178 + i * 38, 44, 11, "#4a4a4a", 5)) +
    R(0, H - 78, W, 78, "#1f1f1f") + T(24, H - 44, "Elevator Jazz", 19, K.white, 'font-weight="700"') + T(24, H - 20, "11 min version", 16, "#a8a8a8") +
    at(W / 2, H - 40, C(0, 0, 21, K.white) + R(-8, -9, 5, 18, "#111") + R(3, -9, 5, 18, "#111") + P("M-62 0L-44 -11V11Z", K.white) + R(-66, -11, 4, 22, K.white) + P("M62 0L44 -11V11Z", K.white) + R(62, -11, 4, 22, K.white)),
  mail: (W, H) => R(0, 0, W, H, K.white) + bar(W, "Inbox (214)", K.rust, K.white) + rep(Math.floor((H - 40) / 54), (i) => R(0, 34 + i * 54, W, 53, i % 2 ? "#fff" : K.cream) + C(36, 61 + i * 54, 14, [K.blue, K.orange, K.leaf, K.gold][i % 4]) + R(66, 48 + i * 54, 130 + ((i * 47) % 70), 11, K.ink, 5) + R(66, 67 + i * 54, W * 0.6 - ((i * 83) % 130), 9, K.tan, 4)),
  chat: (W, H) => R(0, 0, W, H, "#efeaff") + bar(W, "Group chat", "#5b3fd1", K.white) + rep(5, (i) => R(i % 2 ? W - 40 - 320 : 40, 62 + i * 82, 320, 60, i % 2 ? "#5b3fd1" : K.white, 26) + R(i % 2 ? W - 330 : 66, 84 + i * 82, 190 + ((i * 53) % 70), 12, i % 2 ? "#b9aaf5" : K.tan, 6)),
};
function screen(id, own, W, H) {
  const clip = `<clipPath id="${id}-clip"><rect width="${W}" height="${H}" rx="8"/></clipPath>`;
  const n = 5, tw = 92, pw = n * (tw + 14) + 14;
  const thumbs = [K.white, "#141414", K.rust, "#5b3fd1", K.gold];
  return clip + `<g clip-path="url(#${id}-clip)">` + [own, "music", "mail", "chat"].map((k, i) => G(`${id}-w${i}`, WIN[k](W, H, id))).join("") +
    G(`${id}-toast`, R(W - 272, H - 104, 252, 84, K.ink, 12) + R(W - 260, H - 92, 60, 60, "#7f8f86", 8) + T(W - 188, H - 64, "Elevator Jazz", 19, K.cream, 'font-weight="700"') + T(W - 188, H - 40, "11 min version", 16, K.tan), 'opacity="0"') +
    G(`${id}-sw`, R(0, 0, W, H, K.ink, 0, 'opacity=".45"') + at((W - pw) / 2, H / 2 - 62, R(0, 0, pw, 124, "#2b2620", 14) + thumbs.map((f, i) => R(14 + i * (tw + 14), 22, tw, 60, f, 6) + R(14 + i * (tw + 14) + 20, 94, tw - 40, 9, "#7d7364", 4)).join("") + R(8, 14, tw + 12, 98, "none", 10, `id="${id}-hi" stroke="${K.yellow}" stroke-width="5"`)), 'opacity="0"') + "</g>" +
    `<image id="${id}-bub" x="${W - 190}" y="${H - 190}" width="170" height="170" opacity="0"/>`;
}
// Every room sits on a desk whose front carries its name.
const DESK = 790;
const label = (name, time, f, x = 90) => T(x, 1010, name, 190, f, 'class="d"') + G("", T(1830, 1010, time, 190, f, 'class="d" text-anchor="end" opacity=".45"'));
const desk = (top, front) => R(0, DESK, 1920, 290, front) + R(0, DESK, 1920, 26, top);
const laptop = (id, own, x, w, h, body) => R(x - 14, DESK - 30 - h - 14, w + 28, h + 34, K.ink, 18) + `<g transform="translate(${x} ${DESK - 30 - h})">${screen(id, own, w, h)}</g>` + P(`M${x - 60} ${DESK - 16}h${w + 120}l-14 16h-${w + 92}z`, body) + R(x + w / 2 - 60, DESK - 16, 120, 6, K.ink, 3, 'opacity=".3"');
const monitor = (id, inner, x, y, w, h) => R(x + w / 2 - 26, y + h, 52, DESK - y - h, K.soft) + R(x + w / 2 - 110, DESK - 14, 220, 14, K.soft, 7) + R(x - 14, y - 14, w + 28, h + 28, K.ink, 16) + `<g transform="translate(${x} ${y})">${inner}</g>`;
const mug = (x, f, id) => at(x, DESK, G(id, R(-38, -84, 76, 84, f, 10) + L("M38 -66q34 0 34 24t-34 24", f, 13)));
const steam = (x, y, cls) => rep(3, (i) => L(`M${x - 22 + i * 22} ${y}q-14 -24 0 -46t0 -46`, K.white, 7, `class="${cls}" opacity=".5"`));
const headphones = (x, y, f, g) => at(x, y, L("M-62 0V-40A62 62 0 0 1 62 -40V0", f, 15) + R(-82, -50, 36, 66, g, 16) + R(46, -50, 36, 66, g, 16));
const waves = (x, y, id) => rep(3, (i) => C(x, y, 60, "none", `class="${id}-wave" stroke="currentColor" stroke-width="7"`));
const plant = (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})">` + [[-70, -190, -40], [-30, -250, -14], [24, -262, 10], [66, -200, 38], [0, -170, 0]].map(([a, b]) => P(`M0 -70Q${a * 1.5} ${b * 0.5} ${a} ${b}Q${a * 0.1 + 20} ${b * 0.6} 0 -70Z`, a % 4 ? K.leaf : "#2aa56e")).join("") + P("M-52 -84H52L40 0H-40Z", K.rust) + "</g>";

const ROOM = {
  dorm: () => R(0, 0, 1920, 1080, K.deep) +
    // window with moon
    R(110, 110, 330, 400, K.cream, 6) + R(128, 128, 294, 364, "#0a1048") + C(330, 220, 48, K.yellow) + C(350, 206, 42, "#0a1048") + rep(9, (i) => C(150 + ((i * 97) % 250), 160 + ((i * 61) % 290), 3, K.cream, 'class="star"')) + R(270, 128, 12, 364, K.cream) + R(128, 304, 294, 12, K.cream) +
    // bulbs
    L("M0 60Q240 130 480 62T960 62T1440 62T1920 62", K.ink, 5) + rep(16, (i) => { const x = 60 + i * 120, y = 62 + 34 * Math.abs(Math.sin(((x % 480) / 480) * Math.PI)) * (Math.floor(x / 480) % 2 ? -0.9 : 1); return C(x, y + 22, 13, [K.yellow, K.orange, K.cream][i % 3], 'class="bulb"'); }) +
    // posters
    at(1530, 150, `<g transform="rotate(3)">` + R(0, 0, 250, 330, K.orange) + C(125, 140, 86, K.ink) + C(125, 140, 30, K.yellow) + C(125, 140, 7, K.ink) + R(30, 260, 190, 16, K.cream) + R(30, 288, 120, 12, K.cream) + "</g>") + G("sticky-d", R(1420, 300, 84, 84, K.yellow, 2) + R(1434, 322, 56, 7, K.ink, 3) + R(1434, 340, 40, 7, K.ink, 3)) +
    desk("#cf8a54", K.wood) +
    // lamp
    G("lamp-d", P("M212 470L40 790H520L300 470Z", K.yellow, 'opacity=".22"')) + R(180, DESK - 14, 150, 14, K.orange, 7) + L("M255 780L190 610L262 470", K.orange, 13) + P("M200 480L300 420L330 480Z", K.orange) +
    // books + noodles
    at(1470, DESK, R(0, -44, 300, 44, K.orange, 4) + R(20, -84, 260, 40, K.cream, 4) + R(6, -130, 280, 46, K.yellow, 4) + R(40, -166, 220, 36, K.blue, 4) + R(30, -30, 90, 12, K.cream) + R(50, -114, 110, 12, K.ink)) +
    at(1390, DESK, P("M-56 -92H56L40 0H-40Z", K.cream) + R(-52, -66, 104, 22, K.orange) + L("M-10 -96L36 -190M10 -96L64 -184", K.tan, 7)) + steam(1390, 680, "steam") +
    `<g color="${K.yellow}">` + waves(1622, 560, "dorm") + "</g>" + headphones(1622, 606, K.ink, K.orange) + laptop("dorm", "notes", 560, 800, 480, "#d8dbe6") + label("DORM", "1:07 AM", K.cream),
  office: () => R(0, 0, 1920, 1080, K.sand) +
    R(120, 80, 1680, 470, K.cream, 6) + R(140, 100, 1640, 430, "#bfe0ee") + C(1560, 200, 60, K.yellow) + rep(13, (i) => { const h = 120 + ((i * 89) % 210); return R(140 + i * 126, 530 - h, 118, h, i % 3 ? "#7f9fd8" : K.blue) + rep(8, (k) => (170 + Math.floor(k / 2) * 40 > h + 130 ? "" : R(160 + i * 126 + (k % 2) * 44, 548 - h + Math.floor(k / 2) * 40, 26, 18, i % 3 ? "#dbe8f6" : K.yellow))); }) + rep(4, (i) => R(546 + i * 410 - 410, 80, 14, 470, K.cream)) +
    desk(K.white, K.blue) +
    // binders
    at(96, DESK, rep(4, (i) => R(i * 58, -206 + (i % 3) * 12, 52, 206 - (i % 3) * 12, [K.orange, K.ink, K.yellow, K.blue][i], 5) + R(i * 58 + 12, -172, 28, 46, K.cream, 3) + C(i * 58 + 26, -36, 10, K.cream))) + plant(1760, DESK, 1.05) +
    monitor("office", screen("office", "sheet", 800, 470), 420, 230, 800, 470) + monitor("office2", G("", R(0, 0, 330, 440, K.white) + R(0, 0, 330, 44, K.orange) + rep(7, (i) => R(24, 72 + i * 50, 150 + ((i * 71) % 120), 13, i % 3 ? K.tan : K.ink, 6)) + R(24, 420, 0, 0, K.ink)), 1290, 250, 330, 440) +
    rep(4, (i) => G("sticky" + i, R(1236 - 14, 250 + i * 78, 62, 62, [K.yellow, K.orange, K.yellow, "#8fd0a8"][i], 2) + R(1232, 266 + i * 78, 40, 6, K.ink, 3) + R(1232, 280 + i * 78, 26, 6, K.ink, 3))) +
    mug(1150, K.orange, "mug-o") + steam(1150, 690, "steam") + `<g color="${K.orange}">` + waves(376, 740, "office") + "</g>" + at(376, DESK, R(-44, -60, 88, 60, K.white, 20) + R(-44, -36, 88, 4, K.tan) + C(0, -20, 4, K.leaf)) + label("OFFICE", "9:41 AM", K.cream),
  kitchen: () => R(0, 0, 1920, 1080, K.yellow) +
    // tiles, shelf
    rep(4, (r) => rep(16, (c) => ((r + c) % 2 ? R(c * 120, 310 + r * 120, 120, 120, K.gold, 0, 'opacity=".45"') : ""))) + R(0, 0, 1920, 60, K.cream) +
    R(1180, 236, 620, 22, K.wood, 4) + rep(4, (i) => R(1220 + i * 92, 150, 66, 86, [K.cream, K.orange, K.blue, K.cream][i], 10) + R(1220 + i * 92 + 8, 138, 50, 16, K.ink, 4)) + plant(1690, 236, 0.62) +
    // window
    R(130, 110, 480, 340, K.cream, 8) + R(150, 130, 440, 300, "#a9dcf0") + C(480, 230, 56, K.white) + P("M150 380Q260 300 380 370T590 340V430H150Z", K.leaf) + R(364, 130, 14, 300, K.cream) +
    // pendant lamp
    L("M880 0V120", K.ink, 7) + P("M790 200A90 90 0 0 1 970 200Z", K.blue) + C(880, 206, 18, K.cream, 'id="lamp-k"') +
    desk("#e88a5c", K.rust) +
    // cat asleep / awake
    G("cat", G("cat-sleep", P("M-190 0C-200 -120 -110 -170 0 -168S196 -120 186 0Z", K.ink) + G("cat-head", C(-128, -58, 62, K.ink) + P("M-182 -84L-178 -146L-136 -114ZM-120 -116L-80 -142L-74 -82Z", K.ink) + L("M-160 -54q12 12 24 0M-122 -54q12 12 24 0", K.yellow, 5) + P("M-134 -38h10l-5 6z", K.orange)) + L("M178 -20Q90 6 -30 -10", "#38312a", 26)) +
      G("cat-up", P("M-90 0C-96 -120 -60 -210 0 -214S96 -120 90 0Z", K.ink) + L("M80 -14Q190 -20 170 -120", K.ink, 24) + C(0, -240, 68, K.ink) + P("M-62 -266L-60 -340L-10 -302ZM62 -266L60 -340L10 -302Z", K.ink) + C(-26, -244, 17, K.yellow) + C(26, -244, 17, K.yellow) + R(-29, -258, 6, 28, K.ink, 3) + R(23, -258, 6, 28, K.ink, 3) + P("M-6 -218h12l-6 8z", K.orange), 'opacity="0"')) +
    laptop("kitchen", "trip", 740, 720, 440, "#efe6d6") + mug(1610, K.blue, "mug-k") + steam(1610, 690, "steam") +
    `<g color="${K.blue}">` + waves(1790, 720, "kitchen") + "</g>" + at(1790, DESK, R(-58, -130, 116, 130, K.ink, 24) + C(0, -58, 38, "#38312a") + C(0, -58, 16, K.orange, 'class="cone"') + C(0, -112, 7, K.green)) + label("KITCHEN", "11:20 AM", K.cream),
  studio: () => R(0, 0, 1920, 1080, K.orange) +
    rep(9, (i) => R(70 + i * 24, 0, 12, 790, K.rust, 0, 'opacity=".35"') + R(1640 + i * 24, 0, 12, 790, K.rust, 0, 'opacity=".35"')) + R(520, 70, 880, 18, K.ink, 4) + rep(5, (i) => at(590 + i * 185, 84, P("M-16 0H16L30 46H-30Z", K.ink) + R(-26, 46, 52, 8, K.yellow, 4))) +
    rep(14, (i) => R(560 + i * 58, 70 - 0 - (i % 4 ? 0 : 0), 0, 0, K.ink)) + C(960, 40, 0, K.ink) + desk(K.soft, K.ink) +
    at(250, DESK, `<g color="${K.cream}">` + waves(0, -150, "studio") + "</g>" + R(-110, -400, 220, 400, K.ink, 14) + C(0, -300, 44, "#3a332a") + C(0, -300, 16, K.yellow, 'class="cone"') + C(0, -140, 84, "#3a332a") + C(0, -140, 44, K.yellow, 'class="cone"')) +
    at(1670, DESK, R(-110, -400, 220, 400, K.ink, 14) + C(0, -300, 44, "#3a332a") + C(0, -300, 16, K.yellow, 'class="cone"') + C(0, -140, 84, "#3a332a") + C(0, -140, 44, K.yellow, 'class="cone"')) +
    monitor("studio", screen("studio", "edit", 1080, 480), 420, 200, 1080, 480) + G("lightbar", R(700, 172, 520, 14, K.cream, 7)) +
    R(700, DESK - 16, 420, 16, K.cream, 6) + R(1170, DESK - 14, 60, 14, K.cream, 8) + label("STUDIO", "4:55 PM", K.yellow),
};
const PITCH = { x: 1980, y: 1140 };
const ORIGIN = { dorm: [0, 0], office: [PITCH.x, 0], studio: [0, PITCH.y], kitchen: [PITCH.x, PITCH.y] };
const building = () => {
  const W = PITCH.x + 1920, H = PITCH.y + 1080;
  return R(-6000, -4000, 16000, 12000, K.blue) + C(4300, -420, 360, K.yellow, 'id="sun"') + rep(16, (i) => R(-3000 + i * 640, H - 500 - ((i * 377) % 900), 560, 3000, K.deep)) + R(-6000, H + 60, 16000, 3000, K.ink) +
    R(-60, -60, W + 120, H + 120, K.ink) + R(-120, -120, W + 240, 70, K.cream) + R(500, -330, 420, 210, K.orange) + R(470, -360, 480, 40, K.ink) + L("M2900 -120V-520M2780 -420H3020M2820 -340H2980", K.ink, 22) + R(3300, -240, 260, 120, K.cream) +
    Object.entries(ROOM).map(([k, f]) => `<svg x="${ORIGIN[k][0]}" y="${ORIGIN[k][1]}" width="1920" height="1080" viewBox="0 0 1920 1080"><g id="room-${k}">${f()}</g></svg>`).join("");
};
