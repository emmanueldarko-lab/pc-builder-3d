import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, formatDuration } from "../lib/api";
import { useSim } from "../stores/simulationStore";
import { Badge, EmptyState, Modal, Panel, SectionTitle, Spinner } from "../components/ui";
import type { Challenge } from "../types";

interface EvaluationResult {
  passed: boolean;
  score: number;
  checks: { label: string; passed: boolean; detail: string }[];
  postResult: string;
  elapsedSeconds: number;
  challengeId: string;
  buildId: string;
}

const DIFFICULTY_STYLES: Record<string, string> = {
  easy: "border-emerald-500/40 bg-emerald-500/10 text-emerald-300",
  beginner: "border-emerald-500/40 bg-emerald-500/10 text-emerald-300",
  medium: "border-amber-500/40 bg-amber-500/10 text-amber-300",
  intermediate: "border-amber-500/40 bg-amber-500/10 text-amber-300",
  hard: "border-rose-500/40 bg-rose-500/10 text-rose-300",
  advanced: "border-rose-500/40 bg-rose-500/10 text-rose-300",
};

export default function Challenges() {
  const [items, setItems] = useState<Challenge[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [starting, setStarting] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<EvaluationResult | null>(null);
  const [showResult, setShowResult] = useState(false);
  const [now, setNow] = useState(Date.now());
  const navigate = useNavigate();

  const buildId = useSim((s) => s.buildId);
  const payload = useSim((s) => s.payload);
  const loadBuild = useSim((s) => s.loadBuild);

  const activeChallengeId = payload?.build.challengeId || null;
  const activeChallenge = useMemo(() => items.find((c) => c.id === activeChallengeId) || null, [items, activeChallengeId]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api<{ items: Challenge[] }>("/challenges");
      setItems(res.items);
    } catch (e: any) {
      setError(e.message || "Could not load challenges.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const start = async (ch: Challenge) => {
    setStarting(ch.id);
    setError(null);
    try {
      const res = await api<any>(`/challenges/${ch.id}/start`, { method: "POST", body: JSON.stringify({}) });
      useSim.setState({ buildId: res.build.id, payload: res, post: null, held: null, selectedId: null, activeCable: null, cableFrom: null, diagnostics: [] });
      localStorage.setItem("pcbuilder3d.lastBuild", res.build.id);
      navigate("/builder");
    } catch (e: any) {
      setError(e.message || "Could not start the challenge.");
    } finally {
      setStarting(null);
    }
  };

  const submit = async () => {
    if (!activeChallenge || !buildId) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await api<EvaluationResult>(`/challenges/${activeChallenge.id}/complete`, {
        method: "POST",
        body: JSON.stringify({ buildId }),
      });
      setResult(res);
      setShowResult(true);
      await load();
      if (buildId) await loadBuild(buildId);
    } catch (e: any) {
      setError(e.message || "Could not evaluate the challenge.");
    } finally {
      setSubmitting(false);
    }
  };

  const elapsed = (() => {
    if (!activeChallenge || !payload) return 0;
    const started = payload.state.stats.startedAt ? new Date(payload.state.stats.startedAt).getTime() : now;
    return Math.max(0, Math.floor((now - started) / 1000));
  })();
  const timeLeft = activeChallenge?.timeLimitSeconds ? Math.max(0, activeChallenge.timeLimitSeconds - elapsed) : null;

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <SectionTitle
        title="Challenges"
        subtitle="Structured assembly and repair tasks with clear goals, time limits and scoring. Start a challenge to open a dedicated build in the 3D workspace."
      />

      {error && <div className="rounded-lg border border-rose-500/35 bg-rose-500/[0.07] px-4 py-2.5 text-xs text-rose-200">{error}</div>}

      {activeChallenge && payload && (
        <Panel className="border-amber-500/30">
          <div className="flex flex-wrap items-center justify-between gap-4 p-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge className="border-amber-500/40 bg-amber-500/10 text-amber-300">Active challenge</Badge>
                <h3 className="text-sm font-semibold text-white">{activeChallenge.title}</h3>
              </div>
              <p className="mt-1 max-w-2xl text-xs text-slate-400">{activeChallenge.description}</p>
              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11.5px] text-slate-400">
                <span>Elapsed: <span className="mono text-slate-200">{formatDuration(elapsed)}</span></span>
                {activeChallenge.timeLimitSeconds && (
                  <span>Time limit: <span className={`mono ${timeLeft !== null && timeLeft < 60 ? "text-rose-300" : "text-slate-200"}`}>{formatDuration(timeLeft ?? 0)} remaining</span></span>
                )}
                <span>Parts installed: <span className="mono text-slate-200">{Object.keys(payload.state.installed).length}</span></span>
                <span>POST: <span className="text-slate-200">{payload.build.status.replace(/_/g, " ")}</span></span>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button className="btn-ghost text-xs" onClick={() => navigate("/builder")}>Open 3D workspace</button>
              <button className="btn-amber text-xs" disabled={submitting} onClick={() => void submit()}>{submitting ? "Evaluating…" : "Submit for evaluation"}</button>
            </div>
          </div>
        </Panel>
      )}

      {loading ? (
        <div className="flex h-48 items-center justify-center"><Spinner label="Loading challenges…" /></div>
      ) : items.length === 0 ? (
        <EmptyState title="No challenges available" description="An administrator can publish challenges from the Admin dashboard." />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {items.map((ch) => {
            const best = ch.completions.length ? Math.max(...ch.completions.map((c) => c.score)) : null;
            const fastest = ch.completions.length ? Math.min(...ch.completions.map((c) => c.timeSeconds)) : null;
            const isActive = activeChallengeId === ch.id;
            return (
              <div key={ch.id} className={`panel flex flex-col p-5 ${isActive ? "border-amber-500/40" : ""}`}>
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-base font-semibold text-white">{ch.title}</h3>
                  <div className="flex gap-1.5">
                    <Badge className={DIFFICULTY_STYLES[ch.difficulty.toLowerCase()] || "border-slate-500/40 bg-slate-500/10 text-slate-300"}>{ch.difficulty}</Badge>
                    <Badge className={ch.mode === "advanced" ? "border-cyan-500/40 bg-cyan-500/10 text-cyan-300" : "border-amber-500/40 bg-amber-500/10 text-amber-300"}>{ch.mode}</Badge>
                  </div>
                </div>
                <p className="flex-1 text-[12.5px] leading-relaxed text-slate-400">{ch.description}</p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {(ch.conditions?.required_categories || []).map((c: string) => (
                    <span key={c} className="rounded bg-white/5 px-1.5 py-0.5 text-[10.5px] text-slate-400">{c.replace(/_/g, " ")}</span>
                  ))}
                  {ch.conditions?.require_gpu && <span className="rounded bg-white/5 px-1.5 py-0.5 text-[10.5px] text-slate-400">dedicated GPU</span>}
                  {ch.conditions?.require_boot && <span className="rounded bg-white/5 px-1.5 py-0.5 text-[10.5px] text-slate-400">must boot</span>}
                  {ch.conditions?.require_post && <span className="rounded bg-white/5 px-1.5 py-0.5 text-[10.5px] text-slate-400">must pass POST</span>}
                  {ch.timeLimitSeconds && <span className="rounded bg-white/5 px-1.5 py-0.5 text-[10.5px] text-slate-400">limit {formatDuration(ch.timeLimitSeconds)}</span>}
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-500">
                  <span>Attempts: <span className="text-slate-300">{ch.completions.length}</span></span>
                  <span>Best score: <span className="text-slate-300">{best !== null ? `${best}` : "—"}</span></span>
                  <span>Fastest: <span className="text-slate-300">{fastest !== null ? formatDuration(fastest) : "—"}</span></span>
                </div>
                <div className="mt-4">
                  <button className={isActive ? "btn-amber w-full text-xs" : "btn-primary w-full text-xs"} disabled={starting !== null} onClick={() => (isActive ? navigate("/builder") : void start(ch))}>
                    {starting === ch.id ? "Preparing workspace…" : isActive ? "Resume active challenge" : "Start challenge →"}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal open={showResult && !!result} onClose={() => setShowResult(false)} title={result?.passed ? "Challenge passed" : "Challenge not passed yet"}>
        {result && (
          <div className="space-y-4">
            <div className={`rounded-xl border px-4 py-3 ${result.passed ? "border-emerald-500/40 bg-emerald-500/[0.07]" : "border-rose-500/40 bg-rose-500/[0.07]"}`}>
              <div className="flex items-center justify-between">
                <span className={`text-sm font-semibold ${result.passed ? "text-emerald-200" : "text-rose-200"}`}>{result.passed ? "All requirements met" : "Some requirements were not met"}</span>
                <span className="mono text-lg font-semibold text-white">{result.score}<span className="text-xs text-slate-400">/100</span></span>
              </div>
              <div className="mt-1 text-[11.5px] text-slate-400">POST result: {result.postResult.replace(/_/g, " ")} · Time: {formatDuration(result.elapsedSeconds)}</div>
            </div>
            <div className="space-y-1.5">
              {result.checks.map((c, i) => (
                <div key={i} className={`rounded-lg border px-3 py-2 text-[12px] ${c.passed ? "border-emerald-500/25 bg-emerald-500/[0.05]" : "border-rose-500/30 bg-rose-500/[0.06]"}`}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-slate-200">{c.label}</span>
                    <span className={c.passed ? "text-emerald-300" : "text-rose-300"}>{c.passed ? "PASS" : "FAIL"}</span>
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-500">{c.detail}</div>
                </div>
              ))}
            </div>
            <div className="flex justify-end gap-2">
              <button className="btn-ghost text-xs" onClick={() => { setShowResult(false); navigate("/builder"); }}>Keep working in 3D</button>
              <button className="btn-primary text-xs" onClick={() => setShowResult(false)}>Close</button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
