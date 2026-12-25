import { describe, expect, it } from "vitest";
import {
  AREAS, assemblyScore, bootStatus, evaluateGuide, gpuPowerOk, neighbourStep, postRan, stageOk,
  type GuideCtx,
} from "../lib/guide";
import { TOTAL_GUIDE_STEPS, WORKSHOPS, postConfirmations, workshopForArea } from "../data/workshops";
import type { BuildPayload, Component, PostResult } from "../types";

const comp = (id: string, category: string, specs: Record<string, any> = {}): Component => ({
  id, category, name: id, manufacturer: "Test", model: "T", specs,
});

const CATALOG: Component[] = [
  comp("case-1", "case", { form_factor: "ATX", fan_mounts: 4, drive_bays_2_5: 2, drive_bays_3_5: 1, max_gpu_length_mm: 330, max_cooler_height_mm: 170 }),
  comp("mb-1", "motherboard", { socket: "LGA1700", form_factor: "ATX", ram_type: "DDR4", dimm_slots: 4, m2_slots: [{ count: 2, key: "M.2 NVMe" }], fan_headers: 4, sata_ports: 4 }),
  comp("cpu-1", "cpu", { socket: "LGA1700" }),
  comp("cooler-1", "cooler", { type: "air", height_mm: 150, socket_support: ["LGA1700"] }),
  comp("ram-1", "ram", { generation: "DDR4", capacity_gb: 16, modules: 2 }),
  comp("ssd-1", "storage", { interface: "M.2 NVMe", form_factor: "M.2 2280", capacity_gb: 1000 }),
  comp("hdd-1", "storage", { interface: "SATA", form_factor: "3.5", capacity_gb: 2000 }),
  comp("gpu-1", "gpu", { length_mm: 250, slot_thickness: 2, power_connectors: ["8-pin PCIe"] }),
  comp("psu-1", "psu", { wattage: 650, form_factor: "ATX", connectors: { atx24: 1, eps8: 1, pcie8: 2, sata_power: 4 } }),
  comp("fan-1", "fan", { size_mm: 120 }),
  comp("paste-1", "thermal_paste", {}),
  comp("mon-1", "monitor", { inputs: ["HDMI", "DisplayPort"] }),
  comp("kb-1", "keyboard", { interface: "USB" }),
  comp("ms-1", "mouse", { interface: "USB" }),
];

interface Overrides {
  installed?: Record<string, { slot: string }>;
  connections?: { id: string; type: string; from: string; to: string }[];
  caseOpen?: boolean;
  powerSwitch?: boolean;
  confirmed?: string[];
  stages?: Record<string, string>;
  postResult?: string;
  boot?: string;
  mistakes?: number;
  connectionErrors?: number;
  missing?: string[];
}

function makeCtx(o: Overrides = {}): GuideCtx {
  const payload = {
    build: { id: "b1", name: "Test", mode: "practice", status: "in_progress", installedCount: 0, connectionCount: 0 },
    state: {
      installed: o.installed || {},
      connections: o.connections || [],
      caseOpen: o.caseOpen ?? true,
      powerSwitch: o.powerSwitch ?? true,
      advanced: { guidance: true, alignment: true, snapping: true, cableGuidance: true, compatibilityWarnings: true, troubleshooting: true },
      stats: { mistakes: o.mistakes || 0, installs: 0, removals: 0, connectionErrors: o.connectionErrors || 0, compatibilityErrors: 0, startedAt: "", elapsedSeconds: 0 },
      history: [],
      guide: { confirmed: o.confirmed || [], stages: o.stages || {}, postResult: o.postResult, boot: o.boot },
    },
    compatibility: { overall: "COMPATIBLE", results: [], counts: { COMPATIBLE: 1, WARNING: 0, INCOMPATIBLE: 0 }, summary: "" },
    power: { normal_watts: 0, peak_watts: 0, recommended_psu_watts: 0, psu_wattage: 0, psu_name: null, psu_id: null, headroom_watts: null, status: "OK", breakdown: [], warnings: [], connector_check: { status: "OK", issues: [] }, note: "" },
    thermal: { cpu_temp_c: null, gpu_temp_c: null, airflow_score: 0, airflow_percent: 0, case_fans_installed: 0, case_fans_connected: 0, cooler_type: null, cooler_capacity_watts: null, cooler_connected: false, thermal_paste_applied: false, status: "OK", warnings: [], note: "" },
    cables: {
      requirements: [],
      required_total: 4,
      required_connected: 0,
      missing_required: (o.missing || []).map((t) => ({ cable_type: t, label: t, from: "", to: "", required: true, purpose: "", connected: false })),
      missing_optional: [],
      connections: o.connections || [],
    },
    progress: { percent: 0, installed: [], missing: [] },
  } as unknown as BuildPayload;
  return { payload, catalog: CATALOG, post: null };
}

