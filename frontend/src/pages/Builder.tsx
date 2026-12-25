import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import AssemblyScene, { CABLE_DEFS } from "../three/AssemblyScene";
import { useSim } from "../stores/simulationStore";
import { api } from "../lib/api";
import type { BuildSummary, Mode } from "../types";
import { Badge, Modal, Panel, Spinner } from "../components/ui";
import PostOverlay from "../components/PostOverlay";
import InventorySidebar from "../components/workshop/InventorySidebar";
import GuidePanel from "../components/workshop/GuidePanel";
import { WorkshopBottomBar, WorkshopToolbar, WorkshopTopBar } from "../components/workshop/WorkshopChrome";
import { areaById, evaluateGuide, firstMissingCable, neighbourStep, type AreaId, type EvaluatedStep, type EvaluatedWorkshop, type GuideCtx, type GuideSummary } from "../lib/guide";
import { WORKSHOPS, workshopForArea } from "../data/workshops";

/* ---------------------------------------------------------------------------
 * Start screen when no build is active
 * ------------------------------------------------------------------------- */
function StartScreen() {
  const createBuild = useSim((s) => s.createBuild);
  const loadBuild = useSim((s) => s.loadBuild);
  const busy = useSim((s) => s.busy);
  const [name, setName] = useState("");
  const [recent, setRecent] = useState<BuildSummary[]>([]);
  const navigate = useNavigate();

  useEffect(() => {
    api<{ items: BuildSummary[] }>("/builds").then((r) => setRecent(r.items.slice(0, 6))).catch(() => undefined);
  }, []);

  const start = async (mode: Mode) => {
    const id = await createBuild(mode, name.trim() || undefined);
    if (id) localStorage.setItem("pcbuilder3d.lastBuild", id);
  };

  return (
    <div className="min-h-screen overflow-y-auto bg-[#070b14] px-4 py-8">
      <div className="mx-auto max-w-5xl">
        <div className="mb-6 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-cyan-400 to-cyan-600 text-slate-950 shadow-[0_0_24px_rgba(34,211,238,0.35)]">
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2"><rect x="6" y="6" width="12" height="12" rx="1.5" /><rect x="10" y="10" width="4" height="4" fill="currentColor" stroke="none" /></svg>
            </div>
            <div>
              <div className="text-sm font-semibold tracking-wide text-white">PC BUILDER <span className="text-cyan-400">3D</span></div>
              <div className="text-[10px] uppercase tracking-[0.2em] text-slate-500">Hardware workshop</div>
            </div>
          </div>
          <Link to="/dashboard" className="btn-ghost !px-3 !py-1.5 text-xs">← Back to dashboard</Link>
        </div>

        <div className="mb-8 text-center">
          <h1 className="text-2xl font-semibold tracking-tight text-white">Enter the 3D Assembly Workshop</h1>
          <p className="mx-auto mt-2 max-w-2xl text-sm text-slate-400">
            Four guided workshops — motherboard, case, external connections and startup testing — in one interactive 3D environment.
            Pick a mode to begin: both modes use real physical assembly rules and the same scoring engine.
          </p>
        </div>

        <div className="mb-6 flex flex-col items-center gap-2">
          <label className="label" htmlFor="build-name">Build name (optional)</label>
          <input id="build-name" className="input max-w-md text-center" placeholder="e.g. My first gaming PC" value={name} onChange={(e) => setName(e.target.value)} />
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <button disabled={busy} onClick={() => start("practice")} className="panel group p-5 text-left transition hover:border-amber-400/40 hover:bg-amber-400/[0.04]">
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-base font-semibold text-white">Practice Mode</h3>
              <Badge className="border-amber-500/40 bg-amber-500/10 text-amber-300">Full manual assembly</Badge>
            </div>
            <p className="text-sm leading-relaxed text-slate-400">
              Realistic manual assembly with no automatic help. Pick up every component, rotate it into the correct orientation, position it over the mounting point and install it yourself. Cables must be connected port by port. Your mistakes are recorded and scored.
            </p>
            <ul className="mt-3 space-y-1 text-xs text-slate-500">
              <li>· No automatic alignment, snapping or cable routing</li>
              <li>· Wrong orientation is rejected, never auto-corrected</li>
              <li>· Step highlights show where a part goes — they never install it for you</li>
              <li>· Full scoring: mistakes, connection errors, time, POST result</li>
            </ul>
            <div className="mt-4 text-sm font-medium text-amber-300 group-hover:text-amber-200">Start Practice Build →</div>
          </button>
          <button disabled={busy} onClick={() => start("advanced")} className="panel group p-5 text-left transition hover:border-cyan-400/40 hover:bg-cyan-400/[0.04]">
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-base font-semibold text-white">Advanced Mode</h3>
              <Badge className="border-cyan-500/40 bg-cyan-500/10 text-cyan-300">Hybrid guided assembly</Badge>
            </div>
            <p className="text-sm leading-relaxed text-slate-400">
              You still handle every component physically, but intelligent assistance helps: mounting-point highlights, alignment guides, optional snapping, cable guidance, live compatibility warnings and guided troubleshooting.
            </p>
            <ul className="mt-3 space-y-1 text-xs text-slate-500">
              <li>· Toggleable guidance, alignment, snapping and cable hints</li>
              <li>· Live compatibility and power warnings</li>
              <li>· Assistance never bypasses hardware safety rules</li>
            </ul>
            <div className="mt-4 text-sm font-medium text-cyan-300 group-hover:text-cyan-200">Start Advanced Build →</div>
          </button>
        </div>

        {recent.length > 0 && (
          <Panel className="mt-6" title="Continue a recent build">
            <div className="grid gap-2 p-4 sm:grid-cols-2">
              {recent.map((b) => (
                <button key={b.id} onClick={() => loadBuild(b.id)} className="flex items-center justify-between rounded-lg border border-white/8 bg-white/[0.02] px-3 py-2.5 text-left text-sm hover:border-cyan-400/40">
                  <div>
                    <div className="font-medium text-slate-200">{b.name}</div>
                    <div className="text-[11px] text-slate-500">{b.mode} · {b.installedCount} parts · {b.status.replace(/_/g, " ")}</div>
                  </div>
                  <span className="text-cyan-300">Open →</span>
                </button>
              ))}
            </div>
          </Panel>
        )}
        <div className="mt-6 text-center text-xs text-slate-500">
          Or pick a structured task in <button className="text-cyan-300 hover:underline" onClick={() => navigate("/challenges")}>Challenges</button>.
        </div>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------------------
 * Guided focus resolution
 * ------------------------------------------------------------------------- */
function resolveFocus(guide: GuideSummary | null, ws: EvaluatedWorkshop | null, focusId: string | null): EvaluatedStep | null {
  if (!guide) return null;
  if (focusId) {
    const s = guide.steps.find((x) => x.id === focusId);
    if (s) {
      if (!s.done) return s;
      const wsOf = guide.workshops.find((w) => w.steps.some((x) => x.id === s.id));
      if (wsOf) {
        const after = wsOf.steps.slice(s.index + 1).find((x) => !x.done);
        if (after) return after;
      }
      // Workshop finished: continue with the next unfinished step in the overall plan.
      const nextGlobal = guide.steps.slice(s.globalIndex + 1).find((x) => !x.done) || guide.steps.find((x) => !x.done);
      // Everything is finished: keep the final step of the whole programme in focus.
      return nextGlobal || guide.steps[guide.steps.length - 1] || s;
    }
  }
  if (!ws) return guide.steps[0] || null;
  return ws.steps.find((x) => !x.done) || ws.steps[ws.steps.length - 1] || null;
}

/* ---------------------------------------------------------------------------
 * Builder page — the 3D workshop
 * ------------------------------------------------------------------------- */
export default function Builder() {
  const buildId = useSim((s) => s.buildId);
  const payload = useSim((s) => s.payload);
  const loading = useSim((s) => s.loading);
  const catalog = useSim((s) => s.catalog);
  const post = useSim((s) => s.post);
  const busy = useSim((s) => s.busy);
  const held = useSim((s) => s.held);
  const activeCable = useSim((s) => s.activeCable);
  const cableFrom = useSim((s) => s.cableFrom);
  const notice = useSim((s) => s.notice);
  const setCameraPreset = useSim((s) => s.setCameraPreset);
  const locate = useSim((s) => s.locate);
  const setActiveCable = useSim((s) => s.setActiveCable);
  const setGuideFocus = useSim((s) => s.setGuideFocus);
  const confirmStep = useSim((s) => s.confirmStep);
  const clearPost = useSim((s) => s.clearPost);
  const loadBuild = useSim((s) => s.loadBuild);
  const [area, setArea] = useState<AreaId>("bench");
  const [focusId, setFocusId] = useState<string | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const navigate = useNavigate();
  const triedRestore = useRef(false);

  useEffect(() => {
    if (buildId || triedRestore.current) return;
    triedRestore.current = true;
    const last = localStorage.getItem("pcbuilder3d.lastBuild");
    if (last) void loadBuild(last);
  }, [buildId, loadBuild]);

  useEffect(() => {
    if (buildId) localStorage.setItem("pcbuilder3d.lastBuild", buildId);
  }, [buildId]);

  /* Initial camera for the first area (also covers builds whose payload arrives a render later) */
  const hasPayload = !!payload;
  useEffect(() => {
    if (hasPayload) setCameraPreset(areaById(area).camera);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [buildId, hasPayload]);

  const ctx = useMemo<GuideCtx | null>(() => (payload ? { payload, catalog, post } : null), [payload, catalog, post]);
  const guide = useMemo(() => (ctx ? evaluateGuide(WORKSHOPS, ctx) : null), [ctx]);
  const activeWs = useMemo(() => {
    if (!guide) return null;
    return guide.workshops.find((w) => w.id === workshopForArea(area).id) || guide.workshops[0] || null;
  }, [guide, area]);
  const focused = useMemo(() => resolveFocus(guide, activeWs, focusId), [guide, activeWs, focusId]);
  const focusedWs = useMemo(() => {
    if (!guide || !focused) return null;
    return guide.workshops.find((w) => w.steps.some((s) => s.id === focused.id)) || null;
  }, [guide, focused]);

  /* Keep the 3D guide highlight in sync with the focused step */
  const cableKey = focused?.cables ? focused.cables.join(",") : "";
  useEffect(() => {
    if (!focused || focused.done) { setGuideFocus(null, null, null); return; }
    const category = focused.category || null;
    const cable = focused.cables && ctx ? firstMissingCable(ctx, focused.cables, focused.category) : null;
    setGuideFocus(focused.anchor || null, category, cable);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focused?.id, focused?.done, focused?.category, cableKey]);

  /* When the guide advances into another workshop, move the station (area + camera) with it */
  const prevWsId = useRef<string | null>(null);
  useEffect(() => {
    if (!focused || !focusedWs) return;
    if (prevWsId.current && prevWsId.current !== focusedWs.id) {
      setArea(focused.area);
      setCameraPreset(areaById(focused.area).camera);
    }
    prevWsId.current = focusedWs.id;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusedWs?.id, focused?.id]);

  /* Resume: when a saved build loads, jump to the station and step of the next unfinished task */
  const resumedRef = useRef(false);
  useEffect(() => {
    if (!guide || resumedRef.current) return;
    resumedRef.current = true;
    if (focusId) return;
    // Next unfinished step, or the final step of the programme when the build is complete.
    const cur = guide.steps.find((s) => !s.done) || guide.steps[guide.steps.length - 1];
    if (!cur) return;
    const wsId = guide.workshops.find((w) => w.steps.some((x) => x.id === cur.id))?.id ?? null;
    prevWsId.current = wsId;
    setArea(cur.area);
    setCameraPreset(areaById(cur.area).camera);
    setFocusId(cur.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [guide, focusId]);

  /* Keyboard shortcuts */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      const tag = el?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || el?.isContentEditable) return;
      const st = useSim.getState();
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === "z") { e.preventDefault(); if (e.shiftKey) void st.redo(); else void st.undo(); return; }
      if (mod && e.key.toLowerCase() === "y") { e.preventDefault(); void st.redo(); return; }
      if (mod && e.key.toLowerCase() === "s") { e.preventDefault(); void st.save(); return; }
      if (e.key === "r" || e.key === "R") { if (st.held) st.rotateHeld(); }
      if (e.key === "Escape") { st.hold(null); st.setActiveCable(null); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (!buildId) {
    return loading ? <div className="flex h-screen items-center justify-center bg-[#070b14]"><Spinner label="Loading build…" /></div> : <StartScreen />;
  }
  if (!payload || !guide) {
    return (
      <div className="flex h-screen flex-col items-center justify-center gap-4 bg-[#070b14]">
        <Spinner label="Loading 3D workshop…" />
        <button className="btn-ghost text-xs" onClick={() => useSim.setState({ buildId: null, payload: null })}>Back to build selection</button>
      </div>
    );
  }

  const state = payload.state;
  const advanced = state.advanced;
  const isAdvanced = payload.build.mode === "advanced";
  const heldComp = held ? catalog.find((c) => c.id === held.componentId) || null : null;
  const activeArea = areaById(area);

  const handleArea = (a: AreaId) => {
    setArea(a);
    setCameraPreset(areaById(a).camera);
    setActiveCable(null);
    const ws = guide.workshops.find((w) => w.id === workshopForArea(a).id);
    const cur = ws?.steps.find((s) => !s.done) || ws?.steps[ws.steps.length - 1] || null;
    // The user picked this station explicitly — do not let the auto-advance effect override it.
    prevWsId.current = ws?.id ?? null;
    setFocusId(cur ? cur.id : null);
  };
  const goStep = (step: EvaluatedStep) => {
    setFocusId(step.id);
    if (step.area !== area) setArea(step.area);
    if (step.camera) setCameraPreset(step.camera);
  };
  const onPrev = () => { const s = focused ? neighbourStep(guide, focused.id, -1) : null; if (s) goStep(s); };
  const onNext = () => { const s = focused ? neighbourStep(guide, focused.id, 1) : null; if (s) goStep(s); };
  const onConfirm = async (step: EvaluatedStep) => {
    if (step.id === "ws3-power") await confirmStep(step.id, { powerSwitch: true });
    else await confirmStep(step.id);
  };
  const onLocate = (step: EvaluatedStep) => { if (step.anchor) locate(step.anchor); };

  return (
    <div className="flex h-screen min-h-0 flex-col overflow-hidden bg-[#070b14] text-slate-200">
      <WorkshopTopBar guide={guide} onSettings={() => setShowSettings(true)} />

      <div className="grid min-h-0 flex-1 grid-cols-1 overflow-y-auto lg:grid-cols-[276px_minmax(0,1fr)_318px] lg:overflow-hidden xl:grid-cols-[292px_minmax(0,1fr)_340px]">
        <div className="min-h-[300px] lg:min-h-0"><InventorySidebar focused={focused} /></div>

        <section className="flex min-h-[520px] min-w-0 flex-col lg:min-h-0">
          <WorkshopToolbar area={area} onArea={handleArea} />
          <div className="relative min-h-0 flex-1 p-2">
            <AssemblyScene />

            {/* Context overlays */}
            <div className="pointer-events-none absolute left-4 top-4 max-w-[320px] space-y-1.5">
              {heldComp && held ? (
                <div className="rounded-lg border border-amber-400/40 bg-slate-950/85 px-3 py-2 text-[11.5px] text-amber-100 backdrop-blur">
                  <div className="font-medium">Holding: {heldComp.name}</div>
                  <div className="mt-0.5 text-amber-200/75">
                    Move the pointer over the case, press <kbd className="mono rounded bg-white/10 px-1">R</kbd> to rotate ({held.rotation}°), click to place. <kbd className="mono rounded bg-white/10 px-1">Esc</kbd> cancels.
                  </div>
                </div>
              ) : activeCable ? (
                <div className="rounded-lg border border-cyan-400/40 bg-slate-950/85 px-3 py-2 text-[11.5px] text-cyan-100 backdrop-blur">
                  <div className="font-medium">Cable mode: {CABLE_DEFS[activeCable]?.label}</div>
                  <div className="mt-0.5 text-cyan-200/75">{cableFrom ? `Source selected (${cableFrom.port.replace(/_/g, " ")}). Click the destination port.` : "Click a glowing port to pick the source, then click the destination port."}</div>
                </div>
              ) : (
                <div className="rounded-lg border border-white/10 bg-slate-950/70 px-3 py-2 text-[11px] text-slate-300 backdrop-blur">
                  <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-cyan-300">{activeArea.title}</div>
                  <div className="mt-0.5 leading-relaxed text-slate-400">{activeArea.description}</div>
                </div>
              )}
            </div>

            <div className="pointer-events-none absolute bottom-4 left-4 rounded-lg border border-white/10 bg-slate-950/70 px-2.5 py-1.5 text-[10.5px] text-slate-400 backdrop-blur">
              Drag to orbit · scroll to zoom · right-drag to pan · click a component to inspect it
            </div>

            <div className="pointer-events-none absolute bottom-4 right-4 rounded-lg border border-white/10 bg-slate-950/70 px-2.5 py-1.5 text-[10.5px] backdrop-blur">
              {isAdvanced ? (
                <span className="text-slate-300">
                  Advanced · Guidance <b className={advanced.guidance ? "text-cyan-300" : "text-slate-500"}>{advanced.guidance ? "ON" : "OFF"}</b> · Alignment <b className={advanced.alignment ? "text-cyan-300" : "text-slate-500"}>{advanced.alignment ? "ON" : "OFF"}</b> · Snapping <b className={advanced.snapping ? "text-cyan-300" : "text-slate-500"}>{advanced.snapping ? "ON" : "OFF"}</b>
                </span>
              ) : (
                <span className="text-amber-200/90">Practice · manual alignment, no snapping, no auto-install</span>
              )}
            </div>
          </div>
        </section>

        <div className="min-h-[360px] lg:min-h-0">
          <GuidePanel guide={guide} focused={focused} focusedWs={focusedWs} onConfirm={onConfirm} onLocate={onLocate} onFocus={(id) => { const s = guide.steps.find((x) => x.id === id); if (s) goStep(s); }} onSwitchArea={(a) => handleArea(a)} />
        </div>
      </div>

      <WorkshopBottomBar guide={guide} focused={focused} focusedWs={focusedWs} onPrev={onPrev} onNext={onNext} />

      {/* Settings */}
      <Modal open={showSettings} onClose={() => setShowSettings(false)} title="Workshop settings">
        <div className="space-y-4">
          <div className="rounded-lg border border-white/8 bg-white/[0.02] p-3 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-400">Project</span><span className="font-medium text-slate-100">{payload.build.name}</span>
            </div>
            <div className="mt-1.5 flex items-center justify-between gap-2">
              <span className="text-slate-400">Mode</span>
              <span className={isAdvanced ? "text-cyan-300" : "text-amber-300"}>{isAdvanced ? "Advanced — hybrid assembly with intelligent assistance" : "Practice — full manual assembly, no assistance"}</span>
            </div>
            <div className="mt-1.5 flex items-center justify-between gap-2">
              <span className="text-slate-400">Autosave</span><span className="text-slate-300">Every change is saved to your build; use Save for an explicit checkpoint.</span>
            </div>
          </div>

          {isAdvanced ? (
            <div>
              <div className="panel-title mb-2">Assistance options</div>
              <p className="mb-3 text-[11px] leading-relaxed text-slate-400">Assistance changes how much guidance the simulator provides. Hardware safety validation is always active and cannot be disabled.</p>
              <div className="space-y-2">
                {([
                  ["guidance", "Installation guidance", "Highlight valid mounting points and the nearest target for the held component."],
                  ["alignment", "Automatic alignment", "Align the component orientation automatically when placing it."],
                  ["snapping", "Automatic snapping", "Widen the placement tolerance so components snap to the nearest mounting point."],
                  ["cableGuidance", "Cable guidance", "Highlight compatible ports and guide you through cable connections."],
                  ["compatibilityWarnings", "Compatibility warnings", "Show live compatibility and power warnings in the workspace."],
                  ["troubleshooting", "Troubleshooting assistance", "Provide detailed explanations and repair instructions for faults."],
                ] as [keyof typeof advanced, string, string][]).map(([key, label, desc]) => (
                  <label key={key} className="flex cursor-pointer items-start justify-between gap-4 rounded-lg border border-white/8 bg-white/[0.02] px-3 py-2.5">
                    <div>
                      <div className="text-sm text-slate-200">{label}</div>
                      <div className="text-[11px] text-slate-500">{desc}</div>
                    </div>
                    <input
                      type="checkbox"
                      className="mt-1 h-4 w-4 accent-cyan-400"
                      checked={!!advanced[key]}
                      onChange={(e) => void useSim.getState().updateAdvanced({ [key]: e.target.checked })}
                    />
                  </label>
                ))}
              </div>
            </div>
          ) : (
            <div className="rounded-lg border border-amber-500/25 bg-amber-500/[0.05] p-3 text-[11.5px] leading-relaxed text-amber-100/90">
              Practice mode is fully manual: orientation must be correct before a part is accepted, placement tolerance is tight and nothing snaps or aligns automatically. Start an Advanced build to enable optional alignment and snapping.
            </div>
          )}

          <div>
            <div className="panel-title mb-1.5">Shortcuts</div>
            <ul className="grid grid-cols-2 gap-1 text-[11px] text-slate-400">
              <li><kbd className="mono rounded bg-white/10 px-1">R</kbd> rotate held part</li>
              <li><kbd className="mono rounded bg-white/10 px-1">Esc</kbd> cancel hold / cable</li>
              <li><kbd className="mono rounded bg-white/10 px-1">Ctrl+Z</kbd> undo</li>
              <li><kbd className="mono rounded bg-white/10 px-1">Ctrl+Y</kbd> redo</li>
              <li><kbd className="mono rounded bg-white/10 px-1">Ctrl+S</kbd> save</li>
            </ul>
          </div>
        </div>
        <div className="mt-4 flex justify-end"><button className="btn-primary" onClick={() => setShowSettings(false)}>Done</button></div>
      </Modal>

      <PostOverlay post={post} onClose={clearPost} onOpenBios={() => { clearPost(); navigate("/testing"); }} />

      {/* Error toast (also shown in the instruction panel) */}
      {notice && notice.kind === "error" && (
        <div className="pointer-events-none fixed bottom-20 right-4 z-40 max-w-sm" aria-live="polite">
          <div className="rounded-lg border border-rose-500/40 bg-rose-950/90 px-3 py-2 text-[11.5px] text-rose-100 shadow-xl">
            <div className="font-medium">{notice.text}</div>
            {notice.detail && <div className="mt-0.5 text-rose-200/80">{notice.detail}</div>}
          </div>
        </div>
      )}
    </div>
  );
}
