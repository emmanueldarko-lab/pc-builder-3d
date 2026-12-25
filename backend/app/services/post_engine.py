"""Power-on and POST simulation built on the diagnostic engine."""
from __future__ import annotations

from datetime import datetime, timezone

from .cable_engine import required_cables
from .diagnostic_engine import STAGES, diagnose
from .state import single_installed, storage_summary, ram_summary

STAGE_DESCRIPTIONS = {
    "POWER_INIT": "PSU presence, switch state, 24-pin ATX, EPS CPU power and front panel power switch.",
    "MOTHERBOARD_INIT": "Motherboard mounting, form factor and basic power delivery.",
    "CPU_INIT": "Processor detection, socket compatibility and cooling readiness.",
    "MEMORY_INIT": "Memory training, generation, capacity and channel configuration.",
    "GPU_INIT": "Graphics device detection, PCIe seating and auxiliary power.",
    "STORAGE_DETECT": "M.2 and SATA device enumeration and cable checks.",
    "COOLING_CHECK": "CPU fan/pump connection, cooler capacity and case airflow.",
    "POST_RESULT": "Final power-on self-test result.",
}


def _boot_device(state: dict, catalog: dict[str, dict]) -> dict | None:
    mb = single_installed(state, catalog, "motherboard")
    connections = state.get("connections") or []
    candidates: list[dict] = []
    for st in storage_summary(state, catalog):
        comp = st["component"]
        interface = st["interface"]
        ok = False
        if interface == "M.2 NVMe":
            ok = bool(mb)
        elif interface == "M.2 SATA":
            keys = {x.get("key") for x in ((mb or {}).get("specs") or {}).get("m2_slots") or []}
            ok = "M.2 SATA" in keys
        elif interface == "SATA":
            has_data = any(c.get("type") == "sata_data" and comp["id"] in (c.get("from"), c.get("to")) for c in connections)
            has_power = any(c.get("type") == "sata_power" and comp["id"] in (c.get("from"), c.get("to")) for c in connections)
            ok = has_data and has_power
        if ok and st["bootable"]:
            candidates.append({"component_id": comp["id"], "name": comp["name"], "interface": interface,
                               "capacity_gb": st["capacity_gb"], "slot": st["slot"]})
    candidates.sort(key=lambda c: 0 if c["interface"] == "M.2 NVMe" else 1)
    return candidates[0] if candidates else None


def run_post(state: dict, catalog: dict[str, dict]) -> dict:
    diag = diagnose(state, catalog)
    diagnostics = diag["diagnostics"]
    power = diag["power"]
    thermal = diag["thermal"]

    stages: list[dict] = []
    any_fail = False
    any_warn = False
    for stage_id, label in STAGES:
        if stage_id == "POST_RESULT":
            continue
        stage_diags = [d for d in diagnostics if d["stage"] == stage_id]
        blockers = [d for d in stage_diags if d["blocks_post"]]
        non_blockers = [d for d in stage_diags if not d["blocks_post"]]
        if blockers:
            status = "FAIL"
            any_fail = True
        elif non_blockers:
            status = "WARN"
            any_warn = True
        else:
            status = "PASS"
        checks = [
            {"code": d["code"], "title": d["title"], "status": "FAIL" if d["blocks_post"] else "WARN",
             "severity": d["severity"], "message": d["cause"]}
            for d in stage_diags
        ]
        stages.append({
            "id": stage_id, "label": label, "description": STAGE_DESCRIPTIONS.get(stage_id, ""),
            "status": status, "checks": checks,
            "message": blockers[0]["cause"] if blockers else (non_blockers[0]["cause"] if non_blockers else f"{label} completed successfully."),
        })

    if any_fail:
        result = "FAILED"
        summary = "POST failed. Critical hardware problems prevented the system from starting."
    elif any_warn:
        result = "SUCCESS_WITH_WARNINGS"
        summary = "POST completed with warnings. The system can start, but some issues should be reviewed."
    else:
        result = "SUCCESS"
        summary = "POST completed successfully. All checked subsystems passed."

    stages.append({
        "id": "POST_RESULT", "label": "POST result", "description": STAGE_DESCRIPTIONS["POST_RESULT"],
        "status": "FAIL" if any_fail else ("WARN" if any_warn else "PASS"), "checks": [],
        "message": summary,
    })

    bios = None
    boot = {"status": "BLOCKED_BY_POST_FAILURE", "device": None, "message": "The system did not pass POST, so it cannot boot."}
    if result != "FAILED":
        cpu = single_installed(state, catalog, "cpu")
        gpu = single_installed(state, catalog, "gpu")
        mb = single_installed(state, catalog, "motherboard")
        ram = ram_summary(state, catalog)
        device = _boot_device(state, catalog)
        cs = (cpu.get("specs") or {}) if cpu else {}
        graphics = gpu["name"] if gpu else (cs.get("igpu_model") or "Integrated graphics") if cpu else "None"
        bios = {
            "firmware": f"{((mb or {}).get('specs') or {}).get('chipset', 'UEFI')} UEFI BIOS (simulated)",
            "cpu": {"model": cpu["name"] if cpu else None, "cores": cs.get("cores"), "threads": cs.get("threads"),
                    "socket": cs.get("socket"), "boost_ghz": cs.get("boost_clock_ghz")},
            "memory": {"total_gb": ram["total_capacity_gb"], "speed_mts": ram["speed_mts"], "modules": ram["total_modules"],
                       "type": ram["generations"][0] if ram["generations"] else None},
            "graphics": graphics,
            "storage": [{"name": s["component"]["name"], "interface": s["interface"], "capacity_gb": s["capacity_gb"]} for s in storage_summary(state, catalog)],
            "temperatures": {"cpu_c": thermal["cpu_temp_c"], "gpu_c": thermal["gpu_temp_c"]},
            "fans": {"case_fans_installed": thermal["case_fans_installed"], "case_fans_connected": thermal["case_fans_connected"],
                     "cooler_connected": thermal["cooler_connected"], "cooler_type": thermal["cooler_type"]},
            "boot_order": [d["name"] for d in ([device] if device else [])],
            "power_status": {"psu": power["psu_name"], "estimated_peak_watts": power["peak_watts"], "status": power["status"]},
            "warnings": [d["title"] for d in diagnostics if not d["blocks_post"]],
        }
        if device:
            boot = {"status": "BOOTED", "device": device, "message": f"Booted from {device['name']}."}
        else:
            boot = {"status": "NO_BOOTABLE_DEVICE", "device": None,
                    "message": "POST succeeded, but no bootable storage device was detected. Enter BIOS setup or install a bootable drive."}

    return {
        "result": result,
        "summary": summary,
        "stages": stages,
        "diagnostics": diagnostics,
        "bios": bios,
        "boot": boot,
        "power": power,
        "thermal": thermal,
        "cables": required_cables(state, catalog),
        "ran_at": datetime.now(timezone.utc).isoformat(),
    }
