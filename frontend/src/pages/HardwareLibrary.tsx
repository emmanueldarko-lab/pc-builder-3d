import { useMemo, useState } from "react";
import { useSim } from "../stores/simulationStore";
import { api, formatMoney } from "../lib/api";
import type { Component } from "../types";
import { Badge, Modal, Panel, SectionTitle } from "../components/ui";

const CATEGORY_ORDER = ["case", "motherboard", "cpu", "cooler", "ram", "gpu", "psu", "storage", "fan", "thermal_paste", "cable", "monitor", "keyboard", "mouse", "speaker", "network", "usb_storage"];

export default function HardwareLibrary() {
  const catalog = useSim((s) => s.catalog);
  const [category, setCategory] = useState("all");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<Component | null>(null);
  const [compatible, setCompatible] = useState<{ id: string; name: string; category: string }[] | null>(null);
  const [compatLoading, setCompatLoading] = useState(false);

  const categories = useMemo(() => {
    const counts: Record<string, number> = {};
    catalog.forEach((c) => { counts[c.category] = (counts[c.category] || 0) + 1; });
    return CATEGORY_ORDER.filter((c) => counts[c]).map((c) => ({ key: c, count: counts[c] }));
  }, [catalog]);

  const items = catalog.filter((c) => {
    if (category !== "all" && c.category !== category) return false;
    if (query && !`${c.name} ${c.manufacturer} ${c.model} ${c.category}`.toLowerCase().includes(query.toLowerCase())) return false;
    return true;
  });

  const open = async (c: Component) => {
    setSelected(c);
    setCompatible(null);
    setCompatLoading(true);
    try {
      const res = await api<{ compatible: { id: string; name: string; category: string }[] }>(`/hardware/${c.id}/compatible-components`);
      setCompatible(res.compatible);
    } catch {
      setCompatible([]);
    } finally {
      setCompatLoading(false);
    }
  };

  return (
    <div>
      <SectionTitle title="Hardware Library" subtitle="The structured hardware database that drives the compatibility engine, power calculator and 3D assembly workspace." />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <input className="input max-w-xs" placeholder="Search by name, manufacturer or model…" value={query} onChange={(e) => setQuery(e.target.value)} />
        <div className="flex flex-wrap gap-1">
          <button onClick={() => setCategory("all")} className={`rounded-md px-2.5 py-1.5 text-xs font-medium ${category === "all" ? "bg-cyan-400/15 text-cyan-200" : "text-slate-400 hover:bg-white/5"}`}>All ({catalog.length})</button>
          {categories.map((c) => (
            <button key={c.key} onClick={() => setCategory(c.key)} className={`rounded-md px-2.5 py-1.5 text-xs font-medium capitalize ${category === c.key ? "bg-cyan-400/15 text-cyan-200" : "text-slate-400 hover:bg-white/5"}`}>
              {c.key.replace(/_/g, " ")} ({c.count})
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {items.map((c) => (
          <button key={c.id} onClick={() => open(c)} className="panel group p-4 text-left transition hover:border-cyan-400/40 hover:bg-cyan-400/[0.03]">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="text-sm font-semibold text-slate-100 group-hover:text-white">{c.name}</div>
                <div className="mt-0.5 text-[11px] text-slate-500">{c.manufacturer} · {c.model}</div>
              </div>
              <Badge className="shrink-0 border-white/10 bg-white/5 capitalize text-slate-300">{c.category.replace(/_/g, " ")}</Badge>
            </div>
            <div className="mt-3 flex items-center justify-between text-xs">
              <span className="truncate pr-2 text-slate-400">{Object.entries(c.specs || {}).filter(([, v]) => typeof v !== "object").slice(0, 3).map(([k, v]) => `${String(v)}`).join(" · ")}</span>
              <span className="mono shrink-0 text-amber-300">{formatMoney(c.price)}</span>
            </div>
          </button>
        ))}
      </div>
      {items.length === 0 && <div className="py-16 text-center text-sm text-slate-500">No components found.</div>}

      <Modal open={!!selected} onClose={() => setSelected(null)} title={selected?.name || ""} wide>
        {selected && (
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <div className="mb-3 flex flex-wrap gap-1.5">
                <Badge className="border-cyan-500/40 bg-cyan-500/10 capitalize text-cyan-300">{selected.category.replace(/_/g, " ")}</Badge>
                <Badge>{selected.manufacturer}</Badge>
                <Badge className="border-amber-500/30 bg-amber-500/10 text-amber-200">{formatMoney(selected.price)}</Badge>
              </div>
              <div className="panel-title mb-2">Specifications</div>
              <dl className="space-y-1 text-xs">
                {Object.entries(selected.specs || {}).map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-4 border-b border-white/5 pb-1.5">
                    <dt className="text-slate-500 capitalize">{k.replace(/_/g, " ")}</dt>
                    <dd className="text-right text-slate-200">{Array.isArray(v) ? v.join(", ") : typeof v === "object" ? JSON.stringify(v) : String(v)}</dd>
                  </div>
                ))}
              </dl>
            </div>
            <div>
              <div className="panel-title mb-2">Compatible components in the library</div>
              {compatLoading && <div className="text-xs text-slate-500">Checking compatibility…</div>}
              {compatible && compatible.length === 0 && <div className="text-xs text-slate-500">No specific compatibility links are defined for this category.</div>}
              <div className="space-y-1.5">
                {compatible?.map((c) => (
                  <div key={c.id} className="flex items-center justify-between rounded-md border border-emerald-500/20 bg-emerald-500/[0.04] px-2.5 py-1.5 text-xs">
                    <span className="text-slate-200">{c.name}</span>
                    <span className="text-[10px] uppercase text-emerald-400">{c.category.replace(/_/g, " ")}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
