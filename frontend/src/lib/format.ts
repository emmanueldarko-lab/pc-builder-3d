import type { Component } from "../types";

/** One-line technical summary of a component, used in inventory and info panels. */
export function specLine(c: Component): string {
  const s = c.specs || {};
  switch (c.category) {
    case "case": return `${s.form_factor} · GPU ≤ ${s.max_gpu_length_mm}mm · cooler ≤ ${s.max_cooler_height_mm}mm`;
    case "cpu": return `${s.socket} · ${s.cores}C/${s.threads}T · ${s.tdp_watts}W TDP`;
    case "motherboard": return `${s.socket} · ${s.chipset} · ${s.form_factor} · ${s.ram_type}`;
    case "cooler": return `${s.type === "liquid" ? `AIO ${s.radiator_size_mm}mm` : `Air ${s.height_mm}mm`} · ${s.tdp_capacity_watts}W · ${(s.socket_support || []).join("/")}`;
    case "ram": return `${s.generation} · ${s.capacity_gb}GB (${s.modules}×${s.module_capacity_gb}GB) · ${s.speed_mts} MT/s`;
    case "gpu": return `${s.vram_gb}GB · ${s.length_mm}mm · ${s.tdp_watts}W · ${(s.power_connectors || []).join(" + ")}`;
    case "psu": return `${s.wattage}W · ${s.efficiency} · ${s.form_factor} · ${s.modular}`;
    case "storage": return `${s.interface} · ${s.capacity_gb}GB · ${s.form_factor}`;
    case "fan": return `${s.size_mm}mm · ${s.airflow_cfm} CFM · ${s.power_watts}W`;
    case "monitor": return `${s.size_inch}" · ${s.resolution} · ${s.refresh_hz}Hz · ${(s.inputs || []).join("/")}`;
    case "keyboard": case "mouse": return `${s.interface}${s.wireless ? " · wireless" : ""}`;
    case "speaker": return `${s.interface}`;
    case "thermal_paste": return `${s.quantity_g}g · ${s.application}`;
    default: return c.model;
  }
}

export const CATEGORY_LABEL: Record<string, string> = {
  case: "Case", motherboard: "Motherboard", cpu: "CPU", cooler: "CPU cooler", ram: "Memory", gpu: "Graphics card",
  psu: "Power supply", storage: "Storage", fan: "Case fan", thermal_paste: "Thermal paste", monitor: "Monitor",
  keyboard: "Keyboard", mouse: "Mouse", speaker: "Speakers", network: "Network card", usb_storage: "USB drive", cable: "Cable",
};

export function categoryLabel(cat: string): string {
  return CATEGORY_LABEL[cat] || cat.replace(/_/g, " ");
}
