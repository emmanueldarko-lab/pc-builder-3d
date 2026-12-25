"""Assembly state rules: validates component installation and removal."""
from __future__ import annotations

from typing import Any

from .cable_engine import validate_connection
from .state import (
    EXTERNAL_CATEGORIES,
    INTERNAL_CATEGORIES,
    UNIQUE_CATEGORIES,
    component_ports,
    consumed_ports,
    installed_items,
    installed_of,
    ram_summary,
    single_installed,
)

VALID_SLOTS: dict[str, list[str]] = {
    "case": ["case"],
    "motherboard": ["motherboard"],
    "cpu": ["cpu_socket"],
    "cooler": ["cpu_cooler"],
    "ram": ["dimm_1", "dimm_2", "dimm_3", "dimm_4"],
    "gpu": ["pcie_x16"],
    "psu": ["psu_bay"],
    "storage": ["m2_1", "m2_2", "m2_3", "drive_bay_2_5", "drive_bay_3_5"],
    "fan": [f"fan_mount_{i}" for i in range(1, 10)],
    "thermal_paste": ["cpu_thermal"],
    "monitor": ["external"],
    "keyboard": ["external"],
    "mouse": ["external"],
    "speaker": ["external"],
    "network": ["external"],
    "usb_storage": ["external"],
}

EXTERNAL_UNIQUE = {"monitor", "keyboard", "mouse", "speaker"}

M2_SLOT_KEYS = {"m2_1": 0, "m2_2": 1, "m2_3": 2}


def _fail(code: str, message: str, **extra: Any) -> dict:
    return {"ok": False, "code": code, "message": message, **extra}


def _ok(message: str, **extra: Any) -> dict:
    return {"ok": True, "code": "OK", "message": message, **extra}


def _occupied_slots(state: dict, exclude_id: str | None = None) -> dict[str, str]:
    out: dict[str, str] = {}
    for cid, info in (state.get("installed") or {}).items():
        if cid == exclude_id:
            continue
        slot = (info or {}).get("slot")
        if slot:
            out[slot] = cid
    return out


