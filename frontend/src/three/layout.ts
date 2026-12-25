/**
 * 3D layout for PC Builder 3D.
 * Units are centimetres. The case interior spans x[-10.5, 10.5], y[0, 45], z[-22.5, 22.5].
 * The rear of the case is +z, the front is -z. The motherboard is mounted on the right tray (x = +9.3)
 * facing the open left side panel (-x), so components protrude toward -x.
 */
import type { Component, InstalledInfo } from "../types";

export type Vec3 = [number, number, number];

export const CASE = { w: 21, h: 45, d: 45 };
export const MB = { x: 9.3, zFront: -5.4, zRear: 19, yTop: 38.5 };
export const MB_HEIGHTS: Record<string, number> = { ATX: 30.5, "Micro-ATX": 24.4, "Mini-ITX": 17, "E-ATX": 33 };

export const CPU_SOCKET: Vec3 = [9.05, 32, 13.5];
export const DIMM_Z: Record<string, number> = { dimm_1: 8.2, dimm_2: 6.6, dimm_3: 5.0, dimm_4: 3.4 };
export const M2_Z: Record<string, number> = { m2_1: 10.5, m2_2: 6.5, m2_3: 2.5 };
export const PSU_POS: Vec3 = [5.5, 4.8, 11];
export const PSU_SIZE: Vec3 = [9, 8.6, 16];
export const DRIVE_25: Vec3 = [-3, 5, -15];
export const DRIVE_35: Vec3 = [-3, 5, -3];

export interface FanMount {
  slot: string;
  position: Vec3;
  axis: "x" | "y" | "z";
}

export const FAN_MOUNTS: FanMount[] = [
  { slot: "fan_mount_1", position: [-2, 13, -21.2], axis: "z" },
  { slot: "fan_mount_2", position: [-2, 30, -21.2], axis: "z" },
  { slot: "fan_mount_3", position: [-2, 30, 21.2], axis: "z" },
  { slot: "fan_mount_4", position: [-2, 44.2, 2], axis: "y" },
  { slot: "fan_mount_5", position: [-2, 0.9, 2], axis: "y" },
  { slot: "fan_mount_6", position: [-9.7, 22, 2], axis: "x" },
];

export const EXTERNAL_POS: Record<string, Vec3> = {
  monitor: [-44, 19, 6],
  // Keyboard and mouse sit in front of the screen (closer to the user, -x side).
  keyboard: [-53, 0.7, 2],
  mouse: [-53, 0.7, 24],
  speaker: [-36, 5, -16],
  network: [-36, 1, -26],
  usb_storage: [-36, 1, -20],
};

export const SLOT_CATEGORY: Record<string, string> = {
  case: "case", motherboard: "motherboard", cpu_socket: "cpu", cpu_cooler: "cooler",
  dimm_1: "ram", dimm_2: "ram", dimm_3: "ram", dimm_4: "ram",
  pcie_x16: "gpu", psu_bay: "psu",
  m2_1: "storage", m2_2: "storage", m2_3: "storage", drive_bay_2_5: "storage", drive_bay_3_5: "storage",
  cpu_thermal: "thermal_paste", external: "external",
};

export const CATEGORY_COLORS: Record<string, string> = {
  case: "#334155", motherboard: "#14532d", cpu: "#cbd5e1", cooler: "#64748b", ram: "#7c3aed",
  gpu: "#0f172a", psu: "#1e293b", storage: "#0e7490", fan: "#0ea5e9", thermal_paste: "#e2e8f0",
  monitor: "#0b1220", keyboard: "#1f2937", mouse: "#1f2937", speaker: "#374151", cable: "#f59e0b",
  network: "#065f46", usb_storage: "#7c2d12",
};

