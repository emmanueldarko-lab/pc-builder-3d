import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../stores/authStore";
import { useSim } from "../stores/simulationStore";

interface NavItem {
  to: string;
  label: string;
  icon: string;
  adminOnly?: boolean;
}

const NAV: NavItem[] = [
  { to: "/dashboard", label: "Dashboard", icon: "M3 11l9-8 9 8v9a2 2 0 01-2 2h-4v-7H9v7H5a2 2 0 01-2-2z" },
  { to: "/builder", label: "PC Builder", icon: "M4 5h16v11H4zM8 20h8M12 16v4" },
  { to: "/hardware", label: "Hardware Library", icon: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z" },
  { to: "/compatibility", label: "Compatibility", icon: "M5 12l4 4L19 6" },
  { to: "/cables", label: "Cable Management", icon: "M6 4v6a4 4 0 004 4h4a4 4 0 014 4v2M18 4v6" },
  { to: "/testing", label: "Testing Lab", icon: "M9 3v6l-5 9a2 2 0 002 3h12a2 2 0 002-3l-5-9V3M8 3h8" },
  { to: "/troubleshooting", label: "Troubleshooting", icon: "M12 9v4M12 17h.01M10.3 3.9L2.6 17a2 2 0 001.7 3h15.4a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z" },
  { to: "/learning", label: "Learning Centre", icon: "M4 5a2 2 0 012-2h13v16H6a2 2 0 00-2 2zM19 19H6" },
  { to: "/challenges", label: "Challenges", icon: "M8 21h8M12 17v4M7 4h10v5a5 5 0 01-10 0zM7 6H4v2a3 3 0 003 3M17 6h3v2a3 3 0 01-3 3" },
  { to: "/builds", label: "My Builds", icon: "M4 7h16M4 12h16M4 17h10" },
  { to: "/reports", label: "Reports", icon: "M6 3h9l4 4v14H6zM14 3v5h5M9 13h6M9 17h6" },
  { to: "/settings", label: "Settings", icon: "M12 15a3 3 0 100-6 3 3 0 000 6zM19 12l2-1-2-4-2 1-2-1-1-2h-4l-1 2-2 1-2-1-2 4 2 1v2l-2 1 2 4 2-1 2 1 1 2h4l1-2 2-1 2 1 2-4-2-1z" },
  { to: "/admin", label: "Administration", icon: "M12 3l8 4v5c0 5-3.5 8-8 9-4.5-1-8-4-8-9V7z", adminOnly: true },
];

export default function Shell() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const notice = useSim((s) => s.notice);
  const setNotice = useSim((s) => s.setNotice);
  const post = useSim((s) => s.post);
  const isWorkshop = location.pathname.startsWith("/builder");

  useEffect(() => {
    if (!notice) return;
    // In the 3D workshop an error stays on screen until the user dismisses it or retries,
    // so the explanation, fix hint and "Highlight area in 3D" action remain available.
    if (isWorkshop && notice.kind === "error") return;
    const t = setTimeout(() => setNotice(null), notice.kind === "error" ? 7000 : 4200);
    return () => clearTimeout(t);
  }, [notice, setNotice, isWorkshop]);

  useEffect(() => { setOpen(false); }, [location.pathname]);

  const items = NAV.filter((n) => !n.adminOnly || user?.role === "admin");

  const toastEl = notice ? (
    <div className={`animate-slide-up fixed ${isWorkshop ? "bottom-16" : "bottom-5"} right-5 z-[60] max-w-md rounded-xl border px-4 py-3 text-sm shadow-2xl backdrop-blur-md ${
      notice.kind === "ok" ? "border-emerald-500/40 bg-emerald-950/90 text-emerald-100"
        : notice.kind === "error" ? "border-rose-500/40 bg-rose-950/90 text-rose-100"
        : notice.kind === "warn" ? "border-amber-500/40 bg-amber-950/90 text-amber-100"
        : "border-cyan-500/40 bg-slate-900/95 text-slate-100"
    }`}>
      <div className="flex items-start gap-3">
        <div className="flex-1">
          <div>{notice.text}</div>
          {notice.detail && <div className="mt-1 text-xs opacity-80">{notice.detail}</div>}
        </div>
        <button className="text-xs opacity-60 hover:opacity-100" onClick={() => setNotice(null)}>Dismiss</button>
      </div>
    </div>
  ) : null;

  // The 3D workshop is the main focus of the screen: it takes the whole viewport and brings its own top bar.
  if (isWorkshop) {
    return (
      <div className="min-h-screen bg-[#070b14]">
        <Outlet />
        {toastEl}
      </div>
    );
  }

  return (
    <div className="flex min-h-screen">
      {/* Sidebar */}
      <aside className={`fixed inset-y-0 left-0 z-40 flex w-60 flex-col border-r border-white/8 bg-[#0a1020]/95 backdrop-blur transition-transform lg:translate-x-0 ${open ? "translate-x-0" : "-translate-x-full"}`}>
        <div className="flex items-center gap-3 px-5 py-5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-cyan-400 to-cyan-600 text-slate-950 shadow-[0_0_24px_rgba(34,211,238,0.35)]">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2"><rect x="6" y="6" width="12" height="12" rx="1.5" /><rect x="10" y="10" width="4" height="4" fill="currentColor" stroke="none" /></svg>
          </div>
          <div>
            <div className="text-sm font-semibold tracking-wide text-white">PC BUILDER <span className="text-cyan-400">3D</span></div>
            <div className="text-[10px] uppercase tracking-[0.2em] text-slate-500">Hardware Lab</div>
          </div>
        </div>
        <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 pb-4">
          {items.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `group flex items-center gap-3 rounded-lg px-3 py-2 text-[13px] font-medium transition-all ${
                  isActive ? "bg-cyan-400/10 text-cyan-200 shadow-[inset_2px_0_0_#22d3ee]" : "text-slate-400 hover:bg-white/5 hover:text-slate-100"
                }`
              }
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={item.icon} /></svg>
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div className="border-t border-white/8 p-4">
          <div className="mb-3 flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-violet-500 to-fuchsia-600 text-xs font-bold text-white">
              {(user?.name || "U").slice(0, 1).toUpperCase()}
            </div>
            <div className="min-w-0">
              <div className="truncate text-xs font-medium text-slate-200">{user?.name}</div>
              <div className="truncate text-[10px] text-slate-500">{user?.role === "admin" ? "Administrator" : "Builder"}</div>
            </div>
          </div>
          <button className="btn-ghost w-full !py-1.5 text-xs" onClick={() => { logout(); navigate("/login"); }}>Sign out</button>
        </div>
      </aside>

      {open && <div className="fixed inset-0 z-30 bg-black/60 lg:hidden" onClick={() => setOpen(false)} />}

      {/* Main */}
      <div className="flex min-w-0 flex-1 flex-col lg:pl-60">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-3 border-b border-white/8 bg-[#070b14]/80 px-4 backdrop-blur-md lg:px-6">
          <div className="flex items-center gap-3">
            <button className="btn-ghost !p-2 lg:hidden" onClick={() => setOpen(true)} aria-label="Open navigation">
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
            </button>
            <span className="text-xs text-slate-500">Workstation</span>
            <span className="text-slate-700">/</span>
            <span className="text-xs font-medium text-slate-300">{items.find((i) => location.pathname.startsWith(i.to))?.label || "PC Builder 3D"}</span>
          </div>
          <div className="flex items-center gap-2">
            {post && (
              <span className={`chip ${post.result === "FAILED" ? "border-rose-500/40 bg-rose-500/10 text-rose-300" : post.result === "SUCCESS" ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300" : "border-amber-500/40 bg-amber-500/10 text-amber-300"}`}>
                POST: {post.result.replace(/_/g, " ")}
              </span>
            )}
            <span className="hidden text-[11px] text-slate-500 sm:inline">Simulation engine v1.0</span>
          </div>
        </header>
        <main className="flex-1 p-4 lg:p-6">
          <Outlet />
        </main>
      </div>

      {/* Toast */}
      {toastEl}
    </div>
  );
}