const FULL_BUILD: Overrides = {
  installed: {
    "case-1": { slot: "case" }, "mb-1": { slot: "motherboard" }, "cpu-1": { slot: "cpu_socket" }, "cooler-1": { slot: "cpu_cooler" },
    "ram-1": { slot: "dimm_1" }, "ssd-1": { slot: "m2_1" }, "paste-1": { slot: "cpu_thermal" }, "gpu-1": { slot: "pcie_x16" },
    "psu-1": { slot: "psu_bay" }, "fan-1": { slot: "fan_mount_1" }, "mon-1": { slot: "external" }, "kb-1": { slot: "external" }, "ms-1": { slot: "external" },
  },
  connections: [
    { id: "c1", type: "cpu_fan", from: "cooler-1", to: "mb-1" },
    { id: "c2", type: "atx24", from: "psu-1", to: "mb-1" },
    { id: "c3", type: "eps8", from: "psu-1", to: "mb-1" },
    { id: "c4", type: "fp_power", from: "case-1", to: "mb-1" },
    { id: "c5", type: "pcie8", from: "psu-1", to: "gpu-1" },
    { id: "c6", type: "case_fan", from: "fan-1", to: "mb-1" },
    { id: "c7", type: "hdmi", from: "gpu-1", to: "mon-1" },
    { id: "c8", type: "usb", from: "kb-1", to: "mb-1" },
    { id: "c9", type: "usb", from: "ms-1", to: "mb-1" },
  ],
  caseOpen: false,
  confirmed: ["ws1-cpu-secure", "ws1-inspect", "ws2-inspect-case", "ws2-standoffs", "ws2-mb-secure", "ws2-manage", "ws3-power", "ws3-inspect", "ws4-power", "ws4-bios", "ws3-poweron", "ws4-os"],
  stages: { MOTHERBOARD_INIT: "PASS", CPU_INIT: "PASS", MEMORY_INIT: "PASS", GPU_INIT: "PASS", STORAGE_DETECT: "PASS", POST_RESULT: "PASS" },
  postResult: "SUCCESS",
  boot: "BOOTED",
};

