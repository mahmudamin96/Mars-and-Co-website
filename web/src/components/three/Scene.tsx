"use client";

/**
 * Persistent dark WebGL world behind every page (Active Theory-style structure, Mars & Co identity).
 *  - Glossy red extruded mars&co logo in a chrome ring with a figure-eight cable (intro + statement)
 *  - Iridescent "spine" sculpture with project cards floating around it ([data-scene="spine"])
 *  - Glowing particles, colour glows, bloom, chromatic aberration and vignette
 * Pages steer the camera only through data-scene attributes; nothing else needs to know about WebGL.
 */
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Canvas, useFrame, useLoader, useThree, type ThreeEvent } from "@react-three/fiber";
import { Environment, Image, Lightformer, PerformanceMonitor } from "@react-three/drei";
import { Bloom, ChromaticAberration, EffectComposer, Vignette } from "@react-three/postprocessing";
import { BlendFunction } from "postprocessing";
import * as THREE from "three";
import { SVGLoader } from "three/examples/jsm/loaders/SVGLoader.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { sceneStore } from "./sceneStore";
import { work } from "@/lib/content";

const RED = new THREE.Color("#cb423c");
const BG = "#07080a";
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const damp = THREE.MathUtils.damp;
const SPACING = 3.4; // vertical distance between project cards

/** 0 → 1 while a tall section scrolls past (top hits top → bottom hits bottom). */
function sectionProgress(sel: string) {
  const el = document.querySelector<HTMLElement>(sel);
  if (!el) return { p: 0, visible: false, enter: 0 };
  const r = el.getBoundingClientRect();
  const vh = window.innerHeight;
  return {
    p: clamp01(-r.top / Math.max(1, r.height - vh)),
    visible: r.top < vh && r.bottom > 0,
    enter: clamp01(1 - r.top / vh),
  };
}

/** Soft round sprite for glowing particles. */
function useDotTexture() {
  return useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const g = c.getContext("2d")!;
    const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grd.addColorStop(0, "rgba(255,255,255,1)");
    grd.addColorStop(0.35, "rgba(255,255,255,0.55)");
    grd.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grd;
    g.fillRect(0, 0, 64, 64);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, []);
}

/* ---------------- Logo ---------------- */
function Logo3D() {
  const data = useLoader(SVGLoader, "/figma/landing/imgGroup2.svg");
  const geometry = useMemo(() => {
    const geos: THREE.BufferGeometry[] = [];
    for (const path of data.paths) {
      const fill = path.userData?.style?.fill;
      if (!fill || fill === "none") continue;
      for (const shape of SVGLoader.createShapes(path)) {
        geos.push(
          new THREE.ExtrudeGeometry(shape, { depth: 9, bevelEnabled: true, bevelThickness: 1.6, bevelSize: 0.9, bevelSegments: 6, curveSegments: 18 }),
        );
      }
    }
    const merged = mergeGeometries(geos.map((g) => (g.index ? g.toNonIndexed() : g)), false)!;
    merged.computeBoundingBox();
    const c = new THREE.Vector3();
    merged.boundingBox!.getCenter(c);
    merged.translate(-c.x, -c.y, -c.z);
    return merged;
  }, [data]);

  return (
    <mesh geometry={geometry} scale={[0.0105, -0.0105, 0.0105]}>
      <meshPhysicalMaterial
        color={RED}
        emissive={RED}
        emissiveIntensity={0.12}
        roughness={0.2}
        metalness={0.25}
        clearcoat={1}
        clearcoatRoughness={0.06}
        iridescence={0.8}
        iridescenceIOR={1.5}
        iridescenceThicknessRange={[200, 700]}
        envMapIntensity={1.6}
      />
    </mesh>
  );
}

/** Figure-eight cable under the ring. */
function Cable() {
  const geo = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 220; i++) {
      const t = (i / 220) * Math.PI * 2;
      const s = Math.sin(t);
      const c = Math.cos(t);
      const d = 1 + s * s;
      pts.push(new THREE.Vector3((1.2 * c) / d, -1.55 - (2.4 * s * c) / d - 1.2 * Math.abs(s), 0.3 * Math.sin(2 * t)));
    }
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 420, 0.026, 12, true);
  }, []);
  return (
    <mesh geometry={geo}>
      <meshPhysicalMaterial color="#c9c3bd" metalness={1} roughness={0.08} iridescence={1} iridescenceIOR={1.8} envMapIntensity={2} />
    </mesh>
  );
}

