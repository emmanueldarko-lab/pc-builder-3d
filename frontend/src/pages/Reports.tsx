import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api, downloadWithAuth, formatDuration, formatMoney, STATUS_STYLES } from "../lib/api";
import { Badge, EmptyState, Panel, SectionTitle, Spinner } from "../components/ui";
import type { BuildSummary, ReportData } from "../types";

interface ReportResponse {
  report: { id: string; buildId: string; createdAt: string; data: ReportData };
}

const CATEGORY_LABELS: Record<string, string> = {
  case: "Case", motherboard: "Motherboard", cpu: "Processor", cooler: "CPU cooler", ram: "Memory", gpu: "Graphics card",
  psu: "Power supply", storage: "Storage", fan: "Case fan", thermal_paste: "Thermal paste", monitor: "Monitor",
  keyboard: "Keyboard", mouse: "Mouse", speaker: "Speakers", network: "Networking", usb_storage: "USB storage",
};

function scoreTone(score: number): string {
  if (score >= 85) return "text-emerald-300 border-emerald-500/40 bg-emerald-500/[0.07]";
  if (score >= 70) return "text-amber-300 border-amber-500/40 bg-amber-500/[0.07]";
  return "text-rose-300 border-rose-500/40 bg-rose-500/[0.07]";
}

