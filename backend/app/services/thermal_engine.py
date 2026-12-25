"""Estimated thermal model (simulation estimates, not real sensor readings)."""
from __future__ import annotations

from .state import connections_of_type, installed_of, single_installed


def estimate_thermal(state: dict, catalog: dict[str, dict]) -> dict:
    case = single_installed(state, catalog, "case")
    cpu = single_installed(state, catalog, "cpu")
    cooler = single_installed(state, catalog, "cooler")
    gpu = single_installed(state, catalog, "gpu")
    mb = single_installed(state, catalog, "motherboard")
    fans = installed_of(state, catalog, "fan")

    fan_conns = connections_of_type(state, "case_fan")
    connected_fans = 0
    for fan, _ in fans:
        if any({c["from"], c["to"]} == {fan["id"], mb["id"]} for c in fan_conns) if mb else False:
            connected_fans += 1

    airflow = min(1.0, connected_fans / 3.0)
    warnings: list[str] = []
    status = "OK"

    cooler_specs = (cooler.get("specs") or {}) if cooler else {}
    capacity = float(cooler_specs.get("tdp_capacity_watts") or 0)
    pump = bool(cooler_specs.get("has_pump"))
    cooler_cable = connections_of_type(state, "pump" if pump else "cpu_fan")
    cooler_fan_connected = bool(cooler and mb and any({c["from"], c["to"]} == {cooler["id"], mb["id"]} for c in cooler_cable))
    paste = bool(installed_of(state, catalog, "thermal_paste"))

    cpu_temp = None
    if cpu:
        cs = cpu.get("specs") or {}
        peak = float(cs.get("max_turbo_power_watts") or (float(cs.get("tdp_watts") or 0) * 1.25))
        if not cooler:
            cpu_temp = 96.0
            warnings.append("No CPU cooler is installed. The CPU would overheat almost immediately.")
            status = "CRITICAL"
        else:
            ratio = peak / capacity if capacity > 0 else 2.0
            cpu_temp = 36.0 + ratio * 36.0 + (1.0 - airflow) * 8.0
            if not cooler_fan_connected:
                cpu_temp += 22.0
                warnings.append("The CPU cooler is not connected to the motherboard. The fan or pump will not run.")
                status = "CRITICAL"
            if capacity and capacity < float(cs.get("tdp_watts") or 0):
                warnings.append("The CPU cooler is rated below the processor TDP; sustained loads will cause thermal throttling.")
                if status == "OK":
                    status = "WARNING"
            if not paste:
                cpu_temp += 6.0
                warnings.append("Thermal paste has not been applied; an air gap raises CPU temperature.")
            cpu_temp = round(min(cpu_temp, 105.0), 1)
            if cpu_temp >= 95 and status == "OK":
                status = "WARNING"
            if cpu_temp >= 100:
                status = "CRITICAL"
            if cpu_temp >= 90:
                warnings.append(f"Estimated CPU temperature under load is {cpu_temp} C - close to the thermal limit.")
    gpu_temp = None
    if gpu:
        gs = gpu.get("specs") or {}
        gpu_temp = round(min(45.0 + (float(gs.get("tdp_watts") or 0) / 450.0) * 30.0 + (1.0 - airflow) * 9.0, 100.0), 1)
        if gpu_temp >= 85 and status == "OK":
            status = "WARNING"
            warnings.append(f"Estimated GPU temperature under load is {gpu_temp} C due to limited case airflow.")
    if not fans:
        warnings.append("No case fans are installed. Hot air will recirculate inside the case.")
        if status == "OK":
            status = "WARNING"
    elif connected_fans < len(fans):
        warnings.append(f"{len(fans) - connected_fans} case fan(s) are installed but not connected to a fan header.")
        if status == "OK":
            status = "WARNING"

    return {
        "cpu_temp_c": cpu_temp,
        "gpu_temp_c": gpu_temp,
        "airflow_score": round(airflow, 2),
        "airflow_percent": int(round(airflow * 100)),
        "case_fans_installed": len(fans),
        "case_fans_connected": connected_fans,
        "cooler_type": cooler_specs.get("type") if cooler else None,
        "cooler_capacity_watts": capacity or None,
        "cooler_connected": cooler_fan_connected,
        "thermal_paste_applied": paste,
        "status": status if cpu else "UNKNOWN",
        "warnings": warnings,
        "note": "Simulated temperature estimates derived from component TDP and cooling configuration; not real sensor measurements.",
    }
