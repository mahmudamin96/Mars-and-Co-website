"use client";

import dynamic from "next/dynamic";

// WebGL only runs in the browser; load the scene after hydration.
const Scene = dynamic(() => import("./Scene"), { ssr: false });

export default function SceneMount() {
  return <Scene />;
}