export const ANCHORS: Record<string, Vec3> = {
  psu_bay: [5.5, 4.8, 11],
  psu_switch: [0.2, 4.8, 20.4],
  mb: [9.0, 23, 6.8],
  mb_power: [9.0, 23, 18.5],
  cpu_power: [9.0, 37.5, 13],
  cpu_socket: [8.8, 32, 13.5],
  cpu_cooler: [6.0, 32, 13.5],
  dimm: [7.3, 32, 6.6],
  gpu: [3.2, 17, 8],
  gpu_power: [4, 20, 13],
  storage: [8.9, 23.5, 10.5],
  front_panel: [9.0, 11.5, 0.5],
  fans: [-2, 30, 21],
  case: [0, 22, 0],
  monitor: [-44, 19, 6],
  peripherals: [-52, 3, 10],
};

export const CAMERA_PRESETS: Record<string, { position: Vec3; target: Vec3 }> = {
  default: { position: [-66, 50, 64], target: [-2, 21, 0] },
  front: { position: [0, 24, -98], target: [0, 22, 0] },
  rear: { position: [0, 24, 98], target: [0, 22, 0] },
  left: { position: [-98, 24, 0], target: [0, 22, 0] },
  right: { position: [98, 24, 0], target: [0, 22, 0] },
  top: { position: [0, 108, 0.01], target: [0, 20, 0] },
  internal: { position: [-36, 34, 26], target: [6, 28, 8] },
  closeup: { position: [-26, 35, 20], target: [8.6, 32, 13.5] },
  // Workshop stations
  bench: { position: [-30, 44, 32], target: [6.5, 30, 11] },
  desk: { position: [-98, 52, 46], target: [-42, 9, 8] },
  frontpanel: { position: [-8, 30, -86], target: [0, 23, -12] },
};

/** Default anchor used to highlight a component category in the 3D scene. */
export const CATEGORY_ANCHOR: Record<string, string> = {
  case: "case", motherboard: "mb", cpu: "cpu_socket", cooler: "cpu_cooler", ram: "dimm",
  gpu: "gpu", psu: "psu_bay", storage: "storage", fan: "fans", thermal_paste: "cpu_socket",
  monitor: "monitor", keyboard: "peripherals", mouse: "peripherals", speaker: "peripherals",
  network: "peripherals", usb_storage: "peripherals",
};

export function anchorForCategory(category?: string | null): string | null {
  return category ? CATEGORY_ANCHOR[category] || null : null;
}

export const ANCHOR_CAMERA: Record<string, { position: Vec3; target: Vec3 }> = {
  psu_bay: { position: [-30, 22, 36], target: [5, 5, 11] },
  psu_switch: { position: [-18, 14, 46], target: [0, 5, 20] },
  mb: { position: [-44, 34, 36], target: [8, 24, 7] },
  mb_power: { position: [-30, 30, 42], target: [8, 23, 17] },
  cpu_power: { position: [-26, 46, 30], target: [8, 37, 13] },
  cpu_socket: { position: [-24, 40, 28], target: [8.6, 32, 13.5] },
  cpu_cooler: { position: [-26, 40, 28], target: [7, 32, 13.5] },
  dimm: { position: [-22, 40, 26], target: [7, 32, 6] },
  gpu: { position: [-34, 26, 36], target: [3, 17, 8] },
  gpu_power: { position: [-24, 32, 34], target: [4, 19, 13] },
  storage: { position: [-18, 36, 22], target: [8.6, 23.5, 8] },
  front_panel: { position: [-22, 24, -34], target: [8, 12, 0] },
  fans: { position: [-34, 36, 46], target: [-2, 30, 20] },
  case: { position: [-66, 50, 64], target: [-2, 21, 0] },
  monitor: { position: [-80, 36, 44], target: [-44, 19, 6] },
  peripherals: { position: [-88, 38, 48], target: [-50, 5, 8] },
};

export function mbBottom(mb?: Component | null): number {
  const ff = mb?.specs?.form_factor || "ATX";
  const h = MB_HEIGHTS[ff] ?? 30.5;
  return MB.yTop - h;
}

export function mbCenter(mb?: Component | null): Vec3 {
  const bottom = mbBottom(mb);
  return [MB.x - 0.15, (MB.yTop + bottom) / 2, (MB.zFront + MB.zRear) / 2];
}

export function mbSize(mb?: Component | null): Vec3 {
  const bottom = mbBottom(mb);
  return [0.3, MB.yTop - bottom, MB.zRear - MB.zFront];
}

