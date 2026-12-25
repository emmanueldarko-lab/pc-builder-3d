"""Cable connection validation and cable requirement analysis."""
from __future__ import annotations

from typing import Any

from .catalog import CABLES
from .state import (
    component_ports,
    connections_of_type,
    consumed_ports,
    has_connection_between,
    installed_items,
    single_installed,
)

DISPLAY_CABLES = {"hdmi", "displayport"}
PERIPHERAL_CABLES = {"usb", "audio_35mm", "ethernet"}


def required_cables(state: dict, catalog: dict[str, dict]) -> list[dict]:
    """Return every internal cable the installed hardware needs, with current status."""
    reqs: list[dict] = []
    mb = single_installed(state, catalog, "motherboard")
    psu = single_installed(state, catalog, "psu")
    gpu = single_installed(state, catalog, "gpu")
    cooler = single_installed(state, catalog, "cooler")
    case = single_installed(state, catalog, "case")

    def add(cable_type: str, from_id: str | None, to_id: str | None, label: str | None = None, required: bool = True, purpose: str = "") -> None:
        if not from_id or not to_id:
            return
        connected = has_connection_between(state, cable_type, from_id, to_id)
        spec = CABLES[cable_type]
        reqs.append({
            "cable_type": cable_type,
            "label": label or spec["label"],
            "from": from_id,
            "to": to_id,
            "required": required,
            "purpose": purpose or spec["description"],
            "connected": connected,
        })

    if mb and psu:
        add("atx24", psu["id"], mb["id"], purpose="Main motherboard power")
        add("eps8", psu["id"], mb["id"], purpose="CPU power (8-pin EPS)")
    if mb and cooler:
        if (cooler.get("specs") or {}).get("has_pump"):
            add("pump", cooler["id"], mb["id"], label="AIO pump connector", purpose="Powers the liquid cooler pump")
        else:
            add("cpu_fan", cooler["id"], mb["id"], purpose="Runs the CPU cooler fan")
    if mb and case:
        add("fp_power", case["id"], mb["id"], purpose="Connects the case power button")
        add("fp_reset", case["id"], mb["id"], required=False, purpose="Connects the reset button")
        add("fp_power_led", case["id"], mb["id"], required=False, purpose="Powers the power LED")
        add("fp_hdd_led", case["id"], mb["id"], required=False, purpose="Powers the drive activity LED")
        add("front_usb", case["id"], mb["id"], required=False, purpose="Enables front USB ports")
        add("front_audio", case["id"], mb["id"], required=False, purpose="Enables front audio jacks")
    if mb and psu and gpu:
        gpu_specs = gpu.get("specs") or {}
        psu_conns = (psu.get("specs") or {}).get("connectors") or {}
        pcie_conns = connections_of_type(state, "pcie8")
        conn_12v = connections_of_type(state, "12v2x6")
        for idx, conn in enumerate(gpu_specs.get("power_connectors") or []):
            low = str(conn).lower()
            if "12v" in low:
                connected = len([c for c in conn_12v if {c["from"], c["to"]} == {psu["id"], gpu["id"]}]) > idx
                reqs.append({
                    "cable_type": "12v2x6", "label": f"12V-2x6 GPU power #{idx + 1}", "from": psu["id"], "to": gpu["id"],
                    "required": True, "purpose": "High-current GPU power", "connected": connected,
                    "possible": int(psu_conns.get("12v2x6", 0)) > idx,
                })
            else:
                connected = len([c for c in pcie_conns if {c["from"], c["to"]} == {psu["id"], gpu["id"]}]) > idx
                reqs.append({
                    "cable_type": "pcie8", "label": f"PCIe 8-pin GPU power #{idx + 1}", "from": psu["id"], "to": gpu["id"],
                    "required": True, "purpose": "GPU auxiliary power", "connected": connected,
                    "possible": int(psu_conns.get("pcie8", 0)) > idx,
                })
    if mb and psu:
        for comp, info in installed_items(state, catalog):
            if comp["category"] == "storage" and (comp.get("specs") or {}).get("interface") == "SATA":
                add("sata_data", comp["id"], mb["id"], label=f"SATA data cable - {comp['name']}", purpose="Carries data between drive and motherboard")
                add("sata_power", psu["id"], comp["id"], label=f"SATA power cable - {comp['name']}", purpose="Powers the SATA drive")
    if mb:
        for comp, _ in installed_items(state, catalog):
            if comp["category"] == "fan":
                add("case_fan", comp["id"], mb["id"], label=f"Case fan cable - {comp['name']}", required=False, purpose="Powers and controls the case fan")
    return reqs


