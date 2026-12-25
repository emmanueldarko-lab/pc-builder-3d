"""Hardware compatibility engine. Every rule returns COMPATIBLE / INCOMPATIBLE / WARNING / UNKNOWN."""
from __future__ import annotations

from typing import Any

from .power_engine import calculate_power
from .state import installed_of, ram_summary, single_installed, storage_summary

COMPATIBLE = "COMPATIBLE"
INCOMPATIBLE = "INCOMPATIBLE"
WARNING = "WARNING"
UNKNOWN = "UNKNOWN"


def _result(rule: str, title: str, status: str, components: list[str], message: str, suggestion: str | None = None) -> dict:
    return {"rule": rule, "title": title, "status": status, "components": components, "message": message, "suggestion": suggestion}


def _names(items: list[dict]) -> str:
    return ", ".join(i["name"] for i in items[:4]) + ("..." if len(items) > 4 else "")


def alternatives(catalog: dict[str, dict], category: str, *, socket: str | None = None, ram_type: str | None = None,
                 cooler_socket: str | None = None, max_gpu_length: float | None = None, max_gpu_slots: float | None = None,
                 min_watts: float | None = None, form_factors: list[str] | None = None, psu_forms: list[str] | None = None) -> list[dict]:
    out = []
    for comp in catalog.values():
        if comp["category"] != category or comp.get("status", "active") != "active":
            continue
        s = comp.get("specs") or {}
        if socket and s.get("socket") != socket:
            continue
        if ram_type and s.get("generation") != ram_type:
            continue
        if cooler_socket and cooler_socket not in (s.get("socket_support") or []):
            continue
        if max_gpu_length is not None and float(s.get("length_mm") or 0) > float(max_gpu_length):
            continue
        if max_gpu_slots is not None and float(s.get("slot_thickness") or 0) > float(max_gpu_slots):
            continue
        if min_watts is not None and float(s.get("wattage") or 0) < float(min_watts):
            continue
        if form_factors and s.get("form_factor") not in form_factors:
            continue
        if psu_forms and s.get("form_factor") not in psu_forms:
            continue
        out.append(comp)
    return out