/* ---------------- Particles (two layers: fine dust + bokeh) ---------------- */
function makeField(count: number, seed0: number, spread: [number, number, number]) {
  let seed = seed0;
  const rnd = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const palette = ["#cb423c", "#ff7a59", "#ffc8a8", "#7fd6d0", "#b9a7ff", "#ffffff"].map((c) => new THREE.Color(c));
  const weights = [0.32, 0.22, 0.14, 0.12, 0.08, 0.12];
  for (let i = 0; i < count; i++) {
    positions[i * 3] = (rnd() - 0.5) * spread[0];
    positions[i * 3 + 1] = (rnd() - 0.5) * spread[1];
    positions[i * 3 + 2] = -rnd() * spread[2] + 2;
    let r = rnd();
    let k = 0;
    while (k < weights.length - 1 && r > weights[k]) r -= weights[k++];
    colors.set([palette[k].r, palette[k].g, palette[k].b], i * 3);
  }
  return { positions, colors };
}

function Particles({ count, size, seed, spread, speed }: { count: number; size: number; seed: number; spread: [number, number, number]; speed: number }) {
  const ref = useRef<THREE.Points>(null);
  const tex = useDotTexture();
  const { positions, colors } = useMemo(() => makeField(count, seed, spread), [count, seed, spread]);
  useFrame((state, dt) => {
    const p = ref.current;
    if (!p) return;
    p.rotation.y += dt * speed;
    const scroll = window.scrollY / Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    p.position.y = damp(p.position.y, scroll * spread[1] * 0.6, 2, dt);
  });
  return (
    <points ref={ref}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
        <bufferAttribute attach="attributes-color" args={[colors, 3]} />
      </bufferGeometry>
      <pointsMaterial map={tex} size={size} sizeAttenuation vertexColors transparent depthWrite={false} blending={THREE.AdditiveBlending} />
    </points>
  );
}

/** Big soft colour glows far behind everything (the inspiration's teal/purple haze, in Mars tones). */
function Glows() {
  const tex = useDotTexture();
  const glows: [number, number, number, number, string, number][] = [
    [-7, 4, -12, 18, "#cb423c", 0.55],
    [8, -3, -14, 20, "#1f6f73", 0.45],
    [2, -9, -10, 16, "#5b3fa8", 0.35],
    [-6, -12, -12, 18, "#cb423c", 0.35],
  ];
  return (
    <group>
      {glows.map(([x, y, z, s, c, o], i) => (
        <sprite key={i} position={[x, y, z]} scale={[s, s, 1]}>
          <spriteMaterial map={tex} color={c} transparent opacity={o} depthWrite={false} blending={THREE.AdditiveBlending} />
        </sprite>
      ))}
    </group>
  );
}

/* ---------------- Spine + project cards ---------------- */
function Spine({ length }: { length: number }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const count = Math.round(length * 4.2);
  const geo = useMemo(() => {
    const g = new THREE.IcosahedronGeometry(0.42, 3);
    // lumpy, organic vertebra
    const p = g.attributes.position;
    const v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const n = 1 + 0.22 * Math.sin(v.x * 9) * Math.cos(v.y * 7) + 0.18 * Math.sin(v.z * 11);
      v.multiplyScalar(n);
      p.setXYZ(i, v.x * 1.5, v.y * 0.55, v.z * 1.1);
    }
    g.computeVertexNormals();
    return g;
  }, []);
  useEffect(() => {
    const m = ref.current;
    if (!m) return;
    const o = new THREE.Object3D();
    for (let i = 0; i < count; i++) {
      const y = 2 - i * (length / count);
      const twist = i * 0.55;
      o.position.set(Math.sin(i * 0.3) * 0.12, y, Math.cos(i * 0.27) * 0.12);
      o.rotation.set(Math.sin(i) * 0.25, twist, Math.cos(i * 1.3) * 0.3);
      const s = 0.75 + 0.35 * Math.abs(Math.sin(i * 0.7));
      o.scale.set(s, s, s);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  }, [count, length]);
  // scroll drives the twist: two full turns from the first project to the last, plus a slow idle drift
  useFrame((state, dt) => {
    const m = ref.current;
    if (!m) return;
    const { p } = sectionProgress('[data-scene="spine"]');
    m.rotation.y = damp(m.rotation.y, p * Math.PI * 4 + state.clock.elapsedTime * 0.04, 4, dt);
  });
  return (
    <instancedMesh ref={ref} args={[geo, undefined, count]}>
      <meshPhysicalMaterial
        color="#1b1a22"
        metalness={0.9}
        roughness={0.22}
        iridescence={1}
        iridescenceIOR={2}
        iridescenceThicknessRange={[150, 900]}
        clearcoat={1}
        envMapIntensity={2.2}
      />
    </instancedMesh>
  );
}

