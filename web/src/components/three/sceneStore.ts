// Tiny shared store so the 3D scene, the nav and the DOM overlays can talk to each other.
export type Overlay = null | "work" | "contact";
type State = { activeWork: number; ready: boolean; overlay: Overlay; prefill: string; cursor: string };

let state: State = { activeWork: 0, ready: false, overlay: null, prefill: "", cursor: "" };
const subs = new Set<() => void>();

export const sceneStore = {
  get: () => state,
  set(patch: Partial<State>) {
    const next = { ...state, ...patch };
    if ((Object.keys(patch) as (keyof State)[]).every((k) => next[k] === state[k])) return;
    state = next;
    subs.forEach((f) => f());
  },
  subscribe(f: () => void) {
    subs.add(f);
    return () => {
      subs.delete(f);
    };
  },
};

export const openOverlay = (overlay: Overlay, prefill = "") => sceneStore.set({ overlay, prefill });
export const closeOverlay = () => sceneStore.set({ overlay: null });
