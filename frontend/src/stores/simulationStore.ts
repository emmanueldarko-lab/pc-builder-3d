import { create } from "zustand";
import { api } from "../lib/api";
import { guideOf } from "../lib/guide";
import { anchorForCategory } from "../three/layout";
import { postConfirmations } from "../data/workshops";
import type { BuildPayload, BuildState, CameraPreset, Component, Diagnostic, GuideState, Mode, PostResult } from "../types";

export type { CameraPreset };

export interface Notice {
  kind: "ok" | "error" | "info" | "warn";
  text: string;
  detail?: string;
  /** Component involved in a rejected action (used by the error feedback panel). */
  componentId?: string;
  code?: string;
  /** 3D anchor to highlight for the rejected action. */
  anchor?: string;
  at: number;
}

interface SimState {
  catalog: Component[];
  catalogLoaded: boolean;
  buildId: string | null;
  payload: BuildPayload | null;
  loading: boolean;
  busy: boolean;
  notice: Notice | null;
  selectedId: string | null;
  held: { componentId: string; rotation: number } | null;
  heldPos: [number, number, number];
  activeCable: string | null;
  cableFrom: { componentId: string; port: string } | null;
  cameraPreset: CameraPreset;
  focusAnchor: string | null;
  focusNonce: number;
  exploded: boolean;
  transparent: boolean;
  /** Inspection options */
  transparentMb: boolean;
  labels: boolean;
  mountHighlights: boolean;
  /** Guided workshop highlight (current step) */
  guideAnchor: string | null;
  guideCategory: string | null;
  guideCable: string | null;
  /** Undo / redo stacks of build state snapshots */
  past: BuildState[];
  future: BuildState[];
  savedAt: number | null;
  post: PostResult | null;
  diagnostics: Diagnostic[];

  loadCatalog: () => Promise<void>;
  loadBuild: (id: string) => Promise<void>;
  createBuild: (mode: Mode, name?: string, challengeId?: string) => Promise<string | null>;
  install: (componentId: string, slot: string, rotation?: number) => Promise<boolean>;
  remove: (componentId: string) => Promise<boolean>;
  connect: (cableType: string, from: string, to: string, fromPort?: string, toPort?: string) => Promise<boolean>;
  disconnect: (connectionId: string) => Promise<void>;
  runPost: (powerSwitch?: boolean) => Promise<PostResult | null>;
  runDiagnostics: () => Promise<void>;
  updateAdvanced: (patch: Record<string, boolean>) => Promise<void>;
  setCaseOpen: (open: boolean) => Promise<void>;
  setPowerSwitch: (on: boolean) => Promise<void>;
  confirmStep: (stepId: string, extraState?: Partial<BuildState>) => Promise<void>;
  /** Records the POST result (stages, boot, result) into the build's guide state and persists it. */
  recordPostGuide: (post: PostResult) => void;
  undo: () => Promise<void>;
  redo: () => Promise<void>;
  save: () => Promise<boolean>;
  select: (id: string | null) => void;
  hold: (componentId: string | null) => void;
  rotateHeld: () => void;
  setHeldPos: (pos: [number, number, number]) => void;
  setActiveCable: (type: string | null) => void;
  setCableFrom: (v: { componentId: string; port: string } | null) => void;
  setCameraPreset: (preset: CameraPreset) => void;
  locate: (anchor: string) => void;
  setExploded: (v: boolean) => void;
  setTransparent: (v: boolean) => void;
  setTransparentMb: (v: boolean) => void;
  setLabels: (v: boolean) => void;
  setMountHighlights: (v: boolean) => void;
  setGuideFocus: (anchor: string | null, category: string | null, cable: string | null) => void;
  setNotice: (n: Omit<Notice, "at"> | null) => void;
  clearPost: () => void;
}

/** Deep copy of the build state without the append-only audit history (keeps snapshots small). */
function cloneState(state: BuildState): BuildState {
  const copy = JSON.parse(JSON.stringify(state)) as BuildState;
  copy.history = [];
  return copy;
}

function applyPayload(res: any): Partial<SimState> {
  const payload = res as BuildPayload;
  return { payload, diagnostics: [] };
}

