import { useState } from "react";
import { Link } from "react-router-dom";
import { useSim } from "../../stores/simulationStore";
import { CABLE_DEFS } from "../../three/AssemblyScene";
import { formatMoney } from "../../lib/api";
import { categoryLabel, specLine } from "../../lib/format";
import type { AreaId, EvaluatedStep, EvaluatedWorkshop, GuideSummary } from "../../lib/guide";

const INSTALL_GUIDE: Record<string, string[]> = {
  case: ["Select a case that supports your motherboard form factor.", "Place it on the workbench and remove the left side panel."],
  motherboard: ["Install the case first.", "Align the board with the standoffs and lower it onto the tray.", "Install the CPU, cooler, RAM and M.2 drives before the GPU."],
  cpu: ["Make sure the motherboard is installed.", "Align the CPU keying notches with the socket (golden triangle to corner marker).", "Press R if the orientation is wrong, then lower the CPU straight into the socket."],
  cooler: ["Install the CPU first.", "Apply thermal paste to the centre of the CPU heat spreader.", "Lower the cooler onto the socket and secure it.", "Connect the fan (or pump) cable to the motherboard."],
  ram: ["Open the DIMM slot latches.", "Align the off-centre notch with the slot key.", "Press both ends until the latches click.", "Install matching modules in pairs for dual-channel mode."],
  gpu: ["Install the card into the PCIe x16 slot closest to the CPU.", "Check the card length fits the case clearance.", "Secure the bracket and connect the required power cables."],
  psu: ["Install the PSU into the bottom bay with the fan facing down.", "Connect the 24-pin ATX and 8-pin EPS cables.", "Connect GPU, SATA and front panel cables as required."],
  storage: ["M.2 NVMe drives mount directly on the motherboard (no cables).", "SATA drives need both a SATA data cable and a SATA power cable."],
  fan: ["Mount the fan on an available fan mount.", "Connect its cable to a chassis fan header on the motherboard."],
  thermal_paste: ["Apply a pea-sized dot to the centre of the CPU heat spreader before installing the cooler."],
  monitor: ["Place the monitor on the desk.", "Connect an HDMI or DisplayPort cable from the graphics card to the monitor."],
  keyboard: ["Place the keyboard on the desk.", "Connect its USB cable to a USB port on the motherboard."],
  mouse: ["Place the mouse on the desk.", "Connect its USB cable to a USB port on the motherboard."],
  speaker: ["Place the speakers or headset on the desk.", "Connect the 3.5mm audio cable to the motherboard audio output."],
};

const CATEGORY_ICON: Record<string, string> = {
  case: "M5 3h14v18H5zM9 7h6M9 11h6M9 15h3", motherboard: "M4 4h16v16H4zM8 8h8v8H8z",
  cpu: "M6 6h12v12H6zM9 9h6v6H9zM9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4",
  ram: "M3 8h18v8H3zM7 8v8M11 8v8M15 8v8", gpu: "M2 7h20v10H2zM6 10h3v4H6zM12 10h3v4h-3z",
  psu: "M4 6h16v12H4zM13 9l-3 4h3l-1 3 4-5h-3z", storage: "M4 5h16v14H4zM7 9h10M7 13h6",
  cooler: "M12 4v16M4 12h16M6.5 6.5l11 11M17.5 6.5l-11 11", fan: "M12 12a9 9 0 109 9M12 12a3 3 0 100 .01",
  thermal_paste: "M14 6l4 4M4 20l9-9 3 3-9 9H4z", monitor: "M3 5h18v11H3zM8 20h8M12 16v4",
  keyboard: "M3 7h18v10H3zM7 11h.01M11 11h.01M15 11h.01M7 14h10", mouse: "M8 3h8a3 3 0 013 3v12a3 3 0 01-3 3H8a3 3 0 01-3-3V6a3 3 0 013-3zM12 3v6",
  speaker: "M4 9h4l5-4v14l-5-4H4zM16 9a4 4 0 010 6", network: "M3 8h18v8H3zM7 12h.01M11 12h.01M15 12h.01", usb_storage: "M7 3h10v18H7zM10 7h4",
};

