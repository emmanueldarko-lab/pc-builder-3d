"""Shared helpers for reading build state and deriving component capabilities."""
from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

from .catalog import CABLES

UNIQUE_CATEGORIES = {"case", "motherboard", "cpu", "cooler", "gpu", "psu", "thermal_paste"}
INTERNAL_CATEGORIES = {"case", "motherboard", "cpu", "cooler", "ram", "gpu", "psu", "storage", "fan", "thermal_paste"}
EXTERNAL_CATEGORIES = {"monitor", "keyboard", "mouse", "speaker", "network", "usb_storage"}

DEFAULT_ADVANCED = {
    "guidance": True,
    "alignment": True,
    "snapping": True,
    "cableGuidance": True,
    "compatibilityWarnings": True,
    "troubleshooting": True,
}

# Which cable port types each component exposes, derived from its specs.
def component_ports(comp: dict) -> dict[str, int]:
    cat = comp["category"]
    s = comp.get("specs") or {}
    ports: dict[str, int] = {}

    def put(name: str, count: int) -> None:
        if count > 0:
            ports[name] = count

    if cat == "psu":
        for name, count in (s.get("connectors") or {}).items():
            put(name, int(count))
    elif cat == "motherboard":
        put("atx24", 1)
        put("eps8", 1)
        put("cpu_fan", 1)
        put("fan_header", max(0, int(s.get("fan_headers", 0)) - 1))
        put("sata_data", int(s.get("sata_ports", 0)))
        put("front_panel", 4)
        put("usb3", int(s.get("usb3_headers", 0)))
        put("audio_header", 1 if s.get("audio_header") else 0)
        put("usb_host", int(s.get("usb_ports_rear", 0)))
        put("audio_out_35mm", 1)
        put("ethernet", 1)
        for output in s.get("video_outputs") or []:
            low = str(output).lower()
            if "hdmi" in low:
                put("display_out_hdmi", 1)
            elif "displayport" in low:
                put("display_out_dp", 1)
    elif cat == "gpu":
        for conn in s.get("power_connectors") or []:
            low = str(conn).lower()
            if "12v-2x6" in low or "12vhpwr" in low:
                put("12v2x6", ports.get("12v2x6", 0) + 1)
            elif "8-pin" in low or "pcie" in low:
                put("pcie8", ports.get("pcie8", 0) + 1)
        for output in s.get("display_outputs") or []:
            low = str(output).lower()
            if "hdmi" in low:
                put("display_out_hdmi", ports.get("display_out_hdmi", 0) + 1)
            elif "displayport" in low:
                put("display_out_dp", ports.get("display_out_dp", 0) + 1)
    elif cat == "storage":
        if s.get("interface") == "SATA":
            put("sata_data", 1)
            put("sata_power", 1)
    elif cat == "cooler":
        if s.get("has_pump"):
            put("pump", 1)
        else:
            put("cooler_fan", 1)
    elif cat == "case":
        put("front_panel", 4)
        put("front_usb", 1)
        put("front_audio", 1)
    elif cat == "fan":
        put("fan", 1)
    elif cat == "monitor":
        for inp in s.get("inputs") or []:
            low = str(inp).lower()
            if low == "hdmi":
                put("display_in_hdmi", ports.get("display_in_hdmi", 0) + 1)
            elif low == "displayport":
                put("display_in_dp", ports.get("display_in_dp", 0) + 1)
    elif cat in {"keyboard", "mouse", "usb_storage"}:
        put("usb_device", 1)
    elif cat == "speaker":
        put("audio_in_35mm", 1)
    elif cat == "network":
        if "rj-45" in str(s.get("interface", "")).lower() or "ethernet" in str(s.get("interface", "")).lower():
            put("ethernet", 1)
    return ports


def cable_ports_for(cable_type: str) -> tuple[str, str] | None:
    spec = CABLES.get(cable_type)
    if not spec:
        return None
    return spec["a"], spec["b"]


def empty_state() -> dict:
    return {
        "installed": {},
        "connections": [],
        "caseOpen": True,
        "powerSwitch": True,
        "advanced": dict(DEFAULT_ADVANCED),
        "stats": {
            "mistakes": 0,
            "installs": 0,
            "removals": 0,
            "connectionErrors": 0,
            "compatibilityErrors": 0,
            "startedAt": datetime.now(timezone.utc).isoformat(),
            "elapsedSeconds": 0,
        },
        "history": [],
    }


