import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../stores/authStore";
import { useSim } from "../stores/simulationStore";
import { Badge, Panel, SectionTitle } from "../components/ui";

const PREFS_KEY = "pcbuilder3d.prefs";

interface Prefs {
  renderQuality: "high" | "balanced" | "performance";
  defaultCamera: string;
  showHints: boolean;
}

const DEFAULT_PREFS: Prefs = { renderQuality: "high", defaultCamera: "default", showHints: true };

function loadPrefs(): Prefs {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    return raw ? { ...DEFAULT_PREFS, ...JSON.parse(raw) } : DEFAULT_PREFS;
  } catch {
    return DEFAULT_PREFS;
  }
}

export default function Settings() {
  const { user, logout } = useAuth();
  const setNotice = useSim((s) => s.setNotice);
  const navigate = useNavigate();
  const [prefs, setPrefs] = useState<Prefs>(() => loadPrefs());
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
    } catch {
      /* storage unavailable */
    }
  }, [prefs]);

  const save = () => {
    setSaved(true);
    setNotice({ kind: "ok", text: "Preferences saved on this device." });
    setTimeout(() => setSaved(false), 2000);
  };

  const clearLocalData = () => {
    try {
      localStorage.removeItem("pcbuilder3d.lastBuild");
      localStorage.removeItem(PREFS_KEY);
    } catch {
      /* ignore */
    }
    useSim.setState({ buildId: null, payload: null, post: null, held: null, selectedId: null, activeCable: null, cableFrom: null, diagnostics: [] });
    setPrefs(DEFAULT_PREFS);
    setNotice({ kind: "info", text: "Local workspace data cleared. Your saved builds remain on the server." });
  };

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <SectionTitle title="Settings" subtitle="Account details, workspace preferences and application information." />

      <div className="grid gap-4 md:grid-cols-2">
        <Panel title="Profile">
          <div className="space-y-3 p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-violet-500 to-fuchsia-600 text-base font-bold text-white">
                {(user?.name || "U").slice(0, 1).toUpperCase()}
              </div>
              <div>
                <div className="text-sm font-semibold text-white">{user?.name}</div>
                <div className="text-xs text-slate-400">{user?.email}</div>
              </div>
            </div>
            <dl className="space-y-1.5 text-[12px]">
              <div className="flex justify-between border-b border-white/5 pb-1.5">
                <dt className="text-slate-500">Role</dt>
                <dd><Badge className={user?.role === "admin" ? "border-violet-500/40 bg-violet-500/10 text-violet-300" : "border-cyan-500/40 bg-cyan-500/10 text-cyan-300"}>{user?.role === "admin" ? "Administrator" : "Builder"}</Badge></dd>
              </div>
              <div className="flex justify-between border-b border-white/5 pb-1.5">
                <dt className="text-slate-500">Member since</dt>
                <dd className="text-slate-300">{user?.createdAt ? new Date(user.createdAt).toLocaleDateString() : "—"}</dd>
              </div>
              <div className="flex justify-between pb-1">
                <dt className="text-slate-500">Account ID</dt>
                <dd className="mono text-[11px] text-slate-400">{user?.id}</dd>
              </div>
            </dl>
            <div className="flex gap-2 pt-1">
              <button className="btn-ghost text-xs" onClick={() => { logout(); navigate("/login"); }}>Sign out</button>
            </div>
            <p className="text-[11px] leading-relaxed text-slate-500">
              To change your password, sign out and use <span className="text-slate-300">Forgot password</span> on the sign-in page. A one-time reset token will be issued.
            </p>
          </div>
        </Panel>

        <Panel title="Workspace preferences">
          <div className="space-y-4 p-4">
            <div>
              <label className="label">Rendering quality (this device)</label>
              <div className="grid grid-cols-3 gap-1.5">
                {(["high", "balanced", "performance"] as const).map((q) => (
                  <button
                    key={q}
                    onClick={() => setPrefs({ ...prefs, renderQuality: q })}
                    className={`rounded-lg border px-2 py-2 text-[11.5px] font-medium capitalize transition ${prefs.renderQuality === q ? "border-cyan-400/50 bg-cyan-400/10 text-cyan-200" : "border-white/10 bg-white/[0.02] text-slate-400 hover:border-white/20"}`}
                  >
                    {q}
                  </button>
                ))}
              </div>
              <p className="mt-1.5 text-[11px] text-slate-500">Lower quality reduces shadows and effects on slower GPUs. The simulation logic is identical in every mode.</p>
            </div>

            <div>
              <label className="label" htmlFor="defaultCamera">Preferred camera angle</label>
              <select id="defaultCamera" className="input" value={prefs.defaultCamera} onChange={(e) => setPrefs({ ...prefs, defaultCamera: e.target.value })}>
                <option value="default">Perspective</option>
                <option value="front">Front</option>
                <option value="rear">Rear</option>
                <option value="left">Left</option>
                <option value="right">Right</option>
                <option value="top">Top</option>
                <option value="internal">Internal</option>
              </select>
            </div>

            <label className="flex cursor-pointer items-start justify-between gap-4 rounded-lg border border-white/8 bg-white/[0.02] px-3 py-2.5">
              <div>
                <div className="text-sm text-slate-200">Workspace hints</div>
                <div className="text-[11px] text-slate-500">Show the orbit/zoom hint bar and control hints in the 3D workspace.</div>
              </div>
              <input type="checkbox" className="mt-1 h-4 w-4 accent-cyan-400" checked={prefs.showHints} onChange={(e) => setPrefs({ ...prefs, showHints: e.target.checked })} />
            </label>

            <div className="flex items-center justify-between">
              <button className="btn-ghost text-xs" onClick={clearLocalData}>Clear local workspace data</button>
              <button className="btn-primary text-xs" onClick={save}>{saved ? "Saved ✓" : "Save preferences"}</button>
            </div>
          </div>
        </Panel>
      </div>

      <Panel title="Simulation rules">
        <div className="grid gap-4 p-4 text-[12px] leading-relaxed text-slate-400 md:grid-cols-2">
          <div>
            <div className="mb-1 font-medium text-amber-300">Practice mode</div>
            Full manual assembly: no automatic alignment, snapping, cable routing or compatibility hints. Components must be oriented correctly and placed on the right mounting point by hand. Every mistake is recorded and affects your score out of 100.
          </div>
          <div>
            <div className="mb-1 font-medium text-cyan-300">Advanced mode</div>
            Hybrid assembly: you still handle every component, but toggleable guidance, auto alignment, snapping, cable guidance, compatibility warnings and troubleshooting assistance are available. Assistance never bypasses a hardware safety rule — incompatible parts are still rejected.
          </div>
        </div>
      </Panel>

      <Panel title="About">
        <div className="grid gap-2 p-4 text-[12px] text-slate-400 sm:grid-cols-2">
          <div className="flex justify-between border-b border-white/5 pb-1.5"><span className="text-slate-500">Application</span><span className="text-slate-200">PC Builder 3D</span></div>
          <div className="flex justify-between border-b border-white/5 pb-1.5"><span className="text-slate-500">Version</span><span className="mono text-slate-200">1.0.0</span></div>
          <div className="flex justify-between border-b border-white/5 pb-1.5"><span className="text-slate-500">Simulation engine</span><span className="text-slate-200">Deterministic rules engine</span></div>
          <div className="flex justify-between border-b border-white/5 pb-1.5"><span className="text-slate-500">3D renderer</span><span className="text-slate-200">React Three Fiber / Three.js</span></div>
          <div className="flex justify-between border-b border-white/5 pb-1.5"><span className="text-slate-500">Backend</span><span className="text-slate-200">FastAPI + SQLAlchemy</span></div>
          <div className="flex justify-between border-b border-white/5 pb-1.5"><span className="text-slate-500">Hardware catalogue</span><span className="text-slate-200">{useSim.getState().catalog.length} components</span></div>
        </div>
      </Panel>
    </div>
  );
}
