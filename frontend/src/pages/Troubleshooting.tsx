import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api, SEVERITY_STYLES, STATUS_STYLES } from "../lib/api";
import { useSim } from "../stores/simulationStore";
import { useActiveBuild } from "../hooks/useActiveBuild";
import { Badge, EmptyState, Panel, SectionTitle, Spinner } from "../components/ui";
import type { Diagnostic, DiagnosticEvent } from "../types";

interface DiagResponse {
  current: Diagnostic[];
  counts: Record<string, number>;
  blocking_count: number;
  history: DiagnosticEvent[];
}

const SEVERITY_ORDER: Record<string, number> = { CRITICAL: 0, HIGH: 1, MEDIUM: 2, LOW: 3, INFORMATIONAL: 4, WARNING: 2 };

const ANCHOR_LABELS: Record<string, string> = {
  case: "Case / chassis",
  case_power_button: "Case front panel power button",
  motherboard: "Motherboard",
  motherboard_24pin: "Motherboard 24-pin ATX header",
  motherboard_eps: "Motherboard CPU power (EPS) header",
  motherboard_fan_header: "Motherboard fan header",
  motherboard_front_panel: "Motherboard front panel header",
  cpu: "CPU socket",
  cpu_cooler: "CPU cooler",
  cooler: "CPU cooler",
  ram: "DIMM slots",
  gpu: "PCIe x16 slot / graphics card",
  gpu_power: "Graphics card power connectors",
  psu: "Power supply unit",
  storage: "Storage devices",
  storage_m2: "M.2 slot",
  storage_sata: "SATA drive bay",
  fan: "Case fan mount",
  external: "External peripherals",
  monitor: "Monitor",
};

function anchorLabel(anchor?: string | null): string {
  if (!anchor) return "General";
  return ANCHOR_LABELS[anchor] || anchor.replace(/_/g, " ");
}

