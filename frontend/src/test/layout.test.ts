import { describe, expect, it } from "vitest";
import { availableSlots, componentBox, componentPorts, slotPosition } from "../three/layout";
import type { Component } from "../types";

const comp = (id: string, category: string, specs: Record<string, any> = {}): Component => ({
  id, category, name: id, manufacturer: "Test", model: "T", specs,
});

const MB = comp("mb", "motherboard", { form_factor: "ATX", m2_slots: [{ count: 2 }], fan_headers: 4, sata_ports: 4 });
const CASE = comp("cs", "case", { form_factor: "ATX", fan_mounts: 3, drive_bays_2_5: 1, drive_bays_3_5: 0 });

describe("3D layout helpers", () => {
  it("returns the four DIMM slots for memory", () => {
    expect(availableSlots("ram", {}, [])).toEqual(["dimm_1", "dimm_2", "dimm_3", "dimm_4"]);
  });

  it("only exposes M.2 slots supported by the installed motherboard", () => {
    expect(availableSlots("storage", { mb: { slot: "motherboard" } }, [MB])).toEqual(["m2_1", "m2_2"]);
  });

  it("adds drive bays from the installed case", () => {
    expect(availableSlots("storage", { mb: { slot: "motherboard" }, cs: { slot: "case" } }, [MB, CASE])).toEqual(["m2_1", "m2_2", "drive_bay_2_5"]);
  });

  it("limits fan mounts to the case capacity", () => {
    expect(availableSlots("fan", { cs: { slot: "case" } }, [CASE])).toHaveLength(3);
  });

  it("places the CPU on the socket coordinates", () => {
    expect(slotPosition("cpu", "cpu_socket")).toEqual([9.05, 32, 13.5]);
  });

  it("gives every DIMM slot a distinct position", () => {
    const zs = ["dimm_1", "dimm_2", "dimm_3", "dimm_4"].map((s) => slotPosition("ram", s)[2]);
    expect(new Set(zs).size).toBe(4);
  });

  it("mirrors backend port capabilities for motherboards and PSUs", () => {
    const mb = componentPorts(MB);
    expect(mb.atx24).toBe(1);
    expect(mb.eps8).toBe(1);
    expect(mb.cpu_fan).toBe(1);
    expect(mb.fan_header).toBe(3);
    expect(mb.sata_data).toBe(4);

    const psu = componentPorts(comp("p", "psu", { connectors: { atx24: 1, eps8: 1, pcie8: 2 } }));
    expect(psu).toEqual({ atx24: 1, eps8: 1, pcie8: 2 });
  });

  it("builds a positive-size bounding box for installed components", () => {
    const gpu = comp("g", "gpu", { length_mm: 280, height_mm: 120 });
    const box = componentBox(gpu, { slot: "pcie_x16" }, MB);
    expect(box.size.every((v) => v > 0)).toBe(true);
    expect(box.position.every((v) => Number.isFinite(v))).toBe(true);
  });
});
