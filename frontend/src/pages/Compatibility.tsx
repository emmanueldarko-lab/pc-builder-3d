import { useState } from "react";
import { Link } from "react-router-dom";
import { useActiveBuild } from "../hooks/useActiveBuild";
import { useSim } from "../stores/simulationStore";
import { api } from "../lib/api";
import { Badge, EmptyState, Panel, ProgressBar, SectionTitle, Spinner } from "../components/ui";

export default function Compatibility() {
  const { payload, loading, hasBuild } = useActiveBuild();
  const buildId = useSim((s) => s.buildId);
  const loadBuild = useSim((s) => s.loadBuild);
  const [filter, setFilter] = useState("ALL");
  const [refreshing, setRefreshing] = useState(false);

  if (loading) return <Spinner label="Loading build…" />;
  if (!hasBuild || !payload) {
    return (
      <div>
        <SectionTitle title="Compatibility Checker" subtitle="Evaluate CPU socket, memory, case clearance, PSU capacity, cooling and storage compatibility." />
        <EmptyState title="No active build" description="Open or start a build in the PC Builder to run compatibility checks." action={<Link to="/builder" className="btn-primary">Open PC Builder</Link>} />
      </div>
    );
  }

  const { compatibility, power, thermal } = payload;
  const counts = compatibility.counts || {};
  const results = compatibility.results.filter((r) => filter === "ALL" || r.status === filter);

  const revalidate = async () => {
    setRefreshing(true);
    try {
      await api(`/builds/${buildId}/validate`, { method: "POST", body: JSON.stringify({}) });
      await loadBuild(buildId!);
    } finally {
      setRefreshing(false);
    }
  };

  const statusCls = (s: string) => s === "COMPATIBLE" ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300" : s === "INCOMPATIBLE" ? "border-rose-500/40 bg-rose-500/10 text-rose-300" : s === "WARNING" ? "border-amber-500/40 bg-amber-500/10 text-amber-300" : "border-slate-500/40 bg-slate-500/10 text-slate-300";

  return (
    <div>
      <SectionTitle
        title="Compatibility Checker"
        subtitle={`Compatibility report for "${payload.build.name}" — checks run automatically before and during installation.`}
        right={<div className="flex gap-2"><button className="btn-ghost" disabled={refreshing} onClick={revalidate}>{refreshing ? "Checking…" : "Run compatibility check"}</button><Link to="/builder" className="btn-primary">Open PC Builder</Link></div>}
      />

      <div className="mb-4 grid gap-3 sm:grid-cols-4">
        <div className={`rounded-xl border p-4 sm:col-span-1 ${statusCls(compatibility.overall)}`}>
          <div className="text-[11px] font-semibold uppercase tracking-wider opacity-80">Overall result</div>
          <div className="mt-1 text-lg font-semibold">{compatibility.overall.replace(/_/g, " ")}</div>
          <div className="mt-1 text-[11px] opacity-80">{compatibility.summary}</div>
        </div>
        <div className="panel p-4"><div className="panel-title mb-2">Results breakdown</div><div className="flex flex-wrap gap-1.5"><Badge className="border-emerald-500/30 bg-emerald-500/10 text-emerald-300">{counts.COMPATIBLE || 0} compatible</Badge><Badge className="border-amber-500/30 bg-amber-500/10 text-amber-300">{counts.WARNING || 0} warnings</Badge><Badge className="border-rose-500/30 bg-rose-500/10 text-rose-300">{counts.INCOMPATIBLE || 0} incompatible</Badge><Badge>{counts.UNKNOWN || 0} unknown</Badge></div></div>
        <div className="panel p-4"><div className="panel-title mb-2">Power estimate</div><div className="text-sm text-slate-200"><span className="mono">{power.peak_watts}W</span> peak · <span className="mono">{power.normal_watts}W</span> typical</div><div className="text-[11px] text-slate-400">PSU {power.psu_wattage || "—"}W · recommended {power.recommended_psu_watts}W</div></div>
        <div className="panel p-4"><div className="panel-title mb-2">Thermal estimate</div><div className="text-sm text-slate-200">CPU {thermal.cpu_temp_c ?? "—"}°C · GPU {thermal.gpu_temp_c ?? "—"}°C</div><div className="text-[11px] text-slate-400">Airflow score {thermal.airflow_percent}%</div></div>
      </div>

      <div className="mb-3 flex flex-wrap gap-1">
        {["ALL", "INCOMPATIBLE", "WARNING", "UNKNOWN", "COMPATIBLE"].map((f) => (
          <button key={f} onClick={() => setFilter(f)} className={`rounded-md px-2.5 py-1.5 text-xs font-medium ${filter === f ? "bg-cyan-400/15 text-cyan-200" : "text-slate-400 hover:bg-white/5"}`}>{f === "ALL" ? `All (${compatibility.results.length})` : f.charAt(0) + f.slice(1).toLowerCase()}</button>
        ))}
      </div>

      <div className="space-y-2">
        {results.map((r) => (
          <Panel key={r.rule} className="p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2"><span className="text-sm font-medium text-slate-100">{r.title}</span><Badge className={statusCls(r.status)}>{r.status}</Badge></div>
                <div className="mt-1.5 text-[13px] text-slate-300">{r.message}</div>
                {r.suggestion && <div className="mt-1.5 rounded-md border border-cyan-500/20 bg-cyan-500/[0.05] px-2.5 py-1.5 text-xs text-cyan-200">Suggestion: {r.suggestion}</div>}
              </div>
              <span className="mono shrink-0 text-[10px] text-slate-600">{r.rule}</span>
            </div>
          </Panel>
        ))}
        {results.length === 0 && <div className="py-10 text-center text-sm text-slate-500">No results for this filter.</div>}
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        <Panel title="Power calculation breakdown">
          <div className="p-4">
            <div className="mb-3 text-xs text-slate-400">{power.note}</div>
            <table className="w-full text-xs">
              <thead><tr className="text-left text-slate-500"><th className="pb-2 font-medium">Component</th><th className="pb-2 text-right font-medium">Typical</th><th className="pb-2 text-right font-medium">Peak</th></tr></thead>
              <tbody>
                {power.breakdown.map((b, i) => (
                  <tr key={i} className="border-t border-white/5"><td className="py-1.5 text-slate-300">{b.component}</td><td className="mono py-1.5 text-right text-slate-400">{b.normal_watts}W</td><td className="mono py-1.5 text-right text-amber-300">{b.peak_watts}W</td></tr>
                ))}
                <tr className="border-t border-white/15 font-medium"><td className="py-2 text-slate-200">Total estimate</td><td className="mono py-2 text-right text-slate-200">{power.normal_watts}W</td><td className="mono py-2 text-right text-amber-300">{power.peak_watts}W</td></tr>
              </tbody>
            </table>
            {power.warnings.map((w, i) => <div key={i} className="mt-2 rounded-md border border-amber-500/30 bg-amber-500/[0.06] px-2.5 py-2 text-[11.5px] text-amber-200">{w}</div>)}
          </div>
        </Panel>
        <Panel title="Thermal simulation">
          <div className="space-y-3 p-4 text-xs">
            <div><div className="mb-1 flex justify-between"><span className="text-slate-400">CPU temperature (estimated)</span><span className="mono text-slate-200">{thermal.cpu_temp_c ?? "—"}°C</span></div><ProgressBar value={thermal.cpu_temp_c ? Math.min(100, (thermal.cpu_temp_c / 105) * 100) : 0} /></div>
            <div><div className="mb-1 flex justify-between"><span className="text-slate-400">GPU temperature (estimated)</span><span className="mono text-slate-200">{thermal.gpu_temp_c ?? "—"}°C</span></div><ProgressBar value={thermal.gpu_temp_c ? Math.min(100, (thermal.gpu_temp_c / 100) * 100) : 0} /></div>
            <div><div className="mb-1 flex justify-between"><span className="text-slate-400">Case airflow score</span><span className="mono text-slate-200">{thermal.airflow_percent}%</span></div><ProgressBar value={thermal.airflow_percent} /></div>
            <div className="grid grid-cols-2 gap-2 pt-1 text-slate-300">
              <div>Cooler: {thermal.cooler_type || "none"} {thermal.cooler_capacity_watts ? `(${thermal.cooler_capacity_watts}W)` : ""}</div>
              <div>Cooler connected: {thermal.cooler_connected ? "Yes" : "No"}</div>
              <div>Case fans: {thermal.case_fans_connected}/{thermal.case_fans_installed} connected</div>
              <div>Thermal paste: {thermal.thermal_paste_applied ? "Applied" : "Not applied"}</div>
            </div>
            {thermal.warnings.map((w, i) => <div key={i} className="rounded-md border border-amber-500/30 bg-amber-500/[0.06] px-2.5 py-2 text-[11.5px] text-amber-200">{w}</div>)}
            <div className="text-[11px] text-slate-500">{thermal.note}</div>
          </div>
        </Panel>
      </div>
    </div>
  );
}
