/* Each section of the garage is a stop. Inside a section the page scrolls as usual (the camera holds
   while you read); at its edge it holds, and it takes a deliberate push to move on. Moving on is a
   glide of the page itself, so the camera travels between sections exactly as it does on a scroll.

   - wheel and trackpad: a swipe, or one step of a mouse wheel, moves one section at once; the slowing
     tail of that swipe (a trackpad's momentum) is not counted, so a fling never goes two sections, and
     a new swipe is recognised the moment it starts, momentum or not
   - touch: the next section catches a swipe and the page eases back onto it; a swipe let go between
     two sections settles on the one it was heading for if it went a quarter of the way, else back
   - keys: the arrows scroll inside a section and step to the next at its edge; Page Up/Down and
     the space bar go a whole section
   - anything else (the scrollbar): settles on the nearest section once it stops */

type Zone = { start: number; end: number }; // where the camera holds: start is the rest coming down, end coming up

export type SectionLock = { stop: () => void; dispose: () => void };

export function lockSections(o: {
  stages: () => (HTMLElement | null)[]; // the hero, each card, then the space after the last card
  free: (stage: number) => boolean; // a section with something to scroll through (the assembly); the others are one resting place
  paused: () => boolean; // an overlay is open: scrolling is left alone
  push: (amount: number, dir: number) => void; // 0-1 of the way to moving on, toward dir (1 down, -1 up)
  arrived: () => void;
  reducedMotion: boolean;
}): SectionLock {
  const PUSH = 24; // px of a swipe that count as meaning it: less is a brush of the trackpad, and nothing moves
  const SHARE = 0.25;

  const zones = (): Zone[] => {
    const vh = window.innerHeight, y = window.scrollY;
    const max = document.documentElement.scrollHeight - vh;
    const tops = o.stages().map((el) => (el ? el.getBoundingClientRect().top + y : 0));
    const out: Zone[] = [];
    for (let i = 0; i < tops.length - 1; i++) {
      const start = Math.min(max, Math.ceil(tops[i]));
      const hold = o.free(i) ? Math.max(0, tops[i + 1] - tops[i] - vh) * 0.8 : 0; // as in LabExperience's onScroll
      out.push({ start, end: Math.min(max, Math.max(start, Math.floor(tops[i] + hold))) });
    }
    return out;
  };
  const zoneAt = (z: Zone[], y: number) => z.findIndex((s) => y >= s.start - 1 && y <= s.end + 1);
  const gapAt = (z: Zone[], y: number) => z.findIndex((s, i) => i < z.length - 1 && y > s.end && y < z[i + 1].start);
  const nearest = (z: Zone[], y: number) => {
    const i = zoneAt(z, y);
    if (i >= 0) return i;
    const k = gapAt(z, y);
    if (k < 0) return y < z[0].start ? 0 : z.length - 1;
    return y - z[k].end < z[k + 1].start - y ? k : k + 1;
  };
  // a scroll that a box inside the page takes for itself (a long card on a phone) is not the page's
  const ownScroll = (target: EventTarget | null, dy: number) => {
    for (let el = target instanceof Element ? target : null; el && el !== document.body; el = el.parentElement) {
      const { overflowY } = getComputedStyle(el);
      if ((overflowY === "auto" || overflowY === "scroll") && el.scrollHeight > el.clientHeight + 1) {
        if (dy === 0 || (dy > 0 ? el.scrollTop + el.clientHeight < el.scrollHeight - 1 : el.scrollTop > 0)) return true;
      }
    }
    return false;
  };

  let frame = 0, gliding = false, lastWheel = 0, lastKey = 0;
  const recent: number[] = []; // the sizes of the latest wheel events in this swipe
  let push = 0, pushDir = 0, pushTimer = 0, idleTimer = 0, wheelDir = 0;
  let touching = false, touchOrigin = -1, originY = window.scrollY;
  let source: "wheel" | "touch" | "key" | "other" = "other";

  const scrollToY = (y: number) => window.scrollTo({ top: y, behavior: "instant" });
  // a swipe's momentum does not stop for a scrollTo; the page stops taking scrolls for a moment, which ends it
  let haltTimer = 0;
  const halt = () => {
    const html = document.documentElement;
    html.style.overflowY = "hidden";
    window.clearTimeout(haltTimer);
    haltTimer = window.setTimeout(() => { html.style.overflowY = ""; }, 220);
  };
  const clearPush = () => {
    push = 0;
    pushDir = 0;
    window.clearTimeout(pushTimer);
    o.push(0, 0);
  };
  const stop = () => {
    cancelAnimationFrame(frame);
    gliding = false;
    clearPush();
    originY = window.scrollY;
  };
  const glideTo = (to: number) => {
    cancelAnimationFrame(frame);
    clearPush();
    const from = window.scrollY, dist = to - from;
    if (Math.abs(dist) < 2 || o.reducedMotion) {
      scrollToY(to);
      originY = to;
      o.arrived();
      return;
    }
    const ms = Math.min(1000, Math.max(360, 520 + (Math.abs(dist) / window.innerHeight) * 260) * (Math.abs(dist) < window.innerHeight * 0.4 ? 0.6 : 1));
    const t0 = performance.now();
    gliding = true;
    const step = (now: number) => {
      const t = Math.min(1, (now - t0) / ms);
      // off quickly and settles in gently: it answers the swipe at once, and lands without a bump
      const e = 1 - Math.pow(1 - t, 3.2);
      scrollToY(t < 1 ? from + dist * e : to);
      if (t < 1) { frame = requestAnimationFrame(step); return; }
      gliding = false;
      originY = to;
      o.arrived();
    };
    frame = requestAnimationFrame(step);
  };
  // move on from section i toward dir; past the last one the page is free (the credits)
  const moveOn = (z: Zone[], i: number, dir: number) => {
    const next = i + dir;
    if (next < 0 || next >= z.length) return false;
    glideTo(dir > 0 ? z[next].start : z[next].end);
    return true;
  };

  const onWheel = (e: WheelEvent) => {
    if (e.ctrlKey || !e.deltaY || Math.abs(e.deltaX) > Math.abs(e.deltaY) || o.paused()) return;
    const dy = e.deltaY * (e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? window.innerHeight : 1);
    if (ownScroll(e.target, dy)) return;
    // A swipe speeds up and its momentum only slows down. So an event counts as someone meaning to
    // move when it comes after a pause, turns the other way, or is at least as fast as the swipe has
    // been lately; the slowing tail of the last swipe never counts, however long it runs.
    // (Times are the events' own: after a stall the page gets a burst of them at once.)
    const now = e.timeStamp || performance.now(), abs = Math.abs(dy), dir = Math.sign(dy);
    if (now - lastWheel > 200 || dir !== wheelDir) recent.length = 0;
    recent.push(abs);
    if (recent.length > 30) recent.shift();
    const lately = (n: number) => { const r = recent.slice(-n); return r.reduce((a, b) => a + b, 0) / r.length; };
    const meant = recent.length < 3 || lately(3) >= lately(30) * 0.98;
    lastWheel = now;
    wheelDir = dir;
    source = "wheel";
    window.clearTimeout(idleTimer);
    const z = zones(), y = window.scrollY, last = z[z.length - 1];
    if (y > last.end + 1) {
      // below the last section the page scrolls as usual, and the last section catches it on the way back up
      if (dir < 0 && y + dy < last.end) { e.preventDefault(); scrollToY(last.end); }
      return;
    }
    if (gliding) { e.preventDefault(); return; }
    const i = zoneAt(z, y);
    if (i < 0) {
      // between two sections (the scrollbar left it there): finish the way it is going
      e.preventDefault();
      const k = gapAt(z, y);
      if (k >= 0) glideTo(dir > 0 ? z[k + 1].start : z[k].end);
      return;
    }
    const s = z[i], room = dir > 0 ? s.end - y : y - s.start;
    if (room >= abs) return; // inside the section (the assembly): an ordinary scroll
    if (dir > 0 && i === z.length - 1) return; // on past the last section
    e.preventDefault();
    if (room > 1) { scrollToY(dir > 0 ? s.end : s.start); return; } // the section's edge
    if (dir < 0 && i === 0) return;
    if (!meant) return; // the tail of a swipe: it is spent here
    if (dir !== pushDir) push = 0;
    pushDir = dir;
    push += abs;
    window.clearTimeout(pushTimer);
    pushTimer = window.setTimeout(clearPush, 300);
    if (push >= PUSH) moveOn(z, i, dir);
    else o.push(push / PUSH, dir);
  };

  const onKey = (e: KeyboardEvent) => {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || o.paused()) return;
    const t = e.target as HTMLElement | null;
    if (t?.closest("input, textarea, select, [contenteditable]")) return;
    const whole = e.key === "PageDown" || e.key === "PageUp" || (e.key === " " && !t?.closest("a, button, summary"));
    const line = e.key === "ArrowDown" || e.key === "ArrowUp";
    if (!whole && !line) return;
    const dir = e.key === "PageUp" || e.key === "ArrowUp" || (e.key === " " && e.shiftKey) ? -1 : 1;
    if (ownScroll(t, dir)) return;
    const z = zones(), y = window.scrollY, last = z[z.length - 1];
    if (y > last.end + 1) {
      if (dir < 0 && whole) { e.preventDefault(); glideTo(last.end); }
      return;
    }
    e.preventDefault();
    source = "key";
    lastKey = performance.now();
    if (gliding) return;
    const i = zoneAt(z, y);
    if (i < 0) { const k = gapAt(z, y); if (k >= 0) glideTo(dir > 0 ? z[k + 1].start : z[k].end); return; }
    const s = z[i], room = dir > 0 ? s.end - y : y - s.start;
    if (line && room > 1) { window.scrollBy({ top: dir * Math.min(room, 90), behavior: o.reducedMotion ? "instant" : "smooth" }); return; }
    if (!moveOn(z, i, dir) && dir > 0) window.scrollBy({ top: window.innerHeight * 0.6, behavior: "smooth" });
  };

  const onTouchStart = () => {
    if (o.paused()) return;
    touching = true;
    source = "touch";
    cancelAnimationFrame(frame);
    gliding = false;
    window.clearTimeout(idleTimer);
    originY = window.scrollY;
    const z = zones();
    touchOrigin = originY > z[z.length - 1].end + 1 ? -1 : nearest(z, originY);
  };
  const onTouchEnd = () => {
    if (!touching) return;
    touching = false;
    window.clearTimeout(idleTimer);
    idleTimer = window.setTimeout(settle, 140);
  };

  const settle = () => {
    if (gliding || touching || o.paused()) return;
    const z = zones(), y = window.scrollY, last = z[z.length - 1];
    if (y > last.end + 1 || zoneAt(z, y) >= 0) { touchOrigin = -1; originY = y; return; }
    const k = gapAt(z, y);
    if (k < 0) return;
    const p = (y - z[k].end) / (z[k + 1].start - z[k].end);
    const dir = y >= originY ? 1 : -1;
    let to = dir > 0 ? (p > SHARE ? k + 1 : k) : (p < 1 - SHARE ? k : k + 1);
    if (source === "touch" && touchOrigin >= 0) to = Math.max(touchOrigin - 1, Math.min(touchOrigin + 1, to)); // one swipe, one section
    touchOrigin = -1;
    glideTo(to > k ? z[to].start : z[to].end);
  };

  const onScroll = () => {
    if (gliding || o.paused()) return;
    const now = performance.now();
    if (source === "wheel" && now - lastWheel < 450) {
      // a mouse's smooth scrolling can carry a notch over the edge: put it back
      const z = zones(), y = window.scrollY, k = gapAt(z, y);
      if (k >= 0) scrollToY(wheelDir > 0 ? z[k].end : z[k + 1].start);
      return;
    }
    if (source === "key" && now - lastKey < 700) return;
    if (source === "touch" && !touching && touchOrigin >= 0) {
      const z = zones(), y = window.scrollY;
      const dir = Math.sign(y - originY), next = touchOrigin + dir, from = z[touchOrigin];
      let catchAt = -1;
      // the far edge of the section the swipe began in (the end of the assembly), then the next section
      if (dir > 0 && originY < from.end - 1 && y > from.end) catchAt = from.end;
      else if (dir < 0 && originY > from.start + 1 && y < from.start) catchAt = from.start;
      else if (dir && next >= 0 && next < z.length && (dir > 0 ? y >= z[next].start : y <= z[next].end)) catchAt = dir > 0 ? z[next].start : z[next].end;
      if (catchAt >= 0) {
        // the swipe's momentum stops here, and the page eases back onto the section
        halt();
        touchOrigin = -1;
        glideTo(catchAt);
        return;
      }
    }
    if (touching) return;
    window.clearTimeout(idleTimer);
    idleTimer = window.setTimeout(settle, 160);
  };
  const onPointerDown = (e: PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    source = "other"; // the scrollbar, a jump link
    originY = window.scrollY;
  };

  window.addEventListener("wheel", onWheel, { passive: false });
  window.addEventListener("keydown", onKey);
  window.addEventListener("touchstart", onTouchStart, { passive: true });
  window.addEventListener("touchend", onTouchEnd, { passive: true });
  window.addEventListener("touchcancel", onTouchEnd, { passive: true });
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("pointerdown", onPointerDown, { passive: true });

  return {
    stop,
    dispose: () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(pushTimer);
      window.clearTimeout(idleTimer);
      window.clearTimeout(haltTimer);
      document.documentElement.style.overflowY = "";
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchend", onTouchEnd);
      window.removeEventListener("touchcancel", onTouchEnd);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("pointerdown", onPointerDown);
    },
  };
}
