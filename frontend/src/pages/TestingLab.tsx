import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api, downloadWithAuth, formatDuration, STATUS_STYLES } from "../lib/api";
import { useSim } from "../stores/simulationStore";
import { useActiveBuild } from "../hooks/useActiveBuild";
import { Badge, EmptyState, Panel, SectionTitle, Spinner } from "../components/ui";
import type { PostResult } from "../types";

type DesktopApp = "system" | "files" | "monitor" | "devices" | "settings";

function StageRow({ stage, index }: { stage: PostResult["stages"][number]; index: number }) {
  const [open, setOpen] = useState(false);
  const tone = stage.status === "PASS" ? "text-emerald-300 border-emerald-500/40 bg-emerald-500/10" : stage.status === "WARN" ? "text-amber-300 border-amber-500/40 bg-amber-500/10" : "text-rose-300 border-rose-500/40 bg-rose-500/10";
  return (
    <div className={`rounded-lg border px-3 py-2.5 ${tone}`}>
      <button className="flex w-full items-center justify-between gap-3 text-left" onClick={() => setOpen(!open)}>
        <div className="flex items-center gap-3">
          <span className="mono text-[11px] opacity-70">{String(index + 1).padStart(2, "0")}</span>
          <div>
            <div className="text-[13px] font-medium">{stage.label}</div>
            <div className="text-[11px] opacity-70">{stage.message || stage.description}</div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-semibold">{stage.status}</span>
          {stage.checks.length > 0 && <span className="text-[10px] opacity-60">{open ? "▲" : "▼"}</span>}
        </div>
      </button>
      {open && stage.checks.length > 0 && (
        <div className="mt-2 space-y-1 border-t border-white/10 pt-2">
          {stage.checks.map((c, i) => (
            <div key={i} className="flex items-start justify-between gap-3 text-[11.5px]">
              <div>
                <span className="mono mr-2 opacity-60">{c.code}</span>
                <span className="font-medium">{c.title}</span>
                <div className="opacity-70">{c.message}</div>
              </div>
              <span className="shrink-0 font-semibold">{c.status}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function BiosView({ post }: { post: PostResult }) {
  const b = post.bios;
  if (!b) return <div className="p-6 text-center text-xs text-slate-500">BIOS information is not available because POST did not complete.</div>;
  const Row = ({ k, v }: { k: string; v: string }) => (
    <div className="flex items-center justify-between gap-4 border-b border-white/5 py-1.5 text-[12px]">
      <span className="text-slate-500">{k}</span>
      <span className="mono text-right text-slate-200">{v}</span>
    </div>
  );
  return (
    <div className="grid gap-4 p-4 md:grid-cols-2">
      <div className="rounded-lg border border-cyan-500/20 bg-cyan-500/[0.04] p-3">
        <div className="panel-title mb-2">System information</div>
        <Row k="Firmware" v={b.firmware} />
        <Row k="Processor" v={b.cpu.model || "Not detected"} />
        {b.cpu.cores && <Row k="Cores / Threads" v={`${b.cpu.cores} / ${b.cpu.threads ?? "—"}`} />}
        {b.cpu.socket && <Row k="Socket" v={b.cpu.socket} />}
        <Row k="Memory" v={`${b.memory.total_gb} GB ${b.memory.type || ""} · ${b.memory.modules} module(s)${b.memory.speed_mts ? ` · ${b.memory.speed_mts} MT/s` : ""}`} />
        <Row k="Graphics" v={b.graphics} />
      </div>
      <div className="rounded-lg border border-white/10 bg-white/[0.02] p-3">
        <div className="panel-title mb-2">Storage & boot</div>
        {b.storage.length === 0 && <div className="py-2 text-xs text-slate-500">No storage devices detected.</div>}
        {b.storage.map((s, i) => (
          <Row key={i} k={`${s.interface} · ${s.capacity_gb} GB`} v={s.name} />
        ))}
        <Row k="Boot order" v={b.boot_order.join(" → ") || "—"} />
      </div>
      <div className="rounded-lg border border-white/10 bg-white/[0.02] p-3">
        <div className="panel-title mb-2">Thermals & fans</div>
        <Row k="CPU temperature" v={b.temperatures.cpu_c !== null ? `${b.temperatures.cpu_c} °C` : "—"} />
        <Row k="GPU temperature" v={b.temperatures.gpu_c !== null ? `${b.temperatures.gpu_c} °C` : "—"} />
        <Row k="CPU cooler" v={`${b.fans.cooler_type || "—"} · ${b.fans.cooler_connected ? "fan connected" : "fan NOT connected"}`} />
        <Row k="Case fans" v={`${b.fans.case_fans_connected} connected / ${b.fans.case_fans_installed} installed`} />
      </div>
      <div className="rounded-lg border border-white/10 bg-white/[0.02] p-3">
        <div className="panel-title mb-2">Power status</div>
        <Row k="Power supply" v={b.power_status.psu || "Not installed"} />
        <Row k="Estimated peak draw" v={`${b.power_status.estimated_peak_watts} W`} />
        <Row k="Power status" v={b.power_status.status} />
        {b.warnings.length > 0 && (
          <ul className="mt-2 space-y-1 text-[11px] text-amber-300">
            {b.warnings.map((w, i) => <li key={i}>· {w}</li>)}
          </ul>
        )}
      </div>
    </div>
  );
}

function SimulatedDesktop({ post, buildName }: { post: PostResult; buildName: string }) {
  const [app, setApp] = useState<DesktopApp>("system");
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);
  const b = post.bios;
  const thermal = post.thermal;

  const APPS: { key: DesktopApp; label: string; icon: string }[] = [
    { key: "system", label: "System Info", icon: "▣" },
    { key: "files", label: "File Manager", icon: "▤" },
    { key: "monitor", label: "Hardware Monitor", icon: "◔" },
    { key: "devices", label: "Device Manager", icon: "⚙" },
    { key: "settings", label: "Settings", icon: "✦" },
  ];

  return (
    <div className="overflow-hidden rounded-xl border border-white/10 bg-gradient-to-br from-[#0b1a33] via-[#0a1426] to-[#101a2e]">
      {/* Desktop area */}
      <div className="relative min-h-[430px] p-5">
        <div className="mb-4 flex items-center justify-between text-[11px] text-slate-400">
          <span className="font-medium text-cyan-300">PC BUILDER OS · {buildName}</span>
          <span className="mono">{now.toLocaleTimeString()}</span>
        </div>
        <div className="grid gap-4 md:grid-cols-[150px_minmax(0,1fr)]">
          <div className="space-y-2">
            {APPS.map((a) => (
              <button
                key={a.key}
                onClick={() => setApp(a.key)}
                className={`flex w-full items-center gap-2.5 rounded-lg border px-3 py-2.5 text-left text-xs transition ${app === a.key ? "border-cyan-400/50 bg-cyan-400/10 text-cyan-100" : "border-white/8 bg-white/[0.03] text-slate-300 hover:border-white/20"}`}
              >
                <span className="text-base">{a.icon}</span>
                {a.label}
              </button>
            ))}
            <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/[0.06] px-3 py-2 text-[10.5px] leading-relaxed text-emerald-200/90">
              System booted successfully from {post.boot.device?.name || "boot device"}.
            </div>
          </div>

          <div className="min-h-[320px] rounded-xl border border-white/10 bg-[#0a1222]/90 p-4">
            {app === "system" && (
              <div>
                <h3 className="mb-3 text-sm font-semibold text-white">System Information</h3>
                <div className="grid gap-x-8 gap-y-1.5 text-[12px] md:grid-cols-2">
                  {[
                    ["Computer name", "PCBUILDER-3D"],
                    ["Operating system", "PC Builder OS 1.0 (UEFI boot)"],
                    ["Firmware", b?.firmware || "UEFI"],
                    ["Processor", b?.cpu.model || "—"],
                    ["Memory", `${b?.memory.total_gb ?? 0} GB ${b?.memory.type ?? ""}`],
                    ["Graphics", b?.graphics || "—"],
                    ["Storage", b?.storage.map((s) => `${s.name} (${s.capacity_gb} GB)`).join(", ") || "—"],
                    ["Boot device", post.boot.device?.name || "—"],
                    ["Power supply", b?.power_status.psu || "—"],
                    ["Estimated peak power", `${b?.power_status.estimated_peak_watts ?? 0} W`],
                  ].map(([k, v]) => (
                    <div key={k} className="flex justify-between gap-3 border-b border-white/5 py-1">
                      <span className="text-slate-500">{k}</span>
                      <span className="text-right text-slate-200">{v}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {app === "files" && (
              <div>
                <h3 className="mb-3 text-sm font-semibold text-white">File Manager — {post.boot.device?.name || "System Drive"}</h3>
                <div className="space-y-1.5 text-[12px]">
                  {[
                    ["📁 System", "Operating system files"],
                    ["📁 Users", "User profiles and documents"],
                    ["📁 Program Files", "Installed applications"],
                    ["📁 Windows", "Boot loader and drivers"],
                    ["📄 boot.log", `POST result: ${post.result} · ${new Date(post.ran_at).toLocaleString()}`],
                    ["📄 hardware-report.txt", `${b?.storage.length ?? 0} storage device(s), ${b?.memory.total_gb ?? 0} GB RAM`],
                  ].map(([name, desc]) => (
                    <div key={name} className="flex items-center justify-between gap-4 rounded-md border border-white/5 bg-white/[0.02] px-3 py-2">
                      <span className="text-slate-200">{name}</span>
                      <span className="truncate text-[11px] text-slate-500">{desc}</span>
                    </div>
                  ))}
                </div>
                <p className="mt-3 text-[11px] text-slate-500">The operating system sees every storage device that POST detected. If a drive is missing here, check its data and power cables.</p>
              </div>
            )}

            {app === "monitor" && (
              <div>
                <h3 className="mb-3 text-sm font-semibold text-white">Hardware Monitor</h3>
                <div className="grid gap-3 sm:grid-cols-2">
                  {[
                    { label: "CPU temperature", value: thermal.cpu_temp_c !== null ? `${thermal.cpu_temp_c} °C` : "—", pct: thermal.cpu_temp_c ? Math.min(100, Math.round((thermal.cpu_temp_c / 100) * 100)) : 0, tone: thermal.cpu_temp_c && thermal.cpu_temp_c > 85 ? "bg-rose-500" : thermal.cpu_temp_c && thermal.cpu_temp_c > 70 ? "bg-amber-500" : "bg-emerald-500" },
                    { label: "GPU temperature", value: thermal.gpu_temp_c !== null ? `${thermal.gpu_temp_c} °C` : "—", pct: thermal.gpu_temp_c ? Math.min(100, Math.round((thermal.gpu_temp_c / 100) * 100)) : 0, tone: thermal.gpu_temp_c && thermal.gpu_temp_c > 85 ? "bg-rose-500" : thermal.gpu_temp_c && thermal.gpu_temp_c > 75 ? "bg-amber-500" : "bg-emerald-500" },
                    { label: "Airflow score", value: `${thermal.airflow_percent}%`, pct: thermal.airflow_percent, tone: thermal.airflow_percent >= 60 ? "bg-cyan-500" : thermal.airflow_percent >= 30 ? "bg-amber-500" : "bg-rose-500" },
                    { label: "Power headroom", value: post.power.headroom_watts !== null ? `${post.power.headroom_watts} W` : "—", pct: post.power.psu_wattage ? Math.max(0, Math.min(100, Math.round((post.power.peak_watts / post.power.psu_wattage) * 100))) : 0, tone: post.power.status === "OK" ? "bg-emerald-500" : post.power.status === "WARNING" ? "bg-amber-500" : "bg-rose-500" },
                  ].map((m) => (
                    <div key={m.label} className="rounded-lg border border-white/8 bg-white/[0.02] p-3">
                      <div className="flex items-center justify-between text-[11.5px]">
                        <span className="text-slate-400">{m.label}</span>
                        <span className="mono text-slate-100">{m.value}</span>
                      </div>
                      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/8">
                        <div className={`h-full ${m.tone}`} style={{ width: `${m.pct}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
                <div className="mt-3 text-[11.5px] text-slate-400">
                  Fans: {thermal.case_fans_connected}/{thermal.case_fans_installed} case fans connected · Cooler: {thermal.cooler_type || "—"} {thermal.cooler_connected ? "(connected)" : "(NOT connected)"} · Thermal paste: {thermal.thermal_paste_applied ? "applied" : "not applied"}
                </div>
                {thermal.warnings.length > 0 && (
                  <ul className="mt-2 space-y-1 text-[11.5px] text-amber-300">
                    {thermal.warnings.map((w, i) => <li key={i}>· {w}</li>)}
                  </ul>
                )}
              </div>
            )}

            {app === "devices" && (
              <div>
                <h3 className="mb-3 text-sm font-semibold text-white">Device Manager</h3>
                <div className="space-y-1.5 text-[12px]">
                  {[
                    ["Processors", b?.cpu.model || "—", true],
                    ["Memory", `${b?.memory.modules ?? 0} module(s), ${b?.memory.total_gb ?? 0} GB ${b?.memory.type ?? ""}`, (b?.memory.modules ?? 0) > 0],
                    ["Display adapters", b?.graphics || "—", !!b?.graphics],
                    ...(b?.storage || []).map((s) => [`Storage (${s.interface})`, s.name, true] as [string, string, boolean]),
                    ["Cooling", b?.fans.cooler_connected ? `${b.fans.cooler_type} + ${b.fans.case_fans_connected} case fan(s)` : "CPU fan not detected", !!b?.fans.cooler_connected],
                  ].map(([group, name, ok], i) => (
                    <div key={i} className="flex items-center justify-between gap-3 rounded-md border border-white/5 bg-white/[0.02] px-3 py-2">
                      <span className="text-slate-500">{group}</span>
                      <span className="flex items-center gap-2 text-slate-200">
                        {name}
                        <span className={`h-1.5 w-1.5 rounded-full ${ok ? "bg-emerald-400" : "bg-rose-400"}`} />
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {app === "settings" && (
              <div>
                <h3 className="mb-3 text-sm font-semibold text-white">Settings</h3>
                <div className="space-y-2 text-[12px]">
                  <div className="rounded-lg border border-white/8 bg-white/[0.02] p-3">
                    <div className="font-medium text-slate-200">Boot configuration</div>
                    <div className="mt-1 text-slate-500">Boot mode: UEFI · Boot order: {(b?.boot_order || []).join(" → ") || "—"}</div>
                  </div>
                  <div className="rounded-lg border border-white/8 bg-white/[0.02] p-3">
                    <div className="font-medium text-slate-200">Memory profile</div>
                    <div className="mt-1 text-slate-500">
                      {b?.memory.modules && b.memory.modules > 1 ? "Dual-channel mode active — modules are installed in matched pairs." : "Single-channel mode — install memory in pairs across matching slots for higher bandwidth."}
                    </div>
                  </div>
                  <div className="rounded-lg border border-white/8 bg-white/[0.02] p-3">
                    <div className="font-medium text-slate-200">Firmware</div>
                    <div className="mt-1 text-slate-500">{b?.firmware || "—"} · POST completed in {post.stages.length} stages.</div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function TestingLab() {
  const { hasBuild, loading, payload, buildId } = useActiveBuild();
  const post = useSim((s) => s.post);
  const busy = useSim((s) => s.busy);
  const runPost = useSim((s) => s.runPost);
  const setPowerSwitch = useSim((s) => s.setPowerSwitch);
  const navigate = useNavigate();
  const [view, setView] = useState<"post" | "bios" | "desktop">("post");
  const [reportBusy, setReportBusy] = useState(false);
  const [reportMsg, setReportMsg] = useState<string | null>(null);

  useEffect(() => {
    if (post?.result === "SUCCESS" || post?.result === "SUCCESS_WITH_WARNINGS") {
      if (post.boot.status === "BOOTED" && view === "post") setView("bios");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [post?.ran_at]);

  if (!hasBuild) {
    return loading ? (
      <div className="flex h-64 items-center justify-center"><Spinner label="Loading build…" /></div>
    ) : (
      <div className="mx-auto max-w-3xl">
        <SectionTitle title="Testing Lab" subtitle="Run the Power-On Self-Test (POST), inspect BIOS/UEFI and boot the simulated operating system." />
        <EmptyState title="No active build" description="Open or start a build in the 3D Builder to run POST and boot tests." action={<Link to="/builder" className="btn-primary">Open PC Builder</Link>} />
      </div>
    );
  }
  if (!payload) return <div className="flex h-64 items-center justify-center"><Spinner label="Loading build…" /></div>;

  const run = async () => {
    await setPowerSwitch(true);
    const res = await runPost(true);
    if (res) setView("post");
  };

  const generateReport = async () => {
    if (!buildId) return;
    setReportBusy(true);
    setReportMsg(null);
    try {
      await api(`/builds/${buildId}/report`, { method: "POST", body: JSON.stringify({}) });
      await downloadWithAuth(`/builds/${buildId}/report/pdf`, `build-report-${buildId}.pdf`);
      setReportMsg("Report generated and PDF downloaded.");
    } catch (e: any) {
      setReportMsg(e.message || "Could not generate the report.");
    } finally {
      setReportBusy(false);
    }
  };

  const failed = post && post.result === "FAILED";
  const booted = post && post.boot.status === "BOOTED";

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <SectionTitle
        title="Testing Lab"
        subtitle="Power-on self-test, BIOS/UEFI inspection and a simulated operating system desktop."
        right={
          <div className="flex flex-wrap items-center gap-2">
            <button className="btn-amber text-xs" disabled={busy} onClick={() => void run()}>{busy ? "Running POST…" : post ? "Run POST again" : "Power on & run POST"}</button>
            <button className="btn-ghost text-xs" disabled={reportBusy} onClick={() => void generateReport()}>{reportBusy ? "Generating…" : "Generate report & PDF"}</button>
          </div>
        }
      />

      {reportMsg && (
        <div className="rounded-lg border border-cyan-500/30 bg-cyan-500/[0.06] px-4 py-2.5 text-xs text-cyan-200">
          {reportMsg} <button className="ml-2 underline" onClick={() => navigate(`/reports?build=${buildId}`)}>View report</button>
        </div>
      )}

      {!post && (
        <EmptyState
          title="No POST has been run for this build yet"
          description="The Power-On Self-Test checks power, motherboard, CPU, memory, graphics, storage and cooling in sequence, then reports the overall POST result. Press Power on & run POST to begin."
          action={<button className="btn-amber" disabled={busy} onClick={() => void run()}>Power on & run POST</button>}
        />
      )}

      {post && (
        <>
          <div className={`rounded-xl border px-4 py-3 ${failed ? "border-rose-500/40 bg-rose-500/[0.07]" : post.result === "SUCCESS_WITH_WARNINGS" ? "border-amber-500/40 bg-amber-500/[0.07]" : "border-emerald-500/40 bg-emerald-500/[0.07]"}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <span className={`text-sm font-semibold ${failed ? "text-rose-200" : post.result === "SUCCESS_WITH_WARNINGS" ? "text-amber-200" : "text-emerald-200"}`}>
                    POST result: {post.result.replace(/_/g, " ")}
                  </span>
                  <Badge className={STATUS_STYLES[post.result] || ""}>{post.result}</Badge>
                </div>
                <div className="mt-1 text-xs text-slate-300">{post.summary}</div>
              </div>
              <div className="text-right text-[11px] text-slate-400">
                <div>Boot: <span className="font-medium text-slate-200">{post.boot.status.replace(/_/g, " ")}</span></div>
                <div className="mono">{new Date(post.ran_at).toLocaleString()}</div>
              </div>
            </div>
            <div className="mt-2 text-xs text-slate-300">{post.boot.message}</div>
            {failed && (
              <div className="mt-3 flex flex-wrap gap-2">
                <Link to="/troubleshooting" className="btn-danger !py-1.5 text-xs">Open Troubleshooting Centre</Link>
                <Link to="/builder" className="btn-ghost !py-1.5 text-xs">Back to 3D Builder</Link>
              </div>
            )}
          </div>

          <div className="flex gap-1.5">
            {([
              ["post", "POST sequence"],
              ["bios", "BIOS / UEFI"],
              ["desktop", "Simulated OS"],
            ] as const).map(([k, label]) => {
              const disabled = (k === "bios" && !post.bios) || (k === "desktop" && !booted);
              return (
                <button
                  key={k}
                  disabled={disabled}
                  onClick={() => setView(k)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition disabled:cursor-not-allowed disabled:opacity-35 ${view === k ? "bg-cyan-400/15 text-cyan-200" : "text-slate-400 hover:bg-white/5"}`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          {view === "post" && (
            <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
              <Panel title="Power-On Self-Test sequence">
                <div className="space-y-1.5 p-3">
                  {post.stages.map((s, i) => <StageRow key={s.id} stage={s} index={i} />)}
                </div>
              </Panel>
              <div className="space-y-4">
                <Panel title="Faults detected during POST">
                  {post.diagnostics.length === 0 ? (
                    <div className="px-4 py-4 text-xs text-emerald-300">No faults detected.</div>
                  ) : (
                    <div className="divide-y divide-white/5">
                      {post.diagnostics.map((d, i) => (
                        <div key={i} className="px-4 py-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="mono text-[11px] text-slate-400">{d.code}</span>
                            <Badge className={STATUS_STYLES[d.severity] || "border-rose-500/40 bg-rose-500/10 text-rose-300"}>{d.severity}</Badge>
                          </div>
                          <div className="mt-1 text-[12px] font-medium text-slate-200">{d.title}</div>
                          <div className="mt-0.5 text-[11px] leading-relaxed text-slate-500">{d.cause}</div>
                          {d.blocks_post && <div className="mt-1 text-[10.5px] font-medium text-rose-300">Blocks POST</div>}
                        </div>
                      ))}
                    </div>
                  )}
                </Panel>
                <Panel title="Power & cooling at test time">
                  <div className="space-y-1.5 px-4 py-3 text-[11.5px]">
                    <div className="flex justify-between"><span className="text-slate-500">Estimated peak draw</span><span className="mono text-slate-200">{post.power.peak_watts} W</span></div>
                    <div className="flex justify-between"><span className="text-slate-500">PSU capacity</span><span className="mono text-slate-200">{post.power.psu_wattage || "—"} W</span></div>
                    <div className="flex justify-between"><span className="text-slate-500">Power status</span><span className={post.power.status === "OK" ? "text-emerald-300" : "text-amber-300"}>{post.power.status}</span></div>
                    <div className="flex justify-between"><span className="text-slate-500">CPU temperature</span><span className="mono text-slate-200">{post.thermal.cpu_temp_c ?? "—"} °C</span></div>
                    <div className="flex justify-between"><span className="text-slate-500">Cooling status</span><span className={post.thermal.status === "OK" ? "text-emerald-300" : "text-amber-300"}>{post.thermal.status}</span></div>
                    <div className="flex justify-between"><span className="text-slate-500">Cables connected</span><span className="mono text-slate-200">{post.cables.filter((c) => c.connected).length} / {post.cables.filter((c) => c.required).length} required</span></div>
                  </div>
                </Panel>
              </div>
            </div>
          )}

          {view === "bios" && post.bios && (
            <Panel title="BIOS / UEFI setup — system summary">
              <BiosView post={post} />
              {booted && (
                <div className="flex items-center justify-between border-t border-white/5 px-4 py-3">
                  <div className="text-xs text-slate-400">Boot device: <span className="text-slate-200">{post.boot.device?.name || "—"}</span></div>
                  <button className="btn-primary !py-1.5 text-xs" onClick={() => setView("desktop")}>Continue boot →</button>
                </div>
              )}
            </Panel>
          )}

          {view === "desktop" && booted && (
            <div>
              <SimulatedDesktop post={post} buildName={payload.build.name} />
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                <span>Elapsed build time: <span className="mono text-slate-300">{formatDuration(payload.state.stats.elapsedSeconds || 0)}</span> · Mistakes: <span className="mono text-slate-300">{payload.state.stats.mistakes || 0}</span></span>
                <div className="flex gap-2">
                  <button className="btn-ghost !py-1.5 text-xs" disabled={reportBusy} onClick={() => void generateReport()}>Generate report & PDF</button>
                  <Link to="/reports" className="btn-primary !py-1.5 text-xs">Reports</Link>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
