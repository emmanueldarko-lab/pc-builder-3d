import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, formatDuration, formatMoney, STATUS_STYLES } from "../lib/api";
import { useSim } from "../stores/simulationStore";
import { Badge, EmptyState, Modal, Panel, SectionTitle, Spinner } from "../components/ui";
import type { BuildPayload, BuildSummary } from "../types";

const STATUS_LABELS: Record<string, string> = {
  in_progress: "In progress",
  post_failed: "POST failed",
  post_passed: "POST passed",
  booted: "Booted",
  completed: "Completed",
};

function BuildCompare({ a, b, onClose }: { a: BuildPayload; b: BuildPayload; onClose: () => void }) {
  const catalog = useSim((s) => s.catalog);
  const nameOf = (id: string) => catalog.find((c) => c.id === id)?.name || id;
  const priceOf = (id: string) => catalog.find((c) => c.id === id)?.price || 0;
  const total = (p: BuildPayload) => Object.keys(p.state.installed).reduce((sum, id) => sum + priceOf(id), 0);

  const rows: { label: string; a: string; b: string }[] = [
    { label: "Mode", a: a.build.mode, b: b.build.mode },
    { label: "Status", a: STATUS_LABELS[a.build.status] || a.build.status, b: STATUS_LABELS[b.build.status] || b.build.status },
    { label: "Components installed", a: String(Object.keys(a.state.installed).length), b: String(Object.keys(b.state.installed).length) },
    { label: "Cables connected", a: `${a.state.connections.length}`, b: `${b.state.connections.length}` },
    { label: "Required cables", a: `${a.cables.required_connected}/${a.cables.required_total}`, b: `${b.cables.required_connected}/${b.cables.required_total}` },
    { label: "Compatibility", a: a.compatibility.overall, b: b.compatibility.overall },
    { label: "Estimated peak power", a: `${a.power.peak_watts} W`, b: `${b.power.peak_watts} W` },
    { label: "Power status", a: `${a.power.status} (${a.power.psu_wattage || "no"}W PSU)`, b: `${b.power.status} (${b.power.psu_wattage || "no"}W PSU)` },
    { label: "CPU temperature estimate", a: a.thermal.cpu_temp_c !== null ? `${a.thermal.cpu_temp_c} °C` : "—", b: b.thermal.cpu_temp_c !== null ? `${b.thermal.cpu_temp_c} °C` : "—" },
    { label: "Airflow", a: `${a.thermal.airflow_percent}%`, b: `${b.thermal.airflow_percent}%` },
    { label: "Mistakes", a: String(a.state.stats.mistakes || 0), b: String(b.state.stats.mistakes || 0) },
    { label: "Build time", a: formatDuration(a.state.stats.elapsedSeconds || 0), b: formatDuration(b.state.stats.elapsedSeconds || 0) },
    { label: "Total hardware cost", a: formatMoney(total(a)), b: formatMoney(total(b)) },
  ];

  const cats = Array.from(new Set([...Object.keys(a.state.installed), ...Object.keys(b.state.installed)]));
  void cats;

  return (
    <Modal open onClose={onClose} title="Compare builds" wide>
      <div className="mb-3 grid grid-cols-[140px_minmax(0,1fr)_minmax(0,1fr)] gap-2 text-xs">
        <div />
        <div className="rounded-lg border border-cyan-500/25 bg-cyan-500/[0.05] px-3 py-2 font-semibold text-cyan-200">{a.build.name}</div>
        <div className="rounded-lg border border-violet-500/25 bg-violet-500/[0.05] px-3 py-2 font-semibold text-violet-200">{b.build.name}</div>
      </div>
      <div className="overflow-hidden rounded-lg border border-white/8">
        {rows.map((r, i) => (
          <div key={r.label} className={`grid grid-cols-[140px_minmax(0,1fr)_minmax(0,1fr)] gap-2 px-3 py-2 text-[12px] ${i % 2 ? "bg-white/[0.02]" : ""}`}>
            <div className="text-slate-500">{r.label}</div>
            <div className="text-slate-200">{r.a}</div>
            <div className="text-slate-200">{r.b}</div>
          </div>
        ))}
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-2">
        {[a, b].map((p, idx) => (
          <div key={p.build.id} className="rounded-lg border border-white/8 bg-white/[0.02] p-3">
            <div className="panel-title mb-2">{idx === 0 ? "A" : "B"} · {p.build.name} — installed parts</div>
            {Object.keys(p.state.installed).length === 0 ? (
              <div className="text-[11.5px] text-slate-500">No components installed.</div>
            ) : (
              <ul className="space-y-1 text-[11.5px]">
                {Object.entries(p.state.installed).map(([id, info]) => (
                  <li key={id} className="flex justify-between gap-2">
                    <span className="truncate text-slate-300">{nameOf(id)}</span>
                    <span className="shrink-0 text-slate-500">{info.slot}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ))}
      </div>
      <div className="mt-4 flex justify-end"><button className="btn-primary text-xs" onClick={onClose}>Close</button></div>
    </Modal>
  );
}

export default function MyBuilds() {
  const [items, setItems] = useState<BuildSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [modeFilter, setModeFilter] = useState("all");
  const [renaming, setRenaming] = useState<BuildSummary | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [deleting, setDeleting] = useState<BuildSummary | null>(null);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareData, setCompareData] = useState<[BuildPayload, BuildPayload] | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const navigate = useNavigate();
  const loadBuild = useSim((s) => s.loadBuild);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api<{ items: BuildSummary[] }>("/builds");
      setItems(res.items);
    } catch (e: any) {
      setError(e.message || "Could not load builds.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const filtered = useMemo(
    () =>
      items.filter((b) => {
        if (modeFilter !== "all" && b.mode !== modeFilter) return false;
        if (query && !b.name.toLowerCase().includes(query.toLowerCase())) return false;
        return true;
      }),
    [items, modeFilter, query]
  );

  const open = async (b: BuildSummary) => {
    await loadBuild(b.id);
    localStorage.setItem("pcbuilder3d.lastBuild", b.id);
    navigate("/builder");
  };

  const duplicate = async (b: BuildSummary) => {
    setBusyId(b.id);
    try {
      await api(`/builds/${b.id}/duplicate`, { method: "POST", body: JSON.stringify({}) });
      await load();
    } catch (e: any) {
      setError(e.message || "Could not duplicate build.");
    } finally {
      setBusyId(null);
    }
  };

  const confirmRename = async () => {
    if (!renaming) return;
    const name = renameValue.trim();
    if (name.length < 2) {
      setError("Build name must be at least 2 characters.");
      return;
    }
    setBusyId(renaming.id);
    try {
      await api(`/builds/${renaming.id}`, { method: "PUT", body: JSON.stringify({ name }) });
      setRenaming(null);
      await load();
    } catch (e: any) {
      setError(e.message || "Could not rename build.");
    } finally {
      setBusyId(null);
    }
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    setBusyId(deleting.id);
    try {
      await api(`/builds/${deleting.id}`, { method: "DELETE" });
      if (localStorage.getItem("pcbuilder3d.lastBuild") === deleting.id) localStorage.removeItem("pcbuilder3d.lastBuild");
      if (useSim.getState().buildId === deleting.id) useSim.setState({ buildId: null, payload: null });
      setCompareIds((ids) => ids.filter((id) => id !== deleting.id));
      setDeleting(null);
      await load();
    } catch (e: any) {
      setError(e.message || "Could not delete build.");
    } finally {
      setBusyId(null);
    }
  };

  const toggleCompare = (id: string) => {
    setCompareIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : prev.length >= 2 ? [prev[1], id] : [...prev, id]));
  };

  const runCompare = async () => {
    if (compareIds.length !== 2) return;
    setBusyId("compare");
    try {
      const [a, b] = await Promise.all(compareIds.map((id) => api<BuildPayload>(`/builds/${id}`)));
      setCompareData([a, b]);
    } catch (e: any) {
      setError(e.message || "Could not load builds for comparison.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <SectionTitle
        title="My Builds"
        subtitle="Every build you have started is saved automatically. Reopen, rename, duplicate, compare or delete them."
        right={
          <div className="flex flex-wrap items-center gap-2">
            {compareIds.length > 0 && (
              <button className="btn-ghost text-xs" disabled={compareIds.length !== 2 || busyId === "compare"} onClick={() => void runCompare()}>
                {busyId === "compare" ? "Loading…" : `Compare selected (${compareIds.length}/2)`}
              </button>
            )}
            <button className="btn-primary text-xs" onClick={() => navigate("/builder")}>New build in 3D Builder</button>
          </div>
        }
      />

      {error && <div className="rounded-lg border border-rose-500/35 bg-rose-500/[0.07] px-4 py-2.5 text-xs text-rose-200">{error}</div>}

      <div className="flex flex-wrap items-center gap-2">
        <input className="input max-w-xs !py-1.5 text-xs" placeholder="Search builds…" value={query} onChange={(e) => setQuery(e.target.value)} />
        {["all", "practice", "advanced"].map((m) => (
          <button key={m} onClick={() => setModeFilter(m)} className={`rounded-lg px-3 py-1.5 text-xs font-medium capitalize transition ${modeFilter === m ? "bg-cyan-400/15 text-cyan-200" : "text-slate-400 hover:bg-white/5"}`}>
            {m === "all" ? "All modes" : `${m} mode`}
          </button>
        ))}
        <span className="ml-auto text-[11px] text-slate-500">{filtered.length} of {items.length} builds</span>
      </div>

      {loading ? (
        <div className="flex h-48 items-center justify-center"><Spinner label="Loading your builds…" /></div>
      ) : filtered.length === 0 ? (
        <EmptyState
          title={items.length === 0 ? "No builds yet" : "No builds match your filters"}
          description={items.length === 0 ? "Start a Practice or Advanced build in the 3D Builder and it will appear here automatically." : "Try a different search term or mode filter."}
          action={<button className="btn-primary" onClick={() => navigate("/builder")}>Open PC Builder</button>}
        />
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {filtered.map((b) => {
            const selected = compareIds.includes(b.id);
            return (
              <div key={b.id} className={`panel p-4 transition ${selected ? "border-cyan-400/50" : ""}`}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="truncate text-sm font-semibold text-white">{b.name}</h3>
                      <Badge className={b.mode === "advanced" ? "border-cyan-500/40 bg-cyan-500/10 text-cyan-300" : "border-amber-500/40 bg-amber-500/10 text-amber-300"}>{b.mode}</Badge>
                      <Badge className={STATUS_STYLES[b.status] || "border-slate-500/40 bg-slate-500/10 text-slate-300"}>{STATUS_LABELS[b.status] || b.status.replace(/_/g, " ")}</Badge>
                      {b.challengeId && <Badge className="border-violet-500/40 bg-violet-500/10 text-violet-300">Challenge</Badge>}
                    </div>
                    <div className="mt-1.5 text-[11.5px] text-slate-500">
                      {b.installedCount} components · {b.connectionCount} cables · Updated {b.updatedAt ? new Date(b.updatedAt).toLocaleString() : "—"}
                    </div>
                  </div>
                  <label className="flex shrink-0 cursor-pointer items-center gap-1.5 text-[11px] text-slate-400">
                    <input type="checkbox" className="h-3.5 w-3.5 accent-cyan-400" checked={selected} onChange={() => toggleCompare(b.id)} />
                    Compare
                  </label>
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  <button className="btn-primary !px-3 !py-1.5 text-[11.5px]" onClick={() => void open(b)}>Open in 3D</button>
                  <button className="btn-ghost !px-2.5 !py-1.5 text-[11.5px]" onClick={() => { setRenaming(b); setRenameValue(b.name); }}>Rename</button>
                  <button className="btn-ghost !px-2.5 !py-1.5 text-[11.5px]" disabled={busyId === b.id} onClick={() => void duplicate(b)}>Duplicate</button>
                  <button className="btn-ghost !px-2.5 !py-1.5 text-[11.5px]" onClick={() => navigate(`/reports?build=${b.id}`)}>Report</button>
                  <button className="btn-danger !px-2.5 !py-1.5 text-[11.5px]" onClick={() => setDeleting(b)}>Delete</button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal open={!!renaming} onClose={() => setRenaming(null)} title="Rename build">
        <label className="label">Build name</label>
        <input className="input" value={renameValue} maxLength={80} onChange={(e) => setRenameValue(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") void confirmRename(); }} />
        <div className="mt-4 flex justify-end gap-2">
          <button className="btn-ghost text-xs" onClick={() => setRenaming(null)}>Cancel</button>
          <button className="btn-primary text-xs" disabled={busyId === renaming?.id} onClick={() => void confirmRename()}>Save name</button>
        </div>
      </Modal>

      <Modal open={!!deleting} onClose={() => setDeleting(null)} title="Delete build">
        <p className="text-sm leading-relaxed text-slate-300">
          Delete <span className="font-semibold text-white">{deleting?.name}</span>? The build, its diagnostics and its reports will be permanently removed. This cannot be undone.
        </p>
        <div className="mt-4 flex justify-end gap-2">
          <button className="btn-ghost text-xs" onClick={() => setDeleting(null)}>Cancel</button>
          <button className="btn-danger text-xs" disabled={busyId === deleting?.id} onClick={() => void confirmDelete()}>{busyId === deleting?.id ? "Deleting…" : "Delete permanently"}</button>
        </div>
      </Modal>

      {compareData && <BuildCompare a={compareData[0]} b={compareData[1]} onClose={() => setCompareData(null)} />}
    </div>
  );
}
