"""Deterministic fault detection engine. The single source of truth for diagnostics and POST."""
from __future__ import annotations

from .cable_engine import required_cables
from .power_engine import calculate_power
from .state import connections_of_type, installed_items, installed_of, ram_summary, single_installed, storage_summary
from .thermal_engine import estimate_thermal

SEVERITY_ORDER = {"CRITICAL": 0, "HIGH": 1, "MEDIUM": 2, "LOW": 3, "INFORMATIONAL": 4}

STAGES = [
    ("POWER_INIT", "Power initiation"),
    ("MOTHERBOARD_INIT", "Motherboard initialisation"),
    ("CPU_INIT", "CPU initialisation"),
    ("MEMORY_INIT", "Memory initialisation"),
    ("GPU_INIT", "Graphics initialisation"),
    ("STORAGE_DETECT", "Storage detection"),
    ("COOLING_CHECK", "Cooling validation"),
    ("POST_RESULT", "POST result"),
]


def _diag(code: str, title: str, severity: str, stage: str, category: str, component_id: str | None, component_label: str | None,
          cause: str, evidence: str, solution: list[str], location: str, blocks_post: bool = False) -> dict:
    return {
        "code": code, "title": title, "severity": severity, "stage": stage, "category": category,
        "component_id": component_id, "component_label": component_label, "cause": cause, "evidence": evidence,
        "solution": solution, "location": location, "blocks_post": blocks_post, "status": "OPEN",
    }


def _cable_missing(state: dict, cable_type: str, comp_a: str, comp_b: str) -> bool:
    for c in connections_of_type(state, cable_type):
        if {c.get("from"), c.get("to")} == {comp_a, comp_b}:
            return False
    return True


def _gpu_power_missing(state: dict, catalog: dict[str, dict], psu: dict | None, gpu: dict) -> tuple[int, int, list[str]]:
    """Return (required_count, connected_count, required_types)."""
    specs = gpu.get("specs") or {}
    needed = specs.get("power_connectors") or []
    if not needed or not psu:
        return len(needed), 0, [str(x) for x in needed]
    required_types: list[str] = []
    for conn in needed:
        low = str(conn).lower()
        required_types.append("12v2x6" if "12v" in low else "pcie8")
    connected = 0
    for ctype in set(required_types):
        need_n = required_types.count(ctype)
        have = len([c for c in connections_of_type(state, ctype) if {c.get("from"), c.get("to")} == {psu["id"], gpu["id"]}])
        connected += min(need_n, have)
    return len(needed), connected, required_types