/** Slot centre used for drop detection and for rendering a component in its slot. */
export function slotPosition(category: string, slot: string, comp?: Component | null, mb?: Component | null): Vec3 {
  switch (slot) {
    case "case": return [0, 22.5, 0];
    case "motherboard": return mbCenter(mb || comp);
    case "cpu_socket": return CPU_SOCKET;
    case "cpu_cooler": {
      if (comp?.specs?.type === "liquid") return [8.2, 32, 13.5];
      const h = Number(comp?.specs?.height_mm || 120) / 10;
      return [9.15 - h / 2, 32, 13.5];
    }
    case "pcie_x16": {
      const len = Number(comp?.specs?.length_mm || 240) / 10;
      return [3.2, 17, 19 - len / 2];
    }
    case "psu_bay": return PSU_POS;
    case "drive_bay_2_5": return DRIVE_25;
    case "drive_bay_3_5": return DRIVE_35;
    case "cpu_thermal": return [8.75, 33.6, 16.2];
    case "external": return EXTERNAL_POS[category] || [-36, 1, 0];
    default:
      if (slot in DIMM_Z) return [7.45, 32.1, DIMM_Z[slot]];
      if (slot in M2_Z) return [9.0, 23.5, M2_Z[slot]];
      if (slot.startsWith("fan_mount_")) {
        const m = FAN_MOUNTS.find((f) => f.slot === slot);
        if (m) return m.position;
      }
      return [0, 22, 0];
  }
}

export interface BoxSpec {
  position: Vec3;
  size: Vec3;
  rotation?: Vec3;
  color: string;
  kind?: string;
}

export function componentBox(comp: Component, info?: InstalledInfo | null, mb?: Component | null): BoxSpec {
  const cat = comp.category;
  const s = comp.specs || {};
  const color = CATEGORY_COLORS[cat] || "#64748b";
  const slot = info?.slot || "";
  if (cat === "motherboard") {
    return { position: mbCenter(comp), size: mbSize(comp), color, kind: "motherboard" };
  }
  if (cat === "case") {
    return { position: [0, 22.5, 0], size: [CASE.w, CASE.h, CASE.d], color, kind: "case" };
  }
  if (cat === "cpu") {
    return { position: CPU_SOCKET, size: [0.5, 4.6, 4.6], color, kind: "cpu" };
  }
  if (cat === "cooler") {
    if (s.type === "liquid") {
      const rad = Number(s.radiator_size_mm || 240) / 10;
      return { position: [8.1, 32, 13.5], size: [2.4, 6, 6], color, kind: "cooler-pump", rotation: [0, 0, 0] };
    }
    const h = Number(s.height_mm || 120) / 10;
    return { position: [9.15 - h / 2, 32, 13.5], size: [h, 12, 12], color, kind: "cooler" };
  }
  if (cat === "ram") {
    const z = DIMM_Z[slot] ?? 6.6;
    return { position: [7.45, 32.1, z], size: [3.3, 13.3, 0.85], color, kind: "ram" };
  }
  if (cat === "gpu") {
    const len = Number(s.length_mm || 240) / 10;
    const thick = Math.max(3.2, Number(s.slot_thickness || 2) * 2);
    return { position: [3.2, 17, 19 - len / 2], size: [12, thick, len], color, kind: "gpu" };
  }
  if (cat === "psu") {
    return { position: PSU_POS, size: PSU_SIZE, color, kind: "psu" };
  }
  if (cat === "storage") {
    if (slot in M2_Z) return { position: [9.0, 23.5, M2_Z[slot]], size: [0.55, 8, 2.2], color, kind: "m2" };
    if (slot === "drive_bay_3_5") return { position: DRIVE_35, size: [10, 2.6, 14.6], color, kind: "hdd" };
    return { position: DRIVE_25, size: [7, 1.7, 10], color, kind: "ssd" };
  }
  if (cat === "fan") {
    const m = FAN_MOUNTS.find((f) => f.slot === slot);
    const pos: Vec3 = m ? m.position : [-2, 13, -21.2];
    const size: Vec3 = m?.axis === "y" ? [12, 2.5, 12] : m?.axis === "x" ? [2.5, 12, 12] : [12, 12, 2.5];
    return { position: pos, size, color, kind: "fan" };
  }
  if (cat === "thermal_paste") {
    return { position: [8.75, 33.6, 16.2], size: [1.4, 3.2, 1.4], color, kind: "paste" };
  }
  if (cat === "monitor") return { position: EXTERNAL_POS.monitor, size: [2, 28, 46], color, kind: "monitor" };
  if (cat === "keyboard") return { position: EXTERNAL_POS.keyboard, size: [5, 1.2, 38], color, kind: "keyboard" };
  if (cat === "mouse") return { position: EXTERNAL_POS.mouse, size: [4, 1.4, 7], color, kind: "mouse" };
  if (cat === "speaker") return { position: EXTERNAL_POS.speaker, size: [6, 9, 8], color, kind: "speaker" };
  if (cat === "network") return { position: EXTERNAL_POS.network, size: [5, 2, 5], color, kind: "network" };
  if (cat === "usb_storage") return { position: EXTERNAL_POS.usb_storage, size: [1.5, 1.5, 4.5], color, kind: "usb" };
  return { position: [0, 20, 0], size: [4, 4, 4], color };
}

