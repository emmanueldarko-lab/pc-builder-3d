import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api, formatDuration } from "../lib/api";
import { useAuth } from "../stores/authStore";
import { useSim } from "../stores/simulationStore";
import type { BuildSummary } from "../types";
import { Badge, Panel, ProgressBar, SectionTitle, StatCard } from "../components/ui";

interface DashboardData {
  user: { name: string; email: string; role: string };
  recentBuilds: BuildSummary[];
  stats: {
    totalBuilds: number; completedSimulations: number; averageScore: number | null; assemblyAccuracy: number | null;
    lessonsCompleted: number; lessonsTotal: number; challengesCompleted: number;
  };
  recentReports: { id: string; buildId: string; buildName: string; score: number | null; postResult: string | null; createdAt: string | null }[];
}

export default function Dashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const createBuild = useSim((s) => s.createBuild);
  const catalog = useSim((s) => s.catalog);
  const loadCatalog = useSim((s) => s.loadCatalog);
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api<DashboardData>("/dashboard").then(setData).catch((e) => setError(e.message));
    void loadCatalog();
  }, [loadCatalog]);

  const start = async (mode: "practice" | "advanced") => {
    const id = await createBuild(mode);
    if (id) navigate("/builder");
  };

  const stats = data?.stats;
  return (
    <div>
      <SectionTitle
        title={`Welcome back, ${user?.name?.split(" ")[0] || "builder"}`}
        subtitle="Your hardware simulation workstation. Start a new build, continue an unfinished one, or review your diagnostic reports."
        right={
          <div className="flex gap-2">
            <button className="btn-ghost" onClick={() => start("practice")}>Practice mode</button>
            <button className="btn-primary" onClick={() => start("advanced")}>Start new build</button>
          </div>
        }
      />
      {error && <div className="mb-4 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">{error}</div>}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard label="Total builds" value={stats?.totalBuilds ?? "—"} sub="Saved in your account" accent="cyan" />
        <StatCard label="Completed simulations" value={stats?.completedSimulations ?? "—"} sub="Passed POST" accent="emerald" />
        <StatCard label="Average score" value={stats?.averageScore !== null && stats?.averageScore !== undefined ? `${stats.averageScore}/100` : "—"} sub="Across generated reports" accent="amber" />
        <StatCard label="Assembly accuracy" value={stats?.assemblyAccuracy !== null && stats?.assemblyAccuracy !== undefined ? `${stats.assemblyAccuracy}%` : "—"} sub="Successful installs vs mistakes" accent="violet" />
        <StatCard label="Learning progress" value={stats ? `${stats.lessonsCompleted}/${stats.lessonsTotal}` : "—"} sub={`${stats?.challengesCompleted ?? 0} challenges completed`} accent="rose" />
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-3">
        {/* Modes */}
        <div className="space-y-3">
          <Panel title="Assembly modes">
            <div className="space-y-2 p-3.5">
              <button onClick={() => start("practice")} className="w-full rounded-lg border border-amber-500/25 bg-amber-500/[0.05] p-3 text-left transition hover:border-amber-400/50">
                <div className="flex items-center justify-between"><span className="text-sm font-medium text-white">Practice Mode</span><Badge className="border-amber-500/40 bg-amber-500/10 text-amber-300">Manual</Badge></div>
                <div className="mt-1 text-[11.5px] text-slate-400">Full manual assembly — pick up, rotate, position and install every component with zero automatic help.</div>
              </button>
              <button onClick={() => start("advanced")} className="w-full rounded-lg border border-cyan-500/25 bg-cyan-500/[0.05] p-3 text-left transition hover:border-cyan-400/50">
                <div className="flex items-center justify-between"><span className="text-sm font-medium text-white">Advanced Mode</span><Badge className="border-cyan-500/40 bg-cyan-500/10 text-cyan-300">Guided</Badge></div>
                <div className="mt-1 text-[11.5px] text-slate-400">Hybrid assembly with alignment guides, optional snapping, cable guidance and intelligent troubleshooting.</div>
              </button>
            </div>
          </Panel>
          <Panel title="Hardware database">
            <div className="p-3.5">
              <div className="text-2xl font-semibold text-white">{catalog.length || "—"}</div>
              <div className="text-xs text-slate-400">components across cases, CPUs, motherboards, memory, GPUs, storage, PSUs, cooling, cables and peripherals.</div>
              <Link to="/hardware" className="mt-3 inline-block text-xs font-medium text-cyan-300 hover:underline">Browse hardware library →</Link>
            </div>
          </Panel>
        </div>

        {/* Recent builds */}
        <Panel title="Recent builds" className="lg:col-span-2">
          {data && data.recentBuilds.length === 0 && (
            <div className="p-6 text-center text-sm text-slate-400">
              No builds yet. <button className="text-cyan-300 hover:underline" onClick={() => start("advanced")}>Start your first build</button>.
            </div>
          )}
          <div className="divide-y divide-white/5">
            {data?.recentBuilds.map((b) => (
              <Link key={b.id} to="/builder" onClick={() => void useSim.getState().loadBuild(b.id)} className="flex items-center justify-between gap-3 px-4 py-3 transition hover:bg-white/[0.03]">
                <div className="min-w-0">
                  <div className="truncate text-sm font-medium text-slate-100">{b.name}</div>
                  <div className="text-[11px] text-slate-500">{b.mode === "advanced" ? "Advanced" : "Practice"} · {b.installedCount} parts · {b.connectionCount} cables · {b.status.replace(/_/g, " ")}</div>
                </div>
                <span className="shrink-0 text-xs text-cyan-300">Continue →</span>
              </Link>
            ))}
          </div>
        </Panel>
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-3">
        <Panel title="Learning progress" className="lg:col-span-1">
          <div className="p-4">
            <div className="mb-1 flex justify-between text-xs"><span className="text-slate-400">Lessons completed</span><span className="mono text-slate-200">{stats?.lessonsCompleted ?? 0}/{stats?.lessonsTotal ?? 14}</span></div>
            <ProgressBar value={stats && stats.lessonsTotal ? (stats.lessonsCompleted / stats.lessonsTotal) * 100 : 0} />
            <Link to="/learning" className="mt-3 inline-block text-xs font-medium text-cyan-300 hover:underline">Open Learning Centre →</Link>
          </div>
        </Panel>
        <Panel title="Recent diagnostic reports" className="lg:col-span-2">
          {data && data.recentReports.length === 0 && <div className="p-6 text-center text-sm text-slate-400">No reports yet. Complete a build and generate a report from the Testing Lab.</div>}
          <div className="divide-y divide-white/5">
            {data?.recentReports.map((r) => (
              <div key={r.id} className="flex items-center justify-between gap-3 px-4 py-2.5">
                <div className="min-w-0">
                  <div className="truncate text-sm text-slate-200">{r.buildName}</div>
                  <div className="text-[11px] text-slate-500">{r.createdAt ? new Date(r.createdAt).toLocaleString() : ""} · POST {r.postResult?.replace(/_/g, " ") || "—"}</div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="mono text-sm text-amber-300">{r.score ?? "—"}/100</span>
                  <Link to={`/reports?build=${r.buildId}`} className="text-xs text-cyan-300 hover:underline">View</Link>
                </div>
              </div>
            ))}
          </div>
        </Panel>
      </div>
      <div className="mt-4 text-center text-[11px] text-slate-600">Session timer helper: {formatDuration(0)} · All power and temperature values are simulation estimates.</div>
    </div>
  );
}
