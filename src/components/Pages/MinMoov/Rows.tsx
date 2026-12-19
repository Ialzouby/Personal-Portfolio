"use client";

import { useRef, useState, type ReactNode } from "react";

/* A long table on a phone, where each row is drawn as a card: the first few rows, then one button
   for the rest. A wide screen shows every row and no button (minmoov.css). */
export default function Rows({ count, of, children }: { count: number; of: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const toggle = () => {
    setOpen(!open);
    // folded again, the table is far shorter: keep it in view instead of leaving the reader below it
    if (open) requestAnimationFrame(() => box.current?.scrollIntoView({ block: "nearest" }));
  };
  return (
    <div ref={box} className={`mm-rows ${open ? "is-open" : ""}`}>
      {children}
      <button type="button" className="mm-rows-more" aria-expanded={open} onClick={toggle}>{open ? "Show fewer" : `Show all ${count} ${of}`}</button>
    </div>
  );
}
