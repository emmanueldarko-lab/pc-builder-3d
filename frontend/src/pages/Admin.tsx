import { useCallback, useEffect, useMemo, useState } from "react";
import { api, apiUrl, getToken } from "../lib/api";
import { Badge, Modal, Panel, SectionTitle, Spinner, StatCard } from "../components/ui";
import type { Challenge, Component, User } from "../types";

interface Stats {
  users: number; builds: number; reports: number; hardware: number; hardwareByCategory: Record<string, number>;
  challenges: number; challengeCompletions: number; lessons: number; lessonCompletions: number;
}

const CATEGORIES = ["case", "motherboard", "cpu", "cooler", "ram", "gpu", "psu", "storage", "fan", "thermal_paste", "monitor", "keyboard", "mouse", "speaker", "network", "usb_storage"];

const EMPTY_FORM = {
  id: "", category: "case", name: "", manufacturer: "", model: "", price: "", specs: "{}", status: "active",
};

function parseJson(text: string, label: string): any {
  try {
    return JSON.parse(text || "{}");
  } catch {
    throw new Error(`${label} is not valid JSON.`);
  }
}

export default function Admin() {
  const [tab, setTab] = useState<"overview" | "users" | "hardware" | "content">("overview");
  const [stats, setStats] = useState<Stats | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [hardware, setHardware] = useState<Component[]>([]);
  const [lessonsCount, setLessonsCount] = useState(0);
  const [challenges, setChallenges] = useState<Challenge[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [catFilter, setCatFilter] = useState("all");

  const [hwModal, setHwModal] = useState<{ mode: "create" | "edit"; id?: string } | null>(null);
  const [form, setForm] = useState({ ...EMPTY_FORM });
  const [uploadTarget, setUploadTarget] = useState<{ id: string; kind: "model" | "image" } | null>(null);
  const [uploadFile, setUploadFile] = useState<File | null>(null);

  const [lessonForm, setLessonForm] = useState({ id: "", title: "", summary: "", order_index: "0", sections: "[\n  { \"heading\": \"Introduction\", \"body\": \"...\" }\n]", quiz: "[]" });
  const [challengeForm, setChallengeForm] = useState({ id: "", title: "", description: "", difficulty: "Beginner", mode: "advanced", time_limit_seconds: "", conditions: "{}", order_index: "0" });

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [s, u, h, l, c] = await Promise.all([
        api<Stats>("/admin/stats"),
        api<{ items: User[] }>("/admin/users"),
        api<{ items: Component[] }>("/hardware?include_inactive=true"),
        api<{ total: number }>("/lessons"),
        api<{ items: Challenge[] }>("/challenges"),
      ]);
      setStats(s);
      setUsers(u.items);
      setHardware(h.items);
      setLessonsCount(l.total);
      setChallenges(c.items);
    } catch (e: any) {
      setError(e.message || "Could not load administration data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void loadAll(); }, [loadAll]);

  const flash = (text: string) => {
    setMessage(text);
    setError(null);
    setTimeout(() => setMessage((m) => (m === text ? null : m)), 4000);
  };

  const changeRole = async (u: User, role: "user" | "admin") => {
    setBusy(u.id);
    setError(null);
    try {
      await api(`/admin/users/${u.id}/role`, { method: "PUT", body: JSON.stringify({ role }) });
      setUsers((prev) => prev.map((x) => (x.id === u.id ? { ...x, role } : x)));
      flash(`${u.name} is now ${role === "admin" ? "an administrator" : "a builder"}.`);
    } catch (e: any) {
      setError(e.message || "Could not update role.");
    } finally {
      setBusy(null);
    }
  };

  const openCreate = () => {
    setForm({ ...EMPTY_FORM });
    setHwModal({ mode: "create" });
  };

  const openEdit = (c: Component) => {
    setForm({
      id: c.id, category: c.category, name: c.name, manufacturer: c.manufacturer, model: c.model,
      price: c.price !== null && c.price !== undefined ? String(c.price) : "",
      specs: JSON.stringify(c.specs || {}, null, 2), status: c.status || "active",
    });
    setHwModal({ mode: "edit", id: c.id });
  };

  const saveHardware = async () => {
    if (!hwModal) return;
    setError(null);
    let specs: any;
    try {
      specs = parseJson(form.specs, "Specifications");
    } catch (e: any) {
      setError(e.message);
      return;
    }
    const price = form.price.trim() === "" ? null : Number(form.price);
    if (price !== null && (Number.isNaN(price) || price < 0)) {
      setError("Price must be a non-negative number.");
      return;
    }
    setBusy("hw-save");
    try {
      if (hwModal.mode === "create") {
        const body: any = { category: form.category, name: form.name.trim(), manufacturer: form.manufacturer.trim(), model: form.model.trim(), price, specs, status: form.status };
        if (form.id.trim()) body.id = form.id.trim();
        await api("/admin/hardware", { method: "POST", body: JSON.stringify(body) });
        flash(`Component "${body.name}" created.`);
      } else {
        await api(`/admin/hardware/${hwModal.id}`, { method: "PUT", body: JSON.stringify({ name: form.name.trim(), manufacturer: form.manufacturer.trim(), model: form.model.trim(), price, specs, status: form.status }) });
        flash(`Component "${form.name}" updated.`);
      }
      setHwModal(null);
      await loadAll();
    } catch (e: any) {
      setError(e.message || "Could not save the component.");
    } finally {
      setBusy(null);
    }
  };

  const retireHardware = async (c: Component) => {
    setBusy(c.id);
    setError(null);
    try {
      const res = await api<any>(`/admin/hardware/${c.id}`, { method: "DELETE" });
      flash(res.message || `${c.name} retired.`);
      await loadAll();
    } catch (e: any) {
      setError(e.message || "Could not retire the component.");
    } finally {
      setBusy(null);
    }
  };

  const restoreHardware = async (c: Component) => {
    setBusy(c.id);
    setError(null);
    try {
      await api(`/admin/hardware/${c.id}`, { method: "PUT", body: JSON.stringify({ status: "active" }) });
      flash(`${c.name} restored to the active catalogue.`);
      await loadAll();
    } catch (e: any) {
      setError(e.message || "Could not restore the component.");
    } finally {
      setBusy(null);
    }
  };

  const doUpload = async () => {
    if (!uploadTarget || !uploadFile) return;
    setBusy("upload");
    setError(null);
    try {
      const fd = new FormData();
      fd.append("file", uploadFile);
      const token = getToken();
      const res = await fetch(apiUrl(`/admin/hardware/${uploadTarget.id}/model?kind=${uploadTarget.kind}`), {
        method: "POST",
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: fd,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.detail || `Upload failed (${res.status}).`);
      flash(`${uploadTarget.kind === "model" ? "3D model" : "Image"} uploaded for ${uploadTarget.id}.`);
      setUploadTarget(null);
      setUploadFile(null);
      await loadAll();
    } catch (e: any) {
      setError(e.message || "Upload failed.");
    } finally {
      setBusy(null);
    }
  };

  const createLesson = async () => {
    setError(null);
    let sections: any, quiz: any;
    try {
      sections = JSON.parse(lessonForm.sections || "[]");
      quiz = parseJson(lessonForm.quiz, "Quiz");
      if (!Array.isArray(sections) || sections.length === 0) throw new Error("Sections must be a non-empty JSON array.");
      if (!Array.isArray(quiz)) throw new Error("Quiz must be a JSON array.");
    } catch (e: any) {
      setError(e.message);
      return;
    }
    setBusy("lesson");
    try {
      await api("/admin/lessons", {
        method: "POST",
        body: JSON.stringify({ id: lessonForm.id.trim(), title: lessonForm.title.trim(), summary: lessonForm.summary.trim(), order_index: Number(lessonForm.order_index) || 0, content: { sections }, quiz }),
      });
      flash(`Lesson "${lessonForm.title}" published.`);
      setLessonForm({ id: "", title: "", summary: "", order_index: "0", sections: "[\n  { \"heading\": \"Introduction\", \"body\": \"...\" }\n]", quiz: "[]" });
      await loadAll();
    } catch (e: any) {
      setError(e.message || "Could not publish lesson.");
    } finally {
      setBusy(null);
    }
  };

  const createChallenge = async () => {
    setError(null);
    let conditions: any;
    try {
      conditions = parseJson(challengeForm.conditions, "Conditions");
    } catch (e: any) {
      setError(e.message);
      return;
    }
    setBusy("challenge");
    try {
      await api("/admin/challenges", {
        method: "POST",
        body: JSON.stringify({
          id: challengeForm.id.trim(), title: challengeForm.title.trim(), description: challengeForm.description.trim(), difficulty: challengeForm.difficulty,
          mode: challengeForm.mode, time_limit_seconds: challengeForm.time_limit_seconds ? Number(challengeForm.time_limit_seconds) : null,
          conditions, order_index: Number(challengeForm.order_index) || 0,
        }),
      });
      flash(`Challenge "${challengeForm.title}" published.`);
      setChallengeForm({ id: "", title: "", description: "", difficulty: "Beginner", mode: "advanced", time_limit_seconds: "", conditions: "{}", order_index: "0" });
      await loadAll();
    } catch (e: any) {
      setError(e.message || "Could not publish challenge.");
    } finally {
      setBusy(null);
    }
  };

  const filteredHardware = useMemo(
    () =>
      hardware.filter((c) => {
        if (catFilter !== "all" && c.category !== catFilter) return false;
        if (query && !`${c.name} ${c.manufacturer} ${c.model} ${c.id}`.toLowerCase().includes(query.toLowerCase())) return false;
        return true;
      }),
    [hardware, catFilter, query]
  );

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <SectionTitle title="Administration" subtitle="Platform statistics, user roles, hardware catalogue management and learning content." right={<button className="btn-ghost text-xs" onClick={() => void loadAll()}>Refresh</button>} />

      {message && <div className="rounded-lg border border-emerald-500/35 bg-emerald-500/[0.07] px-4 py-2.5 text-xs text-emerald-200">{message}</div>}
      {error && <div className="rounded-lg border border-rose-500/35 bg-rose-500/[0.07] px-4 py-2.5 text-xs text-rose-200">{error}</div>}

      <div className="flex flex-wrap gap-1.5">
        {([
          ["overview", "Overview"],
          ["users", `Users (${users.length})`],
          ["hardware", `Hardware (${hardware.length})`],
          ["content", "Learning content"],
        ] as const).map(([k, label]) => (
          <button key={k} onClick={() => setTab(k)} className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${tab === k ? "bg-cyan-400/15 text-cyan-200" : "text-slate-400 hover:bg-white/5"}`}>{label}</button>
        ))}
      </div>

      {loading && <div className="flex h-40 items-center justify-center"><Spinner label="Loading administration data…" /></div>}

      {!loading && tab === "overview" && stats && (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Users" value={stats.users} sub="Registered accounts" />
            <StatCard label="Builds" value={stats.builds} sub="Saved workspaces" accent="violet" />
            <StatCard label="Reports" value={stats.reports} sub="Generated build reports" accent="emerald" />
            <StatCard label="Hardware" value={stats.hardware} sub="Catalogue components" accent="amber" />
            <StatCard label="Challenges" value={stats.challenges} sub={`${stats.challengeCompletions} completions`} accent="rose" />
            <StatCard label="Lessons" value={stats.lessons} sub={`${stats.lessonCompletions} completions`} accent="cyan" />
            <StatCard label="Challenge pass rate" value={stats.challenges ? `${Math.round((stats.challengeCompletions / Math.max(1, stats.challenges)) * 100)}%` : "—"} sub="Completions per challenge" accent="emerald" />
            <StatCard label="Lesson engagement" value={stats.lessons ? `${Math.round((stats.lessonCompletions / Math.max(1, stats.lessons)) * 100)}%` : "—"} sub="Completions per lesson" accent="violet" />
          </div>
          <Panel title="Hardware catalogue by category">
            <div className="grid gap-2 p-4 sm:grid-cols-3 lg:grid-cols-4">
              {Object.entries(stats.hardwareByCategory).sort((a, b) => b[1] - a[1]).map(([cat, n]) => (
                <div key={cat} className="flex items-center justify-between rounded-lg border border-white/8 bg-white/[0.02] px-3 py-2 text-[12px]">
                  <span className="capitalize text-slate-300">{cat.replace(/_/g, " ")}</span>
                  <span className="mono text-slate-100">{n}</span>
                </div>
              ))}
            </div>
          </Panel>
        </div>
      )}

      {!loading && tab === "users" && (
        <Panel title="User accounts">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[12px]">
              <thead className="text-[10.5px] uppercase tracking-wider text-slate-500">
                <tr className="border-b border-white/8">
                  <th className="px-4 py-2">Name</th>
                  <th className="px-4 py-2">Email</th>
                  <th className="px-4 py-2">Role</th>
                  <th className="px-4 py-2">Joined</th>
                  <th className="px-4 py-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id} className="border-b border-white/5">
                    <td className="px-4 py-2.5 text-slate-200">{u.name}</td>
                    <td className="px-4 py-2.5 text-slate-400">{u.email}</td>
                    <td className="px-4 py-2.5"><Badge className={u.role === "admin" ? "border-violet-500/40 bg-violet-500/10 text-violet-300" : "border-cyan-500/40 bg-cyan-500/10 text-cyan-300"}>{u.role}</Badge></td>
                    <td className="px-4 py-2.5 text-slate-500">{u.createdAt ? new Date(u.createdAt).toLocaleDateString() : "—"}</td>
                    <td className="px-4 py-2.5 text-right">
                      <button
                        className="btn-ghost !px-2.5 !py-1 text-[11px]"
                        disabled={busy === u.id}
                        onClick={() => void changeRole(u, u.role === "admin" ? "user" : "admin")}
                      >
                        {u.role === "admin" ? "Make builder" : "Make administrator"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      )}

      {!loading && tab === "hardware" && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <input className="input max-w-xs !py-1.5 text-xs" placeholder="Search id, name, model…" value={query} onChange={(e) => setQuery(e.target.value)} />
            <select className="input !w-auto !py-1.5 text-xs" value={catFilter} onChange={(e) => setCatFilter(e.target.value)}>
              <option value="all">All categories</option>
              {CATEGORIES.map((c) => <option key={c} value={c}>{c.replace(/_/g, " ")}</option>)}
            </select>
            <span className="text-[11px] text-slate-500">{filteredHardware.length} shown</span>
            <button className="btn-primary ml-auto !py-1.5 text-xs" onClick={openCreate}>Add component</button>
          </div>

          <Panel>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[12px]">
                <thead className="text-[10.5px] uppercase tracking-wider text-slate-500">
                  <tr className="border-b border-white/8">
                    <th className="px-4 py-2">Component</th>
                    <th className="px-4 py-2">Category</th>
                    <th className="px-4 py-2">Price</th>
                    <th className="px-4 py-2">Status</th>
                    <th className="px-4 py-2 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredHardware.map((c) => (
                    <tr key={c.id} className="border-b border-white/5">
                      <td className="px-4 py-2.5">
                        <div className="text-slate-200">{c.name}</div>
                        <div className="mono text-[10.5px] text-slate-500">{c.id} · {c.manufacturer} {c.model}{c.model_file ? " · custom model" : ""}{c.image ? " · image" : ""}</div>
                      </td>
                      <td className="px-4 py-2.5 capitalize text-slate-400">{c.category.replace(/_/g, " ")}</td>
                      <td className="mono px-4 py-2.5 text-slate-300">{c.price !== null && c.price !== undefined ? `$${Number(c.price).toFixed(2)}` : "—"}</td>
                      <td className="px-4 py-2.5"><Badge className={c.status === "active" ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300" : "border-slate-500/40 bg-slate-500/10 text-slate-400"}>{c.status || "active"}</Badge></td>
                      <td className="px-4 py-2.5">
                        <div className="flex flex-wrap justify-end gap-1">
                          <button className="btn-ghost !px-2 !py-0.5 text-[10.5px]" onClick={() => openEdit(c)}>Edit</button>
                          <button className="btn-ghost !px-2 !py-0.5 text-[10.5px]" onClick={() => { setUploadTarget({ id: c.id, kind: "model" }); setUploadFile(null); }}>Upload GLB</button>
                          <button className="btn-ghost !px-2 !py-0.5 text-[10.5px]" onClick={() => { setUploadTarget({ id: c.id, kind: "image" }); setUploadFile(null); }}>Upload image</button>
                          {c.status === "active" ? (
                            <button className="btn-danger !px-2 !py-0.5 text-[10.5px]" disabled={busy === c.id} onClick={() => void retireHardware(c)}>Retire</button>
                          ) : (
                            <button className="btn-ghost !px-2 !py-0.5 text-[10.5px]" disabled={busy === c.id} onClick={() => void restoreHardware(c)}>Restore</button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                  {filteredHardware.length === 0 && (
                    <tr><td colSpan={5} className="px-4 py-8 text-center text-xs text-slate-500">No components match your filters.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </Panel>
        </div>
      )}

      {!loading && tab === "content" && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Panel title={`Publish a lesson (${lessonsCount} published)`}>
            <div className="space-y-3 p-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div><label className="label">Lesson ID</label><input className="input" placeholder="lesson-15-psu-basics" value={lessonForm.id} onChange={(e) => setLessonForm({ ...lessonForm, id: e.target.value })} /></div>
                <div><label className="label">Order index</label><input className="input" type="number" value={lessonForm.order_index} onChange={(e) => setLessonForm({ ...lessonForm, order_index: e.target.value })} /></div>
              </div>
              <div><label className="label">Title</label><input className="input" value={lessonForm.title} onChange={(e) => setLessonForm({ ...lessonForm, title: e.target.value })} /></div>
              <div><label className="label">Summary</label><textarea className="input min-h-[60px]" value={lessonForm.summary} onChange={(e) => setLessonForm({ ...lessonForm, summary: e.target.value })} /></div>
              <div><label className="label">Sections (JSON array of {"{ heading, body }"})</label><textarea className="input mono min-h-[120px] text-[11px]" value={lessonForm.sections} onChange={(e) => setLessonForm({ ...lessonForm, sections: e.target.value })} /></div>
              <div><label className="label">Quiz (JSON array of {"{ question, options, answer }"})</label><textarea className="input mono min-h-[80px] text-[11px]" value={lessonForm.quiz} onChange={(e) => setLessonForm({ ...lessonForm, quiz: e.target.value })} /></div>
              <button className="btn-primary w-full text-xs" disabled={busy === "lesson"} onClick={() => void createLesson()}>{busy === "lesson" ? "Publishing…" : "Publish lesson"}</button>
            </div>
          </Panel>

          <div className="space-y-4">
            <Panel title={`Publish a challenge (${challenges.length} published)`}>
              <div className="space-y-3 p-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div><label className="label">Challenge ID</label><input className="input" placeholder="challenge-06-cable-master" value={challengeForm.id} onChange={(e) => setChallengeForm({ ...challengeForm, id: e.target.value })} /></div>
                  <div><label className="label">Order index</label><input className="input" type="number" value={challengeForm.order_index} onChange={(e) => setChallengeForm({ ...challengeForm, order_index: e.target.value })} /></div>
                </div>
                <div><label className="label">Title</label><input className="input" value={challengeForm.title} onChange={(e) => setChallengeForm({ ...challengeForm, title: e.target.value })} /></div>
                <div><label className="label">Description</label><textarea className="input min-h-[60px]" value={challengeForm.description} onChange={(e) => setChallengeForm({ ...challengeForm, description: e.target.value })} /></div>
                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label className="label">Difficulty</label>
                    <select className="input" value={challengeForm.difficulty} onChange={(e) => setChallengeForm({ ...challengeForm, difficulty: e.target.value })}>
                      {["Beginner", "Intermediate", "Advanced"].map((d) => <option key={d}>{d}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="label">Mode</label>
                    <select className="input" value={challengeForm.mode} onChange={(e) => setChallengeForm({ ...challengeForm, mode: e.target.value })}>
                      <option value="advanced">Advanced</option>
                      <option value="practice">Practice</option>
                    </select>
                  </div>
                  <div><label className="label">Time limit (s)</label><input className="input" type="number" placeholder="optional" value={challengeForm.time_limit_seconds} onChange={(e) => setChallengeForm({ ...challengeForm, time_limit_seconds: e.target.value })} /></div>
                </div>
                <div><label className="label">Conditions (JSON)</label><textarea className="input mono min-h-[70px] text-[11px]" value={challengeForm.conditions} onChange={(e) => setChallengeForm({ ...challengeForm, conditions: e.target.value })} /></div>
                <button className="btn-primary w-full text-xs" disabled={busy === "challenge"} onClick={() => void createChallenge()}>{busy === "challenge" ? "Publishing…" : "Publish challenge"}</button>
              </div>
            </Panel>
            <Panel title="Existing challenges">
              <div className="divide-y divide-white/5">
                {challenges.map((c) => (
                  <div key={c.id} className="flex items-center justify-between gap-2 px-4 py-2 text-[11.5px]">
                    <span className="text-slate-300">{c.title}</span>
                    <span className="text-slate-500">{c.difficulty} · {c.mode} · {c.completions.length} completions</span>
                  </div>
                ))}
              </div>
            </Panel>
          </div>
        </div>
      )}

      {/* Hardware create/edit modal */}
      <Modal open={!!hwModal} onClose={() => setHwModal(null)} title={hwModal?.mode === "edit" ? `Edit ${form.name}` : "Add hardware component"} wide>
        <div className="grid gap-3 sm:grid-cols-2">
          {hwModal?.mode === "create" && (
            <div>
              <label className="label">Component ID (optional — generated if empty)</label>
              <input className="input" placeholder="e.g. case-fractal-north" value={form.id} onChange={(e) => setForm({ ...form, id: e.target.value })} />
            </div>
          )}
          <div>
            <label className="label">Category</label>
            <select className="input" value={form.category} disabled={hwModal?.mode === "edit"} onChange={(e) => setForm({ ...form, category: e.target.value })}>
              {CATEGORIES.map((c) => <option key={c} value={c}>{c.replace(/_/g, " ")}</option>)}
            </select>
          </div>
          <div><label className="label">Name</label><input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
          <div><label className="label">Manufacturer</label><input className="input" value={form.manufacturer} onChange={(e) => setForm({ ...form, manufacturer: e.target.value })} /></div>
          <div><label className="label">Model</label><input className="input" value={form.model} onChange={(e) => setForm({ ...form, model: e.target.value })} /></div>
          <div><label className="label">Price (USD)</label><input className="input" type="number" min="0" step="0.01" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} /></div>
          <div>
            <label className="label">Status</label>
            <select className="input" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>
        </div>
        <div className="mt-3">
          <label className="label">Specifications (JSON — drives compatibility, power and 3D layout)</label>
          <textarea className="input mono min-h-[180px] text-[11px]" value={form.specs} onChange={(e) => setForm({ ...form, specs: e.target.value })} />
        </div>
        <div className="mt-4 flex justify-end gap-2">
          <button className="btn-ghost text-xs" onClick={() => setHwModal(null)}>Cancel</button>
          <button className="btn-primary text-xs" disabled={busy === "hw-save"} onClick={() => void saveHardware()}>{busy === "hw-save" ? "Saving…" : hwModal?.mode === "edit" ? "Save changes" : "Create component"}</button>
        </div>
      </Modal>

      {/* Upload modal */}
      <Modal open={!!uploadTarget} onClose={() => setUploadTarget(null)} title={uploadTarget?.kind === "model" ? "Upload 3D model" : "Upload component image"}>
        <p className="mb-3 text-xs leading-relaxed text-slate-400">
          {uploadTarget?.kind === "model"
            ? "Upload a .glb or .gltf file (validated for the glTF header, max 20 MB). Procedural 3D geometry remains the fallback in the workspace."
            : "Upload a .png, .jpg, .jpeg, .webp or .svg image (max 20 MB)."}
        </p>
        <div className="mb-1 text-[11px] text-slate-500">Component: <span className="mono text-slate-300">{uploadTarget?.id}</span></div>
        <input type="file" className="input text-xs" accept={uploadTarget?.kind === "model" ? ".glb,.gltf" : ".png,.jpg,.jpeg,.webp,.svg"} onChange={(e) => setUploadFile(e.target.files?.[0] || null)} />
        <div className="mt-4 flex justify-end gap-2">
          <button className="btn-ghost text-xs" onClick={() => setUploadTarget(null)}>Cancel</button>
          <button className="btn-primary text-xs" disabled={!uploadFile || busy === "upload"} onClick={() => void doUpload()}>{busy === "upload" ? "Uploading…" : "Upload"}</button>
        </div>
      </Modal>
    </div>
  );
}
