// A clock the filming script turns by hand, so the real UI can be shot one
// exact frame at a time at any resolution. Runs in real time until armed.
(() => {
  if (location.port !== "1420" || window === top) return;
  const rNow = performance.now.bind(performance), rRaf = window.requestAnimationFrame.bind(window), rDate = Date.now;
  const base = rDate() - rNow();
  let now = rNow(), armed = false, id = 1e6;
  const timers = new Map(), rafs = new Map();
  performance.now = () => now;
  Date.now = () => Math.round(base + now);
  window.setTimeout = (fn, ms = 0, ...a) => (timers.set(++id, { at: now + Math.max(0, ms || 0), fn, a }), id);
  window.setInterval = (fn, ms = 0, ...a) => (timers.set(++id, { at: now + Math.max(4, ms), fn, a, every: Math.max(4, ms) }), id);
  window.clearTimeout = window.clearInterval = (i) => void timers.delete(i);
  window.requestAnimationFrame = (fn) => (rafs.set(++id, fn), id);
  window.cancelAnimationFrame = (i) => void rafs.delete(i);
  const advance = (dt) => {
    const end = now + dt;
    for (;;) {
      let next = null, key = 0;
      for (const [k, t] of timers) if (t.at <= end && (!next || t.at < next.at)) (next = t), (key = k);
      if (!next) break;
      now = Math.max(now, next.at);
      if (next.every) next.at = now + next.every; else timers.delete(key);
      try { next.fn(...next.a); } catch (e) { console.error(e); }
    }
    now = end;
    const q = [...rafs.values()]; rafs.clear();
    for (const fn of q) try { fn(now); } catch (e) { console.error(e); }
  };
  const held = new WeakSet();
  const animate = (dt) => {
    for (const a of document.getAnimations()) {
      if (!held.has(a)) { held.add(a); const c = a.currentTime || 0; a.pause(); a.currentTime = c > 60 ? c : 0; }
      if (a.animationName === "vinyl" && !a.effect.target.classList.contains("spinning")) continue;
      const end = a.effect.getComputedTiming().endTime, t = (a.currentTime || 0) + dt;
      if (t >= end) a.finish(); else a.currentTime = t;
    }
  };
  (function live() { if (armed) return; advance(Math.max(0, rNow() - now)); rRaf(live); })();
  // Smooth scrolling runs on the browser's own clock, so do it on ours.
  const to = Element.prototype.scrollTo;
  Element.prototype.scrollTo = function (o, y) {
    if (!armed || typeof o !== "object" || o.behavior !== "smooth") return to.call(this, o, y);
    const from = this.scrollTop, dy = o.top - from, t0 = now;
    const go = () => { const p = Math.min(1, (now - t0) / 450), e = 1 - (1 - p) ** 3; this.scrollTop = from + dy * e; if (p < 1) window.requestAnimationFrame(go); };
    window.requestAnimationFrame(go);
  };
  window.__vt = {
    arm() { armed = true; animate(0); },
    async step(dt) { animate(dt); advance(dt); await new Promise((r) => rRaf(() => r())); animate(0); },
  };
})();