def diagnose(state: dict, catalog: dict[str, dict]) -> dict:
    diags: list[dict] = []

    case = single_installed(state, catalog, "case")
    mb = single_installed(state, catalog, "motherboard")
    cpu = single_installed(state, catalog, "cpu")
    cooler = single_installed(state, catalog, "cooler")
    psu = single_installed(state, catalog, "psu")
    gpu = single_installed(state, catalog, "gpu")
    ram = ram_summary(state, catalog)
    storages = storage_summary(state, catalog)
    power = calculate_power(state, catalog)
    thermal = estimate_thermal(state, catalog)

    # ================= STAGE 1: POWER INITIATION =================
    if not psu:
        diags.append(_diag("PWR-001", "Power Supply Not Installed", "CRITICAL", "POWER_INIT", "psu", None, "Power supply",
                           "No power supply unit is installed, so the system cannot receive power.",
                           "No PSU component is present in the build state.",
                           ["Install a compatible power supply in the PSU bay.", "Reconnect the PSU cables and try again."],
                           "psu_bay", True))
    else:
        if state.get("powerSwitch") is False:
            diags.append(_diag("PWR-002", "PSU Power Switch Is Off", "CRITICAL", "POWER_INIT", "psu", psu["id"], psu["name"],
                               "The physical rocker switch on the power supply is in the OFF position.",
                               "Build state reports powerSwitch = false.",
                               ["Locate the PSU rocker switch on the rear of the power supply.", "Set it to the ON (I) position and press the case power button again."],
                               "psu_switch", True))
        if mb and _cable_missing(state, "atx24", psu["id"], mb["id"]):
            diags.append(_diag("PWR-003", "24-pin ATX Power Cable Not Connected", "CRITICAL", "POWER_INIT", "psu", psu["id"], psu["name"],
                               "The main 24-pin motherboard power cable is not connected.",
                               f"No atx24 connection exists between {psu['name']} and {mb['name']}.",
                               ["Connect the 24-pin ATX cable from the power supply to the motherboard 24-pin header.", "Make sure the latch clicks into place."],
                               "mb_power", True))
        if mb and _cable_missing(state, "eps8", psu["id"], mb["id"]):
            diags.append(_diag("PWR-004", "CPU Power Cable Not Connected", "CRITICAL", "POWER_INIT", "psu", psu["id"], psu["name"],
                               "The 8-pin EPS CPU power cable is not connected, so the CPU receives no power.",
                               f"No eps8 connection exists between {psu['name']} and {mb['name']}.",
                               ["Connect the 8-pin EPS cable from the PSU to the CPU power header (top-left of the motherboard).", "Do not confuse EPS with PCIe 8-pin cables."],
                               "cpu_power", True))
        if case and mb and _cable_missing(state, "fp_power", case["id"], mb["id"]):
            diags.append(_diag("PWR-005", "Front Panel Power Switch Not Connected", "CRITICAL", "POWER_INIT", "motherboard", case["id"], case["name"],
                               "The case power button is not wired to the motherboard front panel header.",
                               f"No fp_power connection exists between {case['name']} and {mb['name']}.",
                               ["Find the front panel power switch cable (PWR_SW) from the case.", "Connect it to the front panel header on the motherboard."],
                               "front_panel", True))
        if power["status"] == "CRITICAL":
            diags.append(_diag("PWR-006", "Insufficient Power Supply Capacity", "HIGH", "POWER_INIT", "psu", psu["id"], psu["name"],
                               "The installed power supply cannot deliver the estimated peak power required by the system.",
                               f"PSU rated {power['psu_wattage']}W; estimated peak demand {round(power['peak_watts'])}W.",
                               [f"Replace the PSU with a unit rated at least {power['recommended_psu_watts']}W.", "Re-run the power calculation after replacing it."],
                               "psu_bay", True))
        elif power["status"] == "WARNING":
            diags.append(_diag("PWR-007", "Power Supply Headroom Is Low", "MEDIUM", "POWER_INIT", "psu", psu["id"], psu["name"],
                               "The power supply covers the estimated peak load but leaves little headroom for transient spikes.",
                               f"PSU rated {power['psu_wattage']}W; estimated peak {round(power['peak_watts'])}W; recommended {power['recommended_psu_watts']}W.",
                               [f"Consider upgrading to a {power['recommended_psu_watts']}W or larger unit."],
                               "psu_bay", False))
        if power["connector_check"]["status"] == "CRITICAL":
            issues = power["connector_check"]["issues"]
            diags.append(_diag("PWR-009", "PSU Lacks Required GPU Power Connector", "HIGH", "GPU_INIT", "psu", psu["id"], psu["name"],
                               "The graphics card needs a power connector type that the installed PSU does not provide.",
                               " ".join(issues),
                               ["Install a power supply that provides the connector required by the graphics card, or choose a graphics card that uses the connectors your PSU has."],
                               "psu_bay", True))

    # ================= STAGE 2: MOTHERBOARD INIT =================
    if not mb:
        diags.append(_diag("MB-001", "Motherboard Not Installed", "CRITICAL", "MOTHERBOARD_INIT", "motherboard", None, "Motherboard",
                           "No motherboard is installed; nothing can be initialised.",
                           "No motherboard component is present in the build state.",
                           ["Install a compatible motherboard into the case.", "Run the diagnostic again."],
                           "mb", True))
    else:
        if case:
            allowed = (case.get("specs") or {}).get("supported_form_factors") or []
            if (mb.get("specs") or {}).get("form_factor") not in allowed:
                diags.append(_diag("MB-002", "Motherboard Does Not Fit the Case", "CRITICAL", "MOTHERBOARD_INIT", "motherboard", mb["id"], mb["name"],
                                   "The motherboard form factor is not supported by the installed case.",
                                   f"{mb['name']} is {(mb.get('specs') or {}).get('form_factor')}; {case['name']} supports {', '.join(allowed)}.",
                                   ["Replace the motherboard with a supported form factor or use a larger case."],
                                   "mb", True))
        if not case:
            diags.append(_diag("MB-003", "Computer Case Not Installed", "CRITICAL", "MOTHERBOARD_INIT", "motherboard", mb["id"], mb["name"],
                               "The motherboard is not mounted in a case, so the system cannot be powered safely.",
                               "No case component is present in the build state.",
                               ["Install a computer case and mount the motherboard on its standoffs."],
                               "case", True))

    # ================= STAGE 3: CPU INIT =================
    if not cpu:
        diags.append(_diag("CPU-001", "CPU Not Installed", "CRITICAL", "CPU_INIT", "cpu", None, "Processor",
                           "No processor is installed in the CPU socket.",
                           "No CPU component is present in the build state.",
                           ["Install a CPU compatible with the motherboard socket.", "Run the CPU initialisation test again."],
                           "cpu_socket", True))
    else:
        if mb and (cpu.get("specs") or {}).get("socket") != (mb.get("specs") or {}).get("socket"):
            diags.append(_diag("CPU-002", "CPU Incompatible with Motherboard", "CRITICAL", "CPU_INIT", "cpu", cpu["id"], cpu["name"],
                               "The processor socket does not match the motherboard socket.",
                               f"{cpu['name']} uses {(cpu.get('specs') or {}).get('socket')}; {mb['name']} has a {(mb.get('specs') or {}).get('socket')} socket.",
                               ["Remove the processor.", "Install a CPU that matches the motherboard socket (or replace the motherboard)."],
                               "cpu_socket", True))
        if not cooler:
            diags.append(_diag("CPU-003", "CPU Cooler Not Installed", "CRITICAL", "CPU_INIT", "cooling", None, "CPU cooler",
                               "The CPU has no cooling solution installed. Starting the system would overheat the processor.",
                               "No CPU cooler component is present in the build state.",
                               ["Install a CPU cooler that supports the CPU socket and fits the case.", "Apply thermal paste and connect the fan or pump cable."],
                               "cpu_cooler", True))
        elif mb:
            sockets = (cooler.get("specs") or {}).get("socket_support") or []
            if (cpu.get("specs") or {}).get("socket") not in sockets:
                diags.append(_diag("CPU-004", "CPU Cooler Not Compatible with Socket", "CRITICAL", "CPU_INIT", "cooling", cooler["id"], cooler["name"],
                                   "The cooler mounting kit does not support the CPU socket.",
                                   f"{cooler['name']} supports {', '.join(sockets)}; the CPU socket is {(cpu.get('specs') or {}).get('socket')}.",
                                   ["Install a cooler that supports the CPU socket."],
                                   "cpu_cooler", True))
            if case:
                max_h = (case.get("specs") or {}).get("max_cooler_height_mm")
                if max_h is not None and float((cooler.get("specs") or {}).get("height_mm") or 0) > float(max_h):
                    diags.append(_diag("CPU-005", "CPU Cooler Too Tall for Case", "HIGH", "CPU_INIT", "cooling", cooler["id"], cooler["name"],
                                       "The cooler is taller than the case clearance, so the side panel cannot close.",
                                       f"{cooler['name']} is {(cooler.get('specs') or {}).get('height_mm')}mm tall; {case['name']} allows {max_h}mm.",
                                       ["Use a lower-profile cooler or a case with more clearance."],
                                       "cpu_cooler", True))

    # ================= STAGE 4: MEMORY INIT =================
    if not ram["kits"]:
        diags.append(_diag("RAM-001", "Memory Not Installed", "CRITICAL", "MEMORY_INIT", "ram", None, "Memory",
                           "No memory modules are installed, so the system cannot initialise memory.",
                           "No RAM kit is present in the build state.",
                           ["Install at least one compatible memory module into a DIMM slot.", "Press until both latches click."],
                           "dimm", True))
    elif mb:
        ms = mb.get("specs") or {}
        bad = [k for k in ram["kits"] if (k.get("specs") or {}).get("generation") != ms.get("ram_type")]
        if bad:
            diags.append(_diag("RAM-002", "Memory Incompatible with Motherboard", "CRITICAL", "MEMORY_INIT", "ram", bad[0]["id"], bad[0]["name"],
                               "The installed memory generation does not match the motherboard.",
                               f"{bad[0]['name']} is {(bad[0].get('specs') or {}).get('generation')}; {mb['name']} supports {ms.get('ram_type')} only.",
                               ["Remove the incompatible modules.", f"Install {ms.get('ram_type')} memory."],
                               "dimm", True))
        if int(ms.get("max_ram_capacity_gb") or 0) and ram["total_capacity_gb"] > int(ms.get("max_ram_capacity_gb") or 0):
            diags.append(_diag("RAM-003", "Memory Capacity Exceeds Motherboard Limit", "HIGH", "MEMORY_INIT", "ram", mb["id"], mb["name"],
                               "Total installed memory exceeds the maximum supported by the motherboard.",
                               f"{ram['total_capacity_gb']}GB installed; {mb['name']} supports up to {ms.get('max_ram_capacity_gb')}GB.",
                               ["Remove one or more memory kits so total capacity is within the limit."],
                               "dimm", True))
        if ram["total_modules"] > int(ms.get("dimm_slots") or 0):
            diags.append(_diag("RAM-004", "Memory Configuration Not Supported", "HIGH", "MEMORY_INIT", "ram", mb["id"], mb["name"],
                               "More memory modules are installed than the motherboard has DIMM slots.",
                               f"{ram['total_modules']} modules installed; {mb['name']} has {ms.get('dimm_slots')} DIMM slots.",
                               ["Remove the excess modules.", "Use a kit that fits the available DIMM slots."],
                               "dimm", True))
        if ram["total_modules"] == 1:
            diags.append(_diag("RAM-005", "Single-Channel Memory Configuration", "LOW", "MEMORY_INIT", "ram", ram["kits"][0]["id"], ram["kits"][0]["name"],
                               "Only one memory module is installed, so memory runs in single-channel mode.",
                               "Total module count = 1.",
                               ["Install a second matching module to enable dual-channel mode."],
                               "dimm", False))

    # ================= STAGE 5: GPU INIT =================
    if gpu:
        if case:
            cs = case.get("specs") or {}
            gs = gpu.get("specs") or {}
            if cs.get("max_gpu_length_mm") is not None and float(gs.get("length_mm") or 0) > float(cs["max_gpu_length_mm"]):
                diags.append(_diag("GPU-001", "Graphics Card Does Not Fit the Case", "CRITICAL", "GPU_INIT", "gpu", gpu["id"], gpu["name"],
                                   "The graphics card is longer than the case clearance.",
                                   f"{gpu['name']} is {gs.get('length_mm')}mm; {case['name']} supports up to {cs['max_gpu_length_mm']}mm.",
                                   ["Install a shorter graphics card or use a larger case."],
                                   "gpu", True))
        gpu_slot = (state.get("installed") or {}).get(gpu["id"], {}).get("slot")
        if gpu_slot != "pcie_x16":
            diags.append(_diag("GPU-002", "Graphics Card Not Seated in PCIe x16 Slot", "HIGH", "GPU_INIT", "gpu", gpu["id"], gpu["name"],
                               "The graphics card is not installed in the primary PCIe x16 slot.",
                               f"Recorded slot: {gpu_slot or 'none'}.",
                               ["Remove the card and reinstall it in the PCIe x16 slot closest to the CPU.", "Ensure the retention latch clicks."],
                               "gpu", True))
        if psu:
            need, connected, types = _gpu_power_missing(state, catalog, psu, gpu)
            if need > connected:
                diags.append(_diag("PWR-008", "Graphics Card Power Cable Missing", "HIGH", "GPU_INIT", "gpu", gpu["id"], gpu["name"],
                                   "The graphics card is not receiving all of its required auxiliary power.",
                                   f"{connected} of {need} required power connection(s) made ({', '.join(sorted(set(types)))}).",
                                   [f"Connect the required {t} cable(s) from the power supply to the graphics card." for t in sorted(set(types))] or ["Connect the GPU power cable."],
                                   "gpu_power", True))
        elif not psu:
            need, _, _ = _gpu_power_missing(state, catalog, None, gpu)
            if need:
                diags.append(_diag("PWR-008", "Graphics Card Power Cable Missing", "HIGH", "GPU_INIT", "gpu", gpu["id"], gpu["name"],
                                   "The graphics card needs auxiliary power, but no power supply is installed.",
                                   f"{gpu['name']} requires {', '.join(str(x) for x in (gpu.get('specs') or {}).get('power_connectors') or [])}.",
                                   ["Install a power supply and connect the GPU power cable."],
                                   "gpu_power", True))
    else:
        igpu = bool(((cpu or {}).get("specs") or {}).get("integrated_graphics"))
        if cpu and not igpu:
            diags.append(_diag("GPU-003", "No Display Output Available", "HIGH", "GPU_INIT", "gpu", None, "Graphics device",
                               "No graphics card is installed and the CPU has no integrated graphics, so the system cannot produce a display output.",
                               f"{cpu['name']} has no integrated graphics; no GPU is installed.",
                               ["Install a compatible graphics card in the PCIe x16 slot.", "Or replace the CPU with one that has integrated graphics."],
                               "gpu", True))
        elif not cpu:
            diags.append(_diag("GPU-003", "No Display Output Available", "HIGH", "GPU_INIT", "gpu", None, "Graphics device",
                               "No graphics device is available because no CPU or graphics card is installed.",
                               "Neither a CPU with integrated graphics nor a dedicated GPU is present.",
                               ["Install a CPU and either a graphics card or a CPU with integrated graphics."],
                               "gpu", True))

    # ================= STAGE 6: STORAGE DETECT =================
    if not storages:
        diags.append(_diag("STOR-001", "No Storage Device Installed", "WARNING", "STORAGE_DETECT", "storage", None, "Storage",
                           "No SSD or hard drive is installed. The system may pass POST but cannot boot an operating system.",
                           "No storage component is present in the build state.",
                           ["Install an M.2 NVMe SSD or a SATA drive.", "Connect SATA data and power cables if using a SATA drive."],
                           "storage", False))
    else:
        for st in storages:
            comp, slot = st["component"], st["slot"]
            interface = st["interface"]
            if slot in ("m2_1", "m2_2", "m2_3") and mb:
                ms = mb.get("specs") or {}
                m2_slots = ms.get("m2_slots") or []
                total = sum(int(x.get("count", 0)) for x in m2_slots)
                keys = {x.get("key", "") for x in m2_slots}
                idx = int(slot.split("_")[-1]) - 1
                if idx >= total:
                    diags.append(_diag("STOR-005", "M.2 Slot Not Available", "HIGH", "STORAGE_DETECT", "storage", comp["id"], comp["name"],
                                       "The drive is installed in an M.2 slot the motherboard does not provide.",
                                       f"Slot {slot} requested; {mb['name']} has {total} M.2 slot(s).",
                                       ["Reinstall the drive in an available M.2 slot."],
                                       "storage", True))
                elif interface == "M.2 SATA" and "M.2 SATA" not in keys:
                    diags.append(_diag("STOR-002", "Storage Interface Not Supported", "HIGH", "STORAGE_DETECT", "storage", comp["id"], comp["name"],
                                       "This M.2 drive uses SATA signalling, but the motherboard M.2 slots only support NVMe.",
                                       f"{comp['name']} interface: M.2 SATA; {mb['name']} M.2 slots support: {', '.join(sorted(keys))}.",
                                       ["Replace the drive with an M.2 NVMe SSD or a 2.5-inch SATA SSD."],
                                       "storage", True))
            if interface == "SATA":
                if mb and _cable_missing(state, "sata_data", comp["id"], mb["id"]):
                    diags.append(_diag("STOR-003", "SATA Data Cable Missing", "HIGH", "STORAGE_DETECT", "storage", comp["id"], comp["name"],
                                       "The SATA drive has no data connection to the motherboard, so it will not be detected.",
                                       f"No sata_data connection exists between {comp['name']} and {mb['name']}.",
                                       ["Connect a SATA data cable from the drive to a SATA port on the motherboard."],
                                       "storage", True))
                if psu and _cable_missing(state, "sata_power", psu["id"], comp["id"]):
                    diags.append(_diag("STOR-004", "SATA Power Cable Missing", "HIGH", "STORAGE_DETECT", "storage", comp["id"], comp["name"],
                                       "The SATA drive is not receiving power.",
                                       f"No sata_power connection exists between {psu['name']} and {comp['name']}.",
                                       ["Connect a SATA power cable from the power supply to the drive."],
                                       "storage", True))
                elif not psu:
                    diags.append(_diag("STOR-004", "SATA Power Cable Missing", "HIGH", "STORAGE_DETECT", "storage", comp["id"], comp["name"],
                                       "The SATA drive is not receiving power because no PSU is installed.",
                                       "No PSU component is present.",
                                       ["Install a power supply and connect SATA power to the drive."],
                                       "storage", True))

    # ================= STAGE 7: COOLING CHECK =================
    if cooler and mb:
        pump = bool((cooler.get("specs") or {}).get("has_pump"))
        ctype = "pump" if pump else "cpu_fan"
        if _cable_missing(state, ctype, cooler["id"], mb["id"]):
            if pump:
                diags.append(_diag("CPU-007", "AIO Pump Not Connected", "HIGH", "COOLING_CHECK", "cooling", cooler["id"], cooler["name"],
                                   "The liquid cooler pump is not connected to the motherboard, so coolant will not circulate.",
                                   f"No pump connection exists between {cooler['name']} and {mb['name']}.",
                                   ["Connect the pump cable to a fan/pump header on the motherboard."],
                                   "cpu_cooler", True))
            else:
                diags.append(_diag("CPU-006", "CPU Fan Not Connected", "HIGH", "COOLING_CHECK", "cooling", cooler["id"], cooler["name"],
                                   "The CPU cooler fan is not connected to the CPU_FAN header, so it will not spin.",
                                   f"No cpu_fan connection exists between {cooler['name']} and {mb['name']}.",
                                   ["Connect the cooler fan cable to the CPU_FAN header on the motherboard."],
                                   "cpu_cooler", True))
        capacity = float((cooler.get("specs") or {}).get("tdp_capacity_watts") or 0)
        tdp = float(((cpu or {}).get("specs") or {}).get("tdp_watts") or 0)
        if capacity and tdp and capacity < tdp:
            diags.append(_diag("CPU-008", "CPU Cooler Capacity Is Below CPU TDP", "MEDIUM", "COOLING_CHECK", "cooling", cooler["id"], cooler["name"],
                               "The cooler is rated for less heat than the processor produces.",
                               f"{cooler['name']} rated {int(capacity)}W; {cpu['name']} TDP {int(tdp)}W.",
                               ["Install a cooler with a higher TDP rating."],
                               "cpu_cooler", False))
    if mb:
        fan_conns = connections_of_type(state, "case_fan")
        for fan, _ in installed_of(state, catalog, "fan"):
            if not any({c["from"], c["to"]} == {fan["id"], mb["id"]} for c in fan_conns):
                diags.append(_diag("COOL-001", "Case Fan Not Connected", "LOW", "COOLING_CHECK", "cooling", fan["id"], fan["name"],
                                   "A case fan is installed but not connected to a fan header.",
                                   f"No case_fan connection exists between {fan['name']} and {mb['name']}.",
                                   ["Connect the fan cable to an available chassis fan header."],
                                   "fans", False))
    if not installed_of(state, catalog, "fan"):
        diags.append(_diag("COOL-002", "No Case Fans Installed", "LOW", "COOLING_CHECK", "cooling", None, "Case fans",
                           "No case fans are installed, so hot air cannot be efficiently expelled.",
                           "Zero fan components in the build state.",
                           ["Install at least one intake fan at the front and one exhaust fan at the rear."],
                           "fans", False))
    if cpu and not installed_of(state, catalog, "thermal_paste"):
        diags.append(_diag("COOL-003", "Thermal Paste Not Applied", "LOW", "COOLING_CHECK", "cooling", cpu["id"], cpu["name"],
                           "No thermal paste is installed between the CPU and the cooler base.",
                           "No thermal_paste component in the build state.",
                           ["Apply a pea-sized dot of thermal paste to the centre of the CPU heat spreader."],
                           "cpu_socket", False))
    if thermal["status"] == "WARNING" and thermal.get("airflow_percent", 100) < 67:
        diags.append(_diag("COOL-004", "Limited Case Airflow", "MEDIUM", "COOLING_CHECK", "cooling", None, "Case airflow",
                           "Case airflow is below the recommended level for the installed components.",
                           f"{thermal['case_fans_connected']} connected case fan(s); airflow score {thermal['airflow_percent']}%.",
                           ["Install and connect additional case fans (front intake, rear exhaust)."],
                           "fans", False))

    # ================= PERIPHERALS (do not block POST) =================
    monitors = installed_of(state, catalog, "monitor")
    if not monitors:
        diags.append(_diag("PER-001", "Monitor Not Connected", "WARNING", "PERIPHERALS", "peripheral", None, "Monitor",
                           "No monitor is connected, so you will not be able to see the POST or BIOS screen.",
                           "No monitor component is present in the build state.",
                           ["Connect a monitor to a graphics output using HDMI or DisplayPort."],
                           "monitor", False))
    else:
        mon = monitors[0][0]
        disp = [c for c in state.get("connections") or [] if c.get("type") in ("hdmi", "displayport") and mon["id"] in (c.get("from"), c.get("to"))]
        if not disp:
            diags.append(_diag("PER-002", "Display Cable Not Connected", "WARNING", "PERIPHERALS", "peripheral", mon["id"], mon["name"],
                               "The monitor has no video cable connected.",
                               f"No hdmi or displayport connection involves {mon['name']}.",
                               ["Connect an HDMI or DisplayPort cable from the monitor to the graphics card (or motherboard if using integrated graphics)."],
                               "monitor", False))
        else:
            other_id = disp[0].get("to") if disp[0].get("from") == mon["id"] else disp[0].get("from")
            other = catalog.get(other_id)
            if other and other["category"] == "motherboard" and gpu:
                diags.append(_diag("PER-003", "Monitor Connected to Motherboard Instead of GPU", "LOW", "PERIPHERALS", "peripheral", mon["id"], mon["name"],
                                   "A dedicated graphics card is installed but the monitor is connected to the motherboard video output.",
                                   f"Display cable connects {mon['name']} to {other['name']} while {gpu['name']} is installed.",
                                   ["Move the display cable to the graphics card output for full performance."],
                                   "monitor", False))
    kbd = installed_of(state, catalog, "keyboard")
    if not kbd or not any(kbd[0][0]["id"] in (c.get("from"), c.get("to")) for c in state.get("connections") or [] if c.get("type") == "usb"):
        diags.append(_diag("PER-004", "Keyboard Not Connected", "LOW", "PERIPHERALS", "peripheral", kbd[0][0]["id"] if kbd else None, kbd[0][0]["name"] if kbd else "Keyboard",
                           "No keyboard is connected, so you cannot enter the BIOS setup.",
                           "No USB connection to a keyboard is present.",
                           ["Connect a USB keyboard to a USB port on the motherboard or case."],
                           "peripherals", False))
    mouse = installed_of(state, catalog, "mouse")
    if not mouse or not any(mouse[0][0]["id"] in (c.get("from"), c.get("to")) for c in state.get("connections") or [] if c.get("type") == "usb"):
        diags.append(_diag("PER-005", "Mouse Not Connected", "LOW", "PERIPHERALS", "peripheral", mouse[0][0]["id"] if mouse else None, mouse[0][0]["name"] if mouse else "Mouse",
                           "No mouse is connected.",
                           "No USB connection to a mouse is present.",
                           ["Connect a USB mouse to a USB port."],
                           "peripherals", False))
    if not installed_of(state, catalog, "speaker"):
        diags.append(_diag("PER-006", "No Audio Device Connected", "INFORMATIONAL", "PERIPHERALS", "peripheral", None, "Audio",
                           "No speakers or headset are connected.",
                           "No audio device in the build state.",
                           ["Optionally connect speakers or a headset to the 3.5mm audio jack."],
                           "peripherals", False))
    for comp, _ in installed_of(state, catalog, "network"):
        if "sma" in str((comp.get("specs") or {}).get("interface", "")).lower():
            diags.append(_diag("PER-007", "Wi-Fi Antenna Requires Wi-Fi Module", "LOW", "PERIPHERALS", "peripheral", comp["id"], comp["name"],
                               "The installed motherboard has no Wi-Fi module for this antenna.",
                               f"{comp['name']} uses an SMA connector; the installed motherboard does not list Wi-Fi support.",
                               ["Use a wired Ethernet connection or install a PCIe/USB Wi-Fi adapter."],
                               "peripherals", False))

    diags.sort(key=lambda d: (SEVERITY_ORDER.get(d["severity"], 9), d["code"]))
    counts: dict[str, int] = {}
    for d in diags:
        counts[d["severity"]] = counts.get(d["severity"], 0) + 1
    blocking = [d for d in diags if d["blocks_post"]]
    return {"diagnostics": diags, "counts": counts, "blocking_count": len(blocking),
            "has_critical": any(d["severity"] == "CRITICAL" for d in diags),
            "power": power, "thermal": thermal}
