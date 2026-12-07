"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { services, site, socials, work } from "@/lib/content";
import { openOverlay, sceneStore } from "../three/sceneStore";
import { Reveal, SplitLines } from "../motion";
import { ArrowIcon } from "../ui";

/** Full-screen intro: the 3D logo owns the screen; only quiet HUD text around it. */
export function HomeIntro() {
  return (
    <section className="intro" data-scene="hero">
      <p className="intro-scroll tech">
        <span>Scroll down</span>
        <i aria-hidden />
      </p>
      <h1 className="sr-only">Mars &amp; Co — crafting ideas for forward thinking brands</h1>
    </section>
  );
}

/** Big statement beside the turning logo ring. */
export function Statement() {
  return (
    <section className="statement" data-scene="statement">
      <div className="statement-inner">
        <SplitLines as="h2" className="statement-title tech">
          Crafting ideas for forward thinking brands
        </SplitLines>
        <Reveal className="statement-copy tech" stagger={0.12}>
          <p>Founded in 2025</p>
          <p>We blend strategy, design &amp; technology as an in-house team of passionate makers</p>
          <p>Our studio builds brands, websites &amp; campaigns that stand out — and stand for something</p>
        </Reveal>
      </div>
    </section>
  );
}

const useActiveWork = () =>
  useSyncExternalStore(
    sceneStore.subscribe,
    () => sceneStore.get().activeWork,
    () => 0,
  );

/** Tall scroll section: project cards float around an iridescent spine in 3D behind this sticky HUD. */
export function WorkSpineSection() {
  const items = work.slice(0, 8);
  const i = useActiveWork() % items.length;
  const w = items[i];
  const side = i % 2 ? "left" : "right"; // readout sits opposite the active card
  const [ask, setAsk] = useState("");
  return (
    <section className="spine" data-scene="spine" style={{ height: `${items.length * 70 + 60}vh` }}>
      <div className="spine-sticky">
        <div className={`spine-readout spine-readout--${side}`} aria-live="polite">
          <p className="tech spine-tag">
            {String(i + 1).padStart(2, "0")} — {w.tag}
          </p>
          <h3 className="glitch tech" data-text={w.client} key={w.slug}>
            {w.client}
          </h3>
          <p className="spine-sub">{w.subtitle}</p>
          <Link href={`/work/${w.slug}`} className="spine-link tech">
            View project <ArrowIcon size={12} />
          </Link>
        </div>

        <nav className="spine-menu" aria-label="Services">
          <p className="tech">What are you looking for?</p>
          <ul>
            {services.map((s) => (
              <li key={s.slug}>
                <Link href={`/services#${s.slug}`} className="tech">
                  -&gt; {s.title}
                </Link>
              </li>
            ))}
          </ul>
          <form
            className="spine-ask"
            onSubmit={(e) => {
              e.preventDefault();
              openOverlay("contact", ask);
            }}
          >
            <label htmlFor="ask" className="sr-only">
              Ask us anything
            </label>
            <input id="ask" className="tech" placeholder="Ask me anything…" value={ask} onChange={(e) => setAsk(e.target.value)} />
          </form>
        </nav>

        <div className="spine-progress" aria-hidden>
          {items.map((it, k) => (
            <span key={it.slug} className={k === i ? "is-on" : ""} />
          ))}
        </div>
      </div>
    </section>
  );
}

/** Closing screen instead of a footer, like the inspiration's minimal end. */
export function HomeOutro() {
  return (
    <section className="outro">
      <div className="outro-inner">
        <Reveal as="p" className="tech outro-eyebrow">
          Got an idea?
        </Reveal>
        <SplitLines as="h2" className="tech outro-title">
          Let&apos;s make it unforgettable
        </SplitLines>
        <Reveal className="outro-actions" stagger={0.1}>
          <button className="glass-btn tech" onClick={() => openOverlay("contact")}>
            Start a project <ArrowIcon size={12} />
          </button>
          <button className="glass-btn glass-btn--ghost tech" onClick={() => openOverlay("work")}>
            See all work
          </button>
        </Reveal>
      </div>
      <div className="outro-bar tech">
        <span>© 2026 Mars &amp; Co</span>
        <a href={`mailto:${site.email}`}>{site.email}</a>
        <span className="outro-socials">
          {socials.slice(0, 4).map((s) => (
            <a key={s.label} href={s.href} target="_blank" rel="noreferrer">
              {s.label}
            </a>
          ))}
        </span>
      </div>
    </section>
  );
}