def normalize_state(state: dict | None) -> dict:
    base = empty_state()
    if not isinstance(state, dict):
        return base
    out = dict(base)
    out.update(state)
    out["installed"] = dict(state.get("installed") or {})
    out["connections"] = list(state.get("connections") or [])
    adv = dict(DEFAULT_ADVANCED)
    adv.update(state.get("advanced") or {})
    out["advanced"] = adv
    stats = dict(base["stats"])
    stats.update(state.get("stats") or {})
    out["stats"] = stats
    out["history"] = list(state.get("history") or [])
    out.setdefault("caseOpen", True)
    out.setdefault("powerSwitch", True)
    return out


def get_component(catalog: dict[str, dict], component_id: str | None) -> dict | None:
    if not component_id:
        return None
    return catalog.get(component_id)


def installed_items(state: dict, catalog: dict[str, dict]) -> list[tuple[dict, dict]]:
    items: list[tuple[dict, dict]] = []
    for cid, info in (state.get("installed") or {}).items():
        comp = catalog.get(cid)
        if comp:
            items.append((comp, info or {}))
    return items


def installed_of(state: dict, catalog: dict[str, dict], category: str) -> list[tuple[dict, dict]]:
    return [(c, i) for c, i in installed_items(state, catalog) if c["category"] == category]


def single_installed(state: dict, catalog: dict[str, dict], category: str) -> dict | None:
    items = installed_of(state, catalog, category)
    return items[0][0] if items else None


def consumed_ports(state: dict, catalog: dict[str, dict]) -> dict[tuple[str, str], int]:
    """Count how many ports of each type are already used by existing connections."""
    used: dict[tuple[str, str], int] = {}
    for conn in state.get("connections") or []:
        spec = CABLES.get(conn.get("type"))
        if not spec:
            continue
        a, b = spec["a"], spec["b"]
        c_from = catalog.get(conn.get("from"))
        c_to = catalog.get(conn.get("to"))
        if not c_from or not c_to:
            continue
        from_ports = component_ports(c_from)
        to_ports = component_ports(c_to)
        # Determine which end attaches where. Prefer exact a->from / b->to, else b->from / a->to.
        if from_ports.get(a, 0) > 0 and to_ports.get(b, 0) > 0:
            p_from, p_to = a, b
        elif from_ports.get(b, 0) > 0 and to_ports.get(a, 0) > 0:
            p_from, p_to = b, a
        else:
            # Still count against best-effort port to keep capacity conservative.
            p_from, p_to = a, b
        used[(c_from["id"], p_from)] = used.get((c_from["id"], p_from), 0) + 1
        used[(c_to["id"], p_to)] = used.get((c_to["id"], p_to), 0) + 1
    return used


def connections_of_type(state: dict, cable_type: str) -> list[dict]:
    return [c for c in (state.get("connections") or []) if c.get("type") == cable_type]


def has_connection_between(state: dict, cable_type: str, comp_a: str, comp_b: str) -> bool:
    for c in connections_of_type(state, cable_type):
        if {c.get("from"), c.get("to")} == {comp_a, comp_b}:
            return True
    return False


def ram_summary(state: dict, catalog: dict[str, dict]) -> dict:
    kits = installed_of(state, catalog, "ram")
    total_capacity = 0
    total_modules = 0
    generations: set[str] = set()
    speeds: list[int] = []
    for comp, _ in kits:
        s = comp.get("specs") or {}
        total_capacity += int(s.get("capacity_gb", 0))
        total_modules += int(s.get("modules", 1))
        if s.get("generation"):
            generations.add(s["generation"])
        if s.get("speed_mts"):
            speeds.append(int(s["speed_mts"]))
    return {
        "kits": [c for c, _ in kits],
        "kit_count": len(kits),
        "total_capacity_gb": total_capacity,
        "total_modules": total_modules,
        "generations": sorted(generations),
        "speed_mts": min(speeds) if speeds else None,
    }


def storage_summary(state: dict, catalog: dict[str, dict]) -> list[dict]:
    out = []
    for comp, info in installed_of(state, catalog, "storage"):
        s = comp.get("specs") or {}
        out.append({
            "component": comp,
            "slot": info.get("slot"),
            "interface": s.get("interface"),
            "capacity_gb": s.get("capacity_gb"),
            "form_factor": s.get("form_factor"),
            "bootable": bool(s.get("bootable")),
        })
    return out