export default function Reports() {
  const [params, setParams] = useSearchParams();
  const buildParam = params.get("build");
  const [builds, setBuilds] = useState<BuildSummary[]>([]);
  const [selected, setSelected] = useState<string>(buildParam || "");
  const [report, setReport] = useState<ReportData | null>(null);
  const [createdAt, setCreatedAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [noReport, setNoReport] = useState(false);

  useEffect(() => {
    api<{ items: BuildSummary[] }>("/builds").then((r) => {
      setBuilds(r.items);
      if (!buildParam && r.items.length > 0) setSelected((prev) => prev || r.items[0].id);
    }).catch(() => undefined);
  }, [buildParam]);

  useEffect(() => {
    if (buildParam && buildParam !== selected) setSelected(buildParam);
  }, [buildParam, selected]);

  const loadReport = useCallback(async (id: string) => {
    if (!id) return;
    setLoading(true);
    setError(null);
    setNoReport(false);
    setReport(null);
    try {
      const res = await api<ReportResponse>(`/builds/${id}/report`);
      setReport(res.report.data);
      setCreatedAt(res.report.createdAt);
    } catch (e: any) {
      if (e.status === 404) setNoReport(true);
      else setError(e.message || "Could not load the report.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (selected) void loadReport(selected);
  }, [selected, loadReport]);

  const selectBuild = (id: string) => {
    setSelected(id);
    setParams(id ? { build: id } : {});
  };

  const generate = async () => {
    if (!selected) return;
    setBusy(true);
    setError(null);
    try {
      const res = await api<ReportResponse>(`/builds/${selected}/report`, { method: "POST", body: JSON.stringify({}) });
      setReport(res.report.data);
      setCreatedAt(res.report.createdAt);
      setNoReport(false);
    } catch (e: any) {
      setError(e.message || "Could not generate the report.");
    } finally {
      setBusy(false);
    }
  };

  const downloadPdf = async () => {
    if (!selected) return;
    setBusy(true);
    setError(null);
    try {
      if (noReport) await api(`/builds/${selected}/report`, { method: "POST", body: JSON.stringify({}) });
      await downloadWithAuth(`/builds/${selected}/report/pdf`, `build-report-${selected}.pdf`);
    } catch (e: any) {
      setError(e.message || "Could not download the PDF.");
    } finally {
      setBusy(false);
    }
  };

  const buildName = builds.find((b) => b.id === selected)?.name || report?.build.name || "Build";

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <SectionTitle
        title="Reports"
        subtitle="Generate a full build report covering hardware, compatibility, power, cooling, cables, POST, boot and your performance score. Download it as a PDF."
        right={
          <div className="flex flex-wrap items-center gap-2">
            <select className="input !w-auto !py-1.5 text-xs" value={selected} onChange={(e) => selectBuild(e.target.value)} aria-label="Select build">
              <option value="">Select a build…</option>
              {builds.map((b) => (
                <option key={b.id} value={b.id}>{b.name} ({b.mode})</option>
              ))}
            </select>
            <button className="btn-ghost text-xs" disabled={!selected || busy} onClick={() => void generate()}>{busy ? "Working…" : report ? "Regenerate report" : "Generate report"}</button>
            <button className="btn-primary text-xs" disabled={!selected || busy} onClick={() => void downloadPdf()}>Download PDF</button>
          </div>
        }
      />

      {error && <div className="rounded-lg border border-rose-500/35 bg-rose-500/[0.07] px-4 py-2.5 text-xs text-rose-200">{error}</div>}

      {!selected && (
        <EmptyState title="Choose a build" description="Select one of your builds above, or open My Builds to see all saved builds." action={<Link to="/builds" className="btn-primary">Go to My Builds</Link>} />
      )}

      {selected && loading && <div className="flex h-48 items-center justify-center"><Spinner label="Loading report…" /></div>}

      {selected && !loading && noReport && (
        <EmptyState
          title={`No report generated for ${buildName} yet`}
          description="A report snapshots the current state of the build: installed hardware, compatibility, power, cooling, cables, POST and score. Generate one now."
          action={<button className="btn-primary" disabled={busy} onClick={() => void generate()}>{busy ? "Generating…" : "Generate report"}</button>}
        />
      )}

      {selected && !loading && report && (
        <div className="space-y-4">
          {/* Header */}
          <div className={`rounded-xl border p-5 ${scoreTone(report.score)}`}>
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-[0.16em] opacity-70">Build report</div>
                <h2 className="mt-1 text-xl font-semibold text-white">{report.build.name}</h2>
                <div className="mt-1 text-xs opacity-80">
                  {report.build.user} · {report.build.mode} mode · {report.build.completion_status.replace(/_/g, " ")} · Generated {new Date(report.build.generated_at || createdAt || Date.now()).toLocaleString()}
                </div>
              </div>
              <div className="text-right">
                <div className="text-4xl font-semibold text-white">{report.score}<span className="text-base font-normal opacity-70"> / {report.performance.max_score}</span></div>
                <div className="text-[11px] opacity-75">Overall assembly score</div>
              </div>
            </div>
          </div>

          {/* Performance */}
          <Panel title="Performance & scoring">
            <div className="grid gap-4 p-4 md:grid-cols-2">
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {[
                  ["Successful installs", report.performance.successful_installs],
                  ["Mistakes", report.performance.mistakes],
                  ["Connection errors", report.performance.connection_errors],
                  ["Compatibility errors", report.performance.compatibility_errors],
                  ["Build time", formatDuration(report.performance.elapsed_seconds)],
                  ["Hardware cost", formatMoney(report.hardware_total_price)],
                ].map(([k, v]) => (
                  <div key={k as string} className="rounded-lg border border-white/8 bg-white/[0.02] px-3 py-2">
                    <div className="text-[10.5px] uppercase tracking-wider text-slate-500">{k}</div>
                    <div className="mono mt-1 text-sm text-slate-100">{v}</div>
                  </div>
                ))}
              </div>
              <div>
                <div className="panel-title mb-2">Score deductions</div>
                {report.performance.deductions.length === 0 ? (
                  <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/[0.05] px-3 py-2 text-xs text-emerald-200">No deductions — a clean assembly.</div>
                ) : (
                  <div className="space-y-1">
                    {report.performance.deductions.map((d, i) => (
                      <div key={i} className="flex items-center justify-between rounded-md border border-white/8 bg-white/[0.02] px-3 py-1.5 text-[12px]">
                        <span className="text-slate-300">{d.reason}</span>
                        <span className="mono text-rose-300">−{d.points}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </Panel>

          {/* Hardware */}
          <Panel title={`Installed hardware (${formatMoney(report.hardware_total_price)})`}>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[12px]">
                <thead className="text-[10.5px] uppercase tracking-wider text-slate-500">
                  <tr className="border-b border-white/8">
                    <th className="px-4 py-2">Category</th>
                    <th className="px-4 py-2">Component</th>
                    <th className="px-4 py-2">Slot</th>
                    <th className="px-4 py-2 text-right">Price</th>
                  </tr>
                </thead>
                <tbody>
                  {Object.entries(report.hardware).flatMap(([cat, list]) =>
                    list.map((h, i) => (
                      <tr key={`${cat}-${h.id}-${i}`} className="border-b border-white/5">
                        <td className="px-4 py-2 text-slate-500">{i === 0 ? CATEGORY_LABELS[cat] || cat.replace(/_/g, " ") : ""}</td>
                        <td className="px-4 py-2 text-slate-200">{h.name} <span className="text-slate-500">· {h.manufacturer}</span></td>
                        <td className="px-4 py-2 text-slate-500">{h.slot}</td>
                        <td className="mono px-4 py-2 text-right text-slate-300">{formatMoney(h.price)}</td>
                      </tr>
                    ))
                  )}
                  {Object.keys(report.hardware).length === 0 && (
                    <tr><td colSpan={4} className="px-4 py-6 text-center text-xs text-slate-500">No components were installed when this report was generated.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </Panel>

          <div className="grid gap-4 lg:grid-cols-2">
            {/* Compatibility */}
            <Panel title={`Compatibility — ${report.compatibility.overall.replace(/_/g, " ")}`}>
              <div className="max-h-80 space-y-1.5 overflow-y-auto p-3">
                {report.compatibility.results.length === 0 && <div className="px-1 py-4 text-xs text-slate-500">No compatibility rules applied.</div>}
                {report.compatibility.results.map((r) => (
                  <div key={r.rule} className="rounded-lg border border-white/8 bg-white/[0.02] px-3 py-2 text-[11.5px]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-slate-200">{r.title}</span>
                      <Badge className={STATUS_STYLES[r.status] || ""}>{r.status}</Badge>
                    </div>
                    <div className="mt-1 text-slate-400">{r.message}</div>
                  </div>
                ))}
              </div>
            </Panel>

            {/* Power */}
            <Panel title="Power analysis">
              <div className="space-y-2 p-4 text-[12px]">
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {[
                    ["Typical", `${report.power.normal_watts} W`],
                    ["Peak", `${report.power.peak_watts} W`],
                    ["Recommended PSU", `${report.power.recommended_psu_watts} W`],
                    ["Installed PSU", report.power.psu_wattage ? `${report.power.psu_wattage} W` : "None"],
                  ].map(([k, v]) => (
                    <div key={k} className="rounded-lg border border-white/8 bg-white/[0.02] px-3 py-2">
                      <div className="text-[10.5px] uppercase tracking-wider text-slate-500">{k}</div>
                      <div className="mono mt-1 text-slate-100">{v}</div>
                    </div>
                  ))}
                </div>
                <div className="flex items-center gap-2 text-[11.5px]">
                  <span className="text-slate-500">Status:</span>
                  <Badge className={report.power.status === "OK" ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300" : report.power.status === "WARNING" ? "border-amber-500/40 bg-amber-500/10 text-amber-300" : "border-rose-500/40 bg-rose-500/10 text-rose-300"}>{report.power.status}</Badge>
                  <span className="text-slate-400">{report.power.note}</span>
                </div>
                {(report.power.warnings || []).map((w, i) => <div key={i} className="text-[11.5px] text-amber-300">· {w}</div>)}
                <div className="mt-2 max-h-48 overflow-y-auto rounded-lg border border-white/8">
                  <table className="w-full text-left text-[11.5px]">
                    <thead className="text-[10px] uppercase tracking-wider text-slate-500">
                      <tr className="border-b border-white/8"><th className="px-3 py-1.5">Component</th><th className="px-3 py-1.5 text-right">Typical</th><th className="px-3 py-1.5 text-right">Peak</th></tr>
                    </thead>
                    <tbody>
                      {report.power.breakdown.map((b, i) => (
                        <tr key={i} className="border-b border-white/5">
                          <td className="px-3 py-1.5 text-slate-300">{b.component}</td>
                          <td className="mono px-3 py-1.5 text-right text-slate-400">{b.normal_watts} W</td>
                          <td className="mono px-3 py-1.5 text-right text-slate-300">{b.peak_watts} W</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </Panel>

            {/* Cooling */}
            <Panel title="Cooling & thermal">
              <div className="space-y-2 p-4 text-[12px]">
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {[
                    ["CPU temp", report.cooling.cpu_temp_c !== null ? `${report.cooling.cpu_temp_c} °C` : "—"],
                    ["GPU temp", report.cooling.gpu_temp_c !== null ? `${report.cooling.gpu_temp_c} °C` : "—"],
                    ["Airflow", `${report.cooling.airflow_percent}%`],
                    ["Case fans", `${report.cooling.case_fans_connected}/${report.cooling.case_fans_installed}`],
                  ].map(([k, v]) => (
                    <div key={k} className="rounded-lg border border-white/8 bg-white/[0.02] px-3 py-2">
                      <div className="text-[10.5px] uppercase tracking-wider text-slate-500">{k}</div>
                      <div className="mono mt-1 text-slate-100">{v}</div>
                    </div>
                  ))}
                </div>
                <div className="text-[11.5px] text-slate-400">
                  Cooler: <span className="text-slate-200">{report.cooling.cooler_type || "—"}</span> ({report.cooling.cooler_capacity_watts ?? "—"} W capacity, {report.cooling.cooler_connected ? "connected" : "not connected"}) · Thermal paste: {report.cooling.thermal_paste_applied ? "applied" : "not applied"} · Status: <span className="text-slate-200">{report.cooling.status}</span>
                </div>
                {(report.cooling.warnings || []).map((w, i) => <div key={i} className="text-[11.5px] text-amber-300">· {w}</div>)}
              </div>
            </Panel>

            {/* Cables */}
            <Panel title={`Cables — ${report.cables.required_connected}/${report.cables.required_total} required connected`}>
              <div className="space-y-2 p-4 text-[11.5px]">
                {report.cables.missing_required.length === 0 ? (
                  <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/[0.05] px-3 py-2 text-emerald-200">All required cables were connected.</div>
                ) : (
                  <div>
                    <div className="mb-1 font-medium text-rose-300">Missing required cables</div>
                    <ul className="space-y-1">
                      {report.cables.missing_required.map((c, i) => <li key={i} className="text-rose-200/90">· {c.label} <span className="text-slate-500">({c.purpose})</span></li>)}
                    </ul>
                  </div>
                )}
                {report.cables.missing_optional.length > 0 && (
                  <div>
                    <div className="mb-1 font-medium text-slate-400">Optional cables not connected</div>
                    <ul className="space-y-1">
                      {report.cables.missing_optional.map((c, i) => <li key={i} className="text-slate-500">· {c.label}</li>)}
                    </ul>
                  </div>
                )}
                <div className="text-slate-500">Total cables connected: <span className="text-slate-300">{report.cables.connections.length}</span></div>
              </div>
            </Panel>
          </div>

          {/* POST & boot */}
          <Panel title="POST & boot">
            <div className="grid gap-4 p-4 md:grid-cols-[minmax(0,1fr)_300px]">
              <div className="space-y-1.5">
                {report.post.stages.map((s, i) => (
                  <div key={s.id} className="flex items-center justify-between gap-3 rounded-lg border border-white/8 bg-white/[0.02] px-3 py-2 text-[12px]">
                    <div className="flex items-center gap-2.5">
                      <span className="mono text-[10.5px] text-slate-500">{String(i + 1).padStart(2, "0")}</span>
                      <span className="text-slate-200">{s.label}</span>
                    </div>
                    <Badge className={STATUS_STYLES[s.status] || ""}>{s.status}</Badge>
                  </div>
                ))}
              </div>
              <div className="space-y-2 text-[12px]">
                <div className="rounded-lg border border-white/8 bg-white/[0.02] p-3">
                  <div className="panel-title mb-1">POST result</div>
                  <Badge className={STATUS_STYLES[report.post.result] || ""}>{report.post.result.replace(/_/g, " ")}</Badge>
                  <div className="mt-2 text-[11.5px] text-slate-400">{report.post.summary}</div>
                </div>
                <div className="rounded-lg border border-white/8 bg-white/[0.02] p-3">
                  <div className="panel-title mb-1">Boot</div>
                  <Badge className={STATUS_STYLES[report.boot.status] || ""}>{report.boot.status.replace(/_/g, " ")}</Badge>
                  <div className="mt-2 text-[11.5px] text-slate-400">{report.boot.message}</div>
                </div>
                {report.diagnostics.length > 0 && (
                  <div className="rounded-lg border border-rose-500/20 bg-rose-500/[0.04] p-3">
                    <div className="panel-title mb-1">Diagnostics recorded</div>
                    <ul className="space-y-1">
                      {report.diagnostics.map((d, i) => (
                        <li key={i} className="flex items-center justify-between gap-2 text-[11.5px]">
                          <span className="text-slate-300"><span className="mono mr-1.5 text-slate-500">{d.code}</span>{d.title}</span>
                          <span className={d.status === "RESOLVED" ? "text-emerald-300" : "text-rose-300"}>{d.status}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </div>
          </Panel>
        </div>
      )}
    </div>
  );
}