def validate_install(
    state: dict,
    catalog: dict[str, dict],
    component_id: str,
    slot: str,
    rotation: int = 0,
    allow_replace: bool = False,
) -> dict:
    comp = catalog.get(component_id)
    if not comp:
        return _fail("COMPONENT_NOT_FOUND", f"Component '{component_id}' does not exist in the hardware library.")
    if comp.get("status", "active") != "active":
        return _fail("COMPONENT_INACTIVE", f"{comp['name']} is not available for installation.")
    cat = comp["category"]
    if cat == "cable":
        return _fail("USE_CABLE_SYSTEM", "Cables are connected through the cable system, not installed as components.")
    if cat not in VALID_SLOTS:
        return _fail("UNSUPPORTED_CATEGORY", f"Components of category '{cat}' cannot be installed.")

    installed = state.get("installed") or {}
    if component_id in installed and not allow_replace:
        return _fail("ALREADY_INSTALLED", f"{comp['name']} is already installed in the build.")

    if slot not in VALID_SLOTS[cat]:
        return _fail("INVALID_SLOT", f"{comp['name']} cannot be installed in slot '{slot}'.", valid_slots=VALID_SLOTS[cat])

    specs = comp.get("specs") or {}
    occupied = _occupied_slots(state, exclude_id=component_id if allow_replace else None)

    # Orientation check (all components have one correct orientation, 0 degrees).
    if int(rotation) % 360 != 0:
        return _fail(
            "INVALID_ORIENTATION",
            f"{comp['name']} is not correctly oriented. Rotate it until the connectors and keying align with the mounting point.",
        )

    # Slot occupancy. External peripherals share the logical "external" desk slot, so they are
    # validated per category below instead of by slot.
    if slot != "external" and slot in occupied and occupied[slot] != component_id:
        other = catalog.get(occupied[slot])
        return _fail("SLOT_OCCUPIED", f"Slot '{slot}' is already occupied by {other['name'] if other else occupied[slot]}.")

    # Unique categories (one case, one CPU, one monitor, one keyboard, ... per build).
    if cat in UNIQUE_CATEGORIES or cat in EXTERNAL_CATEGORIES:
        existing = [c for c, _ in installed_of(state, catalog, cat) if c["id"] != component_id]
        if existing:
            return _fail("ALREADY_INSTALLED", f"A {cat.replace('_', ' ')} is already installed ({existing[0]['name']}). Remove it first.")

    case = single_installed(state, catalog, "case")
    mb = single_installed(state, catalog, "motherboard")
    cpu = single_installed(state, catalog, "cpu")
    cooler = single_installed(state, catalog, "cooler")
    psu = single_installed(state, catalog, "psu")

    # ---------------- dependency rules ----------------
    if cat == "motherboard":
        if not case:
            return _fail("MISSING_DEPENDENCY", "Install a computer case before mounting the motherboard.")
        allowed = (case.get("specs") or {}).get("supported_form_factors") or []
        if specs.get("form_factor") not in allowed:
            return _fail(
                "INCOMPATIBLE_FORM_FACTOR",
                f"{comp['name']} is {specs.get('form_factor')}, but {case['name']} only supports {', '.join(allowed)} motherboards.",
                suggestion=f"Choose a motherboard with one of these form factors: {', '.join(allowed)}.",
            )
    elif cat == "cpu":
        if not mb:
            return _fail("MISSING_DEPENDENCY", "Install the motherboard before installing the CPU.")
        if specs.get("socket") != (mb.get("specs") or {}).get("socket"):
            return _fail(
                "INCOMPATIBLE_SOCKET",
                f"{comp['name']} uses socket {specs.get('socket')}, but {mb['name']} has a {(mb.get('specs') or {}).get('socket')} socket.",
                suggestion="Choose a CPU that matches the motherboard socket.",
            )
    elif cat == "cooler":
        if not mb:
            return _fail("MISSING_DEPENDENCY", "Install the motherboard before installing the CPU cooler.")
        if not cpu:
            return _fail("MISSING_DEPENDENCY", "Install the CPU before installing the CPU cooler.")
        sockets = specs.get("socket_support") or []
        if (cpu.get("specs") or {}).get("socket") not in sockets:
            return _fail(
                "INCOMPATIBLE_COOLER_SOCKET",
                f"{comp['name']} does not support the {((cpu.get('specs') or {}).get('socket'))} socket used by {cpu['name']}.",
                suggestion=f"Choose a cooler supporting: {', '.join(sockets)}.",
            )
        if case:
            max_h = (case.get("specs") or {}).get("max_cooler_height_mm")
            if max_h is not None and float(specs.get("height_mm") or 0) > float(max_h):
                return _fail(
                    "COOLER_TOO_TALL",
                    f"{comp['name']} is {specs.get('height_mm')}mm tall, but {case['name']} only allows coolers up to {max_h}mm.",
                    suggestion="Choose a lower-profile cooler or a larger case.",
                )
            if specs.get("type") == "liquid":
                rad = int(specs.get("radiator_size_mm") or 0)
                supported = (case.get("specs") or {}).get("radiator_supports_mm") or []
                if rad not in supported:
                    return _fail(
                        "RADIATOR_NOT_SUPPORTED",
                        f"{case['name']} does not support a {rad}mm radiator (supported: {', '.join(str(x) for x in supported) or 'none'}).",
                    )
    elif cat == "ram":
        if not mb:
            return _fail("MISSING_DEPENDENCY", "Install the motherboard before installing memory.")
        mb_specs = mb.get("specs") or {}
        if specs.get("generation") != mb_specs.get("ram_type"):
            return _fail(
                "INCOMPATIBLE_RAM",
                f"{comp['name']} is {specs.get('generation')}, but {mb['name']} supports {mb_specs.get('ram_type')} memory only.",
                suggestion=f"Choose a {mb_specs.get('ram_type')} memory kit.",
            )
        summary = ram_summary(state, catalog)
        new_capacity = summary["total_capacity_gb"] + int(specs.get("capacity_gb") or 0)
        if new_capacity > int(mb_specs.get("max_ram_capacity_gb") or 0):
            return _fail(
                "RAM_CAPACITY_EXCEEDED",
                f"Installing this kit would give {new_capacity}GB, exceeding the {mb_specs.get('max_ram_capacity_gb')}GB maximum of {mb['name']}.",
            )
        new_modules = summary["total_modules"] + int(specs.get("modules") or 1)
        if new_modules > int(mb_specs.get("dimm_slots") or 0):
            return _fail(
                "DIMM_SLOTS_FULL",
                f"This kit needs {specs.get('modules')} DIMM slots, but only {int(mb_specs.get('dimm_slots') or 0) - summary['total_modules']} of {mb_specs.get('dimm_slots')} are free on {mb['name']}.",
            )
    elif cat == "gpu":
        if not mb:
            return _fail("MISSING_DEPENDENCY", "Install the motherboard before installing a graphics card.")
        if case:
            cs = case.get("specs") or {}
            if specs.get("length_mm") and cs.get("max_gpu_length_mm") is not None and int(specs["length_mm"]) > int(cs["max_gpu_length_mm"]):
                return _fail(
                    "GPU_TOO_LONG",
                    f"{comp['name']} is {specs['length_mm']}mm long, but {case['name']} supports graphics cards up to {cs['max_gpu_length_mm']}mm.",
                    suggestion="Choose a shorter graphics card or a case with more GPU clearance.",
                )
            if specs.get("slot_thickness") and cs.get("max_gpu_slots") is not None and float(specs["slot_thickness"]) > float(cs["max_gpu_slots"]):
                return _fail(
                    "GPU_TOO_THICK",
                    f"{comp['name']} occupies {specs['slot_thickness']} expansion slots, but {case['name']} provides only {cs['max_gpu_slots']}.",
                )
    elif cat == "psu":
        if not case:
            return _fail("MISSING_DEPENDENCY", "Install the computer case before installing the power supply.")
        allowed = (case.get("specs") or {}).get("psu_form_factors") or []
        if specs.get("form_factor") not in allowed:
            return _fail(
                "INCOMPATIBLE_PSU_FORM_FACTOR",
                f"{comp['name']} is an {specs.get('form_factor')} unit, but {case['name']} accepts {', '.join(allowed)} power supplies.",
                suggestion=f"Choose a {allowed[0] if allowed else 'compatible'} power supply.",
            )
    elif cat == "storage":
        interface = specs.get("interface")
        form = specs.get("form_factor", "")
        if slot in M2_SLOT_KEYS:
            if not mb:
                return _fail("MISSING_DEPENDENCY", "Install the motherboard before installing an M.2 drive.")
            m2_slots = (mb.get("specs") or {}).get("m2_slots") or []
            total_m2 = sum(int(x.get("count", 0)) for x in m2_slots)
            if M2_SLOT_KEYS[slot] >= total_m2:
                return _fail("NO_M2_SLOT", f"{mb['name']} has only {total_m2} M.2 slot(s); slot '{slot}' is not available.")
            supported_keys: set[str] = set()
            for entry in m2_slots:
                supported_keys.add(entry.get("key", ""))
            if interface == "M.2 SATA":
                if "M.2 SATA" not in supported_keys:
                    return _fail(
                        "INCOMPATIBLE_STORAGE",
                        f"{comp['name']} uses M.2 SATA signalling, but {mb['name']} M.2 slots only support {', '.join(sorted(supported_keys))} drives.",
                        suggestion="Use an NVMe M.2 drive or a 2.5-inch SATA SSD instead.",
                    )
            elif interface == "M.2 NVMe":
                if "M.2 NVMe" not in supported_keys:
                    return _fail("INCOMPATIBLE_STORAGE", f"{mb['name']} does not provide an NVMe-capable M.2 slot.")
            else:
                return _fail("INCOMPATIBLE_STORAGE", f"{comp['name']} is not an M.2 drive and cannot be mounted in an M.2 slot.")
        elif slot.startswith("drive_bay_"):
            if not case:
                return _fail("MISSING_DEPENDENCY", "Install the computer case before mounting a drive.")
            if interface != "SATA":
                return _fail("INCOMPATIBLE_STORAGE", f"{comp['name']} is not a SATA drive and cannot be mounted in a drive bay.")
            cs = case.get("specs") or {}
            if slot == "drive_bay_2_5":
                if "2.5" not in form:
                    return _fail("INCOMPATIBLE_STORAGE", f"{comp['name']} ({form}) must be mounted in a 3.5-inch drive bay.")
                capacity = int(cs.get("drive_bays_2_5") or 0)
            else:
                if "3.5" not in form:
                    return _fail("INCOMPATIBLE_STORAGE", f"{comp['name']} ({form}) is too small for a 3.5-inch bay; use a 2.5-inch bay.")
                capacity = int(cs.get("drive_bays_3_5") or 0)
            used_in_bay = len([s for s in occupied if s.startswith(slot)])
            # Slot names may repeat with index suffix; treat plain names as single capacity slots.
            if capacity <= 0:
                return _fail("NO_DRIVE_BAY", f"{case['name']} has no {'2.5-inch' if slot == 'drive_bay_2_5' else '3.5-inch'} drive bays.")
            if used_in_bay >= capacity and slot in occupied:
                return _fail("NO_DRIVE_BAY", f"All {capacity} {'2.5-inch' if slot == 'drive_bay_2_5' else '3.5-inch'} drive bays in {case['name']} are occupied.")
        else:
            return _fail("INVALID_SLOT", f"Unknown storage slot '{slot}'.")
    elif cat == "fan":
        if not case:
            return _fail("MISSING_DEPENDENCY", "Install the computer case before installing case fans.")
        mounts = int((case.get("specs") or {}).get("fan_mounts") or 0)
        idx = int(slot.split("_")[-1]) if slot.split("_")[-1].isdigit() else 0
        if idx < 1 or idx > mounts:
            return _fail("INVALID_SLOT", f"{case['name']} has {mounts} fan mounts; '{slot}' is not available.")
        if mb:
            mb_specs = mb.get("specs") or {}
            chassis_headers = max(0, int(mb_specs.get("fan_headers") or 0) - 1)
            pump_headers = 1 if cooler and ((cooler.get("specs") or {}).get("has_pump")) else 0
            existing_fans = len(installed_of(state, catalog, "fan"))
            if existing_fans + pump_headers >= chassis_headers:
                return _fail(
                    "NO_FAN_HEADER",
                    f"{mb['name']} has {chassis_headers} chassis fan header(s) after reserving CPU_FAN; no free header remains for another fan.",
                )
    elif cat == "thermal_paste":
        if not cpu:
            return _fail("MISSING_DEPENDENCY", "Install the CPU before applying thermal paste.")
    elif cat == "network":
        if specs.get("interface", "").lower().startswith("sma"):
            mb_specs = (mb or {}).get("specs") or {}
            if "wifi" not in str(mb_specs).lower():
                return _fail("INCOMPATIBLE_DEVICE", "This antenna requires a motherboard with a Wi-Fi module, which is not present in the installed board.")

    # Cooling capacity warning is not blocking; it surfaces through compatibility diagnostics.
    return _ok(f"{comp['name']} installed in {slot}.", slot=slot, rotation=0)