export const useSim = create<SimState>((set, get) => ({
  catalog: [],
  catalogLoaded: false,
  buildId: null,
  payload: null,
  loading: false,
  busy: false,
  notice: null,
  selectedId: null,
  held: null,
  heldPos: [0, 30, 0],
  activeCable: null,
  cableFrom: null,
  cameraPreset: "default",
  focusAnchor: null,
  focusNonce: 0,
  exploded: false,
  transparent: false,
  transparentMb: false,
  labels: false,
  mountHighlights: true,
  guideAnchor: null,
  guideCategory: null,
  guideCable: null,
  past: [],
  future: [],
  savedAt: null,
  post: null,
  diagnostics: [],

  loadCatalog: async () => {
    if (get().catalogLoaded) return;
    try {
      const res = await api<{ items: Component[] }>("/hardware");
      set({ catalog: res.items, catalogLoaded: true });
    } catch (e: any) {
      set({ notice: { kind: "error", text: e.message, at: Date.now() } });
    }
  },

  loadBuild: async (id) => {
    set({ loading: true, buildId: id, post: null, held: null, selectedId: null, activeCable: null, cableFrom: null, past: [], future: [], guideAnchor: null, guideCategory: null, guideCable: null });
    try {
      await get().loadCatalog();
      const res = await api<BuildPayload>(`/builds/${id}`);
      set({ ...applyPayload(res), loading: false, savedAt: Date.now() });
    } catch (e: any) {
      set({ loading: false, notice: { kind: "error", text: e.message, at: Date.now() } });
    }
  },

  createBuild: async (mode, name, challengeId) => {
    set({ busy: true });
    try {
      await get().loadCatalog();
      const res = await api<BuildPayload>("/builds", {
        method: "POST",
        body: JSON.stringify({ name: name || `${mode === "practice" ? "Practice" : "Advanced"} Build`, mode, challenge_id: challengeId || null }),
      });
      set({ ...applyPayload(res), buildId: res.build.id, post: null, held: null, selectedId: null, activeCable: null, cableFrom: null, past: [], future: [], busy: false, savedAt: Date.now(), guideAnchor: null, guideCategory: null, guideCable: null });
      return res.build.id;
    } catch (e: any) {
      set({ busy: false, notice: { kind: "error", text: e.message, at: Date.now() } });
      return null;
    }
  },

  install: async (componentId, slot, rotation = 0) => {
    const buildId = get().buildId;
    const cur = get().payload;
    if (!buildId || !cur) return false;
    const snap = cloneState(cur.state);
    set({ busy: true });
    try {
      const res = await api<any>(`/builds/${buildId}/install`, { method: "POST", body: JSON.stringify({ componentId, slot, rotation }) });
      const payload: BuildPayload = res;
      const history = { past: [...get().past, snap].slice(-40), future: [] as BuildState[] };
      if (res.ok) {
        set({
          ...applyPayload(res), ...history, busy: false, held: null, savedAt: Date.now(),
          notice: { kind: "ok", text: res.message, componentId, at: Date.now() },
        });
        return true;
      }
      const comp = get().catalog.find((c) => c.id === componentId);
      set({
        ...applyPayload(res), ...history, busy: false, savedAt: Date.now(),
        notice: {
          kind: "error", text: res.message, detail: res.suggestion || undefined, componentId, code: res.code,
          anchor: anchorForCategory(comp?.category) || undefined, at: Date.now(),
        },
      });
      return false;
    } catch (e: any) {
      set({ busy: false, notice: { kind: "error", text: e.message, at: Date.now() } });
      return false;
    }
  },

  remove: async (componentId) => {
    const buildId = get().buildId;
    const cur = get().payload;
    if (!buildId || !cur) return false;
    const snap = cloneState(cur.state);
    set({ busy: true });
    try {
      const res = await api<any>(`/builds/${buildId}/remove`, { method: "POST", body: JSON.stringify({ componentId }) });
      const history = { past: [...get().past, snap].slice(-40), future: [] as BuildState[] };
      if (res.ok) {
        set({ ...applyPayload(res), ...history, busy: false, selectedId: null, savedAt: Date.now(), notice: { kind: "info", text: res.message, componentId, at: Date.now() } });
        return true;
      }
      set({ ...applyPayload(res), ...history, busy: false, notice: { kind: "error", text: res.message, componentId, code: res.code, at: Date.now() } });
      return false;
    } catch (e: any) {
      set({ busy: false, notice: { kind: "error", text: e.message, at: Date.now() } });
      return false;
    }
  },

  connect: async (cableType, from, to, fromPort, toPort) => {
    const buildId = get().buildId;
    const cur = get().payload;
    if (!buildId || !cur) return false;
    const snap = cloneState(cur.state);
    set({ busy: true });
    try {
      const res = await api<any>(`/builds/${buildId}/connections`, {
        method: "POST",
        body: JSON.stringify({ type: cableType, from, to, fromPort, toPort }),
      });
      const history = { past: [...get().past, snap].slice(-40), future: [] as BuildState[] };
      if (res.ok) {
        // A successful connection ends cable mode; re-activate it from the panel if another lead is needed.
        set({ ...applyPayload(res), ...history, busy: false, cableFrom: null, activeCable: null, savedAt: Date.now(), notice: { kind: "ok", text: res.message, at: Date.now() } });
        return true;
      }
      set({ ...applyPayload(res), ...history, busy: false, cableFrom: null, notice: { kind: "error", text: res.message, code: res.code, at: Date.now() } });
      return false;
    } catch (e: any) {
      set({ busy: false, notice: { kind: "error", text: e.message, at: Date.now() } });
      return false;
    }
  },

  disconnect: async (connectionId) => {
    const buildId = get().buildId;
    const cur = get().payload;
    if (!buildId || !cur) return;
    const snap = cloneState(cur.state);
    try {
      const res = await api<any>(`/builds/${buildId}/connections/${connectionId}`, { method: "DELETE" });
      set({ ...applyPayload(res), past: [...get().past, snap].slice(-40), future: [], savedAt: Date.now(), notice: { kind: "info", text: res.message, at: Date.now() } });
    } catch (e: any) {
      set({ notice: { kind: "error", text: e.message, at: Date.now() } });
    }
  },

  runPost: async (powerSwitch) => {
    const buildId = get().buildId;
    const cur = get().payload;
    if (!buildId || !cur) return null;
    const snap = cloneState(cur.state);
    set({ busy: true });
    try {
      const body = powerSwitch === undefined ? {} : { powerSwitch };
      const res = await api<any>(`/builds/${buildId}/post`, { method: "POST", body: JSON.stringify(body) });
      const post: PostResult = res.post;
      set({ ...applyPayload(res), busy: false, post, diagnostics: post.diagnostics, past: [...get().past, snap].slice(-40), future: [], savedAt: Date.now() });
      get().recordPostGuide(post);
      return post;
    } catch (e: any) {
      set({ busy: false, notice: { kind: "error", text: e.message, at: Date.now() } });
      return null;
    }
  },

  runDiagnostics: async () => {
    const buildId = get().buildId;
    if (!buildId) return;
    set({ busy: true });
    try {
      const res = await api<any>(`/builds/${buildId}/diagnostics`, { method: "POST", body: JSON.stringify({}) });
      set({ busy: false, diagnostics: res.diagnostics });
    } catch (e: any) {
      set({ busy: false, notice: { kind: "error", text: e.message, at: Date.now() } });
    }
  },

  updateAdvanced: async (patch) => {
    const { payload, buildId } = get();
    if (!payload || !buildId) return;
    const nextAdvanced = { ...payload.state.advanced, ...patch };
    set({ payload: { ...payload, state: { ...payload.state, advanced: nextAdvanced } } });
    try {
      const res = await api<BuildPayload>(`/builds/${buildId}`, {
        method: "PUT",
        body: JSON.stringify({ state: { ...payload.state, advanced: nextAdvanced } }),
      });
      set({ payload: res, savedAt: Date.now() });
    } catch {
      /* keep optimistic value; next save will resync */
    }
  },

  setCaseOpen: async (open) => {
    const { payload, buildId, past } = get();
    if (!payload || !buildId) return;
    const snap = cloneState(payload.state);
    const nextState = { ...payload.state, caseOpen: open };
    set({ payload: { ...payload, state: nextState }, past: [...past, snap].slice(-40), future: [] });
    try {
      const res = await api<BuildPayload>(`/builds/${buildId}`, { method: "PUT", body: JSON.stringify({ state: nextState }) });
      set({ payload: res, savedAt: Date.now() });
    } catch {
      /* ignore */
    }
  },

  setPowerSwitch: async (on) => {
    const { payload, buildId } = get();
    if (!payload || !buildId) return;
    const nextState = { ...payload.state, powerSwitch: on };
    set({ payload: { ...payload, state: nextState } });
    try {
      const res = await api<BuildPayload>(`/builds/${buildId}`, { method: "PUT", body: JSON.stringify({ state: nextState }) });
      set({ payload: res, savedAt: Date.now() });
    } catch {
      /* ignore */
    }
  },

  confirmStep: async (stepId, extraState) => {
    const { payload, buildId, past } = get();
    if (!payload || !buildId) return;
    const g = guideOf(payload);
    if (g.confirmed.includes(stepId) && !extraState) return;
    const snap = cloneState(payload.state);
    const guide: GuideState = {
      ...g,
      confirmed: g.confirmed.includes(stepId) ? g.confirmed : [...g.confirmed, stepId],
    };
    const nextState: BuildState = { ...payload.state, ...(extraState || {}), guide };
    set({ payload: { ...payload, state: nextState }, past: [...past, snap].slice(-40), future: [], busy: true });
    try {
      const res = await api<BuildPayload>(`/builds/${buildId}`, { method: "PUT", body: JSON.stringify({ state: nextState }) });
      set({ payload: res, busy: false, savedAt: Date.now() });
    } catch (e: any) {
      set({ busy: false, notice: { kind: "error", text: e.message, at: Date.now() } });
    }
  },

  recordPostGuide: (post) => {
    const { payload, buildId } = get();
    if (!payload || !buildId) return;
    const prev = guideOf(payload);
    const stages = { ...prev.stages };
    post.stages.forEach((s) => { stages[s.id] = s.status; });
    const confirmed = new Set(prev.confirmed);
    postConfirmations(post.result, post.boot?.status).forEach((id) => confirmed.add(id));
    const guide: GuideState = { confirmed: [...confirmed], stages, postResult: post.result, boot: post.boot?.status };
    const nextState: BuildState = { ...payload.state, guide };
    set({ payload: { ...payload, state: nextState }, savedAt: Date.now() });
    api<BuildPayload>(`/builds/${buildId}`, { method: "PUT", body: JSON.stringify({ state: nextState }) })
      .then((res) => { if (get().buildId === buildId) set({ payload: res }); })
      .catch(() => undefined);
  },

  undo: async () => {
    const { past, future, payload, buildId } = get();
    if (!payload || !buildId || !past.length) return;
    const prev = past[past.length - 1];
    const current = cloneState(payload.state);
    set({ busy: true });
    try {
      const res = await api<BuildPayload>(`/builds/${buildId}`, { method: "PUT", body: JSON.stringify({ state: prev }) });
      set({ payload: res, past: past.slice(0, -1), future: [current, ...future].slice(0, 40), busy: false, savedAt: Date.now(), notice: { kind: "info", text: "Undid the last change.", at: Date.now() } });
    } catch (e: any) {
      set({ busy: false, notice: { kind: "error", text: e.message, at: Date.now() } });
    }
  },

  redo: async () => {
    const { past, future, payload, buildId } = get();
    if (!payload || !buildId || !future.length) return;
    const next = future[0];
    const current = cloneState(payload.state);
    set({ busy: true });
    try {
      const res = await api<BuildPayload>(`/builds/${buildId}`, { method: "PUT", body: JSON.stringify({ state: next }) });
      set({ payload: res, past: [...past, current].slice(-40), future: future.slice(1), busy: false, savedAt: Date.now(), notice: { kind: "info", text: "Redid the change.", at: Date.now() } });
    } catch (e: any) {
      set({ busy: false, notice: { kind: "error", text: e.message, at: Date.now() } });
    }
  },

  save: async () => {
    const { payload, buildId } = get();
    if (!payload || !buildId) return false;
    set({ busy: true });
    try {
      const res = await api<BuildPayload>(`/builds/${buildId}`, { method: "PUT", body: JSON.stringify({ state: payload.state }) });
      set({ payload: res, busy: false, savedAt: Date.now(), notice: { kind: "ok", text: "Build saved.", at: Date.now() } });
      return true;
    } catch (e: any) {
      set({ busy: false, notice: { kind: "error", text: e.message, at: Date.now() } });
      return false;
    }
  },

  select: (id) => set({ selectedId: id }),
  hold: (componentId) => {
    if (!componentId) {
      set({ held: null });
      return;
    }
    set({ held: { componentId, rotation: 0 }, selectedId: componentId, activeCable: null, cableFrom: null });
  },
  rotateHeld: () => {
    const held = get().held;
    if (!held) return;
    const next = (held.rotation + 90) % 360;
    set({ held: { ...held, rotation: next }, payload: get().payload });
  },
  setHeldPos: (pos) => set({ heldPos: pos }),
  setActiveCable: (type) => set({ activeCable: type, cableFrom: null, held: null }),
  setCableFrom: (v) => set({ cableFrom: v }),
  setCameraPreset: (preset) => set({ cameraPreset: preset, focusAnchor: null }),
  locate: (anchor) => set({ focusAnchor: anchor, focusNonce: get().focusNonce + 1 }),
  setExploded: (v) => set({ exploded: v }),
  setTransparent: (v) => set({ transparent: v }),
  setTransparentMb: (v) => set({ transparentMb: v }),
  setLabels: (v) => set({ labels: v }),
  setMountHighlights: (v) => set({ mountHighlights: v }),
  setGuideFocus: (anchor, category, cable) => set({ guideAnchor: anchor, guideCategory: category, guideCable: cable }),
  setNotice: (n) => set({ notice: n ? { ...n, at: Date.now() } : null }),
  clearPost: () => set({ post: null }),
}));
