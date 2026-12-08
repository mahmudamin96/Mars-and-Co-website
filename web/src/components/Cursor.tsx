"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useSyncExternalStore } from "react";
import { sceneStore } from "./three/sceneStore";

const useCursorLabel = () =>
  useSyncExternalStore(
    sceneStore.subscribe,
    () => sceneStore.get().cursor,
    () => "",
  );

/**
 * Trailing ring that follows the pointer, swells over links/buttons and shows a label
 * over 3D project cards (set by the scene) or any element with data-cursor="Label".
 * Fine pointers only; the native cursor stays visible so nothing is lost.
 */
export default function Cursor() {
  const ring = useRef<HTMLDivElement>(null);
  const sceneLabel = useCursorLabel();
  const domLabel = useRef<HTMLSpanElement>(null);
  const pathname = usePathname();

  // a route change can unmount a hovered card before pointerout fires
  useEffect(() => {
    sceneStore.set({ cursor: "" });
  }, [pathname]);

  useEffect(() => {
    document.body.style.cursor = sceneLabel ? "pointer" : "";
  }, [sceneLabel]);

  useEffect(() => {
    const fine = window.matchMedia("(pointer: fine)").matches;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const el = ring.current;
    if (!fine || reduced || !el) return;

    let x = -100,
      y = -100,
      rx = x,
      ry = y,
      raf = 0;
    const onMove = (e: PointerEvent) => {
      x = e.clientX;
      y = e.clientY;
      el.classList.add("is-live");
      const t = (e.target as HTMLElement | null)?.closest?.<HTMLElement>("[data-cursor], a, button, [role=button], input, textarea, select, label");
      const label = t?.dataset.cursor ?? "";
      el.classList.toggle("is-hover", !!t);
      if (domLabel.current) domLabel.current.textContent = label;
      el.classList.toggle("has-dom-label", !!label);
    };
    const onLeave = () => el.classList.remove("is-live");
    const onDown = () => el.classList.add("is-down");
    const onUp = () => el.classList.remove("is-down");
    const tick = () => {
      rx += (x - rx) * 0.2;
      ry += (y - ry) * 0.2;
      el.style.transform = `translate3d(${rx}px, ${ry}px, 0)`;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    window.addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("pointerup", onUp);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointerup", onUp);
    };
  }, []);

  return (
    <div ref={ring} className={`cursor ${sceneLabel ? "has-label" : ""}`} aria-hidden>
      <span className="cursor-ring" />
      <span className="cursor-label tech">
        {sceneLabel}
        <span ref={domLabel} />
      </span>
    </div>
  );
}