const CARD_TINTS = ["#cb423c", "#d7c2a3", "#4fa3a5", "#8f7bd6", "#e08a4c", "#9bb6c9", "#c75a7a", "#7fbf8f"];

/** A pointer event that landed on real DOM UI (link, button, field) belongs to the DOM, not the 3D card behind it. */
const hitsDomUi = (e: ThreeEvent<PointerEvent | MouseEvent>) =>
  !!(e.nativeEvent.target as HTMLElement | null)?.closest?.("a, button, input, textarea, select, label, [role=dialog]");

function WorkSpine({ go }: { go: (href: string) => void }) {
  const world = useRef<THREE.Group>(null);
  const cards = useRef<THREE.Group[]>([]);
  const items = work.slice(0, 8);
  const n = items.length;
  const last = useRef(-1);
  const { size } = useThree();
  const mobile = size.width < 768;
  const hovered = useRef<string | null>(null);

  // clicks land on the page layer above the canvas, so open the hovered card from a DOM listener
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const slug = hovered.current;
      const t = e.target as HTMLElement | null;
      if (!slug || sceneStore.get().overlay || t?.closest("a, button, input, textarea, select, label, [role=dialog]")) return;
      hovered.current = null;
      sceneStore.set({ cursor: "" });
      go(`/work/${slug}`);
    };
    window.addEventListener("click", onClick);
    return () => window.removeEventListener("click", onClick);
  }, [go]);

  useFrame((state, dt) => {
    const w = world.current;
    if (!w) return;
    const { p, visible, enter } = sectionProgress('[data-scene="spine"]');
    const show = visible ? Math.min(1, enter * 1.3) : 0;
    w.visible = show > 0.01;
    // camera "descends" the spine: move the world up instead
    const targetY = p * (n - 1) * SPACING + (1 - show) * -8;
    w.position.y = damp(w.position.y, targetY, 3.2, dt);
    w.scale.setScalar(mobile ? 0.62 : 1);
    const idx = Math.min(n - 1, Math.max(0, Math.round(p * (n - 1))));
    if (idx !== last.current) {
      last.current = idx;
      sceneStore.set({ activeWork: idx });
    }
    const t = state.clock.elapsedTime;
    cards.current.forEach((g, i) => {
      if (!g) return;
      const active = i === idx;
      const side = i % 2 ? 1 : -1;
      g.position.x = damp(g.position.x, side * (active ? (mobile ? 0.9 : 1.6) : mobile ? 1.9 : 3.1), 3, dt);
      g.position.z = damp(g.position.z, active ? 1.4 : -0.6, 3, dt);
      g.rotation.y = damp(g.rotation.y, -side * (active ? 0.18 : 0.5) + Math.sin(t * 0.6 + i) * 0.04, 3, dt);
      g.rotation.z = Math.sin(t * 0.5 + i) * 0.02;
      const img = g.children[1] as THREE.Mesh & { material: { grayscale: number; opacity: number } };
      if (img?.material) {
        img.material.grayscale = damp(img.material.grayscale, active ? 0 : 0.9, 4, dt);
        img.material.opacity = damp(img.material.opacity, show * (active ? 1 : 0.45), 4, dt);
      }
      const frame = g.children[0] as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
      if (frame?.material) frame.material.opacity = damp(frame.material.opacity, show * (active ? 0.55 : 0.18), 4, dt);
    });
  });

  return (
    <group ref={world} position={[0, -8, 0]}>
      <Spine length={(n - 1) * SPACING + 6} />
      {items.map((w, i) => (
        <group
          key={w.slug}
          ref={(el) => {
            if (el) cards.current[i] = el;
          }}
          position={[(i % 2 ? 1 : -1) * 3.1, -i * SPACING, -0.6]}
          onPointerOver={(e) => {
            if (hitsDomUi(e)) return;
            e.stopPropagation();
            hovered.current = w.slug;
            sceneStore.set({ cursor: "View" });
          }}
          onPointerOut={() => {
            if (hovered.current === w.slug) hovered.current = null;
            sceneStore.set({ cursor: "" });
          }}
        >
          <mesh position={[0, 0, -0.03]}>
            <planeGeometry args={[3.25, 2.25]} />
            <meshBasicMaterial color={CARD_TINTS[i % CARD_TINTS.length]} transparent opacity={0} toneMapped={false} />
          </mesh>
          {/* eslint-disable-next-line jsx-a11y/alt-text -- drei 3D image plane, not an <img> */}
          <Image url={w.image} transparent radius={0.14} grayscale={0.9} opacity={0} scale={[3.1, 2.1]} toneMapped={false} />
        </group>
      ))}
    </group>
  );
}

