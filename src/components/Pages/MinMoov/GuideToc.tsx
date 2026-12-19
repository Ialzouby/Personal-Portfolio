"use client";

import { useEffect, useRef, useState, type MouseEvent } from "react";

/* A guide's contents, kept in reach. The row starts under the page's introduction and then stays
   at the top of the screen for the rest of the page: it marks the section being read, and on a
   narrow screen it scrolls sideways with that mark kept in sight. The site's header slides away on
   the way down and back on the way up; the row sits under it when it is there (minmoov.css). */
export default function GuideToc({ items }: { items: [id: string, label: string][] }) {
  const [active, setActive] = useState<string | null>(null);
  const [stuck, setStuck] = useState(false);
  const nav = useRef<HTMLElement>(null);
  const ids = items.map(([id]) => id).join(" ");

  // the heading a section is found by: the row counts a section as the one being read once this has come up under it
  const headingOf = (id: string) => { const s = document.getElementById(id); return s ? s.querySelector("h2") ?? s : null; };

  useEffect(() => {
    let queued = false;
    const sync = () => {
      queued = false;
      const bar = nav.current;
      if (!bar) return;
      const box = bar.getBoundingClientRect();
      setStuck(box.top <= parseFloat(getComputedStyle(bar).top) + 1);
      let now: string | null = null;
      for (const id of ids.split(" ")) { const h = headingOf(id); if (h && h.getBoundingClientRect().top <= box.bottom + 48) now = id; }
      setActive(now);
    };
    const onScroll = () => { if (!queued) { queued = true; requestAnimationFrame(sync); } };
    sync();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => { window.removeEventListener("scroll", onScroll); window.removeEventListener("resize", onScroll); };
  }, [ids]);

  // in a row that scrolls sideways, the marked link is brought to the middle
  useEffect(() => {
    const bar = nav.current, link = bar?.querySelector<HTMLElement>("[aria-current]");
    if (bar && link && bar.scrollWidth > bar.clientWidth) bar.scrollTo({ left: link.offsetLeft - (bar.clientWidth - link.offsetWidth) / 2, behavior: "smooth" });
  }, [active]);

  /* A section's heading lands just under the row. Going down the page the header slides away and the
     row moves to the top; going up it comes back, so the landing place is the header's height lower. */
  const jump = (event: MouseEvent<HTMLAnchorElement>, id: string) => {
    const bar = nav.current, heading = headingOf(id);
    if (!bar || !heading) return;
    event.preventDefault();
    const y = heading.getBoundingClientRect().top + window.scrollY, down = y > window.scrollY + bar.getBoundingClientRect().bottom;
    const under = (down ? 0 : parseFloat(getComputedStyle(bar).getPropertyValue("--mm-under")) || 0) + bar.offsetHeight + 18;
    window.history.replaceState(window.history.state, "", `#${id}`);
    window.scrollTo({ top: Math.max(0, y - under), behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };

  return (
    <nav ref={nav} className={`mm-toc ${stuck ? "is-stuck" : ""}`} aria-label="On this page">
      {items.map(([id, label]) => (
        <a key={id} href={`#${id}`} aria-current={active === id ? "true" : undefined} onClick={(event) => jump(event, id)}>{label}</a>
      ))}
    </nav>
  );
}
