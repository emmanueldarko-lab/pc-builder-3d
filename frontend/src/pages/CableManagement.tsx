import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useSim } from "../stores/simulationStore";
import { useActiveBuild } from "../hooks/useActiveBuild";
import { Badge, EmptyState, Panel, ProgressBar, SectionTitle, Spinner } from "../components/ui";
import type { CableRequirement } from "../types";

const CABLE_LABELS: Record<string, string> = {
  atx24: "24-pin ATX motherboard power",
  eps8: "8-pin EPS CPU power",
  pcie8: "PCIe 8-pin GPU power",
  "12v2x6": "12V-2x6 GPU power",
  sata_power: "SATA power",
  sata_data: "SATA data",
  fp_power: "Front panel power switch",
  fp_reset: "Front panel reset switch",
  fp_power_led: "Front panel power LED",
  fp_hdd_led: "Front panel storage LED",
  cpu_fan: "CPU fan connector",
  pump: "AIO pump connector",
  case_fan: "Case fan connector",
  front_usb: "Front USB 3.0 header",
  front_audio: "Front HD audio header",
  hdmi: "HDMI display cable",
  displayport: "DisplayPort cable",
  usb: "USB peripheral cable",
  audio_35mm: "3.5mm audio cable",
  ethernet: "Ethernet cable",
};

const CABLE_GUIDES: Record<string, string> = {
  atx24: "The wide 24-pin connector feeds the motherboard. It is keyed — line up the clip with the latch on the board header and push until it clicks.",
  eps8: "The 8-pin EPS connector powers the CPU voltage regulators. Plug it into the header near the CPU socket, not a PCIe header.",
  pcie8: "PCIe 8-pin (6+2) connectors power the graphics card. Use a dedicated cable from the PSU for each connector.",
  "12v2x6": "The 12V-2x6 (12VHPWR) connector powers high-end cards. Insert it fully until it seats flush — a partial seat can overheat.",
  sata_power: "SATA power is a flat L-shaped connector from the PSU to the drive.",
  sata_data: "SATA data is a narrow L-shaped cable from the drive to a SATA port on the motherboard.",
  fp_power: "Front panel power switch (PWR_BTN). Connect the case's power button lead to the front-panel header on the motherboard.",
  fp_reset: "Front panel reset switch (RESET). Usually located next to the power switch pins.",
  fp_power_led: "Front panel power LED (PLED+ / PLED-). Polarity matters for LEDs.",
  fp_hdd_led: "Front panel storage activity LED (HDD_LED+ / HDD_LED-).",
  cpu_fan: "The cooler's fan cable connects to the CPU_FAN header. Without it the board may refuse to POST.",
  pump: "An AIO liquid cooler's pump connects to the AIO_PUMP or CPU_OPT header so it runs at full speed.",
  case_fan: "Each case fan connects to a SYS_FAN / CHA_FAN header on the motherboard.",
  front_usb: "The front USB 3.0 cable connects the case's USB ports to the motherboard's USB3 header.",
  front_audio: "The front HD audio cable connects the case's headphone/mic jacks to the motherboard's AAFP header.",
  hdmi: "Connect an HDMI cable from the graphics card output to the monitor.",
  displayport: "Connect a DisplayPort cable from the graphics card output to the monitor.",
  usb: "Connect the keyboard and mouse USB cables to USB ports on the motherboard rear I/O.",
  audio_35mm: "Connect the speakers to the motherboard's line-out jack (green).",
  ethernet: "Connect an Ethernet cable from the motherboard's RJ-45 port to a network device.",
};

const GROUPS: { key: string; label: string; types: string[] }[] = [
  { key: "power", label: "Power cables", types: ["atx24", "eps8", "pcie8", "12v2x6", "sata_power"] },
  { key: "cooling", label: "Cooling cables", types: ["cpu_fan", "pump", "case_fan"] },
  { key: "front", label: "Front panel & headers", types: ["fp_power", "fp_reset", "fp_power_led", "fp_hdd_led", "front_usb", "front_audio"] },
  { key: "data", label: "Data cables", types: ["sata_data"] },
  { key: "display", label: "Display cables", types: ["hdmi", "displayport"] },
  { key: "peripheral", label: "Peripheral & network cables", types: ["usb", "audio_35mm", "ethernet"] },
];