/** Size of a component when held in the air (before installation). */
export function heldBox(comp: Component): { size: Vec3; color: string } {
  const s = comp.specs || {};
  const color = CATEGORY_COLORS[comp.category] || "#94a3b8";
  switch (comp.category) {
    case "cpu": return { size: [0.5, 4.6, 4.6], color };
    case "ram": return { size: [3.3, 13.3, 0.85], color };
    case "gpu": return { size: [12, Math.max(3.2, Number(s.slot_thickness || 2) * 2), Number(s.length_mm || 240) / 10], color };
    case "cooler": {
      if (s.type === "liquid") return { size: [2.4, 6, 6], color };
      const h = Number(s.height_mm || 120) / 10;
      return { size: [h, 12, 12], color };
    }
    case "psu": return { size: PSU_SIZE, color };
    case "motherboard": return { size: mbSize(comp), color };
    case "storage": return { size: [8, 1.7, 10], color };
    case "case": return { size: [CASE.w, CASE.h, CASE.d], color };
    case "fan": return { size: [12, 12, 2.5], color };
    case "thermal_paste": return { size: [1.4, 3.2, 1.4], color };
    case "monitor": return { size: [2, 28, 46], color };
    case "keyboard": return { size: [5, 1.2, 38], color };
    case "mouse": return { size: [4, 1.4, 7], color };
    case "speaker": return { size: [6, 9, 8], color };
    default: return { size: [5, 5, 5], color };
  }
}

/** Slots available for a category given the currently installed hardware. */
export function availableSlots(category: string, installed: Record<string, InstalledInfo>, catalog: Component[]): string[] {
  const byId = (id: string) => catalog.find((c) => c.id === id);
  const mbId = Object.keys(installed).find((id) => byId(id)?.category === "motherboard");
  const caseId = Object.keys(installed).find((id) => byId(id)?.category === "case");
  const mb = mbId ? byId(mbId) : null;
  const cs = caseId ? byId(caseId) : null;
  switch (category) {
    case "case": return ["case"];
    case "motherboard": return ["motherboard"];
    case "cpu": return ["cpu_socket"];
    case "cooler": return ["cpu_cooler"];
    case "ram": {
      const dimms = Math.max(1, Math.min(4, Number(mb?.specs?.dimm_slots || 4)));
      return ["dimm_1", "dimm_2", "dimm_3", "dimm_4"].slice(0, dimms);
    }
    case "gpu": return ["pcie_x16"];
    case "psu": return ["psu_bay"];
    case "storage": {
      const out: string[] = [];
      const m2Count = Math.min(3, ((mb?.specs?.m2_slots || []) as any[]).reduce((a, x) => a + Number(x.count || 0), 0));
      for (let i = 1; i <= m2Count; i++) out.push(`m2_${i}`);
      if (cs) {
        if (Number(cs.specs?.drive_bays_2_5 || 0) > 0) out.push("drive_bay_2_5");
        if (Number(cs.specs?.drive_bays_3_5 || 0) > 0) out.push("drive_bay_3_5");
      }
      return out;
    }
    case "fan": {
      const n = Number(cs?.specs?.fan_mounts || 0);
      return FAN_MOUNTS.slice(0, n).map((f) => f.slot);
    }
    case "thermal_paste": return ["cpu_thermal"];
    case "monitor": case "keyboard": case "mouse": case "speaker": case "network": case "usb_storage": return ["external"];
    default: return [];
  }
}

