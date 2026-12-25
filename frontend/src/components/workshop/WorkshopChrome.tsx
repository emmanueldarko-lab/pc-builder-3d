import { useNavigate } from "react-router-dom";
import { useSim } from "../../stores/simulationStore";
import { ProgressBar } from "../ui";
import { AREAS, type AreaId, type EvaluatedStep, type EvaluatedWorkshop, type GuideSummary } from "../../lib/guide";
import type { CameraPreset } from "../../types";

const CAMERA_BUTTONS: { key: CameraPreset; label: string }[] = [
  { key: "default", label: "Perspective" },
  { key: "bench", label: "Bench" },
  { key: "internal", label: "Internal" },
  { key: "closeup", label: "Close-up" },
  { key: "front", label: "Front" },
  { key: "top", label: "Top" },
  { key: "desk", label: "Desk" },
];

/* ------------------------------------------------------------------ top bar */
export function WorkshopTopBar({ guide, onSettings }: { guide: GuideSummary; onSettings: () => void }) {
  const payload = useSim((s) => s.payload);
  const past = useSim((s) => s.past);
  const future = useSim((s) => s.future);
  const busy = useSim((s) => s.busy);
  const savedAt = useSim((s) => s.savedAt);
  const save = useSim((s) => s.save);
  const undo = useSim((s) => s.undo);
  const redo = useSim((s) => s.redo);
  const navigate = useNavigate();
  if (!payload) return null;
  const isAdvanced = payload.build.mode === "advanced";
  const savedLabel = savedAt ? new Date(savedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "—";

  return (
    <header className="flex flex-wrap items-center gap-x-3 gap-y-1.5 border-b border-white/8 bg-[#080e1b]/95 px-3 py-2">
      <div className="flex items-center gap-2.5">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-cyan-400 to-cyan-600 text-slate-950 shadow-[0_0_20px_rgba(34,211,238,0.3)]">
          <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" fill="none" stroke="currentColor" strokeWidth="2"><rect x="6" y="6" width="12" height="12" rx="1.5" /><rect x="10" y="10" width="4" height="4" fill="currentColor" stroke="none" /></svg>
        </div>
        <div className="leading-tight">
          <div className="text-[13px] font-semibold tracking-wide text-white">PC BUILDER <span className="text-cyan-400">3D</span></div>
          <div className="text-[9.5px] uppercase tracking-[0.2em] text-slate-500">Hardware workshop</div>
        </div>
      </div>

      <div className="hidden h-7 w-px bg-white/10 sm:block" />

      <div className="min-w-0 max-w-[200px]">
        <div className="text-[9.5px] font-semibold uppercase tracking-[0.16em] text-slate-500">Current project</div>
        <div className="truncate text-[13px] font-semibold text-white" title={payload.build.name}>{payload.build.name}</div>
      </div>

      <span
        className={`chip ${isAdvanced ? "border-cyan-500/40 bg-cyan-500/10 text-cyan-300" : "border-amber-500/40 bg-amber-500/10 text-amber-300"}`}
        title={isAdvanced ? "Advanced mode: hybrid assembly with intelligent guidance, alignment and snapping" : "Practice mode: full manual assembly, no assistance"}
      >
        {isAdvanced ? "Advanced mode" : "Practice mode"}
      </span>

      <div className="hidden min-w-[150px] flex-1 items-center gap-2 md:flex">
        <div className="min-w-0 flex-1">
          <div className="mb-0.5 flex items-center justify-between text-[10px]">
            <span className="panel-title !text-[9.5px]">Assembly progress</span>
            <span className="mono text-slate-300">{guide.percent}%</span>
          </div>
          <ProgressBar value={guide.percent} />
        </div>
        <span className="mono shrink-0 text-[10.5px] text-slate-500">{guide.completed}/{guide.total} steps</span>
      </div>

      <div className="ml-auto flex items-center gap-1.5">
        <button className="btn-ghost !px-2.5 !py-1.5 text-[11px]" disabled={busy} onClick={() => void save()} title={`Saved ${savedLabel}`}>
          Save
        </button>
        <button className="btn-ghost !px-2.5 !py-1.5 text-[11px]" disabled={busy || !past.length} onClick={() => void undo()} title="Undo the last change (Ctrl+Z)">
          Undo{past.length ? ` (${past.length})` : ""}
        </button>
        <button className="btn-ghost !px-2.5 !py-1.5 text-[11px]" disabled={busy || !future.length} onClick={() => void redo()} title="Redo (Ctrl+Y)">
          Redo{future.length ? ` (${future.length})` : ""}
        </button>
        <button className="btn-ghost !px-2.5 !py-1.5 text-[11px]" onClick={onSettings} title="Workshop settings and assistance options">Settings</button>
        <button className="btn-ghost !px-2.5 !py-1.5 text-[11px]" onClick={() => navigate("/dashboard")} title="Leave the workshop (your build is saved)">Exit workshop</button>
      </div>
    </header>
  );
}

/* ------------------------------------------------------------------ area switcher + inspection toolbar */
export function WorkshopToolbar({ area, onArea }: { area: AreaId; onArea: (a: AreaId) => void }) {
  const payload = useSim((s) => s.payload);
  const cameraPreset = useSim((s) => s.cameraPreset);
  const setCameraPreset = useSim((s) => s.setCameraPreset);
  const setCaseOpen = useSim((s) => s.setCaseOpen);
  const transparent = useSim((s) => s.transparent);
  const setTransparent = useSim((s) => s.setTransparent);
  const transparentMb = useSim((s) => s.transparentMb);
  const setTransparentMb = useSim((s) => s.setTransparentMb);
  const exploded = useSim((s) => s.exploded);
  const setExploded = useSim((s) => s.setExploded);
  const labels = useSim((s) => s.labels);
  const setLabels = useSim((s) => s.setLabels);
  const mountHighlights = useSim((s) => s.mountHighlights);
  const setMountHighlights = useSim((s) => s.setMountHighlights);
  const runPost = useSim((s) => s.runPost);
  const runDiagnostics = useSim((s) => s.runDiagnostics);
  const busy = useSim((s) => s.busy);
  const post = useSim((s) => s.post);
  if (!payload) return null;
  const caseOpen = payload.state.caseOpen !== false;

  const toggleCls = (on: boolean) => `rounded-md px-2 py-1 text-[10.5px] font-medium transition ${on ? "bg-cyan-400/20 text-cyan-200" : "text-slate-400 hover:bg-white/5 hover:text-slate-200"}`;

  return (
    <div className="border-b border-white/8 bg-[#0a1120]/80">
      {/* Workshop areas */}
      <div className="flex gap-1 overflow-x-auto px-2 pt-2" role="tablist" aria-label="Workshop areas">
        {AREAS.map((a) => {
          const active = a.id === area;
          return (
            <button
              key={a.id}
              role="tab"
              aria-selected={active}
              onClick={() => onArea(a.id)}
              title={a.description}
              className={`flex shrink-0 items-center gap-1.5 rounded-t-lg border-b-2 px-2.5 py-1.5 text-[11px] font-medium transition ${
                active ? "border-cyan-400 bg-cyan-400/10 text-cyan-100" : "border-transparent text-slate-400 hover:bg-white/5 hover:text-slate-200"
              }`}
            >
              <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={a.icon} /></svg>
              {a.short}
            </button>
          );
        })}
      </div>

      {/* Inspection toolbar */}
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-white/5 px-2.5 py-1.5">
        <div className="flex flex-wrap items-center gap-0.5">
          <span className="mr-1 text-[9.5px] font-semibold uppercase tracking-[0.14em] text-slate-600">Camera</span>
          {CAMERA_BUTTONS.map((c) => (
            <button key={c.key} onClick={() => setCameraPreset(c.key)} className={toggleCls(cameraPreset === c.key)}>{c.label}</button>
          ))}
        </div>
        <div className="hidden h-4 w-px bg-white/10 md:block" />
        <div className="flex flex-wrap items-center gap-0.5">
          <span className="mr-1 text-[9.5px] font-semibold uppercase tracking-[0.14em] text-slate-600">Inspect</span>
          <button className={toggleCls(caseOpen)} onClick={() => setCaseOpen(!caseOpen)}>{caseOpen ? "Close case" : "Open case"}</button>
          <button className={toggleCls(transparent)} onClick={() => setTransparent(!transparent)}>Transparent case</button>
          <button className={toggleCls(transparentMb)} onClick={() => setTransparentMb(!transparentMb)}>Transparent board</button>
          <button className={toggleCls(exploded)} onClick={() => setExploded(!exploded)}>Exploded view</button>
          <button className={toggleCls(labels)} onClick={() => setLabels(!labels)}>Labels</button>
          <button className={toggleCls(mountHighlights)} onClick={() => setMountHighlights(!mountHighlights)}>Mount highlights</button>
        </div>
        <div className="ml-auto flex items-center gap-1.5">
          <button className="btn-ghost !px-2.5 !py-1 text-[11px]" disabled={busy} onClick={() => void runDiagnostics()}>Diagnose</button>
          <button className="btn-amber !px-3 !py-1 text-[11px]" disabled={busy} onClick={() => void runPost()}>{post ? "Power on again" : "Power on"}</button>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ bottom navigation */
export function WorkshopBottomBar({ guide, focused, focusedWs, onPrev, onNext }: {
  guide: GuideSummary;
  focused: EvaluatedStep | null;
  focusedWs: EvaluatedWorkshop | null;
  onPrev: () => void;
  onNext: () => void;
}) {
  const payload = useSim((s) => s.payload);
  const post = useSim((s) => s.post);
  const catalog = useSim((s) => s.catalog);
  if (!payload) return null;
  const idx = focused ? focused.globalIndex : -1;
  const pending = guide.total - guide.completed;
  const compat = payload.compatibility?.counts || {};
  const psu = Object.keys(payload.state.installed).map((id) => catalog.find((c) => c.id === id)).find((c) => c?.category === "psu");
  const powerLabel = !psu ? "No PSU" : payload.state.powerSwitch === false ? "PSU switch OFF" : "PSU on standby";
  const postLabel = post ? post.result.replace(/_/g, " ") : (guide.steps.find((s) => s.id === "ws4-post")?.done ? "POST passed" : "Not tested");

  return (
    <footer className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-white/8 bg-[#080e1b]/95 px-3 py-2">
      <div className="flex items-center gap-1.5">
        <button className="btn-ghost !px-2.5 !py-1.5 text-[11px]" onClick={onPrev} disabled={idx <= 0} title="Previous step">← Previous step</button>
        <button className="btn-primary !px-2.5 !py-1.5 text-[11px]" onClick={onNext} disabled={idx < 0 || idx >= guide.total - 1} title="Next step">Next step →</button>
        <span className="mono ml-1 text-[10.5px] text-slate-500">{focused ? `${idx + 1}/${guide.total}` : "—"}</span>
      </div>

      <div className="min-w-[190px] flex-1">
        <div className="mb-0.5 flex items-center justify-between gap-2 text-[10.5px]">
          <span className="truncate text-slate-300">
            <span className="panel-title !text-[9.5px]">Current task: </span>
            {focused ? `${focusedWs ? `W${focusedWs.number} · ` : ""}${focused.title}` : "All steps complete"}
          </span>
          <span className="mono shrink-0 text-slate-400">{guide.percent}%</span>
        </div>
        <ProgressBar value={guide.percent} />
      </div>

      <div className="flex items-center gap-3 text-[10.5px]">
        <div><div className="panel-title !text-[9.5px]">Completed</div><div className="mono text-slate-200">{guide.completed}/{guide.total}</div></div>
        <div><div className="panel-title !text-[9.5px]">Pending</div><div className="mono text-slate-200">{pending}</div></div>
        <div><div className="panel-title !text-[9.5px]">Incorrect attempts</div><div className={`mono ${guide.mistakes + guide.connectionErrors > 0 ? "text-amber-300" : "text-slate-200"}`}>{guide.mistakes + guide.connectionErrors}</div></div>
        <div><div className="panel-title !text-[9.5px]">Score</div><div className={`mono ${guide.score >= 85 ? "text-emerald-300" : guide.score >= 60 ? "text-amber-300" : "text-rose-300"}`}>{guide.score}/100</div></div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <span className={`chip ${payload.state.powerSwitch === false || !psu ? "border-slate-500/40 bg-slate-500/10 text-slate-300" : "border-emerald-500/35 bg-emerald-500/10 text-emerald-300"}`}>{powerLabel}</span>
        <span className={`chip ${post?.result === "FAILED" ? "border-rose-500/40 bg-rose-500/10 text-rose-300" : post ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-300" : "border-white/10 bg-white/5 text-slate-400"}`}>POST: {postLabel}</span>
        <span className={`chip ${guide.missingCables ? "border-amber-500/40 bg-amber-500/10 text-amber-300" : "border-emerald-500/35 bg-emerald-500/10 text-emerald-300"}`}>Cables {payload.cables.required_connected}/{payload.cables.required_total}</span>
        <span className={`chip ${(compat.INCOMPATIBLE || 0) > 0 ? "border-rose-500/40 bg-rose-500/10 text-rose-300" : "border-white/10 bg-white/5 text-slate-400"}`}>{(compat.INCOMPATIBLE || 0)} incompatible</span>
      </div>
    </footer>
  );
}
