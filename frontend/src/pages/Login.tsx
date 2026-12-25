import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../stores/authStore";
import { api } from "../lib/api";

type Tab = "login" | "register" | "forgot";

export default function Login() {
  const navigate = useNavigate();
  const { login, register } = useAuth();
  const [tab, setTab] = useState<Tab>("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState(false);
  const [resetToken, setResetToken] = useState("");
  const [newPassword, setNewPassword] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setInfo("");
    setBusy(true);
    try {
      if (tab === "login") {
        await login(email, password);
        navigate("/dashboard");
      } else if (tab === "register") {
        await register(name, email, password);
        navigate("/dashboard");
      } else {
        const res = await api<{ message: string; resetToken?: string }>("/auth/forgot-password", { method: "POST", body: JSON.stringify({ email }) });
        setInfo(res.message);
        if (res.resetToken) setResetToken(res.resetToken);
      }
    } catch (err: any) {
      setError(err.message || "Something went wrong.");
    } finally {
      setBusy(false);
    }
  };

  const completeReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const res = await api<{ message: string }>("/auth/reset-password", { method: "POST", body: JSON.stringify({ token: resetToken, password: newPassword }) });
      setInfo(res.message);
      setResetToken("");
      setNewPassword("");
      setTab("login");
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const passwordOk = password.length >= 8 && /[A-Za-z]/.test(password) && /\d/.test(password);

  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <div className="grid w-full max-w-5xl overflow-hidden rounded-2xl border border-white/10 bg-[#0a1120]/90 shadow-2xl lg:grid-cols-2">
        {/* Brand side */}
        <div className="relative hidden flex-col justify-between overflow-hidden bg-gradient-to-br from-[#0c1a33] via-[#0a1224] to-[#070b14] p-8 lg:flex">
          <div>
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-400 to-cyan-600 text-slate-950">
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2"><rect x="6" y="6" width="12" height="12" rx="1.5" /><rect x="10" y="10" width="4" height="4" fill="currentColor" stroke="none" /></svg>
              </div>
              <div>
                <div className="text-lg font-semibold text-white">PC BUILDER <span className="text-cyan-400">3D</span></div>
                <div className="text-[10px] uppercase tracking-[0.22em] text-slate-500">Hardware Simulation Lab</div>
              </div>
            </div>
            <h2 className="mt-10 text-2xl font-semibold leading-tight text-white">Assemble. Diagnose.<br />Understand every component.</h2>
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-slate-400">
              A realistic 3D computer assembly simulator with a deterministic compatibility engine, power estimation, POST simulation and intelligent troubleshooting.
            </p>
            <ul className="mt-8 space-y-3 text-sm text-slate-300">
              {["Practice mode — full manual assembly", "Advanced mode — hybrid guided assembly", "Real cable management and port validation", "Power-on self-test, BIOS and boot simulation", "14 structured hardware lessons and 5 challenges"].map((t) => (
                <li key={t} className="flex items-center gap-2.5"><span className="h-1.5 w-1.5 rounded-full bg-cyan-400" />{t}</li>
              ))}
            </ul>
          </div>
          <div className="mono text-[11px] text-slate-600">Simulation engine v1.0 · WebGL 3D workspace</div>
        </div>

        {/* Form side */}
        <div className="p-7 sm:p-9">
          <div className="mb-6 flex gap-1 rounded-lg border border-white/8 bg-white/[0.02] p-1">
            {(["login", "register", "forgot"] as Tab[]).map((t) => (
              <button key={t} onClick={() => { setTab(t); setError(""); setInfo(""); }} className={`flex-1 rounded-md px-3 py-2 text-xs font-medium capitalize transition ${tab === t ? "bg-cyan-400/15 text-cyan-200" : "text-slate-400 hover:text-slate-200"}`}>
                {t === "login" ? "Sign in" : t === "register" ? "Create account" : "Forgot password"}
              </button>
            ))}
          </div>

          {tab !== "forgot" && (
            <form onSubmit={submit} className="space-y-4">
              {tab === "register" && (
                <div>
                  <label className="label">Full name</label>
                  <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" required minLength={2} />
                </div>
              )}
              <div>
                <label className="label">Email address</label>
                <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" required />
              </div>
              <div>
                <label className="label">Password</label>
                <input className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" required />
                {tab === "register" && (
                  <div className="mt-1.5 space-y-0.5 text-[11px]">
                    <div className={password.length >= 8 ? "text-emerald-400" : "text-slate-500"}>· At least 8 characters</div>
                    <div className={/[A-Za-z]/.test(password) && /\d/.test(password) ? "text-emerald-400" : "text-slate-500"}>· Contains a letter and a number</div>
                  </div>
                )}
              </div>
              {error && <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">{error}</div>}
              {info && <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200">{info}</div>}
              <button className="btn-primary w-full" disabled={busy || (tab === "register" && !passwordOk)}>
                {busy ? "Please wait…" : tab === "login" ? "Sign in" : "Create account"}
              </button>
            </form>
          )}

          {tab === "forgot" && (
            <div className="space-y-4">
              <form onSubmit={submit} className="space-y-4">
                <div>
                  <label className="label">Email address</label>
                  <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" required />
                </div>
                {error && <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">{error}</div>}
                {info && <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200">{info}</div>}
                <button className="btn-primary w-full" disabled={busy}>{busy ? "Please wait…" : "Request password reset"}</button>
              </form>
              {resetToken && (
                <form onSubmit={completeReset} className="space-y-3 rounded-lg border border-cyan-400/30 bg-cyan-400/[0.05] p-3">
                  <div className="text-xs text-cyan-200">Development mode: the reset token is returned directly because no email service is configured.</div>
                  <div>
                    <label className="label">New password</label>
                    <input className="input" type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="New password" required />
                  </div>
                  <button className="btn-amber w-full" disabled={busy || newPassword.length < 8}>Set new password</button>
                </form>
              )}
            </div>
          )}

          <p className="mt-6 text-center text-[11px] text-slate-500">
            Your builds, diagnostics, reports and learning progress are saved to your account.
          </p>
        </div>
      </div>
    </div>
  );
}
