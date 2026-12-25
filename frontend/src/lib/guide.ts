/**
 * Guided workshop engine (pure functions).
 *
 * The guided workflow is derived from the real build state returned by the backend:
 * every step has a `done(ctx)` predicate evaluated against the installed components,
 * cable connections, case/power switches and the last POST result. Steps that need a
 * deliberate physical check (locking the socket lever, tightening screws, entering
 * BIOS) are confirmation steps recorded in `state.guide.confirmed`.
 */
import type { BuildPayload, CameraPreset, Component, GuideState, InstalledInfo, PostResult } from "../types";
import { componentPorts } from "../three/layout";

export type AreaId = "bench" | "case" | "cables" | "external" | "testing" | "troubleshoot";

export interface AreaDef {
  id: AreaId;
  title: string;
  short: string;
  description: string;
  camera: CameraPreset;
  icon: string;
  workshop: string;
}

export const AREAS: AreaDef[] = [
  {
    id: "bench", title: "Motherboard Assembly Bench", short: "Assembly bench", camera: "bench",
    description: "Antistatic bench where the processor, memory, M.2 drive and cooler are fitted to the motherboard.",
    icon: "M4 4h16v16H4zM9 9h6v6H9z", workshop: "motherboard-assembly",
  },
  {
    id: "case", title: "Main PC Case Assembly Area", short: "Case assembly", camera: "default",
    description: "The chassis on the workbench: power supply, drives, expansion card, fans and chassis wiring.",
    icon: "M5 3h14v18H5zM9 7h6M9 11h6M9 15h3", workshop: "case-assembly",
  },
  {
    id: "cables", title: "Cable Management Area", short: "Cable management", camera: "internal",
    description: "Connect and route every power, data, cooling and front-panel cable, then check that nothing is missing.",
    icon: "M6 4v6a4 4 0 004 4h4a4 4 0 014 4v2M18 4v6", workshop: "case-assembly",
  },
  {
    id: "external", title: "External Connections Area", short: "External connections", camera: "desk",
    description: "The desk in front of the case: monitor, display cable, keyboard, mouse and mains power.",
    icon: "M3 5h18v11H3zM8 20h8M12 16v4", workshop: "external-connections",
  },
  {
    id: "testing", title: "Power-On Testing Station", short: "Power-on testing", camera: "frontpanel",
    description: "Press the front power button and watch the startup sequence: power, board, CPU, memory, GPU, storage and POST.",
    icon: "M13 3L5 14h6l-1 7 8-11h-6z", workshop: "startup-testing",
  },
  {
    id: "troubleshoot", title: "Hardware Troubleshooting Laboratory", short: "Troubleshooting lab", camera: "default",
    description: "Diagnose faults blocking the boot, locate the faulty part in 3D and repair it, then test again.",
    icon: "M12 9v4M12 17h.01M10.3 3.9L2.6 17a2 2 0 001.7 3h15.4a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z", workshop: "startup-testing",
  },
];

export function areaById(id: string | null | undefined): AreaDef {
  return AREAS.find((a) => a.id === id) || AREAS[0];
}

/* ------------------------------------------------------------------ context helpers */
export interface GuideCtx {
  payload: BuildPayload;
  catalog: Component[];
  post: PostResult | null;
}

export const EMPTY_GUIDE: GuideState = { confirmed: [], stages: {} };

export function guideOf(payload: BuildPayload | null | undefined): GuideState {
  const g = (payload?.state as any)?.guide;
  return {
    confirmed: Array.isArray(g?.confirmed) ? (g.confirmed as string[]) : [],
    stages: g?.stages && typeof g.stages === "object" ? (g.stages as Record<string, string>) : {},
    postResult: typeof g?.postResult === "string" ? g.postResult : undefined,
    boot: typeof g?.boot === "string" ? g.boot : undefined,
  };
}

export function isConfirmed(ctx: GuideCtx, stepId: string): boolean {
  return guideOf(ctx.payload).confirmed.includes(stepId);
}

export interface InstalledItem {
  comp: Component;
  info: InstalledInfo;
}

export function installedOf(ctx: GuideCtx, category: string): InstalledItem[] {
  const out: InstalledItem[] = [];
  for (const [id, info] of Object.entries(ctx.payload.state.installed || {})) {
    const comp = ctx.catalog.find((c) => c.id === id);
    if (comp && comp.category === category) out.push({ comp, info: info || { slot: "" } });
  }
  return out;
}

