"use client";
import { usePathname } from "next/navigation";

const Loading = () => {
  const path = usePathname();
  // The garage is a dark page. While it loads it gets a dark screen, not the white one the other
  // pages' loader stands on, so nothing bright flashes between its first paint and the scene.
  // The cover sits inside a plain element: Next scrolls a new page to its first element, and
  // skips that when the element itself is fixed.
  if (path === "/")
    return (
      <div role="status" aria-label="Loading">
        <div style={{ position: "fixed", inset: 0, background: "#000" }} />
      </div>
    );
  return (
    <div className="d-flex align-items-center justify-content-center vh-100">
      {/* <h2 className="p1-color">Loding...</h2> */}
      <div className="pl">
        <div className="pl__dot"></div>
        <div className="pl__dot"></div>
        <div className="pl__dot"></div>
        <div className="pl__dot"></div>
        <div className="pl__dot"></div>
        <div className="pl__dot"></div>
        <div className="pl__dot"></div>
        <div className="pl__dot"></div>
        <div className="pl__dot"></div>
        <div className="pl__dot"></div>
        <div className="pl__dot"></div>
        <div className="pl__dot"></div>
        <div className="pl__text">Loading…</div>
      </div>
    </div>
  );
};

export default Loading;