describe("guided workshop plan", () => {
  it("defines four workshops with 40 steps in total", () => {
    expect(WORKSHOPS).toHaveLength(4);
    expect(WORKSHOPS.map((w) => w.steps.length)).toEqual([10, 14, 7, 9]);
    expect(TOTAL_GUIDE_STEPS).toBe(40);
    expect(AREAS).toHaveLength(6);
  });

  it("maps every workshop area to an existing area and workshop", () => {
    for (const w of WORKSHOPS) expect(AREAS.some((a) => a.id === w.area)).toBe(true);
    expect(workshopForArea("bench").id).toBe("motherboard-assembly");
    expect(workshopForArea("cables").id).toBe("case-assembly");
    expect(workshopForArea("troubleshoot").id).toBe("startup-testing");
  });

  it("starts with an empty build at step 1 and a full score", () => {
    const g = evaluateGuide(WORKSHOPS, makeCtx());
    expect(g.completed).toBe(0);
    expect(g.total).toBe(40);
    expect(g.percent).toBe(0);
    expect(g.score).toBe(100);
    expect(g.current?.id).toBe("ws1-prepare");
    expect(g.workshops[0].steps[0].done).toBe(false);
  });

  it("completes step 1 once a case is on the bench and points at the motherboard next", () => {
    const g = evaluateGuide(WORKSHOPS, makeCtx({ installed: { "case-1": { slot: "case" } } }));
    expect(g.workshops[0].steps[0].done).toBe(true);
    expect(g.current?.id).toBe("ws1-board");
    const closed = evaluateGuide(WORKSHOPS, makeCtx({ installed: { "case-1": { slot: "case" } }, caseOpen: false }));
    expect(closed.workshops[0].steps[0].done).toBe(true);
    expect(closed.workshops[0].steps[0].note).toMatch(/side panel is closed/i);
  });

  it("derives motherboard, CPU, memory, M.2, paste, cooler and fan steps from installed state", () => {
    const ctx = makeCtx({
      installed: {
        "case-1": { slot: "case" }, "mb-1": { slot: "motherboard" }, "cpu-1": { slot: "cpu_socket" }, "ram-1": { slot: "dimm_1" },
        "ssd-1": { slot: "m2_1" }, "paste-1": { slot: "cpu_thermal" }, "cooler-1": { slot: "cpu_cooler" },
      },
      connections: [{ id: "c1", type: "cpu_fan", from: "cooler-1", to: "mb-1" }],
      confirmed: ["ws1-cpu-secure"],
    });
    const g = evaluateGuide(WORKSHOPS, ctx);
    const ids = g.workshops[0].steps.map((s) => `${s.id}:${s.done}`);
    expect(ids).toEqual([
      "ws1-prepare:true", "ws1-board:true", "ws1-cpu:true", "ws1-cpu-secure:true", "ws1-ram:true", "ws1-m2:true",
      "ws1-paste:true", "ws1-cooler:true", "ws1-fan:true", "ws1-inspect:false",
    ]);
    expect(g.workshops[0].steps[9].available).toBe(true);
    expect(g.current?.id).toBe("ws1-inspect");
  });

  it("does not mark the inspection step available before the assembly is complete", () => {
    const g = evaluateGuide(WORKSHOPS, makeCtx({ installed: { "case-1": { slot: "case" } } }));
    expect(g.workshops[0].steps[9].available).toBe(false);
  });

  it("treats GPU power, SATA drives and case fans as part of the wiring check", () => {
    const partial = makeCtx({ installed: { "gpu-1": { slot: "pcie_x16" }, "psu-1": { slot: "psu_bay" } }, connections: [] });
    expect(gpuPowerOk(partial)).toBe(false);
    const fed = makeCtx({ installed: { "gpu-1": { slot: "pcie_x16" }, "psu-1": { slot: "psu_bay" } }, connections: [{ id: "c", type: "pcie8", from: "psu-1", to: "gpu-1" }] });
    expect(gpuPowerOk(fed)).toBe(true);
    const g = evaluateGuide(WORKSHOPS, partial);
    const cablesStep = g.steps.find((s) => s.id === "ws2-cables")!;
    expect(cablesStep.done).toBe(false);
    expect(cablesStep.note).toMatch(/graphics card/i);
  });

  it("completes all 40 steps for a fully assembled, wired and booted build", () => {
    const g = evaluateGuide(WORKSHOPS, makeCtx(FULL_BUILD));
    const pending = g.steps.filter((s) => !s.done).map((s) => s.id);
    expect(pending).toEqual([]);
    expect(g.completed).toBe(40);
    expect(g.percent).toBe(100);
    expect(g.current).toBeNull();
  });

  it("records POST stages, result and boot from the POST response", () => {
    const post = {
      result: "FAILED",
      stages: [{ id: "MOTHERBOARD_INIT", status: "PASS" }, { id: "CPU_INIT", status: "FAIL" }],
      boot: { status: "BLOCKED_BY_POST_FAILURE" },
    } as unknown as PostResult;
    const ctx = makeCtx();
    ctx.post = post;
    expect(postRan(ctx)).toBe(true);
    expect(stageOk(ctx, "MOTHERBOARD_INIT")).toBe(true);
    expect(stageOk(ctx, "CPU_INIT")).toBe(false);
    expect(bootStatus(ctx)).toBe("BLOCKED_BY_POST_FAILURE");
    expect(postConfirmations("FAILED", "BLOCKED_BY_POST_FAILURE")).toEqual(["ws4-power"]);
    expect(postConfirmations("SUCCESS", "BOOTED")).toEqual(["ws4-power", "ws3-poweron", "ws4-os"]);
  });

  it("falls back to persisted guide data when the POST result is not in memory", () => {
    const ctx = makeCtx({ postResult: "SUCCESS", boot: "BOOTED", stages: { CPU_INIT: "PASS", MEMORY_INIT: "FAIL" } });
    expect(postRan(ctx)).toBe(true);
    expect(stageOk(ctx, "CPU_INIT")).toBe(true);
    expect(stageOk(ctx, "MEMORY_INIT")).toBe(false);
    expect(bootStatus(ctx)).toBe("BOOTED");
    const g = evaluateGuide(WORKSHOPS, ctx);
    expect(g.steps.find((s) => s.id === "ws4-post")?.done).toBe(true);
    expect(g.steps.find((s) => s.id === "ws4-os")?.done).toBe(true);
    expect(g.steps.find((s) => s.id === "ws4-ram-init")?.done).toBe(false);
  });

  it("deducts points for rejected actions and connection errors", () => {
    const ctx = makeCtx({ mistakes: 3, connectionErrors: 2 });
    expect(assemblyScore(ctx.payload)).toBe(100 - 12 - 6);
    expect(evaluateGuide(WORKSHOPS, ctx).score).toBe(82);
    expect(assemblyScore(makeCtx({ mistakes: 50 }).payload)).toBe(0);
  });

  it("navigates to the next and previous step across workshops", () => {
    const g = evaluateGuide(WORKSHOPS, makeCtx());
    const next = neighbourStep(g, "ws1-inspect", 1);
    expect(next?.id).toBe("ws2-inspect-case");
    const prev = neighbourStep(g, "ws2-inspect-case", -1);
    expect(prev?.id).toBe("ws1-inspect");
    expect(neighbourStep(g, "ws4-os", 1)).toBeNull();
  });
});