export function hasCategory(ctx: GuideCtx, category: string): boolean {
  return installedOf(ctx, category).length > 0;
}

export function hasSlot(ctx: GuideCtx, prefix: string): boolean {
  return Object.values(ctx.payload.state.installed || {}).some((i) => String(i?.slot || "").startsWith(prefix));
}

export function hasConnection(ctx: GuideCtx, type: string): boolean {
  return (ctx.payload.state.connections || []).some((c) => c.type === type);
}

export function hasAnyConnection(ctx: GuideCtx, types: string[]): boolean {
  return (ctx.payload.state.connections || []).some((c) => types.includes(c.type));
}

export function connectedTo(ctx: GuideCtx, types: string[], componentId: string): boolean {
  return (ctx.payload.state.connections || []).some((c) => types.includes(c.type) && (c.from === componentId || c.to === componentId));
}

/** GPU auxiliary power: every PCIe / 12V-2x6 connector on the installed card must be fed. */
export function gpuPowerOk(ctx: GuideCtx): boolean {
  const gpus = installedOf(ctx, "gpu");
  if (!gpus.length) return true;
  return gpus.every(({ comp }) => {
    const ports = componentPorts(comp);
    const need8 = ports.pcie8 || 0;
    const need12 = ports["12v2x6"] || 0;
    const conns = (ctx.payload.state.connections || []).filter((c) => c.from === comp.id || c.to === comp.id);
    const have8 = conns.filter((c) => c.type === "pcie8").length;
    const have12 = conns.filter((c) => c.type === "12v2x6").length;
    return have8 >= need8 && have12 >= need12;
  });
}

/** SATA drives need both a data cable and a SATA power cable. */
export function sataStorageOk(ctx: GuideCtx): boolean {
  return installedOf(ctx, "storage")
    .filter(({ comp }) => comp.specs?.interface === "SATA")
    .every(({ comp }) => connectedTo(ctx, ["sata_data"], comp.id) && connectedTo(ctx, ["sata_power"], comp.id));
}

/** Every installed case fan must be plugged into a chassis fan header. */
export function fanCablesOk(ctx: GuideCtx): boolean {
  return installedOf(ctx, "fan").every(({ comp }) => connectedTo(ctx, ["case_fan"], comp.id));
}

export function missingRequired(ctx: GuideCtx, cableType?: string): number {
  const missing = ctx.payload.cables?.missing_required || [];
  return cableType ? missing.filter((m) => m.cable_type === cableType).length : missing.length;
}

export function postRan(ctx: GuideCtx): boolean {
  return !!ctx.post || !!guideOf(ctx.payload).postResult;
}

export function postResult(ctx: GuideCtx): string | null {
  return ctx.post?.result || guideOf(ctx.payload).postResult || null;
}

export function stageStatus(ctx: GuideCtx, stageId: string): string | null {
  const live = ctx.post?.stages?.find((s) => s.id === stageId);
  if (live) return live.status;
  return guideOf(ctx.payload).stages?.[stageId] || null;
}

export function stageOk(ctx: GuideCtx, stageId: string): boolean {
  const st = stageStatus(ctx, stageId);
  return st === "PASS" || st === "WARN";
}

export function bootStatus(ctx: GuideCtx): string | null {
  return ctx.post?.boot?.status || guideOf(ctx.payload).boot || null;
}

/** The first missing required cable type for the given list, or null when all are connected. */
export function firstMissingCable(ctx: GuideCtx, types: string[], category?: string | null): string | null {
  const missing = ctx.payload.cables?.missing_required || [];
  const items = category ? installedOf(ctx, category) : [];
  for (const t of types) {
    if (missing.some((m) => m.cable_type === t)) return t;
    if (items.length > 0) {
      // Cable tied to the focused part (e.g. the USB lead of the keyboard): missing until every
      // installed part of that category has a connection of this type.
      if (!items.every(({ comp }) => connectedTo(ctx, [t], comp.id))) return t;
      continue;
    }
    if (!hasConnection(ctx, t)) return t;
  }
  return null;
}

/* ------------------------------------------------------------------ step & workshop model */
export interface StepHelp {
  location: string;
  tech: string;
  safety: string;
  mistakes: string[];
}

