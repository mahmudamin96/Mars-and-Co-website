"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

const labels: Record<string, string> = {
  "/": "Home",
  "/services": "Services",
  "/work": "Work",
  "/about": "About",
  "/contact": "Contact",
};

/**
 * First visit: a counting loader (00 → 100) while the 3D scene warms up.
 * Every route change: a red panel wipes away to reveal the new page.
 */
export default function RouteTransition() {
  const pathname = usePathname();
  const [count, setCount] = useState(0);
  const [phase, setPhase] = useState<"loading" | "out" | "done">("loading");
  const first = useRef(true);
  const [wipeKey, setWipeKey] = useState(0);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const t = window.setTimeout(() => setPhase("done"), 0);
      return () => window.clearTimeout(t);
    }
    let n = 0;
    const id = window.setInterval(() => {
      n = Math.min(100, n + Math.ceil(Math.random() * 9));
      setCount(n);
      if (n >= 100) {
        window.clearInterval(id);
        window.setTimeout(() => setPhase("out"), 250);
        window.setTimeout(() => setPhase("done"), 1300);
      }
    }, 45);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    setWipeKey((k) => k + 1);
  }, [pathname]);

  const label = labels[pathname] ?? (pathname.startsWith("/work/") ? "Case study" : "");

  return (
    <>
      {phase !== "done" && (
        <div className={`loader ${phase === "out" ? "is-out" : ""}`} aria-hidden>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/figma/landing/imgGroup2.svg" alt="" className="loader-logo" />
          <div className="loader-bar">
            <i style={{ transform: `scaleX(${count / 100})` }} />
          </div>
          <p className="mono loader-count">{String(count).padStart(3, "0")}</p>
        </div>
      )}
      {wipeKey > 0 && (
        <div key={wipeKey} className="wipe" aria-hidden>
          <p className="mono">{label}</p>
        </div>
      )}
      <div className="grain" aria-hidden />
    </>
  );
}
