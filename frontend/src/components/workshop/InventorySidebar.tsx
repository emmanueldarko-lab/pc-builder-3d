import { useState } from "react";
import { useSim } from "../../stores/simulationStore";
import { CABLE_DEFS } from "../../three/AssemblyScene";
import { formatMoney } from "../../lib/api";
import { specLine } from "../../lib/format";
import type { EvaluatedStep } from "../../lib/guide";

interface InvTab {
  key: string;
  label: string;
  cats: string[] | null; // null = all installable hardware
  icon: string;
}

const TABS: InvTab[] = [
  { key: "all", label: "All hardware", cats: null, icon: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z" },
  { key: "cpu", label: "CPUs", cats: ["cpu"], icon: "M6 6h12v12H6zM9 9h6v6H9zM9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4" },
  { key: "motherboard", label: "Motherboards", cats: ["motherboard"], icon: "M4 4h16v16H4zM8 8h8v8H8zM4 9h4M4 15h4" },
  { key: "ram", label: "RAM", cats: ["ram"], icon: "M3 8h18v8H3zM7 8v8M11 8v8M15 8v8M5 19v-3M19 19v-3" },
  { key: "gpu", label: "GPUs", cats: ["gpu"], icon: "M2 7h20v10H2zM6 10h3v4H6zM12 10h3v4h-3zM18 11h2M6 17v3" },
  { key: "storage", label: "Storage", cats: ["storage"], icon: "M4 5h16v14H4zM7 9h10M7 13h6M7 16h3" },
  { key: "psu", label: "Power supplies", cats: ["psu"], icon: "M4 6h16v12H4zM13 9l-3 4h3l-1 3 4-5h-3z" },
  { key: "cooler", label: "Cooling systems", cats: ["cooler"], icon: "M12 4v16M4 12h16M6.5 6.5l11 11M17.5 6.5l-11 11" },
  { key: "fan", label: "Fans", cats: ["fan"], icon: "M12 12a9 9 0 109 9M12 12a3 3 0 100 .01" },
  { key: "cables", label: "Cables", cats: [], icon: "M6 4v6a4 4 0 004 4h4a4 4 0 014 4v2M18 4v6" },
  { key: "case", label: "Cases", cats: ["case"], icon: "M5 3h14v18H5zM9 7h6M9 11h6M9 15h3" },
  { key: "tools", label: "Tools", cats: ["thermal_paste"], icon: "M14 6l4 4M4 20l9-9 3 3-9 9H4zM15 5l4 4" },
  { key: "external", label: "External peripherals", cats: ["monitor", "keyboard", "mouse", "speaker", "network", "usb_storage"], icon: "M3 5h18v11H3zM8 20h8M12 16v4" },
];

const BENCH_TOOLS = ["Phillips #2 screwdriver", "Antistatic wrist strap", "Magnetic screw tray", "Isopropyl alcohol & lint-free wipe", "Cable ties", "Thermal paste applicator"];

const CABLE_GROUPS: { key: string; label: string; types: string[] }[] = [
  { key: "power", label: "Power", types: ["atx24", "eps8", "pcie8", "12v2x6", "sata_power"] },
  { key: "cooling", label: "Cooling", types: ["cpu_fan", "pump", "case_fan"] },
  { key: "front", label: "Front panel", types: ["fp_power", "fp_reset", "fp_power_led", "fp_hdd_led"] },
  { key: "data", label: "Data & headers", types: ["sata_data", "front_usb", "front_audio"] },
  { key: "external", label: "Display & peripherals", types: ["hdmi", "displayport", "usb", "audio_35mm", "ethernet"] },
];

export default function InventorySidebar({ focused }: { focused: EvaluatedStep | null }) {
  const catalog = useSim((s) => s.catalog);
  const payload = useSim((s) => s.payload);
  const held = useSim((s) => s.held);
  const hold = useSim((s) => s.hold);
  const selectedId = useSim((s) => s.selectedId);
  const select = useSim((s) => s.select);
  const activeCable = useSim((s) => s.activeCable);
  const setActiveCable = useSim((s) => s.setActiveCable);
  const disconnect = useSim((s) => s.disconnect);
  const busy = useSim((s) => s.busy);
  const [tab, setTab] = useState("all");
  const [query, setQuery] = useState("");
  if (!payload) return null;

  const activeTab = TABS.find((t) => t.key === tab) || TABS[0];
  const installed = payload.state.installed;
  const allowed = payload.allowed_components;
  const installedCats = new Set(Object.keys(installed).map((id) => catalog.find((c) => c.id === id)?.category));

  const counts: Record<string, number> = {};
  for (const t of TABS) {
    counts[t.key] = catalog.filter((c) => {
      if (c.category === "cable") return false;
      if (t.cats && !t.cats.includes(c.category)) return false;
      if (allowed && !allowed.includes(c.id) && !installed[c.id]) return false;
      return true;
    }).length;
  }

  const items = catalog.filter((c) => {
    if (c.category === "cable") return false;
    if (activeTab.cats && !activeTab.cats.includes(c.category)) return false;
    if (allowed && !allowed.includes(c.id) && !installed[c.id]) return false;
    if (query && !`${c.name} ${c.manufacturer} ${c.model}`.toLowerCase().includes(query.toLowerCase())) return false;
    return true;
  });

  const neededCat = focused && !focused.done ? focused.category || null : null;
  const reqs = payload.cables.requirements;
  const connectedCount = payload.cables.required_connected;
  const totalReq = payload.cables.required_total;

  return (
    <aside className="flex h-full min-h-0 flex-col border-r border-white/8 bg-[#0a1120]/90">
      <div className="border-b border-white/8 px-3 pb-2.5 pt-3">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="panel-title">Hardware inventory</h2>
          <span className="mono text-[10px] text-slate-500">{Object.keys(installed).length} installed</span>
        </div>
        <input className="input !py-1.5 text-xs" placeholder="Search hardware…" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search hardware" />
        <div className="mt-2 grid grid-cols-2 gap-1" role="tablist" aria-label="Hardware categories">
          {TABS.map((t) => (
            <button
              key={t.key}
              role="tab"
              aria-selected={tab === t.key}
              onClick={() => setTab(t.key)}
              title={t.label}
              className={`flex items-center gap-1.5 rounded-md px-1.5 py-1 text-left text-[10px] font-medium transition ${
                tab === t.key ? "bg-cyan-400/15 text-cyan-200" : "text-slate-400 hover:bg-white/5 hover:text-slate-200"
              }`}
            >
              <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={t.icon} /></svg>
              <span className="truncate">{t.label}</span>
              <span className="mono ml-auto text-[9.5px] text-slate-600">{counts[t.key]}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-2.5">
        {tab === "cables" ? (
          <div className="space-y-3">
            <div className="rounded-lg border border-white/8 bg-white/[0.02] p-2 text-[11px] text-slate-400">
              {activeCable ? (
                <>
                  <div className="font-medium text-cyan-300">Cable mode: {CABLE_DEFS[activeCable]?.label}</div>
                  <div className="mt-1">Click the glowing source port in the 3D view, then the destination port.</div>
                  <button className="btn-ghost mt-2 !py-1 text-[11px]" onClick={() => setActiveCable(null)}>Cancel cable mode</button>
                </>
              ) : (
                <>Pick a cable below, then click its two ports in the 3D scene. Required: <span className="mono text-slate-200">{connectedCount}/{totalReq}</span></>
              )}
            </div>
            {CABLE_GROUPS.map((g) => {
              const list = reqs.filter((r) => g.types.includes(r.cable_type));
              if (!list.length) return null;
              return (
                <div key={g.key}>
                  <div className="panel-title mb-1.5">{g.label}</div>
                  <div className="space-y-1">
                    {list.map((r, i) => (
                      <div key={`${r.cable_type}-${i}`} className={`flex items-center justify-between gap-2 rounded-md border px-2 py-1.5 text-[11px] ${r.connected ? "border-emerald-500/20 bg-emerald-500/[0.05]" : r.required ? "border-rose-500/25 bg-rose-500/[0.05]" : "border-white/8 bg-white/[0.02]"}`}>
                        <div className="min-w-0">
                          <div className="truncate text-slate-200">{r.label}</div>
                          <div className="truncate text-[10px] text-slate-500">{r.purpose}</div>
                        </div>
                        {r.connected ? (
                          <span className="shrink-0 text-[10px] font-medium text-emerald-400">Connected</span>
                        ) : (
                          <button
                            className={`shrink-0 rounded px-2 py-0.5 text-[10px] font-medium ${activeCable === r.cable_type ? "bg-cyan-400 text-slate-950" : "bg-white/8 text-cyan-200 hover:bg-white/15"}`}
                            onClick={() => setActiveCable(activeCable === r.cable_type ? null : r.cable_type)}
                          >
                            {activeCable === r.cable_type ? "Selected" : "Connect"}
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
            {reqs.length === 0 && <div className="px-1 py-4 text-center text-[11px] text-slate-500">Install components to see the cables they require.</div>}
            {payload.state.connections.length > 0 && (
              <div>
                <div className="panel-title mb-1.5">Connected cables ({payload.state.connections.length})</div>
                <div className="space-y-1">
                  {payload.state.connections.map((c) => {
                    const from = catalog.find((x) => x.id === c.from)?.name || c.from;
                    const to = catalog.find((x) => x.id === c.to)?.name || c.to;
                    return (
                      <div key={c.id} className="flex items-center justify-between gap-2 rounded-md border border-white/8 bg-white/[0.02] px-2 py-1.5 text-[10.5px]">
                        <div className="min-w-0">
                          <div className="truncate text-slate-200">{CABLE_DEFS[c.type]?.label || c.type}</div>
                          <div className="truncate text-[10px] text-slate-500">{from} → {to}</div>
                        </div>
                        <button className="shrink-0 text-[10px] text-rose-300 hover:underline" disabled={busy} onClick={() => disconnect(c.id)}>Disconnect</button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        ) : tab === "tools" ? (
          <div className="space-y-3">
            <div>
              <div className="panel-title mb-1.5">Thermal interface</div>
              <div className="space-y-1.5">
                {items.map((c) => {
                  const isInstalled = !!installed[c.id];
                  const isHeld = held?.componentId === c.id;
                  return (
                    <button
                      key={c.id}
                      onClick={() => { if (!isInstalled) hold(c.id); else select(c.id); }}
                      className={`w-full rounded-lg border px-2.5 py-2 text-left transition ${isHeld ? "border-amber-400/60 bg-amber-400/10" : isInstalled ? "border-emerald-500/25 bg-emerald-500/[0.05]" : neededCat === "thermal_paste" ? "border-cyan-400/50 bg-cyan-400/[0.06]" : "border-white/8 bg-white/[0.02] hover:border-white/20"}`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-[12px] font-medium text-slate-100">{c.name}</span>
                        {isInstalled ? <span className="shrink-0 text-[10px] font-medium text-emerald-400">Applied</span> : isHeld ? <span className="shrink-0 text-[10px] font-medium text-amber-300">Holding</span> : <span className="mono shrink-0 text-[10px] text-slate-400">{formatMoney(c.price)}</span>}
                      </div>
                      <div className="truncate text-[10.5px] text-slate-500">{specLine(c)}</div>
                    </button>
                  );
                })}
                {items.length === 0 && <div className="px-1 py-3 text-center text-[11px] text-slate-500">No thermal paste in the catalog.</div>}
              </div>
            </div>
            <div>
              <div className="panel-title mb-1.5">Bench tools</div>
              <ul className="space-y-1 text-[11px] text-slate-400">
                {BENCH_TOOLS.map((t) => (
                  <li key={t} className="flex items-center gap-2 rounded-md border border-white/8 bg-white/[0.02] px-2 py-1.5"><span className="h-1.5 w-1.5 rounded-full bg-cyan-400/70" />{t}</li>
                ))}
              </ul>
            </div>
          </div>
        ) : (
          <div className="space-y-1.5">
            {items.map((c) => {
              const isInstalled = !!installed[c.id];
              const isHeld = held?.componentId === c.id;
              const needed = neededCat === c.category && !isInstalled;
              return (
                <button
                  key={c.id}
                  onClick={() => { if (!isInstalled) hold(c.id); else select(c.id); }}
                  className={`w-full rounded-lg border px-2.5 py-2 text-left transition ${
                    isHeld ? "border-amber-400/60 bg-amber-400/10"
                      : isInstalled ? "border-emerald-500/25 bg-emerald-500/[0.05]"
                      : selectedId === c.id ? "border-cyan-400/50 bg-cyan-400/[0.06]"
                      : needed ? "border-cyan-400/40 bg-cyan-400/[0.04] ring-1 ring-cyan-400/20"
                      : "border-white/8 bg-white/[0.02] hover:border-white/20 hover:bg-white/[0.05]"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate text-[12px] font-medium text-slate-100">{c.name}</div>
                      <div className="truncate text-[10.5px] text-slate-500">{c.manufacturer} · {specLine(c)}</div>
                    </div>
                    <div className="shrink-0 text-right">
                      <div className="mono text-[10.5px] text-slate-400">{formatMoney(c.price)}</div>
                      {isInstalled && <div className="mt-0.5 text-[10px] font-medium text-emerald-400">Installed</div>}
                      {isHeld && <div className="mt-0.5 text-[10px] font-medium text-amber-300">Holding</div>}
                      {needed && !isHeld && <div className="mt-0.5 text-[10px] font-medium text-cyan-300">Needed now</div>}
                    </div>
                  </div>
                </button>
              );
            })}
            {items.length === 0 && <div className="px-2 py-6 text-center text-[11px] text-slate-500">No components match this filter.</div>}
            {tab === "all" && (
              <div className="mt-2 rounded-lg border border-white/8 bg-white/[0.02] px-2.5 py-2 text-[10.5px] leading-relaxed text-slate-500">
                Installed categories: {installedCats.size ? [...installedCats].join(", ") : "none yet"}.
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