function groupOf(cableType: string): string {
  return GROUPS.find((g) => g.types.includes(cableType))?.key || "data";
}

export default function CableManagement() {
  const { hasBuild, loading, payload } = useActiveBuild();
  const connect = useSim((s) => s.connect);
  const disconnect = useSim((s) => s.disconnect);
  const busy = useSim((s) => s.busy);
  const updateAdvanced = useSim((s) => s.updateAdvanced);
  const [group, setGroup] = useState("all");
  const [expanded, setExpanded] = useState<string | null>(null);

  const requirements = payload?.cables.requirements || [];
  const isAdvanced = payload?.build.mode === "advanced";
  const advanced = payload?.state.advanced;
  const guidedConnect = !!isAdvanced && !!advanced?.cableGuidance;

  const grouped = useMemo(() => {
    const map: Record<string, CableRequirement[]> = {};
    for (const r of requirements) {
      if (group !== "all" && groupOf(r.cable_type) !== group) continue;
      (map[groupOf(r.cable_type)] ||= []).push(r);
    }
    return map;
  }, [requirements, group]);

  if (!hasBuild) {
    return loading ? (
      <div className="flex h-64 items-center justify-center"><Spinner label="Loading build…" /></div>
    ) : (
      <div className="mx-auto max-w-3xl">
        <SectionTitle title="Cable Management" subtitle="Connect and verify every internal and external cable for your build." />
        <EmptyState
          title="No active build"
          description="Open or start a build in the 3D Builder first. The cable checklist is generated from the components you install."
          action={<Link to="/builder" className="btn-primary">Open PC Builder</Link>}
        />
      </div>
    );
  }
  if (!payload) return <div className="flex h-64 items-center justify-center"><Spinner label="Loading build…" /></div>;

  const { cables, state, power } = payload;
  const total = cables.required_total || 0;
  const connected = cables.required_connected || 0;
  const pct = total ? Math.round((connected / total) * 100) : 0;
  const missingRequired = cables.missing_required || [];
  const optional = cables.requirements.filter((r) => !r.required);
  const compName = (id: string) => useSim.getState().catalog.find((c) => c.id === id)?.name || id;

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <SectionTitle
        title="Cable Management"
        subtitle="Every cable the current hardware needs. Required cables must be connected before POST will succeed."
        right={
          <div className="flex items-center gap-2">
            <Link to="/builder" className="btn-ghost text-xs">Open 3D workspace</Link>
            <Link to="/testing" className="btn-primary text-xs">Go to Testing Lab</Link>
          </div>
        }
      />

      <div className="grid gap-4 md:grid-cols-4">
        <div className="panel p-4 md:col-span-2">
          <div className="mb-2 flex items-center justify-between">
            <span className="panel-title">Required cables connected</span>
            <span className="mono text-sm text-slate-200">{connected} / {total}</span>
          </div>
          <ProgressBar value={pct} />
          <div className="mt-2 text-xs text-slate-400">
            {missingRequired.length === 0 ? "All required cables are connected." : `${missingRequired.length} required cable(s) still missing.`}
          </div>
        </div>
        <div className="panel p-4">
          <div className="panel-title">Connection errors</div>
          <div className="mt-2 text-2xl font-semibold text-rose-300">{state.stats.connectionErrors || 0}</div>
          <div className="mt-1 text-[11px] text-slate-500">Wrong-port attempts are recorded against your score.</div>
        </div>
        <div className="panel p-4">
          <div className="panel-title">PSU connectors</div>
          <div className={`mt-2 text-sm font-medium ${power.connector_check?.status === "OK" ? "text-emerald-300" : power.connector_check?.status === "NO_PSU" ? "text-slate-400" : "text-amber-300"}`}>
            {power.connector_check?.status || "—"}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">{(power.connector_check?.issues || [])[0] || "All required PSU connectors are available."}</div>
        </div>
      </div>

      {isAdvanced && advanced && (
        <Panel title="Cable assistance (Advanced mode)">
          <div className="flex flex-wrap items-center justify-between gap-3 p-4">
            <div className="text-xs text-slate-400">
              <span className="font-medium text-slate-200">Cable guidance</span> — when enabled, the checklist offers one-click guided connection using the correct ports. It never allows an electrically invalid connection.
            </div>
            <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-300">
              <input type="checkbox" className="h-4 w-4 accent-cyan-400" checked={!!advanced.cableGuidance} onChange={(e) => void updateAdvanced({ cableGuidance: e.target.checked })} />
              {advanced.cableGuidance ? "Enabled" : "Disabled"}
            </label>
          </div>
        </Panel>
      )}

      {!isAdvanced && (
        <div className="rounded-xl border border-amber-500/25 bg-amber-500/[0.05] px-4 py-3 text-xs leading-relaxed text-amber-200/90">
          <span className="font-semibold">Practice mode:</span> cable guidance is off. In the 3D workspace, open the Cables tab, pick a cable, then click its source and destination ports on the model. Use this page as a checklist of what still needs to be connected.
        </div>
      )}

      <div className="flex flex-wrap gap-1.5">
        <button onClick={() => setGroup("all")} className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${group === "all" ? "bg-cyan-400/15 text-cyan-200" : "text-slate-400 hover:bg-white/5"}`}>
          All ({requirements.length})
        </button>
        {GROUPS.map((g) => {
          const count = requirements.filter((r) => groupOf(r.cable_type) === g.key).length;
          if (!count) return null;
          return (
            <button key={g.key} onClick={() => setGroup(g.key)} className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${group === g.key ? "bg-cyan-400/15 text-cyan-200" : "text-slate-400 hover:bg-white/5"}`}>
              {g.label} ({count})
            </button>
          );
        })}
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-4">
          {GROUPS.map((g) => {
            const items = grouped[g.key] || [];
            if (!items.length) return null;
            return (
              <Panel key={g.key} title={g.label}>
                <div className="divide-y divide-white/5">
                  {items.map((r, i) => {
                    const key = `${r.cable_type}-${r.from}-${r.to}-${i}`;
                    const isOpen = expanded === key;
                    return (
                      <div key={key} className="px-4 py-3">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-medium text-slate-100">{CABLE_LABELS[r.cable_type] || r.label}</span>
                              {r.connected ? (
                                <Badge className="border-emerald-500/40 bg-emerald-500/10 text-emerald-300">Connected</Badge>
                              ) : r.required ? (
                                <Badge className="border-rose-500/40 bg-rose-500/10 text-rose-300">Required · Missing</Badge>
                              ) : (
                                <Badge className="border-slate-500/40 bg-slate-500/10 text-slate-300">Optional</Badge>
                              )}
                              {r.possible === false && <Badge className="border-amber-500/40 bg-amber-500/10 text-amber-300">No matching port</Badge>}
                            </div>
                            <div className="mt-1 text-[11.5px] text-slate-500">
                              {compName(r.from)} → {compName(r.to)}{r.purpose ? ` · ${r.purpose}` : ""}
                            </div>
                          </div>
                          <div className="flex shrink-0 items-center gap-2">
                            <button className="btn-ghost !px-2.5 !py-1 text-[11px]" onClick={() => setExpanded(isOpen ? null : key)}>
                              {isOpen ? "Hide guide" : "How to connect"}
                            </button>
                            {r.connected ? (
                              <button
                                className="btn-ghost !px-2.5 !py-1 text-[11px] !text-rose-300"
                                disabled={busy}
                                onClick={() => {
                                  const conn = state.connections.find((c) => c.type === r.cable_type && ((c.from === r.from && c.to === r.to) || (c.from === r.to && c.to === r.from)));
                                  if (conn) void disconnect(conn.id);
                                }}
                              >
                                Disconnect
                              </button>
                            ) : guidedConnect ? (
                              <button className="btn-primary !px-3 !py-1 text-[11px]" disabled={busy || r.possible === false} onClick={() => void connect(r.cable_type, r.from, r.to)}>
                                Connect
                              </button>
                            ) : (
                              <span className="text-[11px] text-slate-500">Connect in 3D</span>
                            )}
                          </div>
                        </div>
                        {isOpen && (
                          <div className="mt-2 rounded-lg border border-white/8 bg-white/[0.02] px-3 py-2 text-[12px] leading-relaxed text-slate-300">
                            {CABLE_GUIDES[r.cable_type] || r.purpose || "Connect the cable between the two matching ports."}
                            {guidedConnect && (
                              <div className="mt-2 text-[11px] text-cyan-300">Ports: {r.from} → {r.to}</div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </Panel>
            );
          })}
          {requirements.length === 0 && (
            <EmptyState title="No cables required yet" description="Install a case, motherboard, power supply and other components in the builder to see which cables you need." action={<Link to="/builder" className="btn-primary">Open PC Builder</Link>} />
          )}
        </div>

        <div className="space-y-4">
          <Panel title="Connected cables">
            {state.connections.length === 0 ? (
              <div className="px-4 py-6 text-center text-xs text-slate-500">No cables connected yet.</div>
            ) : (
              <div className="divide-y divide-white/5">
                {state.connections.map((c) => (
                  <div key={c.id} className="flex items-center justify-between gap-2 px-4 py-2.5">
                    <div className="min-w-0">
                      <div className="truncate text-[12px] font-medium text-slate-200">{CABLE_LABELS[c.type] || c.type}</div>
                      <div className="truncate text-[10.5px] text-slate-500">{compName(c.from)} → {compName(c.to)}</div>
                    </div>
                    <button className="shrink-0 text-[10.5px] text-rose-300 hover:underline" disabled={busy} onClick={() => void disconnect(c.id)}>Disconnect</button>
                  </div>
                ))}
              </div>
            )}
          </Panel>

          <Panel title="Missing required cables">
            {missingRequired.length === 0 ? (
              <div className="px-4 py-5 text-xs text-emerald-300">Nothing missing — all required connections are in place.</div>
            ) : (
              <ul className="space-y-1.5 px-4 py-3 text-xs">
                {missingRequired.map((r, i) => (
                  <li key={i} className="flex items-start gap-2 text-rose-200/90">
                    <span className="mt-0.5 h-1.5 w-1.5 shrink-0 rounded-full bg-rose-400" />
                    <span>{CABLE_LABELS[r.cable_type] || r.label} <span className="text-slate-500">({compName(r.from)} → {compName(r.to)})</span></span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          {optional.length > 0 && (
            <Panel title="Optional connections">
              <ul className="space-y-1.5 px-4 py-3 text-xs">
                {optional.map((r, i) => (
                  <li key={i} className="flex items-center justify-between gap-2">
                    <span className="text-slate-300">{CABLE_LABELS[r.cable_type] || r.label}</span>
                    <span className={r.connected ? "text-emerald-400" : "text-slate-500"}>{r.connected ? "Connected" : "Not connected"}</span>
                  </li>
                ))}
              </ul>
            </Panel>
          )}

          <Panel title="Cable reference">
            <div className="space-y-2 px-4 py-3 text-[11.5px] leading-relaxed text-slate-400">
              <p><span className="font-medium text-amber-300">Power cables</span> carry 12V/5V/3.3V from the PSU: 24-pin ATX for the board, EPS for the CPU, PCIe/12V-2x6 for the GPU, SATA power for drives.</p>
              <p><span className="font-medium text-cyan-300">Cooling cables</span> connect fans and pumps to motherboard headers. A missing CPU fan signal is a common POST blocker.</p>
              <p><span className="font-medium text-violet-300">Data & display cables</span> carry SATA data, video, USB, audio and Ethernet signals.</p>
            </div>
          </Panel>
        </div>
      </div>
    </div>
  );
}