def validate_removal(state: dict, catalog: dict[str, dict], component_id: str) -> dict:
    comp = catalog.get(component_id)
    if not comp:
        return _fail("COMPONENT_NOT_FOUND", "Component not found.")
    installed = state.get("installed") or {}
    if component_id not in installed:
        return _fail("NOT_INSTALLED", f"{comp['name']} is not installed.")
    cat = comp["category"]
    others = [(c, i) for c, i in installed_items(state, catalog) if c["id"] != component_id]

    def ids(categories: set[str]) -> list[str]:
        return [c["name"] for c, _ in others if c["category"] in categories]

    if cat == "case" and others:
        return _fail("DEPENDENTS_INSTALLED", f"Remove all installed components before removing the case ({', '.join(c['name'] for c, _ in others[:4])}...).")
    if cat == "motherboard":
        deps = ids({"cpu", "cooler", "ram", "gpu"}) + [c["name"] for c, i in others if c["category"] == "storage" and str(i.get("slot", "")).startswith("m2")]
        if deps:
            return _fail("DEPENDENTS_INSTALLED", f"Remove these components first: {', '.join(deps)}.")
    if cat == "cpu":
        deps = ids({"cooler"})
        if deps:
            return _fail("DEPENDENTS_INSTALLED", f"Remove the CPU cooler first: {', '.join(deps)}.")
    if cat == "psu":
        # Disallow removing the PSU while cables are attached to it.
        attached = [c for c in state.get("connections") or [] if c.get("from") == component_id or c.get("to") == component_id]
        if attached:
            return _fail("CABLES_ATTACHED", "Disconnect all cables from the power supply before removing it.")

    # Remove any connections attached to this component.
    remaining = [c for c in state.get("connections") or [] if c.get("from") != component_id and c.get("to") != component_id]
    return _ok(f"{comp['name']} removed.", disconnected=len(state.get("connections") or []) - len(remaining), remaining_connections=remaining)
