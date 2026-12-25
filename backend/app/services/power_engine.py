"""Deterministic power requirement estimation."""
from __future__ import annotations

import math

from .state import installed_items, installed_of, single_installed

MB_ALLOWANCE_W = 40.0
RAM_PER_MODULE_W = 3.0
FAN_W = 2.5
USB_DEVICE_W = 2.5
AIO_PUMP_W = 15.0
AIR_COOLER_FAN_W = 5.0
SAFETY_FACTOR = 1.3


def _round_up(value: float, step: float = 50.0) -> float:
    return math.ceil(value / step) * step


def calculate_power(state: dict, catalog: dict[str, dict]) -> dict:
    breakdown: list[dict] = []
    normal = 0.0
    peak = 0.0

    mb = single_installed(state, catalog, "motherboard")
    if mb:
        breakdown.append({"component": mb["name"], "category": "motherboard", "normal_watts": MB_ALLOWANCE_W, "peak_watts": MB_ALLOWANCE_W})
        normal += MB_ALLOWANCE_W
        peak += MB_ALLOWANCE_W

    cpu = single_installed(state, catalog, "cpu")
    if cpu:
        s = cpu.get("specs") or {}
        tdp = float(s.get("tdp_watts") or 0)
        turbo = float(s.get("max_turbo_power_watts") or tdp * 1.25)
        breakdown.append({"component": cpu["name"], "category": "cpu", "normal_watts": tdp, "peak_watts": turbo})
        normal += tdp
        peak += turbo

    gpu = single_installed(state, catalog, "gpu")
    if gpu:
        s = gpu.get("specs") or {}
        tdp = float(s.get("tdp_watts") or 0)
        peak_gpu = tdp * 1.1
        breakdown.append({"component": gpu["name"], "category": "gpu", "normal_watts": tdp, "peak_watts": round(peak_gpu, 1)})
        normal += tdp
        peak += peak_gpu

    for comp, _ in installed_of(state, catalog, "ram"):
        s = comp.get("specs") or {}
        modules = int(s.get("modules", 1))
        watts = RAM_PER_MODULE_W * modules
        breakdown.append({"component": comp["name"], "category": "ram", "normal_watts": watts, "peak_watts": watts})
        normal += watts
        peak += watts

    for comp, _ in installed_of(state, catalog, "storage"):
        s = comp.get("specs") or {}
        watts = float(s.get("power_watts") or 5)
        breakdown.append({"component": comp["name"], "category": "storage", "normal_watts": watts, "peak_watts": watts})
        normal += watts
        peak += watts

    cooler = single_installed(state, catalog, "cooler")
    if cooler:
        s = cooler.get("specs") or {}
        watts = AIO_PUMP_W if s.get("has_pump") else AIR_COOLER_FAN_W
        breakdown.append({"component": cooler["name"], "category": "cooling", "normal_watts": watts, "peak_watts": watts})
        normal += watts
        peak += watts

    for comp, _ in installed_of(state, catalog, "fan"):
        breakdown.append({"component": comp["name"], "category": "case_fan", "normal_watts": FAN_W, "peak_watts": FAN_W})
        normal += FAN_W
        peak += FAN_W

    for cat in ("monitor", "keyboard", "mouse", "speaker", "usb_storage"):
        for comp, _ in installed_of(state, catalog, cat):
            s = comp.get("specs") or {}
            watts = float(s.get("power_watts") or USB_DEVICE_W)
            breakdown.append({"component": comp["name"], "category": cat, "normal_watts": watts, "peak_watts": watts})
            normal += watts
            peak += watts

    psu = single_installed(state, catalog, "psu")
    psu_wattage = int((psu.get("specs") or {}).get("wattage") or 0) if psu else 0
    recommended = _round_up(peak * SAFETY_FACTOR) if peak > 0 else 0

    if not psu:
        status = "NO_PSU"
    elif psu_wattage < peak:
        status = "CRITICAL"
    elif psu_wattage < recommended:
        status = "WARNING"
    else:
        status = "OK"

    warnings: list[str] = []
    if psu and status == "CRITICAL":
        warnings.append(
            f"The power supply is rated at {psu_wattage}W, but estimated peak system demand is {round(peak)}W. "
            f"Choose a unit of at least {int(recommended)}W."
        )
    if psu and status == "WARNING":
        warnings.append(
            f"The {psu_wattage}W power supply covers the estimated peak of {round(peak)}W but leaves little headroom. "
            f"A {int(recommended)}W unit is recommended for stable operation and future upgrades."
        )

    # GPU power connector requirements vs PSU connector budget.
    connector_check: dict = {"status": "OK", "issues": []}
    if gpu and psu:
        gpu_specs = gpu.get("specs") or {}
        psu_conns = (psu.get("specs") or {}).get("connectors") or {}
        need_pcie = sum(1 for c in (gpu_specs.get("power_connectors") or []) if "8-pin" in str(c).lower())
        need_12v = sum(1 for c in (gpu_specs.get("power_connectors") or []) if "12v" in str(c).lower())
        if need_12v > int(psu_conns.get("12v2x6", 0)):
            connector_check["status"] = "CRITICAL"
            connector_check["issues"].append(
                f"{gpu['name']} requires {need_12v} x 12V-2x6 connector(s), but {psu['name']} provides {int(psu_conns.get('12v2x6', 0))}."
            )
        if need_pcie > int(psu_conns.get("pcie8", 0)):
            connector_check["status"] = "CRITICAL"
            connector_check["issues"].append(
                f"{gpu['name']} requires {need_pcie} x PCIe 8-pin connector(s), but {psu['name']} provides {int(psu_conns.get('pcie8', 0))}."
            )
    elif gpu and not psu:
        connector_check["status"] = "UNKNOWN"
        connector_check["issues"].append("No power supply is installed, so GPU power connectors cannot be checked.")

    return {
        "normal_watts": round(normal, 1),
        "peak_watts": round(peak, 1),
        "recommended_psu_watts": int(recommended),
        "psu_wattage": psu_wattage,
        "psu_name": psu["name"] if psu else None,
        "psu_id": psu["id"] if psu else None,
        "headroom_watts": int(psu_wattage - peak) if psu else None,
        "status": status,
        "breakdown": breakdown,
        "warnings": warnings,
        "connector_check": connector_check,
        "note": "Estimated values from component TDP ratings and configurable allowances; not measured electrical readings.",
    }