export default function Troubleshooting() {
  const { hasBuild, loading, payload, buildId } = useActiveBuild();
  const locate = useSim((s) => s.locate);
  const runDiagnostics = useSim((s) => s.runDiagnostics);
  const busy = useSim((s) => s.busy);
  const navigate = useNavigate();
  const [data, setData] = useState<DiagResponse | null>(null);
  const [fetching, setFetching] = useState(false);
  const [filter, setFilter] = useState<string>("ALL");
  const [tab, setTab] = useState<"current" | "history">("current");
  const [retesting, setRetesting] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ kind: "ok" | "warn" | "error"; text: string } | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!buildId) return;
    setFetching(true);
    try {
      const res = await api<DiagResponse>(`/builds/${buildId}/diagnostics`);
      setData(res);
    } catch (e: any) {
      setFeedback({ kind: "error", text: e.message || "Could not load diagnostics." });
    } finally {
      setFetching(false);
    }
  }, [buildId]);

  useEffect(() => {
    if (buildId) void refresh();
  }, [buildId, refresh]);

  const scan = async () => {
    setFeedback(null);
    await runDiagnostics();
    await refresh();
  };

  const current = data?.current || [];
  const history = data?.history || [];

  const filtered = useMemo(() => {
    const list = filter === "ALL" ? current : filter === "BLOCKING" ? current.filter((d) => d.blocks_post) : current.filter((d) => d.severity === filter);
    return [...list].sort((a, b) => (SEVERITY_ORDER[a.severity] ?? 9) - (SEVERITY_ORDER[b.severity] ?? 9));
  }, [current, filter]);

  const eventFor = (code: string): DiagnosticEvent | undefined => history.find((h) => h.code === code && h.status === "OPEN") || history.find((h) => h.code === code);

  const locateIn3D = (anchor: string | undefined) => {
    if (!anchor) {
      navigate("/builder");
      return;
    }
    locate(anchor);
    navigate("/builder");
  };

  const retest = async (code: string) => {
    const ev = eventFor(code);
    if (!buildId) return;
    setRetesting(code);
    setFeedback(null);
    try {
      if (ev) {
        const res = await api<any>(`/builds/${buildId}/diagnostics/${ev.id}/retest`, { method: "POST", body: JSON.stringify({}) });
        setFeedback({ kind: res.outcome === "RESOLVED" ? "ok" : "warn", text: res.message });
      } else {
        const res = await api<any>(`/builds/${buildId}/diagnostics`, { method: "POST", body: JSON.stringify({}) });
        const still = (res.diagnostics || []).find((d: Diagnostic) => d.code === code);
        setFeedback(still ? { kind: "warn", text: `${still.title} is still present. ${still.cause}` } : { kind: "ok", text: "The fault is no longer detected. The repair was successful." });
      }
      await refresh();
    } catch (e: any) {
      setFeedback({ kind: "error", text: e.message || "Retest failed." });
    } finally {
      setRetesting(null);
    }
  };

  if (!hasBuild) {
    return loading ? (
      <div className="flex h-64 items-center justify-center"><Spinner label="Loading build…" /></div>
    ) : (
      <div className="mx-auto max-w-3xl">
        <SectionTitle title="Troubleshooting Centre" subtitle="Diagnose faults, see the evidence, locate the component in 3D and verify your repair." />
        <EmptyState title="No active build" description="Open or start a build in the 3D Builder to diagnose it." action={<Link to="/builder" className="btn-primary">Open PC Builder</Link>} />
      </div>
    );
  }

  const counts = data?.counts || {};
  const blocking = data?.blocking_count ?? 0;

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <SectionTitle
        title="Troubleshooting Centre"
        subtitle="Deterministic diagnosis: each fault lists its cause, the evidence found in your build, the repair steps and its physical location."
        right={
          <div className="flex flex-wrap items-center gap-2">
            <button className="btn-ghost text-xs" disabled={busy || fetching} onClick={() => void scan()}>{busy ? "Scanning…" : "Scan for faults"}</button>
            <Link to="/builder" className="btn-primary text-xs">Open 3D workspace</Link>
          </div>
        }
      />

      {feedback && (
        <div className={`rounded-lg border px-4 py-2.5 text-xs ${feedback.kind === "ok" ? "border-emerald-500/35 bg-emerald-500/[0.07] text-emerald-200" : feedback.kind === "warn" ? "border-amber-500/35 bg-amber-500/[0.07] text-amber-200" : "border-rose-500/35 bg-rose-500/[0.07] text-rose-200"}`}>
          {feedback.text}
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-4">
        <div className={`panel p-4 ${blocking > 0 ? "border-rose-500/30" : "border-emerald-500/20"}`}>
          <div className="panel-title">POST-blocking faults</div>
          <div className={`mt-2 text-2xl font-semibold ${blocking > 0 ? "text-rose-300" : "text-emerald-300"}`}>{blocking}</div>
          <div className="mt-1 text-[11px] text-slate-500">{blocking > 0 ? "The system will not boot until these are fixed." : "Nothing prevents the system from booting."}</div>
        </div>
        <div className="panel p-4">
          <div className="panel-title">Open faults</div>
          <div className="mt-2 text-2xl font-semibold text-amber-300">{current.length}</div>
          <div className="mt-1 text-[11px] text-slate-500">Active issues found by the latest scan.</div>
        </div>
        <div className="panel p-4">
          <div className="panel-title">By severity</div>
          <div className="mt-2 flex flex-wrap gap-1">
            {(["CRITICAL", "HIGH", "MEDIUM", "LOW"] as const).map((s) => (
              <Badge key={s} className={SEVERITY_STYLES[s]}>{s}: {counts[s] ?? current.filter((d) => d.severity === s).length}</Badge>
            ))}
          </div>
          <div className="mt-2 text-[11px] text-slate-500">Counts from the latest scan.</div>
        </div>
        <div className="panel p-4">
          <div className="panel-title">Resolved history</div>
          <div className="mt-2 text-2xl font-semibold text-emerald-300">{history.filter((h) => h.status === "RESOLVED").length}</div>
          <div className="mt-1 text-[11px] text-slate-500">Faults confirmed fixed by a retest.</div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-1.5">
          <button onClick={() => setTab("current")} className={`rounded-lg px-3 py-1.5 text-xs font-medium ${tab === "current" ? "bg-cyan-400/15 text-cyan-200" : "text-slate-400 hover:bg-white/5"}`}>Current faults ({current.length})</button>
          <button onClick={() => setTab("history")} className={`rounded-lg px-3 py-1.5 text-xs font-medium ${tab === "history" ? "bg-cyan-400/15 text-cyan-200" : "text-slate-400 hover:bg-white/5"}`}>History ({history.length})</button>
        </div>
        {tab === "current" && (
          <div className="flex flex-wrap gap-1.5">
            {["ALL", "BLOCKING", "CRITICAL", "HIGH", "MEDIUM", "LOW", "INFORMATIONAL"].map((f) => (
              <button key={f} onClick={() => setFilter(f)} className={`rounded-md px-2.5 py-1 text-[11px] font-medium ${filter === f ? "bg-white/10 text-white" : "text-slate-400 hover:bg-white/5"}`}>
                {f === "ALL" ? "All" : f === "BLOCKING" ? "Blocks POST" : f.charAt(0) + f.slice(1).toLowerCase()}
              </button>
            ))}
          </div>
        )}
      </div>

      {tab === "current" && (
        <div className="space-y-3">
          {fetching && !data && <Spinner label="Running diagnostics…" />}
          {data && filtered.length === 0 && (
            <EmptyState
              title={current.length === 0 ? "No faults detected" : "No faults match this filter"}
              description={current.length === 0 ? "Your build passed every diagnostic check. Run POST in the Testing Lab to confirm it boots." : "Choose a different severity filter to see the other faults."}
              action={current.length === 0 ? <Link to="/testing" className="btn-primary">Open Testing Lab</Link> : undefined}
            />
          )}
          {filtered.map((d) => {
            const key = d.code;
            const open = expanded === key;
            const ev = eventFor(d.code);
            return (
              <div key={key} className={`panel overflow-hidden ${d.blocks_post ? "border-rose-500/25" : ""}`}>
                <div className="flex flex-wrap items-start justify-between gap-3 p-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="mono rounded bg-white/5 px-1.5 py-0.5 text-[11px] text-slate-400">{d.code}</span>
                      <h3 className="text-sm font-semibold text-white">{d.title}</h3>
                      <Badge className={SEVERITY_STYLES[d.severity] || "border-slate-500/40 bg-slate-500/10 text-slate-300"}>{d.severity}</Badge>
                      {d.blocks_post && <Badge className="border-rose-500/40 bg-rose-500/10 text-rose-300">Blocks POST</Badge>}
                      <Badge className="border-white/10 bg-white/5 text-slate-400">{d.stage.replace(/_/g, " ")}</Badge>
                    </div>
                    <p className="mt-2 text-[12.5px] leading-relaxed text-slate-300">{d.cause}</p>
                    <div className="mt-2 rounded-lg border border-white/8 bg-white/[0.02] px-3 py-2 text-[11.5px] text-slate-400">
                      <span className="font-medium text-slate-300">Evidence: </span>{d.evidence}
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-500">
                      <span>Component: <span className="text-slate-300">{d.component_label || "—"}</span></span>
                      <span>Location: <span className="text-slate-300">{anchorLabel(d.location)}</span></span>
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-col gap-1.5">
                    <button className="btn-primary !px-3 !py-1.5 text-[11.5px]" onClick={() => locateIn3D(d.location)}>Locate problem in 3D</button>
                    <button className="btn-amber !px-3 !py-1.5 text-[11.5px]" disabled={retesting === d.code} onClick={() => void retest(d.code)}>
                      {retesting === d.code ? "Testing…" : "Test again"}
                    </button>
                    <button className="btn-ghost !px-3 !py-1.5 text-[11.5px]" onClick={() => setExpanded(open ? null : key)}>
                      {open ? "Hide repair steps" : "Repair steps"}
                    </button>
                  </div>
                </div>
                {open && (
                  <div className="border-t border-white/5 bg-white/[0.015] px-4 py-3">
                    <div className="panel-title mb-2">How to fix it</div>
                    <ol className="list-decimal space-y-1.5 pl-5 text-[12.5px] leading-relaxed text-slate-300">
                      {d.solution.map((s, i) => <li key={i}>{s}</li>)}
                    </ol>
                    <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                      {ev && <span>Event status: <Badge className={STATUS_STYLES[ev.status] || ""}>{ev.status}</Badge></span>}
                      <span>After repairing, press <span className="text-amber-300">Test again</span> to confirm the fault is gone.</span>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {tab === "history" && (
        <Panel title="Diagnostic event history">
          {history.length === 0 ? (
            <div className="px-4 py-6 text-center text-xs text-slate-500">No diagnostic events recorded yet. Scan for faults or run POST to create events.</div>
          ) : (
            <div className="divide-y divide-white/5">
              {history.map((h) => (
                <div key={h.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="mono text-[11px] text-slate-500">{h.code}</span>
                      <span className="text-[12.5px] font-medium text-slate-200">{h.title}</span>
                      <Badge className={SEVERITY_STYLES[h.severity] || ""}>{h.severity}</Badge>
                      <Badge className={STATUS_STYLES[h.status] || ""}>{h.status}</Badge>
                    </div>
                    <div className="mt-1 text-[11px] text-slate-500">
                      First seen {h.createdAt ? new Date(h.createdAt).toLocaleString() : "—"}
                      {h.resolvedAt ? ` · Resolved ${new Date(h.resolvedAt).toLocaleString()}` : ""}
                    </div>
                  </div>
                  <div className="flex shrink-0 gap-1.5">
                    <button className="btn-ghost !px-2.5 !py-1 text-[11px]" onClick={() => locateIn3D(h.location?.anchor)}>Locate</button>
                    <button className="btn-ghost !px-2.5 !py-1 text-[11px]" disabled={retesting === h.code} onClick={() => void retest(h.code)}>
                      {retesting === h.code ? "Testing…" : "Test again"}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Panel>
      )}

      {payload && (
        <div className="text-[11px] text-slate-500">
          Build: <span className="text-slate-300">{payload.build.name}</span> · Mode: {payload.build.mode} · Status: {payload.build.status.replace(/_/g, " ")}
        </div>
      )}
    </div>
  );
}
