"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { site, socials, work } from "@/lib/content";
import { closeOverlay, sceneStore } from "./three/sceneStore";
import { lockScroll } from "./SmoothScroll";
import ContactForm from "./sections/ContactForm";
import { ArrowIcon, Img } from "./ui";

const useOverlay = () =>
  useSyncExternalStore(
    sceneStore.subscribe,
    () => sceneStore.get().overlay,
    () => null,
  );

/** Work + Contact open as glass panels over the 3D scene (full pages still exist at /work and /contact). */
export default function Overlays() {
  const overlay = useOverlay();
  const pathname = usePathname();
  const prefill = sceneStore.get().prefill;

  // close on route change
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    if (overlay) closeOverlay();
  }

  const workRef = useRef<HTMLDivElement>(null);
  const contactRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    lockScroll(!!overlay);
    if (!overlay) return;
    const panel = (overlay === "work" ? workRef : contactRef).current;
    const opener = document.activeElement as HTMLElement | null;
    // move focus into the panel once it has rendered
    const t = window.setTimeout(() => panel?.querySelector<HTMLElement>(".ov-close")?.focus({ preventScroll: true }), 60);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") return closeOverlay();
      if (e.key !== "Tab" || !panel) return;
      // keep Tab inside the open panel
      const items = [...panel.querySelectorAll<HTMLElement>("a[href], button:not([disabled]), input, select, textarea")].filter((el) => el.offsetParent !== null);
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("keydown", onKey);
      opener?.focus?.({ preventScroll: true });
    };
  }, [overlay]);

  return (
    <>
      <div ref={workRef} className={`ov ${overlay === "work" ? "is-open" : ""}`} role="dialog" aria-modal="true" aria-label="Work" aria-hidden={overlay !== "work"} inert={overlay !== "work"}>
        {overlay === "work" && <WorkPanel />}
      </div>
      <div
        ref={contactRef}
        className={`ov ov--contact ${overlay === "contact" ? "is-open" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-label="Contact"
        aria-hidden={overlay !== "contact"}
        inert={overlay !== "contact"}
      >
        {overlay === "contact" && <ContactPanel prefill={prefill} />}
      </div>
    </>
  );
}

function CloseButton() {
  return (
    <button className="ov-close tech" onClick={closeOverlay} aria-label="Close">
      Close <span aria-hidden>✕</span>
    </button>
  );
}

function WorkPanel() {
  const [hover, setHover] = useState<number | null>(null);
  const preview = useRef<HTMLDivElement>(null);
  const follow = (e: React.PointerEvent) => {
    const p = preview.current;
    if (p) p.style.transform = `translate(${e.clientX + 24}px, ${e.clientY - 110}px)`;
  };
  return (
    <div className="ov-inner" onPointerMove={follow}>
      <div className="ov-head">
        <p className="tech">Selected work — {String(work.length).padStart(2, "0")} projects</p>
        <CloseButton />
      </div>
      <ul className="ov-list">
        {work.map((w, i) => (
          <li key={w.slug} style={{ animationDelay: `${0.05 * i + 0.15}s` }}>
            <Link href={`/work/${w.slug}`} className="ov-row" data-cursor="Open" onPointerEnter={(e) => {
                follow(e);
                setHover(i);
              }} onPointerLeave={() => setHover(null)} onFocus={() => setHover(null)}>
              <span className="tech ov-idx">{String(i + 1).padStart(2, "0")}</span>
              <span className="tech ov-client glitch-hover" data-text={w.client}>
                {w.client}
              </span>
              <span className="tech ov-meta">{w.tag}</span>
              <span className="tech ov-meta">{w.region}</span>
              <span className="ov-arrow">
                <ArrowIcon size={14} />
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <div className="ov-foot">
        <Link href="/work" className="glass-btn tech">
          All work with filters <ArrowIcon size={12} />
        </Link>
      </div>
      <div ref={preview} className={`ov-preview ${hover !== null ? "is-on" : ""}`} aria-hidden>
        {work.map((w, i) => (
          <div key={w.slug} className="ov-preview-img" style={{ opacity: hover === i ? 1 : 0 }}>
            <Img src={w.image} sizes="320px" />
          </div>
        ))}
      </div>
    </div>
  );
}

function ContactPanel({ prefill }: { prefill: string }) {
  return (
    <div className="ov-inner ov-contact">
      <div className="ov-head">
        <p className="tech">Contact</p>
        <CloseButton />
      </div>
      <div className="ov-contact-grid">
        <div className="ov-contact-copy">
          <h2 className="tech ov-title">Let&apos;s talk</h2>
          <p className="ov-lead">New project, collaboration or just a good idea — tell us where you are and we&apos;ll reply within one working day.</p>
          <a href={`mailto:${site.email}`} className="tech ov-mail">
            {site.email}
          </a>
          <p className="tech ov-addr">{site.address}</p>
          <div className="ov-socials tech">
            {socials.map((s) => (
              <a key={s.label} href={s.href} target="_blank" rel="noreferrer">
                {s.label}
              </a>
            ))}
          </div>
        </div>
        <ContactForm message={prefill} />
      </div>
    </div>
  );
}