def check_compatibility(state: dict, catalog: dict[str, dict]) -> dict:
    results: list[dict] = []
    case = single_installed(state, catalog, "case")
    mb = single_installed(state, catalog, "motherboard")
    cpu = single_installed(state, catalog, "cpu")
    cooler = single_installed(state, catalog, "cooler")
    psu = single_installed(state, catalog, "psu")
    gpu = single_installed(state, catalog, "gpu")
    ram = ram_summary(state, catalog)
    storages = storage_summary(state, catalog)
    power = calculate_power(state, catalog)

    # ---------------- CPU <-> Motherboard ----------------
    if cpu and mb:
        cs, ms = cpu.get("specs") or {}, mb.get("specs") or {}
        if not cs.get("socket") or not ms.get("socket"):
            results.append(_result("cpu-motherboard-socket", "CPU socket compatibility", UNKNOWN, [cpu["id"], mb["id"]],
                                   "The socket specification is missing for one of the selected components, so compatibility cannot be verified."))
        elif cs["socket"] != ms["socket"]:
            alts = alternatives(catalog, "cpu", socket=ms["socket"])
            results.append(_result(
                "cpu-motherboard-socket", "CPU socket compatibility", INCOMPATIBLE, [cpu["id"], mb["id"]],
                f"The selected processor uses an {cs['socket']} socket, while {mb['name']} supports {ms['socket']} processors.",
                f"Use a CPU with an {ms['socket']} socket ({_names(alts)}) or choose a motherboard with an {cs['socket']} socket.",
            ))
        else:
            results.append(_result("cpu-motherboard-socket", "CPU socket compatibility", COMPATIBLE, [cpu["id"], mb["id"]],
                                   f"{cpu['name']} ({cs['socket']}) matches the socket on {mb['name']}."))

        # CPU memory controller vs motherboard memory type.
        mem_support = cs.get("memory_support") or []
        if mem_support and ms.get("ram_type"):
            if ms["ram_type"] not in mem_support:
                results.append(_result("cpu-motherboard-memory", "CPU memory controller compatibility", INCOMPATIBLE, [cpu["id"], mb["id"]],
                                       f"{cpu['name']} supports {', '.join(mem_support)} memory, but {mb['name']} uses {ms['ram_type']}."))
            else:
                results.append(_result("cpu-motherboard-memory", "CPU memory controller compatibility", COMPATIBLE, [cpu["id"], mb["id"]],
                                       f"{cpu['name']} supports {ms['ram_type']} memory used by {mb['name']}."))

        # BIOS / chipset support.
        bios_warn = (cpu.get("compatibility_rules") or {}).get("bios_warning_chipsets") or []
        if ms.get("chipset") in bios_warn:
            results.append(_result("cpu-motherboard-bios", "BIOS / chipset support", WARNING, [cpu["id"], mb["id"]],
                                   f"{cpu['name']} may require a BIOS update on {mb['name']} ({ms.get('chipset')} chipset) before the system will POST.",
                                   "Update the motherboard BIOS before installing the processor, or choose a newer chipset board."))

    # ---------------- RAM ----------------
    if ram["kits"] and mb:
        ms = mb.get("specs") or {}
        bad = [k for k in ram["kits"] if (k.get("specs") or {}).get("generation") != ms.get("ram_type")]
        if bad:
            alts = alternatives(catalog, "ram", ram_type=ms.get("ram_type"))
            results.append(_result(
                "ram-generation", "Memory generation compatibility", INCOMPATIBLE, [k["id"] for k in bad] + [mb["id"]],
                f"{bad[0]['name']} is {(bad[0].get('specs') or {}).get('generation')}, but {mb['name']} supports {ms.get('ram_type')} memory only.",
                f"Install a {ms.get('ram_type')} kit ({_names(alts)}).",
            ))
        else:
            results.append(_result("ram-generation", "Memory generation compatibility", COMPATIBLE, [k["id"] for k in ram["kits"]] + [mb["id"]],
                                   f"{ram['total_capacity_gb']}GB of {ms.get('ram_type')} memory matches {mb['name']}."))
        max_cap = int(ms.get("max_ram_capacity_gb") or 0)
        if max_cap and ram["total_capacity_gb"] > max_cap:
            results.append(_result("ram-capacity", "Memory capacity limit", INCOMPATIBLE, [k["id"] for k in ram["kits"]] + [mb["id"]],
                                   f"Installed capacity is {ram['total_capacity_gb']}GB, exceeding the {max_cap}GB maximum supported by {mb['name']}."))
        elif max_cap:
            results.append(_result("ram-capacity", "Memory capacity limit", COMPATIBLE, [mb["id"]],
                                   f"{ram['total_capacity_gb']}GB is within the {max_cap}GB limit of {mb['name']}."))
        dimms = int(ms.get("dimm_slots") or 0)
        if dimms and ram["total_modules"] > dimms:
            results.append(_result("ram-population", "DIMM slot population", INCOMPATIBLE, [mb["id"]],
                                   f"{ram['total_modules']} memory modules are installed, but {mb['name']} has only {dimms} DIMM slots."))
        elif ram["total_modules"] == 1:
            results.append(_result("ram-population", "Memory channel configuration", WARNING, [ram["kits"][0]["id"]],
                                   "Only one memory module is installed, so the system will run in single-channel mode with reduced memory bandwidth.",
                                   "Install a second matching module to enable dual-channel mode."))
        elif ram["total_modules"] >= 2:
            results.append(_result("ram-population", "Memory channel configuration", COMPATIBLE, [mb["id"]],
                                   f"{ram['total_modules']} modules installed across {dimms} DIMM slots (dual-channel capable)."))

    # ---------------- Motherboard <-> Case ----------------
    if mb and case:
        ms, cs = mb.get("specs") or {}, case.get("specs") or {}
        supported = cs.get("supported_form_factors") or []
        if ms.get("form_factor") in supported:
            results.append(_result("motherboard-case", "Motherboard form factor", COMPATIBLE, [mb["id"], case["id"]],
                                   f"{mb['name']} ({ms.get('form_factor')}) fits {case['name']}."))
        else:
            alts = alternatives(catalog, "case", form_factors=[ms.get("form_factor")]) if ms.get("form_factor") else []
            results.append(_result("motherboard-case", "Motherboard form factor", INCOMPATIBLE, [mb["id"], case["id"]],
                                   f"{mb['name']} is {ms.get('form_factor')}, but {case['name']} supports only {', '.join(supported)}.",
                                   f"Use a case that supports {ms.get('form_factor')} ({_names(alts)})."))

    # ---------------- PSU ----------------
    if psu:
        if case:
            allowed = (case.get("specs") or {}).get("psu_form_factors") or []
            if (psu.get("specs") or {}).get("form_factor") in allowed:
                results.append(_result("psu-case", "PSU form factor", COMPATIBLE, [psu["id"], case["id"]],
                                       f"{psu['name']} fits the power supply bay of {case['name']}."))
            else:
                alts = alternatives(catalog, "psu", psu_forms=allowed)
                results.append(_result("psu-case", "PSU form factor", INCOMPATIBLE, [psu["id"], case["id"]],
                                       f"{psu['name']} is {(psu.get('specs') or {}).get('form_factor')}, but {case['name']} accepts {', '.join(allowed)} units.",
                                       f"Choose a compatible unit ({_names(alts)})."))
        if power["status"] == "CRITICAL":
            alts = alternatives(catalog, "psu", min_watts=power["recommended_psu_watts"])
            results.append(_result("psu-wattage", "Power supply capacity", INCOMPATIBLE, [psu["id"]],
                                   f"{psu['name']} is rated at {power['psu_wattage']}W, but estimated peak demand is {round(power['peak_watts'])}W.",
                                   f"Use a power supply of at least {power['recommended_psu_watts']}W ({_names(alts)})."))
        elif power["status"] == "WARNING":
            alts = alternatives(catalog, "psu", min_watts=power["recommended_psu_watts"])
            results.append(_result("psu-wattage", "Power supply capacity", WARNING, [psu["id"]],
                                   f"{psu['name']} ({power['psu_wattage']}W) covers the estimated peak of {round(power['peak_watts'])}W but is below the recommended {power['recommended_psu_watts']}W for headroom.",
                                   f"Consider a {power['recommended_psu_watts']}W or larger unit ({_names(alts)})."))
        else:
            results.append(_result("psu-wattage", "Power supply capacity", COMPATIBLE, [psu["id"]],
                                   f"{psu['name']} ({power['psu_wattage']}W) provides sufficient capacity for an estimated peak of {round(power['peak_watts'])}W."))
        conn = power["connector_check"]
        if gpu and conn["status"] == "CRITICAL":
            gpu_need = (gpu.get("specs") or {}).get("power_connectors") or []
            alts = alternatives(catalog, "psu", min_watts=power["recommended_psu_watts"])
            results.append(_result("psu-gpu-connectors", "GPU power connectors", INCOMPATIBLE, [psu["id"], gpu["id"]],
                                   " ".join(conn["issues"]),
                                   f"Choose a PSU that provides {', '.join(sorted(set(str(x) for x in gpu_need)))} ({_names(alts)})."))
        elif gpu and conn["status"] == "OK":
            results.append(_result("psu-gpu-connectors", "GPU power connectors", COMPATIBLE, [psu["id"], gpu["id"]],
                                   f"{psu['name']} provides the connectors required by {gpu['name']}."))

    # ---------------- GPU ----------------
    if gpu and case:
        gs, cs = gpu.get("specs") or {}, case.get("specs") or {}
        length, max_len = gs.get("length_mm"), cs.get("max_gpu_length_mm")
        if length is not None and max_len is not None:
            if float(length) > float(max_len):
                alts = alternatives(catalog, "gpu", max_gpu_length=max_len, max_gpu_slots=cs.get("max_gpu_slots"))
                results.append(_result("gpu-case-length", "GPU length clearance", INCOMPATIBLE, [gpu["id"], case["id"]],
                                       f"{gpu['name']} is {length}mm long, but {case['name']} supports graphics cards up to {max_len}mm.",
                                       f"Choose a shorter card ({_names(alts)}) or a larger case."))
            else:
                results.append(_result("gpu-case-length", "GPU length clearance", COMPATIBLE, [gpu["id"], case["id"]],
                                       f"{gpu['name']} ({length}mm) fits within the {max_len}mm GPU clearance of {case['name']}."))
        thick, max_thick = gs.get("slot_thickness"), cs.get("max_gpu_slots")
        if thick is not None and max_thick is not None:
            if float(thick) > float(max_thick):
                results.append(_result("gpu-case-thickness", "GPU slot thickness", INCOMPATIBLE, [gpu["id"], case["id"]],
                                       f"{gpu['name']} occupies {thick} expansion slots, but {case['name']} provides {max_thick}."))
            else:
                results.append(_result("gpu-case-thickness", "GPU slot thickness", COMPATIBLE, [gpu["id"], case["id"]],
                                       f"{gpu['name']} ({thick} slots) fits the {max_thick} expansion slot openings of {case['name']}."))
    if cpu and not gpu:
        if (cpu.get("specs") or {}).get("integrated_graphics"):
            results.append(_result("graphics-output", "Display output", COMPATIBLE, [cpu["id"]],
                                   f"No dedicated GPU installed; {cpu['name']} integrated graphics ({((cpu.get('specs') or {}).get('igpu_model') or 'iGPU')}) will drive the display."))
        else:
            results.append(_result("graphics-output", "Display output", WARNING, [cpu["id"]],
                                   f"{cpu['name']} has no integrated graphics and no graphics card is installed, so the system will not provide a display output.",
                                   "Install a graphics card or choose a CPU with integrated graphics."))

    # ---------------- Cooler ----------------
    if cooler and cpu:
        cs, ks = cpu.get("specs") or {}, cooler.get("specs") or {}
        sockets = ks.get("socket_support") or []
        if not sockets:
            results.append(_result("cooler-socket", "Cooler socket support", UNKNOWN, [cooler["id"], cpu["id"]],
                                   f"The socket support list for {cooler['name']} is unavailable, so compatibility cannot be verified."))
        elif cs.get("socket") in sockets:
            results.append(_result("cooler-socket", "Cooler socket support", COMPATIBLE, [cooler["id"], cpu["id"]],
                                   f"{cooler['name']} supports the {cs.get('socket')} socket of {cpu['name']}."))
        else:
            alts = alternatives(catalog, "cooler", cooler_socket=cs.get("socket"))
            results.append(_result("cooler-socket", "Cooler socket support", INCOMPATIBLE, [cooler["id"], cpu["id"]],
                                   f"{cooler['name']} supports {', '.join(sockets)} but not {cs.get('socket')}.",
                                   f"Use a cooler that supports {cs.get('socket')} ({_names(alts)})."))
        capacity = float(ks.get("tdp_capacity_watts") or 0)
        tdp = float(cs.get("tdp_watts") or 0)
        if capacity and tdp:
            if capacity < tdp:
                results.append(_result("cooler-capacity", "Cooling capacity", WARNING, [cooler["id"], cpu["id"]],
                                       f"{cooler['name']} is rated for {int(capacity)}W, below the {int(tdp)}W TDP of {cpu['name']}. The CPU will likely throttle under load.",
                                       "Use a cooler with a higher TDP rating."))
            else:
                results.append(_result("cooler-capacity", "Cooling capacity", COMPATIBLE, [cooler["id"], cpu["id"]],
                                       f"{cooler['name']} ({int(capacity)}W) is rated above the {int(tdp)}W TDP of {cpu['name']}."))
    if cooler and case:
        ks, cs = cooler.get("specs") or {}, case.get("specs") or {}
        height, max_h = ks.get("height_mm"), cs.get("max_cooler_height_mm")
        if height is not None and max_h is not None:
            if float(height) > float(max_h):
                results.append(_result("cooler-clearance", "CPU cooler clearance", INCOMPATIBLE, [cooler["id"], case["id"]],
                                       f"{cooler['name']} is {height}mm tall, but {case['name']} allows coolers up to {max_h}mm."))
            else:
                results.append(_result("cooler-clearance", "CPU cooler clearance", COMPATIBLE, [cooler["id"], case["id"]],
                                       f"{cooler['name']} ({height}mm) fits within the {max_h}mm cooler clearance of {case['name']}."))
        if ks.get("type") == "liquid":
            rad = int(ks.get("radiator_size_mm") or 0)
            supported = cs.get("radiator_supports_mm") or []
            if rad and rad not in supported:
                results.append(_result("cooler-radiator", "Radiator support", INCOMPATIBLE, [cooler["id"], case["id"]],
                                       f"{case['name']} does not support a {rad}mm radiator."))
            elif rad:
                results.append(_result("cooler-radiator", "Radiator support", COMPATIBLE, [cooler["id"], case["id"]],
                                       f"{case['name']} supports the {rad}mm radiator of {cooler['name']}."))

    # ---------------- Storage ----------------
    if mb:
        ms = mb.get("specs") or {}
        m2_total = sum(int(x.get("count", 0)) for x in (ms.get("m2_slots") or []))
        keys = {x.get("key", "") for x in (ms.get("m2_slots") or [])}
        m2_drives = [s for s in storages if str(s.get("slot", "")).startswith("m2")]
        nvme = [s for s in m2_drives if s["interface"] == "M.2 NVMe"]
        sata_m2 = [s for s in m2_drives if s["interface"] == "M.2 SATA"]
        if sata_m2 and "M.2 SATA" not in keys:
            results.append(_result("storage-m2", "M.2 slot support", INCOMPATIBLE, [s["component"]["id"] for s in sata_m2] + [mb["id"]],
                                   f"{sata_m2[0]['component']['name']} uses M.2 SATA signalling, but the M.2 slots on {mb['name']} support NVMe only.",
                                   "Use an NVMe M.2 drive or a 2.5-inch SATA SSD."))
        if len(m2_drives) > m2_total:
            results.append(_result("storage-m2", "M.2 slot availability", INCOMPATIBLE, [mb["id"]],
                                   f"{len(m2_drives)} M.2 drives are installed, but {mb['name']} has only {m2_total} M.2 slot(s)."))
        elif m2_drives:
            results.append(_result("storage-m2", "M.2 slot availability", COMPATIBLE, [mb["id"]],
                                   f"{len(m2_drives)} of {m2_total} M.2 slot(s) on {mb['name']} populated ({len(nvme)} NVMe)."))
        sata_drives = [s for s in storages if s["interface"] == "SATA"]
        sata_ports = int(ms.get("sata_ports") or 0)
        if len(sata_drives) > sata_ports:
            results.append(_result("storage-sata", "SATA port availability", INCOMPATIBLE, [mb["id"]],
                                   f"{len(sata_drives)} SATA drives are installed, but {mb['name']} has only {sata_ports} SATA port(s)."))
        elif sata_drives:
            results.append(_result("storage-sata", "SATA port availability", COMPATIBLE, [mb["id"]],
                                   f"{len(sata_drives)} of {sata_ports} SATA port(s) on {mb['name']} will be used."))
    if case:
        cs = case.get("specs") or {}
        sata_drives = [s for s in storages if s["interface"] == "SATA"]
        d25 = [s for s in sata_drives if "2.5" in str(s.get("form_factor", ""))]
        d35 = [s for s in sata_drives if "3.5" in str(s.get("form_factor", ""))]
        if len(d25) > int(cs.get("drive_bays_2_5") or 0):
            results.append(_result("storage-bays", "Drive bay capacity", INCOMPATIBLE, [case["id"]],
                                   f"{len(d25)} 2.5-inch drives installed, but {case['name']} has {int(cs.get('drive_bays_2_5') or 0)} 2.5-inch bay(s)."))
        if len(d35) > int(cs.get("drive_bays_3_5") or 0):
            results.append(_result("storage-bays", "Drive bay capacity", INCOMPATIBLE, [case["id"]],
                                   f"{len(d35)} 3.5-inch drives installed, but {case['name']} has {int(cs.get('drive_bays_3_5') or 0)} 3.5-inch bay(s)."))

    # ---------------- Fans ----------------
    if mb:
        ms = mb.get("specs") or {}
        fans = installed_of(state, catalog, "fan")
        chassis_headers = max(0, int(ms.get("fan_headers") or 0) - 1)
        pump_headers = 1 if cooler and ((cooler.get("specs") or {}).get("has_pump")) else 0
        if len(fans) + pump_headers > chassis_headers:
            results.append(_result("fan-headers", "Fan header availability", INCOMPATIBLE, [mb["id"]],
                                   f"{len(fans)} case fan(s){' + AIO pump' if pump_headers else ''} need {len(fans) + pump_headers} chassis fan headers, but {mb['name']} has only {chassis_headers} after reserving CPU_FAN.",
                                   "Remove a fan or use a fan splitter/hub."))
        elif fans:
            results.append(_result("fan-headers", "Fan header availability", COMPATIBLE, [mb["id"]],
                                   f"{len(fans)} case fan(s) fit within the {chassis_headers} available chassis fan header(s)."))

    if not results:
        return {"overall": "UNKNOWN", "results": [], "summary": "No components have been installed yet, so compatibility cannot be evaluated."}

    statuses = [r["status"] for r in results]
    if INCOMPATIBLE in statuses:
        overall = INCOMPATIBLE
    elif WARNING in statuses:
        overall = WARNING
    elif UNKNOWN in statuses:
        overall = UNKNOWN
    else:
        overall = COMPATIBLE
    counts = {s: statuses.count(s) for s in (COMPATIBLE, WARNING, INCOMPATIBLE, UNKNOWN)}
    return {"overall": overall, "results": results, "counts": counts, "power": power,
            "summary": f"{counts[COMPATIBLE]} compatible, {counts[WARNING]} warning(s), {counts[INCOMPATIBLE]} incompatible, {counts[UNKNOWN]} unknown."}