/* ---------------- Rig: logo per page / scroll / mouse ---------------- */
function Rig({ home, path }: { home: boolean; path: string }) {
  const logoGroup = useRef<THREE.Group>(null);
  const cable = useRef<THREE.Group>(null);
  const { size } = useThree();
  const mobile = size.width < 768;

  useFrame((state, dt) => {
    const g = logoGroup.current;
    if (!g) return;
    const t = state.clock.elapsedTime;
    const vh = window.innerHeight;
    const spine = sectionProgress('[data-scene="spine"]');
    const docP = window.scrollY / Math.max(1, document.documentElement.scrollHeight - vh);

    let x: number, y: number, s: number, rotBoost = 0;
    if (home) {
      const h = clamp01(window.scrollY / vh);
      // intro: centred → statement: beside the headline, ring turning edge-on like the inspiration
      x = THREE.MathUtils.lerp(0, mobile ? 0.6 : 1.1, h);
      y = THREE.MathUtils.lerp(0.35, mobile ? 1.5 : 0.1, h);
      s = THREE.MathUtils.lerp(mobile ? 0.4 : 1, mobile ? 0.45 : 1.25, h);
      rotBoost = h * 1.25;
      if (spine.visible && spine.enter > 0.25) {
        // fly up and away while the work spine takes over
        y = 6;
        s = 0.3;
      }
    } else if (path.startsWith("/contact")) {
      x = mobile ? 1.4 : 5.1;
      y = mobile ? 2.2 : -1.7;
      s = mobile ? 0.3 : 0.85;
    } else {
      x = mobile ? 1.1 : 3.1;
      y = (mobile ? 1.8 : 0.35) - docP * 0.6;
      s = mobile ? 0.36 : 0.62;
    }
    // lift the logo up and out of the way as the footer scrolls in, so it never sits behind footer text
    const foot = home ? 0 : sectionProgress(".footer").enter;
    y += foot * 4.5;
    s *= 1 - foot * 0.35;

    g.position.x = damp(g.position.x, x, 3, dt);
    g.position.y = damp(g.position.y, y + Math.sin(t * 0.8) * 0.06, 3, dt);
    g.scale.setScalar(damp(g.scale.x, s, 3, dt));
    const mx = state.pointer.x;
    const my = state.pointer.y;
    g.rotation.y = damp(g.rotation.y, Math.sin(t * 0.35) * 0.3 + mx * 0.45 + rotBoost + (home ? 0 : docP * Math.PI * 2), 2.5, dt);
    g.rotation.x = damp(g.rotation.x, -my * 0.25 + Math.sin(t * 0.25) * 0.05, 2.5, dt);

    if (cable.current) {
      const fade = home ? 1 - clamp01(window.scrollY / (vh * 0.7)) : 0;
      cable.current.visible = fade > 0.02;
      cable.current.scale.setScalar(damp(cable.current.scale.x, 0.6 + fade * 0.4, 4, dt));
      cable.current.rotation.y = Math.sin(t * 0.3) * 0.45;
    }

    state.camera.position.x = damp(state.camera.position.x, mx * 0.4, 2, dt);
    state.camera.position.y = damp(state.camera.position.y, my * 0.25, 2, dt);
    state.camera.lookAt(0, 0, 0);
  });

  return (
    <group ref={logoGroup}>
      <Suspense fallback={null}>
        <Logo3D />
        <Ready />
      </Suspense>
      <mesh>
        <torusGeometry args={[1.45, 0.075, 48, 180]} />
        <meshPhysicalMaterial color="#d9d3cd" metalness={1} roughness={0.06} clearcoat={1} iridescence={1} iridescenceIOR={1.9} envMapIntensity={2.2} />
      </mesh>
      <group ref={cable}>
        <Cable />
      </group>
    </group>
  );
}