// ---------------------------------------------------------------------------
// Port capability mirror of the backend (backend/app/services/state.py)
// ---------------------------------------------------------------------------
export function componentPorts(comp: Component): Record<string, number> {
  const s = comp.specs || {};
  const ports: Record<string, number> = {};
  const put = (k: string, n: number) => { if (n > 0) ports[k] = n; };
  switch (comp.category) {
    case "psu":
      Object.entries(s.connectors || {}).forEach(([k, v]) => put(k, Number(v) || 0));
      break;
    case "motherboard":
      put("atx24", 1); put("eps8", 1); put("cpu_fan", 1); put("fan_header", Math.max(0, Number(s.fan_headers || 0) - 1));
      put("sata_data", Number(s.sata_ports || 0)); put("front_panel", 4); put("usb3", Number(s.usb3_headers || 0));
      put("audio_header", s.audio_header ? 1 : 0); put("usb_host", Number(s.usb_ports_rear || 0));
      put("audio_out_35mm", 1); put("ethernet", 1);
      (s.video_outputs || []).forEach((o: string) => {
        const low = String(o).toLowerCase();
        if (low.includes("hdmi")) put("display_out_hdmi", 1);
        else if (low.includes("displayport")) put("display_out_dp", 1);
      });
      break;
    case "gpu":
      (s.power_connectors || []).forEach((c: string) => {
        const low = String(c).toLowerCase();
        if (low.includes("12v-2x6") || low.includes("12vhpwr")) put("12v2x6", (ports["12v2x6"] || 0) + 1);
        else if (low.includes("8-pin") || low.includes("pcie")) put("pcie8", (ports["pcie8"] || 0) + 1);
      });
      (s.display_outputs || []).forEach((o: string) => {
        const low = String(o).toLowerCase();
        if (low.includes("hdmi")) put("display_out_hdmi", (ports["display_out_hdmi"] || 0) + 1);
        else if (low.includes("displayport")) put("display_out_dp", (ports["display_out_dp"] || 0) + 1);
      });
      break;
    case "storage":
      if (s.interface === "SATA") { put("sata_data", 1); put("sata_power", 1); }
      break;
    case "cooler":
      if (s.has_pump) put("pump", 1); else put("cooler_fan", 1);
      break;
    case "case":
      put("front_panel", 4); put("front_usb", 1); put("front_audio", 1);
      break;
    case "fan": put("fan", 1); break;
    case "monitor":
      (s.inputs || []).forEach((i: string) => {
        const low = String(i).toLowerCase();
        if (low === "hdmi") put("display_in_hdmi", (ports["display_in_hdmi"] || 0) + 1);
        else if (low === "displayport") put("display_in_dp", (ports["display_in_dp"] || 0) + 1);
      });
      break;
    case "keyboard": case "mouse": case "usb_storage": put("usb_device", 1); break;
    case "speaker": put("audio_in_35mm", 1); break;
    case "network": put("ethernet", 1); break;
  }
  return ports;
}

