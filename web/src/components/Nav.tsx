"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { nav, site } from "@/lib/content";
import { openOverlay } from "./three/sceneStore";
import Scramble from "./Scramble";

/** Generated ambient pad (no audio files): two detuned sines through a soft low-pass. Off by default. */
function useAmbient() {
  const ctx = useRef<AudioContext | null>(null);
  const gain = useRef<GainNode | null>(null);
  const [on, setOn] = useState(false);
  const toggle = () => {
    if (!ctx.current) {
      const ac = new AudioContext();
      const g = ac.createGain();
      g.gain.value = 0;
      const lp = ac.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 520;
      [110, 164.8, 220.6].forEach((f, i) => {
        const o = ac.createOscillator();
        o.type = i === 1 ? "triangle" : "sine";
        o.frequency.value = f;
        o.detune.value = i * 6 - 6;
        o.connect(lp);
        o.start();
      });
      lp.connect(g).connect(ac.destination);
      ctx.current = ac;
      gain.current = g;
    }
    const ac = ctx.current!;
    const g = gain.current!;
    const next = !on;
    if (next) void ac.resume();
    g.gain.cancelScheduledValues(ac.currentTime);
    g.gain.linearRampToValueAtTime(next ? 0.035 : 0, ac.currentTime + 1.2);
    setOn(next);
  };
  return { on, toggle };
}

export default function Nav() {
  const pathname = usePathname();
  const [hidden, setHidden] = useState(false);
  const [open, setOpen] = useState(false);
  const sound = useAmbient();

  useEffect(() => {
    let last = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      setHidden(y > 300 && y > last);
      last = y;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // close the mobile menu when the route changes
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setOpen(false);
  }

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
  }, [open]);

  return (
    <>
      <header className={`nav ${hidden && !open ? "nav--hidden" : ""}`}>
        <div className="nav-left">
          <Link href="/" className="nav-logo" aria-label="Mars & Co home">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={site.logo} alt="mars&co" width={215} height={40} />
          </Link>
          <nav className="nav-small" aria-label="Pages">
            {nav
              .filter((n) => n.href !== "/work")
              .map((n) => (
                <Link key={n.href} href={n.href} className={`tech ${pathname.startsWith(n.href) ? "is-active" : ""}`}>
                  <Scramble text={n.label} />
                </Link>
              ))}
          </nav>
          <button className={`nav-sound ${sound.on ? "is-on" : ""}`} onClick={sound.toggle} aria-pressed={sound.on} aria-label="Toggle ambient sound">
            <i />
            <i />
            <i />
            <i />
            <span className="tech">{sound.on ? "Sound on" : "Sound off"}</span>
          </button>
        </div>

        {/* Active Theory-style glowing pill: WORK ——— CONTACT open overlays over the scene */}
        <div className="nav-pill">
          <Link
            href="/work"
            className={`nav-link tech ${pathname.startsWith("/work") ? "is-active" : ""}`}
            onClick={(e) => {
              e.preventDefault();
              openOverlay("work");
            }}
          >
            <Scramble text="Work" />
          </Link>
          <span className="nav-rule" aria-hidden />
          <Link
            href="/contact"
            className={`nav-link tech ${pathname.startsWith("/contact") ? "is-active" : ""}`}
            onClick={(e) => {
              e.preventDefault();
              openOverlay("contact");
            }}
          >
            <Scramble text="Contact" />
          </Link>
        </div>

        <button className={`nav-burger ${open ? "is-open" : ""}`} onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label="Menu">
          <span />
          <span />
        </button>
      </header>

      <div className={`menu ${open ? "is-open" : ""}`} aria-hidden={!open}>
        <ul>
          {[{ label: "Home", href: "/" }, ...nav, { label: "Contact", href: "/contact" }].map((n, i) => (
            <li key={n.href} style={{ transitionDelay: open ? `${0.1 + i * 0.06}s` : "0s" }}>
              <Link href={n.href} tabIndex={open ? 0 : -1}>
                {n.label}
              </Link>
            </li>
          ))}
        </ul>
        <a href={`mailto:${site.email}`} className="menu-mail" tabIndex={open ? 0 : -1}>
          {site.email}
        </a>
      </div>
    </>
  );
}