function Ready() {
  useEffect(() => {
    sceneStore.set({ ready: true });
  }, []);
  return null;
}

const CA_OFFSET = new THREE.Vector2(0.0009, 0.0006);

export default function Scene() {
  const pathname = usePathname();
  const router = useRouter();
  const [dpr, setDpr] = useState(1.5);
  const go = useCallback((href: string) => router.push(href), [router]);
  const home = pathname === "/";
  const lowPower = typeof navigator !== "undefined" && (navigator.hardwareConcurrency ?? 8) <= 4;
  const small = typeof window !== "undefined" && window.innerWidth < 768;
  const reduced = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fx = !lowPower && !small;

  return (
    <div className="scene" aria-hidden>
      <Canvas
        dpr={lowPower ? Math.min(dpr, 1.25) : dpr}
        eventSource={document.body}
        eventPrefix="client"
        gl={{ antialias: !fx, powerPreference: "high-performance" }}
        camera={{ position: [0, 0, 7.5], fov: 38 }}
        frameloop={reduced ? "demand" : "always"}
      >
        {/* drop resolution on slow GPUs, raise it again when frames recover */}
        <PerformanceMonitor onIncline={() => setDpr(1.6)} onDecline={() => setDpr(1)} flipflops={3} onFallback={() => setDpr(1)} />
        <color attach="background" args={[BG]} />
        <fog attach="fog" args={[BG, 9, 22]} />
        <ambientLight intensity={0.25} />
        <directionalLight position={[4, 6, 5]} intensity={1.4} />
        <pointLight position={[-4, -2, 3]} intensity={18} color="#ff6a4d" distance={14} />
        <pointLight position={[4, 1, 2]} intensity={12} color="#4fb8b8" distance={14} />
        <Environment resolution={256} frames={1}>
          <Lightformer form="rect" intensity={3} color="#ffffff" position={[0, 4, 4]} scale={[8, 2, 1]} />
          <Lightformer form="rect" intensity={3} color="#ff7a59" position={[-5, 0, 2]} rotation-y={Math.PI / 2} scale={[6, 4, 1]} />
          <Lightformer form="rect" intensity={3} color="#4fb8b8" position={[5, -1, 1]} rotation-y={-Math.PI / 2} scale={[5, 3, 1]} />
          <Lightformer form="ring" intensity={2} color="#b9a7ff" position={[0, 0, -6]} scale={6} />
        </Environment>
        <Glows />
        <Rig home={home} path={pathname} />
        <Particles count={lowPower ? 900 : 2200} size={0.05} seed={2025} spread={[20, 14, 12]} speed={0.012} />
        <Particles count={lowPower ? 60 : 140} size={0.22} seed={77} spread={[18, 12, 8]} speed={-0.02} />
        {home && (
          <Suspense fallback={null}>
            <WorkSpine go={go} />
          </Suspense>
        )}
        {fx && (
          <EffectComposer multisampling={0}>
            <Bloom mipmapBlur intensity={0.85} luminanceThreshold={0.55} luminanceSmoothing={0.2} />
            <ChromaticAberration blendFunction={BlendFunction.NORMAL} offset={CA_OFFSET} radialModulation={false} modulationOffset={0} />
            <Vignette eskil={false} offset={0.25} darkness={0.75} />
          </EffectComposer>
        )}
      </Canvas>
    </div>
  );
}