def validate_connection(
    state: dict,
    catalog: dict[str, dict],
    cable_type: str,
    from_id: str | None,
    to_id: str | None,
    from_port: str | None = None,
    to_port: str | None = None,
) -> dict:
    """Validate a proposed cable connection. Returns {ok, code, message}."""
    spec = CABLES.get(cable_type)
    if not spec:
        return {"ok": False, "code": "UNKNOWN_CABLE", "message": f"Unknown cable type '{cable_type}'."}
    comp_a = catalog.get(from_id or "")
    comp_b = catalog.get(to_id or "")
    if not comp_a or not comp_b:
        return {"ok": False, "code": "COMPONENT_NOT_FOUND", "message": "Both ends of a cable must be installed components."}
    installed = state.get("installed") or {}
    if comp_a["id"] not in installed or comp_b["id"] not in installed:
        return {"ok": False, "code": "COMPONENT_NOT_INSTALLED", "message": "Cables can only be connected to installed components."}
    if comp_a["id"] == comp_b["id"]:
        return {"ok": False, "code": "SELF_CONNECTION", "message": "A cable cannot connect a component to itself."}

    ports_a = component_ports(comp_a)
    ports_b = component_ports(comp_b)
    end_a, end_b = spec["a"], spec["b"]

    # The two ends must match the two port types, in either orientation.
    if ports_a.get(end_a, 0) > 0 and ports_b.get(end_b, 0) > 0:
        port_on_a, port_on_b = end_a, end_b
    elif ports_a.get(end_b, 0) > 0 and ports_b.get(end_a, 0) > 0:
        port_on_a, port_on_b = end_b, end_a
    else:
        return {
            "ok": False,
            "code": "INCOMPATIBLE_CONNECTOR",
            "message": (
                f"A {spec['label']} cable cannot connect {comp_a['name']} to {comp_b['name']}: "
                f"the connector types do not match the available ports."
            ),
        }

    # Optional explicit port names from the UI must agree with the cable type.
    if from_port and from_port != port_on_a:
        return {"ok": False, "code": "WRONG_PORT", "message": f"The selected source port is not a {spec['label']} port."}
    if to_port and to_port != port_on_b:
        return {"ok": False, "code": "WRONG_PORT", "message": f"The selected destination port is not a {spec['label']} port."}

    # Special rules.
    if cable_type == "pcie8" and comp_a["category"] == "psu" or cable_type == "pcie8" and comp_b["category"] == "psu":
        pass
    if cable_type == "12v2x6":
        if "12v2x6" not in ports_a or "12v2x6" not in ports_b:
            return {"ok": False, "code": "CONNECTOR_UNSUPPORTED",
                    "message": "12V-2x6 requires a PSU and graphics card that both provide a 12V-2x6 connector."}
    if cable_type in DISPLAY_CABLES:
        out_comp = comp_b if comp_b["category"] in {"gpu", "motherboard"} else comp_a
        mon_comp = comp_a if out_comp is comp_b else comp_b
        if out_comp["category"] == "motherboard":
            cpu = single_installed(state, catalog, "cpu")
            igpu = bool(((cpu or {}).get("specs") or {}).get("integrated_graphics"))
            if not igpu:
                return {"ok": False, "code": "OUTPUT_INACTIVE",
                        "message": "The motherboard video output is inactive because the installed CPU has no integrated graphics. Connect the monitor to the graphics card instead."}
        if mon_comp["category"] != "monitor":
            return {"ok": False, "code": "INVALID_DISPLAY_TARGET", "message": "A display cable must connect a monitor to a graphics output."}
    if cable_type == "usb":
        cats = {comp_a["category"], comp_b["category"]}
        if "motherboard" not in cats:
            return {"ok": False, "code": "INVALID_USB_TARGET", "message": "USB peripherals connect to a USB port on the motherboard."}
        other = comp_a if comp_b["category"] == "motherboard" else comp_b
        if other["category"] not in {"keyboard", "mouse", "usb_storage"}:
            return {"ok": False, "code": "INVALID_USB_DEVICE", "message": f"{other['name']} is not a USB peripheral."}
    if cable_type == "audio_35mm":
        if comp_a["category"] != "motherboard" and comp_b["category"] != "motherboard":
            return {"ok": False, "code": "INVALID_AUDIO_TARGET", "message": "Audio devices connect to the motherboard audio output."}
        other = comp_a if comp_b["category"] == "motherboard" else comp_b
        if other["category"] != "speaker":
            return {"ok": False, "code": "INVALID_AUDIO_DEVICE", "message": f"{other['name']} is not an audio device."}
    if cable_type == "ethernet":
        cats = {comp_a["category"], comp_b["category"]}
        if "motherboard" not in cats or "network" not in cats:
            return {"ok": False, "code": "INVALID_ETHERNET_TARGET", "message": "Ethernet connects a network device to the motherboard RJ-45 port."}

    # Duplicate connection.
    if has_connection_between(state, cable_type, comp_a["id"], comp_b["id"]):
        # Multiple PCIe power cables between the same PSU and GPU are allowed if the GPU needs several.
        gpu = comp_a if comp_a["category"] == "gpu" else comp_b if comp_b["category"] == "gpu" else None
        if cable_type in {"pcie8", "12v2x6"} and gpu is not None:
            needed = sum(1 for c in ((gpu.get("specs") or {}).get("power_connectors") or [])
                         if (cable_type == "pcie8" and "8-pin" in str(c).lower()) or (cable_type == "12v2x6" and "12v" in str(c).lower()))
            existing = len([c for c in connections_of_type(state, cable_type) if {c["from"], c["to"]} == {comp_a["id"], comp_b["id"]}])
            if existing >= needed:
                return {"ok": False, "code": "DUPLICATE_CONNECTION",
                        "message": f"All {needed} required {spec['label']} connection(s) for {gpu['name']} are already made."}
        else:
            return {"ok": False, "code": "DUPLICATE_CONNECTION", "message": f"'{spec['label']}' is already connected between these components."}

    # Port capacity check.
    used = consumed_ports(state, catalog)
    if used.get((comp_a["id"], port_on_a), 0) >= ports_a.get(port_on_a, 0):
        return {"ok": False, "code": "NO_FREE_PORT", "message": f"{comp_a['name']} has no free {port_on_a} port left."}
    if used.get((comp_b["id"], port_on_b), 0) >= ports_b.get(port_on_b, 0):
        return {"ok": False, "code": "NO_FREE_PORT", "message": f"{comp_b['name']} has no free {port_on_b} port left."}

    return {"ok": True, "code": "OK", "message": f"Connected: {spec['label']}.", "port_on_from": port_on_a, "port_on_to": port_on_b}


def cable_status(state: dict, catalog: dict[str, dict]) -> dict:
    reqs = required_cables(state, catalog)
    required = [r for r in reqs if r["required"]]
    missing_required = [r for r in required if not r["connected"]]
    missing_optional = [r for r in reqs if not r["required"] and not r["connected"]]
    return {
        "requirements": reqs,
        "required_total": len(required),
        "required_connected": len(required) - len(missing_required),
        "missing_required": missing_required,
        "missing_optional": missing_optional,
        "connections": list(state.get("connections") or []),
    }