function CatIcon({ category, className = "h-5 w-5" }: { category: string; className?: string }) {
  const d = CATEGORY_ICON[category] || "M5 5h14v14H5z";
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>
  );
}

interface Props {
  guide: GuideSummary;
  focused: EvaluatedStep | null;
  focusedWs: EvaluatedWorkshop | null;
  onConfirm: (step: EvaluatedStep) => void;
  onLocate: (step: EvaluatedStep) => void;
  onFocus: (stepId: string) => void;
  onSwitchArea: (area: AreaId) => void;
}

type Tab = "guide" | "component" | "diagnostics";

export default function GuidePanel({ guide, focused, focusedWs, onConfirm, onLocate, onFocus, onSwitchArea }: Props) {
  const [tab, setTab] = useState<Tab>("guide");
  const catalog = useSim((s) => s.catalog);
  const payload = useSim((s) => s.payload);
  const notice = useSim((s) => s.notice);
  const setNotice = useSim((s) => s.setNotice);
  const locate = useSim((s) => s.locate);
  const selectedId = useSim((s) => s.selectedId);
  const remove = useSim((s) => s.remove);
  const busy = useSim((s) => s.busy);
  const activeCable = useSim((s) => s.activeCable);
  const setActiveCable = useSim((s) => s.setActiveCable);
  const post = useSim((s) => s.post);
  const diagnostics = useSim((s) => s.diagnostics);
  const runDiagnostics = useSim((s) => s.runDiagnostics);
  if (!payload) return null;

  const comp = catalog.find((c) => c.id === selectedId) || null;
  const info = selectedId ? payload.state.installed[selectedId] : undefined;
  const compatFor = comp ? payload.compatibility.results.filter((r) => r.components.includes(comp.id)) : [];
  const cablesFor = comp ? payload.cables.requirements.filter((r) => r.from === comp.id || r.to === comp.id) : [];
  const powerFor = comp ? payload.power.breakdown.find((b) => b.component === comp.name) : undefined;

  const diagList = post?.diagnostics?.length ? post.diagnostics : diagnostics;
  const issueCount = (payload.compatibility.results || []).filter((r) => r.status === "INCOMPATIBLE" || r.status === "WARNING").length + (payload.cables.missing_required?.length || 0) + diagList.length;
  const errorNotice = notice && notice.kind === "error" ? notice : null;
  const errorComp = errorNotice?.componentId ? catalog.find((c) => c.id === errorNotice.componentId) : null;

  // Cable types relevant to the focused step: explicit list, or for the general wiring step every
  // lead that is still missing (required first, then recommended).
  const missingReqTypes = (payload.cables.missing_required || []).map((m) => m.cable_type);
  const missingOptTypes = (payload.cables.missing_optional || []).map((m) => m.cable_type);
  const stepCables: string[] = focused?.cables
    ? focused.cables
    : focused && !focused.done && focused.area === "cables"
      ? Array.from(new Set([...missingReqTypes, ...missingOptTypes])).slice(0, 7)
      : [];
  const focusedCompId = focused?.category
    ? Object.keys(payload.state.installed).find((cid) => catalog.find((c) => c.id === cid)?.category === focused.category) || null
    : null;
  const isCableMissing = (t: string) => {
    if (missingReqTypes.includes(t) || missingOptTypes.includes(t)) return true;
    // A lead tied to the focused part (e.g. the USB cable of the keyboard or mouse) is only
    // satisfied by a connection that actually involves that part.
    if (focusedCompId && ["usb", "hdmi", "displayport", "audio_35mm", "ethernet"].includes(t)) {
      return !payload.state.connections.some((c) => c.type === t && (c.from === focusedCompId || c.to === focusedCompId));
    }
    return !payload.state.connections.some((c) => c.type === t);
  };
  const missingForStep = focused && !focused.done ? stepCables.filter(isCableMissing) : [];

  return (
    <aside className="flex h-full min-h-0 flex-col border-l border-white/8 bg-[#0a1120]/90">
      <div className="flex gap-1 border-b border-white/8 p-2">
        {([
          ["guide", "Instructions"],
          ["component", "Component"],
          ["diagnostics", `Diagnostics${issueCount ? ` (${issueCount})` : ""}`],
        ] as [Tab, string][]).map(([key, label]) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`flex-1 rounded-md px-2 py-1.5 text-[11.5px] font-medium transition ${tab === key ? "bg-cyan-400/15 text-cyan-200" : "text-slate-400 hover:bg-white/5 hover:text-slate-200"} ${key === "diagnostics" && issueCount && tab !== key ? "text-amber-300" : ""}`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "guide" && focused && focusedWs && (
        <div className="min-h-0 flex-1 overflow-y-auto p-3.5">
          {guide.completed >= guide.total && (
            <div className="mb-3 rounded-xl border border-emerald-500/40 bg-emerald-500/[0.08] p-3">
              <div className="flex items-center gap-2">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500/25 text-[13px] text-emerald-300">✓</span>
                <div>
                  <div className="text-[13px] font-semibold text-emerald-100">Assembly complete — system built and booted</div>
                  <div className="text-[11px] text-emerald-200/70">All {guide.total} steps across {guide.workshops.length} workshops are finished.</div>
                </div>
              </div>
              <div className="mt-2.5 grid grid-cols-3 gap-2 text-center">
                <div className="rounded-lg border border-white/10 bg-white/[0.03] px-2 py-1.5">
                  <div className="mono text-base font-semibold text-emerald-200">{guide.score}<span className="text-[10px] text-slate-500">/100</span></div>
                  <div className="text-[10px] text-slate-500">Assembly score</div>
                </div>
                <div className="rounded-lg border border-white/10 bg-white/[0.03] px-2 py-1.5">
                  <div className="mono text-base font-semibold text-slate-100">{guide.completed}/{guide.total}</div>
                  <div className="text-[10px] text-slate-500">Steps done</div>
                </div>
                <div className="rounded-lg border border-white/10 bg-white/[0.03] px-2 py-1.5">
                  <div className="mono text-base font-semibold text-slate-100">{guide.mistakes}</div>
                  <div className="text-[10px] text-slate-500">Incorrect attempts</div>
                </div>
              </div>
            </div>
          )}
          <div className="mb-2 flex items-center justify-between gap-2">
            <div className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-cyan-300">Workshop {focusedWs.number} of {guide.workshops.length} · {focusedWs.title}</div>
            <span className="mono shrink-0 text-[10.5px] text-slate-500">Step {focused.index + 1}/{focusedWs.total}</span>
          </div>
          <h2 className="text-[17px] font-semibold leading-snug text-white">{focused.title}</h2>
          <p className="mt-1.5 text-[13px] leading-relaxed text-slate-200">{focused.short}</p>
          <p className="mt-2 text-[12px] leading-relaxed text-slate-400">{focused.detail}</p>

          {/* Validation status */}
          <div className={`mt-3 rounded-lg border px-3 py-2 text-[11.5px] leading-relaxed ${
            focused.done ? "border-emerald-500/30 bg-emerald-500/[0.07] text-emerald-200"
              : focused.confirm && !focused.available ? "border-amber-500/30 bg-amber-500/[0.06] text-amber-200"
              : "border-cyan-500/25 bg-cyan-500/[0.05] text-cyan-100"
          }`}>
            <div className="mb-0.5 text-[10px] font-semibold uppercase tracking-[0.14em] opacity-70">{focused.done ? "Validation · completed" : "Validation status"}</div>
            {focused.note || (focused.done ? "Completed." : "Follow the instructions and use the 3D workshop.")}
          </div>

          {/* Actions for the step */}
          <div className="mt-2.5 flex flex-wrap gap-2">
            {focused.confirm && !focused.done && (
              <button className="btn-primary !px-3 !py-1.5 text-[12px]" disabled={!focused.available || busy} onClick={() => onConfirm(focused)}>
                {focused.confirmLabel || "Confirm step"}
              </button>
            )}
            {focused.link && (
              <Link to={focused.link.to} className="btn-ghost !px-3 !py-1.5 text-[12px]">{focused.link.label} →</Link>
            )}
            {focused.anchor && (
              <button className="btn-ghost !px-3 !py-1.5 text-[12px]" onClick={() => onLocate(focused)}>Locate in 3D</button>
            )}
          </div>

          {/* Error feedback */}
          {errorNotice && (
            <div className="mt-3 rounded-xl border border-rose-500/40 bg-rose-500/[0.08] p-3 text-[12px]" role="alert">
              <div className="flex items-center justify-between gap-2">
                <div className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-rose-300">Action rejected{errorNotice.code ? ` · ${errorNotice.code}` : ""}</div>
                <button className="text-[10.5px] text-rose-200/70 hover:text-white" onClick={() => setNotice(null)}>Dismiss</button>
              </div>
              {errorComp && (
                <div className="mt-1.5 flex items-center gap-2 text-rose-100">
                  <CatIcon category={errorComp.category} className="h-4 w-4" />
                  <span className="font-medium">{errorComp.name}</span>
                  <span className="text-[10.5px] text-rose-200/70">· {categoryLabel(errorComp.category)}</span>
                </div>
              )}
              <div className="mt-1.5 text-rose-100">{errorNotice.text}</div>
              {errorNotice.detail && <div className="mt-1 text-rose-200/85"><span className="font-medium">How to fix: </span>{errorNotice.detail}</div>}
              {!errorNotice.detail && focused && <div className="mt-1 text-rose-200/85"><span className="font-medium">How to fix: </span>Follow the current step — {focused.short}</div>}
              <div className="mt-2 flex flex-wrap gap-1.5">
                {errorNotice.anchor && (
                  <button className="rounded-md bg-rose-500/20 px-2.5 py-1 text-[11px] font-medium text-rose-100 hover:bg-rose-500/30" onClick={() => { locate(errorNotice.anchor as string); }}>
                    Highlight area in 3D
                  </button>
                )}
                <button className="rounded-md bg-white/8 px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:bg-white/15" onClick={() => setNotice(null)}>Try again</button>
              </div>
            </div>
          )}

          {/* Component to install */}
          {focused.category && !focused.done && (
            <div className="mt-3 flex items-center gap-3 rounded-xl border border-white/8 bg-white/[0.02] p-2.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-cyan-400/30 bg-cyan-400/10 text-cyan-200">
                <CatIcon category={focused.category} className="h-6 w-6" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">Component to install</div>
                <div className="truncate text-[12.5px] font-medium text-slate-100">{categoryLabel(focused.category)}</div>
                <div className="truncate text-[10.5px] text-slate-500">{catalog.filter((c) => c.category === focused.category).length} option(s) in the inventory</div>
              </div>
              <button className="btn-ghost shrink-0 !px-2 !py-1 text-[11px]" onClick={() => onSwitchArea("bench")} title="Open the hardware inventory filter">Find</button>
            </div>
          )}

          {/* Cables to connect */}
          {stepCables.length > 0 && !focused.done && (
            <div className="mt-3">
              <div className="panel-title mb-1.5">Cables for this step</div>
              <div className="space-y-1">
                {stepCables.map((t) => {
                  const missing = missingForStep.includes(t);
                  const req = (payload.cables.missing_required || []).some((m) => m.cable_type === t) || ((focused.category === "keyboard" || focused.category === "mouse") && t === "usb");
                  return (
                    <div key={t} className={`flex items-center justify-between gap-2 rounded-md border px-2 py-1.5 text-[11.5px] ${missing ? "border-white/8 bg-white/[0.02]" : "border-emerald-500/25 bg-emerald-500/[0.05]"}`}>
                      <div className="min-w-0">
                        <div className="truncate text-slate-200">{CABLE_DEFS[t]?.label || t}</div>
                        <div className="text-[10px] text-slate-500">{missing ? (req ? "Required · not connected" : "Recommended · not connected") : "Connected"}</div>
                      </div>
                      {missing ? (
                        <button
                          className={`shrink-0 rounded px-2 py-0.5 text-[10.5px] font-medium ${activeCable === t ? "bg-cyan-400 text-slate-950" : "bg-white/8 text-cyan-200 hover:bg-white/15"}`}
                          onClick={() => { setActiveCable(activeCable === t ? null : t); }}
                        >
                          {activeCable === t ? "Selected" : "Connect"}
                        </button>
                      ) : <span className="shrink-0 text-[10px] font-medium text-emerald-400">OK</span>}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Help blocks */}
          <div className="mt-4 space-y-2.5">
            <div>
              <div className="panel-title mb-1">Correct installation location</div>
              <p className="text-[11.5px] leading-relaxed text-slate-300">{focused.help.location}</p>
            </div>
            <div>
              <div className="panel-title mb-1">Technical information</div>
              <p className="text-[11.5px] leading-relaxed text-slate-300">{focused.help.tech}</p>
            </div>
            <div className="rounded-lg border border-amber-500/25 bg-amber-500/[0.05] p-2.5">
              <div className="mb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-amber-300">Safety precautions</div>
              <p className="text-[11.5px] leading-relaxed text-amber-100/90">{focused.help.safety}</p>
            </div>
            <div>
              <div className="panel-title mb-1">Common mistakes</div>
              <ul className="space-y-1 text-[11.5px] leading-relaxed text-slate-400">
                {focused.help.mistakes.map((m, i) => (
                  <li key={i} className="flex gap-2"><span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-rose-400/80" /><span>{m}</span></li>
                ))}
              </ul>
            </div>
          </div>

          {/* Workshop checklist */}
          <div className="mt-4 border-t border-white/8 pt-3">
            <div className="panel-title mb-1.5">{focusedWs.title} · {focusedWs.completed}/{focusedWs.total} completed</div>
            <ol className="space-y-1">
              {focusedWs.steps.map((s) => (
                <li key={s.id}>
                  <button
                    onClick={() => { onFocus(s.id); onSwitchArea(s.area); }}
                    className={`flex w-full items-center gap-2 rounded-md px-2 py-1 text-left text-[11.5px] transition ${s.id === focused.id ? "bg-cyan-400/10 text-cyan-100" : s.done ? "text-slate-400 hover:bg-white/5" : "text-slate-300 hover:bg-white/5"}`}
                  >
                    <span className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border text-[9px] ${s.done ? "border-emerald-500/50 bg-emerald-500/20 text-emerald-300" : s.id === focused.id ? "border-cyan-400 text-cyan-300" : "border-white/15 text-transparent"}`}>{s.done ? "✓" : ""}</span>
                    <span className="truncate">{s.index + 1}. {s.title}</span>
                  </button>
                </li>
              ))}
            </ol>
          </div>
        </div>
      )}

      {tab === "guide" && !focused && (
        <div className="flex-1 p-6 text-center text-xs text-slate-500">All guided steps are complete. Take a look at the diagnostics or generate a report.</div>
      )}

      {tab === "component" && (
        <div className="min-h-0 flex-1 overflow-y-auto p-3.5">
          {!comp && <div className="py-10 text-center text-xs text-slate-500">Select a component in the 3D workspace or in the hardware inventory to inspect it.</div>}
          {comp && (
            <div className="space-y-3.5">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-semibold text-white">{comp.name}</div>
                    <div className="mt-0.5 text-xs text-slate-500">{comp.manufacturer} · {comp.model}</div>
                  </div>
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-cyan-400/25 bg-cyan-400/10 text-cyan-200"><CatIcon category={comp.category} /></div>
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <span className="chip border-white/10 bg-white/5 text-slate-300">{categoryLabel(comp.category)}</span>
                  {info ? <span className="chip border-emerald-500/40 bg-emerald-500/10 text-emerald-300">Installed · {info.slot}</span> : <span className="chip border-slate-500/40 bg-slate-500/10 text-slate-300">Not installed</span>}
                  {comp.price !== null && comp.price !== undefined && <span className="chip border-amber-500/30 bg-amber-500/10 text-amber-200">{formatMoney(comp.price)}</span>}
                </div>
              </div>

              <div>
                <div className="panel-title mb-1.5">Technical specifications</div>
                <dl className="space-y-1 text-[11.5px]">
                  {Object.entries(comp.specs || {}).filter(([, v]) => typeof v !== "object").map(([k, v]) => (
                    <div key={k} className="flex justify-between gap-3 border-b border-white/5 pb-1">
                      <dt className="text-slate-500">{k.replace(/_/g, " ")}</dt>
                      <dd className="text-right text-slate-300">{String(v)}</dd>
                    </div>
                  ))}
                </dl>
                <div className="mt-1.5 text-[10.5px] text-slate-500">{specLine(comp)}</div>
              </div>

              {compatFor.length > 0 && (
                <div>
                  <div className="panel-title mb-1.5">Compatibility results</div>
                  <div className="space-y-1.5">
                    {compatFor.map((r) => (
                      <div key={r.rule} className="rounded-md border border-white/8 bg-white/[0.02] p-2 text-[11px]">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium text-slate-200">{r.title}</span>
                          <span className={`chip ${r.status === "COMPATIBLE" ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300" : r.status === "INCOMPATIBLE" ? "border-rose-500/40 bg-rose-500/10 text-rose-300" : r.status === "WARNING" ? "border-amber-500/40 bg-amber-500/10 text-amber-300" : "border-slate-500/40 bg-slate-500/10 text-slate-300"}`}>{r.status}</span>
                        </div>
                        <div className="mt-1 text-slate-400">{r.message}</div>
                        {r.suggestion && <div className="mt-1 text-cyan-300/80">{r.suggestion}</div>}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {cablesFor.length > 0 && (
                <div>
                  <div className="panel-title mb-1.5">Required connections</div>
                  <ul className="space-y-1 text-[11px]">
                    {cablesFor.map((r, i) => (
                      <li key={i} className="flex items-center justify-between gap-2">
                        <span className="text-slate-300">{r.label}</span>
                        <span className={r.connected ? "text-emerald-400" : r.required ? "text-rose-400" : "text-slate-500"}>{r.connected ? "Connected" : r.required ? "Missing" : "Optional"}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {powerFor && (
                <div className="rounded-md border border-amber-500/20 bg-amber-500/[0.05] px-2.5 py-2 text-[11px] text-amber-200">
                  Power draw: {powerFor.normal_watts}W typical / {powerFor.peak_watts}W peak (estimate)
                </div>
              )}

              <div>
                <div className="panel-title mb-1.5">Installation guidance</div>
                <ol className="list-decimal space-y-1 pl-4 text-[11.5px] text-slate-400">
                  {(INSTALL_GUIDE[comp.category] || ["Install the component into its mounting point."]).map((s, i) => <li key={i}>{s}</li>)}
                </ol>
              </div>

              {info && (
                <button className="btn-danger w-full text-xs" disabled={busy} onClick={() => remove(comp.id)}>Remove component</button>
              )}
            </div>
          )}
        </div>
      )}

      {tab === "diagnostics" && (
        <div className="min-h-0 flex-1 overflow-y-auto p-3.5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="panel-title">Troubleshooting information</div>
            <button className="btn-ghost !px-2.5 !py-1 text-[11px]" disabled={busy} onClick={() => runDiagnostics()}>Run diagnostics</button>
          </div>

          <div className="mb-3 grid grid-cols-3 gap-1.5 text-center">
            <div className="rounded-lg border border-rose-500/25 bg-rose-500/[0.05] px-2 py-1.5"><div className="mono text-sm text-rose-300">{guide.compatIncompatible}</div><div className="text-[10px] text-slate-500">incompatible</div></div>
            <div className="rounded-lg border border-amber-500/25 bg-amber-500/[0.05] px-2 py-1.5"><div className="mono text-sm text-amber-300">{guide.compatWarnings}</div><div className="text-[10px] text-slate-500">warnings</div></div>
            <div className="rounded-lg border border-white/10 bg-white/[0.02] px-2 py-1.5"><div className="mono text-sm text-slate-200">{guide.missingCables}</div><div className="text-[10px] text-slate-500">cables missing</div></div>
          </div>

          {diagList.length > 0 && (
            <div className="mb-3">
              <div className="panel-title mb-1.5">Diagnostics ({diagList.length})</div>
              <div className="space-y-2">
                {diagList.map((d, i) => (
                  <div key={`${d.code}-${i}`} className="rounded-lg border border-rose-500/25 bg-rose-500/[0.04] p-2.5 text-[11.5px]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-rose-100">{d.title}</span>
                      <span className="chip border-rose-500/40 bg-rose-500/10 text-rose-300">{d.severity}</span>
                    </div>
                    <div className="mt-1 text-slate-300">{d.cause}</div>
                    {d.evidence && <div className="mt-1 text-[10.5px] text-slate-500">Evidence: {d.evidence}</div>}
                    <ul className="mt-1.5 list-disc space-y-0.5 pl-4 text-[11px] text-cyan-100/85">
                      {d.solution.map((s, j) => <li key={j}>{s}</li>)}
                    </ul>
                    {d.location && (
                      <button className="mt-2 rounded-md bg-white/8 px-2 py-0.5 text-[10.5px] text-cyan-200 hover:bg-white/15" onClick={() => locate(d.location)}>Locate in 3D</button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
          {diagList.length === 0 && (
            <div className="mb-3 rounded-lg border border-white/8 bg-white/[0.02] p-2.5 text-[11.5px] text-slate-400">
              No diagnostics recorded yet. Power on the system or click <span className="text-slate-200">Run diagnostics</span> to scan for faults.
            </div>
          )}

          {(payload.compatibility.results || []).filter((r) => r.status === "INCOMPATIBLE" || r.status === "WARNING").length > 0 && (
            <div className="mb-3">
              <div className="panel-title mb-1.5">Compatibility warnings</div>
              <div className="space-y-1.5">
                {(payload.compatibility.results || []).filter((r) => r.status === "INCOMPATIBLE" || r.status === "WARNING").map((r) => (
                  <div key={r.rule} className={`rounded-md border p-2 text-[11px] ${r.status === "INCOMPATIBLE" ? "border-rose-500/30 bg-rose-500/[0.05]" : "border-amber-500/30 bg-amber-500/[0.05]"}`}>
                    <div className="flex items-center justify-between gap-2"><span className="font-medium text-slate-100">{r.title}</span><span className={r.status === "INCOMPATIBLE" ? "text-rose-300" : "text-amber-300"}>{r.status}</span></div>
                    <div className="mt-1 text-slate-300">{r.message}</div>
                    {r.suggestion && <div className="mt-1 text-cyan-200/80">{r.suggestion}</div>}
                  </div>
                ))}
              </div>
            </div>
          )}

          {(payload.cables.missing_required || []).length > 0 && (
            <div>
              <div className="panel-title mb-1.5">Missing required cables</div>
              <ul className="space-y-1 text-[11px]">
                {payload.cables.missing_required.map((m, i) => (
                  <li key={i} className="flex items-center justify-between gap-2 rounded-md border border-white/8 bg-white/[0.02] px-2 py-1.5">
                    <span className="text-slate-300">{m.label}</span>
                    <button className="shrink-0 rounded bg-white/8 px-2 py-0.5 text-[10px] text-cyan-200 hover:bg-white/15" onClick={() => setActiveCable(m.cable_type)}>Connect</button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="mt-4 rounded-lg border border-white/8 bg-white/[0.02] p-2.5 text-[11px] leading-relaxed text-slate-400">
            <span className="font-medium text-slate-200">Repair workflow:</span> locate the fault in 3D, remove or reconnect the part, then power on again from the Power-On Testing Station. Fixed faults disappear from this list on the next scan.
          </div>
          <div className="mt-2">
            <Link to="/troubleshooting" className="text-[11px] text-cyan-300 hover:underline">Open the full troubleshooting guide →</Link>
          </div>
        </div>
      )}
    </aside>
  );
}