export interface GuideStep {
  id: string;
  title: string;
  short: string;
  detail: string;
  area: AreaId;
  /** Component category the learner installs in this step (highlights the inventory and mounting points). */
  category?: string;
  /** Cable types the learner connects in this step. */
  cables?: string[];
  /** Anchor in the 3D scene (see ANCHORS in three/layout.ts). */
  anchor?: string;
  /** Camera preset suggested when this step becomes active. */
  camera?: CameraPreset;
  /** Confirmation steps are completed by an explicit action in the instruction panel. */
  confirm?: boolean;
  confirmLabel?: string;
  /** Optional link button (e.g. open the BIOS simulator). */
  link?: { to: string; label: string };
  help: StepHelp;
  done: (ctx: GuideCtx) => boolean;
  /** Precondition for a confirmation step (or for a derived step to be "ready"). */
  available?: (ctx: GuideCtx) => boolean;
  /** Validation status line shown in the instruction panel. */
  status?: (ctx: GuideCtx) => string;
}

export interface WorkshopDef {
  id: string;
  number: number;
  title: string;
  area: AreaId;
  summary: string;
  steps: GuideStep[];
}

export interface EvaluatedStep extends Omit<GuideStep, "done" | "available" | "status"> {
  index: number;       // index inside its workshop
  globalIndex: number; // index across all workshops
  done: boolean;
  available: boolean;
  note: string;        // validation status
}

export interface EvaluatedWorkshop extends Omit<WorkshopDef, "steps"> {
  steps: EvaluatedStep[];
  completed: number;
  total: number;
  current: EvaluatedStep | null;
}

export interface GuideSummary {
  workshops: EvaluatedWorkshop[];
  steps: EvaluatedStep[];
  completed: number;
  total: number;
  percent: number;
  current: EvaluatedStep | null;
  score: number;
  mistakes: number;
  connectionErrors: number;
  compatIncompatible: number;
  compatWarnings: number;
  missingCables: number;
}

/** Assembly score: starts at 100 and loses points for rejected actions and connection errors. */
export function assemblyScore(payload: BuildPayload): number {
  const stats: any = payload.state.stats || {};
  const deductions = (Number(stats.mistakes) || 0) * 4 + (Number(stats.connectionErrors) || 0) * 3;
  return Math.max(0, 100 - deductions);
}

export function evaluateGuide(workshops: WorkshopDef[], ctx: GuideCtx): GuideSummary {
  let globalIndex = 0;
  const evaluated: EvaluatedWorkshop[] = workshops.map((ws) => {
    const steps: EvaluatedStep[] = ws.steps.map((step, index) => {
      let done = false;
      let note = "";
      try {
        done = !!step.done(ctx);
      } catch {
        done = false;
      }
      let available = true;
      try {
        available = step.available ? !!step.available(ctx) : true;
      } catch {
        available = true;
      }
      try {
        note = step.status ? step.status(ctx) || "" : "";
      } catch {
        note = "";
      }
      if (done && !note) note = "Completed.";
      return { ...step, index, globalIndex: globalIndex++, done, available, note };
    });
    const completed = steps.filter((s) => s.done).length;
    const current = steps.find((s) => !s.done) || null;
    return { ...ws, steps, completed, total: steps.length, current };
  });
  const allSteps = evaluated.flatMap((w) => w.steps);
  const completed = allSteps.filter((s) => s.done).length;
  const total = allSteps.length;
  const stats: any = ctx.payload.state.stats || {};
  const counts = ctx.payload.compatibility?.counts || {};
  return {
    workshops: evaluated,
    steps: allSteps,
    completed,
    total,
    percent: total ? Math.round((completed / total) * 100) : 0,
    current: allSteps.find((s) => !s.done) || null,
    score: assemblyScore(ctx.payload),
    mistakes: Number(stats.mistakes) || 0,
    connectionErrors: Number(stats.connectionErrors) || 0,
    compatIncompatible: Number(counts.INCOMPATIBLE) || 0,
    compatWarnings: Number(counts.WARNING) || 0,
    missingCables: ctx.payload.cables?.missing_required?.length || 0,
  };
}

/** Next/previous step navigation across the whole guided plan. */
export function neighbourStep(guide: GuideSummary, stepId: string | null, direction: 1 | -1): EvaluatedStep | null {
  if (!guide.steps.length) return null;
  const idx = stepId ? guide.steps.findIndex((s) => s.id === stepId) : -1;
  if (idx === -1) {
    if (direction === 1) return guide.steps.find((s) => !s.done) || guide.steps[0];
    return guide.steps[guide.steps.length - 1];
  }
  const next = guide.steps[idx + direction];
  return next || null;
}
