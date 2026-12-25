import { useEffect, useState } from "react";
import type { PostResult } from "../types";
import { Badge, Modal } from "./ui";

const STAGE_ICON: Record<string, string> = { PASS: "✓", WARN: "!", FAIL: "✕" };

export default function PostOverlay({ post, onClose, onOpenBios }: { post: PostResult | null; onClose: () => void; onOpenBios?: () => void }) {
  const [revealed, setRevealed] = useState(0);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    if (!post) { setRevealed(0); return; }
    setRevealed(0);
    setRunning(true);
    const total = post.stages.length;
    let i = 0;
    const timer = setInterval(() => {
      i += 1;
      setRevealed(i);
      if (i >= total) {
        clearInterval(timer);
        setRunning(false);
      }
    }, 420);
    return () => clearInterval(timer);
  }, [post]);

  if (!post) return null;
  const done = revealed >= post.stages.length;
  const resultClass = post.result === "SUCCESS" ? "text-emerald-300 border-emerald-500/40 bg-emerald-500/10"
    : post.result === "SUCCESS_WITH_WARNINGS" ? "text-amber-300 border-amber-500/40 bg-amber-500/10"
    : "text-rose-300 border-rose-500/40 bg-rose-500/10";

  return (
    <Modal open={!!post} onClose={onClose} title="Power-On Self-Test" wide>
      <div className="mb-4 flex items-center gap-3 rounded-xl border border-white/10 bg-black/40 px-4 py-3">
        <div className={`h-2.5 w-2.5 rounded-full ${running ? "pulse-dot bg-cyan-400 text-cyan-400" : post.result === "FAILED" ? "bg-rose-500" : "bg-emerald-400"}`} />
        <div className="mono flex-1 text-xs text-slate-300">
          {running ? "Running hardware initialisation sequence…" : `Sequence complete — ${post.summary}`}
        </div>
        <span className="mono text-[11px] text-slate-500">{Math.min(revealed, post.stages.length)}/{post.stages.length}</span>
      </div>

      <div className="space-y-2">
        {post.stages.map((stage, idx) => {
          const visible = idx < revealed;
          return (
            <div key={stage.id} className={`rounded-lg border px-3.5 py-2.5 transition-all duration-300 ${visible ? "opacity-100" : "translate-y-1 opacity-0"} ${
              !visible ? "border-white/5 bg-white/[0.02]"
              : stage.status === "PASS" ? "border-emerald-500/25 bg-emerald-500/[0.05]"
              : stage.status === "WARN" ? "border-amber-500/30 bg-amber-500/[0.06]"
              : "border-rose-500/35 bg-rose-500/[0.07]"
            }`}>
              <div className="flex items-center gap-3">
                <span className={`mono flex h-5 w-5 items-center justify-center rounded text-[11px] font-bold ${
                  stage.status === "PASS" ? "bg-emerald-500/20 text-emerald-300" : stage.status === "WARN" ? "bg-amber-500/20 text-amber-300" : "bg-rose-500/20 text-rose-300"
                }`}>{STAGE_ICON[stage.status]}</span>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-medium text-slate-100">{stage.label}</div>
                  {visible && <div className="mt-0.5 text-xs text-slate-400">{stage.message}</div>}
                </div>
                <Badge className={stage.status === "PASS" ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300" : stage.status === "WARN" ? "border-amber-500/40 bg-amber-500/10 text-amber-300" : "border-rose-500/40 bg-rose-500/10 text-rose-300"}>{stage.status}</Badge>
              </div>
              {visible && stage.checks.length > 0 && (
                <ul className="mt-2 space-y-1 pl-8">
                  {stage.checks.map((c) => (
                    <li key={c.code} className="text-[11px] text-slate-400">
                      <span className={`mono mr-1.5 ${c.status === "FAIL" ? "text-rose-400" : "text-amber-400"}`}>{c.code}</span>{c.title}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          );
        })}
      </div>

      {done && (
        <div className="animate-slide-up mt-4 space-y-3">
          <div className={`rounded-xl border px-4 py-3 ${resultClass}`}>
            <div className="text-sm font-semibold tracking-wide">POST RESULT: {post.result.replace(/_/g, " ")}</div>
            <div className="mt-1 text-xs opacity-90">{post.summary}</div>
          </div>
          <div className={`rounded-xl border px-4 py-3 ${post.boot.status === "BOOTED" ? "border-emerald-500/30 bg-emerald-500/[0.06] text-emerald-200" : "border-amber-500/30 bg-amber-500/[0.06] text-amber-200"}`}>
            <div className="text-xs font-semibold uppercase tracking-wider">Operating system boot</div>
            <div className="mt-1 text-sm">{post.boot.message}</div>
          </div>
          {post.bios && (
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-lg border border-white/8 bg-white/[0.02] p-3 text-xs">
                <div className="panel-title mb-2">Detected hardware</div>
                <div className="space-y-1 text-slate-300">
                  <div><span className="text-slate-500">CPU:</span> {post.bios.cpu.model}</div>
                  <div><span className="text-slate-500">Memory:</span> {post.bios.memory.total_gb} GB {post.bios.memory.type} @ {post.bios.memory.speed_mts} MT/s</div>
                  <div><span className="text-slate-500">Graphics:</span> {post.bios.graphics}</div>
                  <div><span className="text-slate-500">Storage:</span> {post.bios.storage.map((s) => s.name).join(", ") || "None"}</div>
                </div>
              </div>
              <div className="rounded-lg border border-white/8 bg-white/[0.02] p-3 text-xs">
                <div className="panel-title mb-2">Thermal & power</div>
                <div className="space-y-1 text-slate-300">
                  <div><span className="text-slate-500">CPU temp (est.):</span> {post.bios.temperatures.cpu_c ?? "—"} °C</div>
                  <div><span className="text-slate-500">GPU temp (est.):</span> {post.bios.temperatures.gpu_c ?? "—"} °C</div>
                  <div><span className="text-slate-500">PSU:</span> {post.bios.power_status.psu || "None"} · peak est. {post.bios.power_status.estimated_peak_watts} W</div>
                  <div><span className="text-slate-500">Boot order:</span> {post.bios.boot_order.join(", ") || "No bootable device"}</div>
                </div>
              </div>
            </div>
          )}
          <div className="flex flex-wrap justify-end gap-2 pt-1">
            {post.diagnostics.length > 0 && (
              <span className="mr-auto self-center text-xs text-slate-400">{post.diagnostics.length} diagnostic item(s) recorded</span>
            )}
            <button className="btn-ghost" onClick={onClose}>Close</button>
            {post.bios && onOpenBios && <button className="btn-primary" onClick={onOpenBios}>Enter BIOS &amp; Boot</button>}
          </div>
        </div>
      )}
    </Modal>
  );
}