/** 3D position of a port on an installed component. */
export function portPosition(comp: Component, portType: string, index = 0): Vec3 | null {
  const box = componentBox(comp, { slot: "" }, undefined);
  // For components whose position depends on the slot, callers should pass installed info through portPositionFor.
  const [x, y, z] = box.position;
  switch (comp.category) {
    case "psu":
      switch (portType) {
        case "atx24": return [0.9, 6.2, 5];
        case "eps8": return [0.9, 6.2, 8];
        case "pcie8": return [0.9, 6.2, 11 + index * 2];
        case "sata_power": return [0.9, 3, 3 + index * 1.6];
        case "12v2x6": return [0.9, 6.2, 18];
        default: return [0.9, 5, 5];
      }
    case "motherboard":
      switch (portType) {
        case "atx24": return [9.05, 23, 18.5];
        case "eps8": return [9.05, 37.4, 13];
        case "cpu_fan": return [9.05, 36.2, 9];
        case "fan_header": return [9.05, 14.5, 1.2 + index * 1.6];
        case "sata_data": return [9.05, 13.2, 4.5 + index * 1.2];
        case "front_panel": return [9.05, 11.6, 0.2 + index * 0.7];
        case "usb3": return [9.05, 10.4, 3.2 + index];
        case "audio_header": return [9.05, 9.4, 6];
        case "usb_host": return [9.05, 8.8, 15 + index * 0.7];
        case "audio_out_35mm": return [9.05, 8.8, 18.4];
        case "ethernet": return [9.05, 11, 18.9];
        case "display_out_hdmi": return [8.8, 14.2, 19.25];
        case "display_out_dp": return [8.8, 11.8 + index * 1.2, 19.25];
        default: return [9.05, 20, 10];
      }
    case "gpu": {
      const thick = Math.max(3.2, Number(comp.specs?.slot_thickness || 2) * 2);
      if (portType === "pcie8" || portType === "12v2x6") return [x - 1, y + thick / 2 + 0.3, z + 3 + index * 2];
      if (portType === "display_out_hdmi") return [x - 2, y + 1, 19.35];
      if (portType === "display_out_dp") return [x - 2, y - 1.5 - index * 1.6, 19.35];
      return [x, y, z];
    }
    case "storage":
      return [x, y + 1.4, z + 1];
    case "cooler":
      if (portType === "pump") return [8.1, 35.2, 13.5];
      if (comp.specs?.type === "liquid") return [-2, 42.5, 2];
      return [9.15 - Number(comp.specs?.height_mm || 120) / 10 - 1, 32, 13.5];
    case "case":
      switch (portType) {
        case "front_panel": return [2.5, 41.2, -22.75];
        case "front_usb": return [6.5, 41.2, -22.75];
        case "front_audio": return [8.2, 41.2, -22.75];
        default: return [4, 41, -22.7];
      }
    case "fan":
      return [x, y + 6, z];
    case "monitor":
      if (portType === "display_in_hdmi") return [-32.9, 8, 10 + index * 4];
      if (portType === "display_in_dp") return [-32.9, 8, 22 + index * 4];
      return [x, y, z];
    case "keyboard": case "mouse": case "usb_storage":
      return [x + 2.6, y, z];
    case "speaker":
      return [x, y - 4.6, z];
    default:
      return [x, y, z];
  }
}

export function portPositionFor(comp: Component, info: InstalledInfo | null | undefined, portType: string, index = 0): Vec3 | null {
  // Components whose geometry depends on slot: recompute with slot information.
  if (comp.category === "ram" || comp.category === "storage" || comp.category === "fan" || comp.category === "gpu") {
    const box = componentBox(comp, info);
    if (comp.category === "ram") return [7.45 - 1.8, 32.1, box.position[2]];
    if (comp.category === "storage") return [box.position[0], box.position[1] + 1.4, box.position[2] + 1];
    if (comp.category === "fan") return [box.position[0], box.position[1] + 6, box.position[2]];
    if (comp.category === "gpu") {
      const thick = box.size[1];
      if (portType === "pcie8" || portType === "12v2x6") return [box.position[0] - 1, 17 + thick / 2 + 0.3, box.position[2] + 3 + index * 2];
      if (portType === "display_out_hdmi") return [box.position[0] - 2, 18, 19.35];
      if (portType === "display_out_dp") return [box.position[0] - 2, 15.5 - index * 1.6, 19.35];
    }
  }
  if (comp.category === "cooler") {
    if (comp.specs?.type === "liquid") return portType === "pump" ? [8.1, 35.2, 13.5] : [-2, 42.5, 2];
    return portPosition(comp, portType, index);
  }
  return portPosition(comp, portType, index);
}
