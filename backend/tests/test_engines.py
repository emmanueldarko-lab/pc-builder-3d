"""Engine-level tests covering the mandatory simulation rules (tests 1-13)."""
from __future__ import annotations

import copy
import uuid

import pytest

from app.services.assembly_engine import validate_install, validate_removal
from app.services.cable_engine import validate_connection
from app.services.catalog import HARDWARE
from app.services.compatibility_engine import check_compatibility
from app.services.diagnostic_engine import diagnose
from app.services.post_engine import run_post
from app.services.power_engine import calculate_power
from app.services.report_engine import build_report
from app.services.state import empty_state, normalize_state

CATALOG = {h["id"]: h for h in HARDWARE}


def new_state(mode: str = "practice") -> dict:
    s = normalize_state(empty_state())
    if mode == "advanced":
        s["advanced"] = {k: True for k in s["advanced"]}
    return s


def install(state: dict, cid: str, slot: str, rotation: int = 0) -> dict:
    res = validate_install(state, CATALOG, cid, slot, rotation)
    if res["ok"]:
        state["installed"][cid] = {"slot": slot, "rotation": 0, "installedAt": "test"}
    return res


def connect(state: dict, ctype: str, a: str, b: str) -> dict:
    res = validate_connection(state, CATALOG, ctype, a, b)
    if res["ok"]:
        state["connections"].append({"id": uuid.uuid4().hex[:8], "type": ctype, "from": a, "to": b})
    return res


def base_build(state: dict | None = None) -> dict:
    s = state or new_state()
    assert install(s, "case-nzxt-h5-flow", "case")["ok"]
    assert install(s, "mb-asus-prime-z790-p", "motherboard")["ok"]
    assert install(s, "cpu-intel-i5-13600k", "cpu_socket")["ok"]
    assert install(s, "cooler-deepcool-ak400", "cpu_cooler")["ok"]
    assert install(s, "ram-corsair-ddr5-32", "dimm_2")["ok"]
    assert install(s, "gpu-asus-rtx4060-dual", "pcie_x16")["ok"]
    assert install(s, "storage-samsung-990-1tb", "m2_1")["ok"]
    assert install(s, "psu-corsair-rm750e", "psu_bay")["ok"]
    assert install(s, "paste-arctic-mx6", "cpu_thermal")["ok"]
    assert install(s, "fan-arctic-p12", "fan_mount_1")["ok"]
    assert connect(s, "atx24", "psu-corsair-rm750e", "mb-asus-prime-z790-p")["ok"]
    assert connect(s, "eps8", "psu-corsair-rm750e", "mb-asus-prime-z790-p")["ok"]
    assert connect(s, "cpu_fan", "cooler-deepcool-ak400", "mb-asus-prime-z790-p")["ok"]
    assert connect(s, "fp_power", "case-nzxt-h5-flow", "mb-asus-prime-z790-p")["ok"]
    assert connect(s, "pcie8", "psu-corsair-rm750e", "gpu-asus-rtx4060-dual")["ok"]
    assert connect(s, "case_fan", "fan-arctic-p12", "mb-asus-prime-z790-p")["ok"]
    return s


# Test 1: CPU compatibility
def test_cpu_compatible_installs_and_incompatible_is_rejected():
    s = new_state()
    install(s, "case-nzxt-h5-flow", "case")
    install(s, "mb-asus-prime-z790-p", "motherboard")  # LGA1700
    ok = install(s, "cpu-intel-i5-13600k", "cpu_socket")
    assert ok["ok"] is True
    assert "cpu-intel-i5-13600k" in s["installed"]

    s2 = new_state()
    install(s2, "case-nzxt-h5-flow", "case")
    install(s2, "mb-asus-prime-z790-p", "motherboard")
    bad = install(s2, "cpu-amd-r5-7600x", "cpu_socket")
    assert bad["ok"] is False
    assert bad["code"] == "INCOMPATIBLE_SOCKET"
    assert "cpu-amd-r5-7600x" not in s2["installed"]


# Test 2: RAM installation
def test_ram_compatible_detected_and_incompatible_rejected():
    s = base_build()
    ram = [h for h in HARDWARE if h["category"] == "ram" and h["id"] in s["installed"]]
    assert ram and ram[0]["specs"]["generation"] == "DDR5"

    s2 = new_state()
    install(s2, "case-nzxt-h5-flow", "case")
    install(s2, "mb-asus-prime-z790-p", "motherboard")  # DDR5 board
    bad = install(s2, "ram-kingston-ddr4-16", "dimm_2")
    assert bad["ok"] is False
    assert bad["code"] == "INCOMPATIBLE_RAM"
    # Compatibility engine also reports an incompatible module if one is present in a loaded build.
    s2["installed"]["ram-kingston-ddr4-16"] = {"slot": "dimm_2", "rotation": 0}
    assert any(r["rule"] == "ram-generation" and r["status"] == "INCOMPATIBLE" for r in check_compatibility(s2, CATALOG)["results"])


# Test 3: GPU installation and clearance
def test_gpu_fits_or_is_rejected_by_case_clearance():
    s = new_state()
    install(s, "case-cm-nr200", "case")
    install(s, "mb-asus-tuf-b650-plus", "motherboard")  # AM5 ATX does not fit NR200 either
    s = new_state()
    install(s, "case-cm-nr200", "case")  # Mini-ITX, max GPU 330mm, 3 slots
    install(s, "mb-gigabyte-b650m-ds3h", "motherboard")  # Micro-ATX does not fit NR200; test GPU with a valid ITX-compatible board is covered via compatibility only
    # Use a case that accepts Micro-ATX for a clean GPU check
    s = new_state()
    install(s, "case-cm-q300l", "case")
    install(s, "mb-gigabyte-b650m-ds3h", "motherboard")
    assert install(s, "gpu-sapphire-rx7600", "pcie_x16")["ok"] is True

    s2 = new_state()
    install(s2, "case-cm-q300l", "case")  # max GPU 360mm
    install(s2, "mb-gigabyte-b650m-ds3h", "motherboard")
    bad = install(s2, "gpu-asus-rtx4090-strix", "pcie_x16")  # 358mm fits Q300L; force a tighter case instead
    assert bad["ok"] is True  # 358 <= 360

    s3 = new_state()
    assert install(s3, "case-cm-nr200", "case")["ok"] is True  # max GPU 330mm
    bad3 = install(s3, "gpu-asus-rtx4090-strix", "pcie_x16")  # blocked by missing motherboard dependency first
    assert bad3["ok"] is False


def test_gpu_too_long_for_case_is_rejected():
    # Install GPU in a Mini-ITX case with a valid ITX motherboard from the library is unavailable,
    # so test clearance directly via the compatibility/validation engine on a synthetic valid board.
    catalog = dict(CATALOG)
    catalog["mb-test-itx"] = {
        "id": "mb-test-itx", "category": "motherboard", "name": "Test ITX AM5 Board", "manufacturer": "Test", "model": "ITX",
        "specs": {"socket": "AM5", "chipset": "B650", "form_factor": "Mini-ITX", "ram_type": "DDR5", "max_ram_capacity_gb": 96,
                  "dimm_slots": 2, "m2_slots": [{"key": "M.2 NVMe", "count": 1}], "sata_ports": 2, "fan_headers": 2},
        "status": "active",
    }
    s = new_state()
    assert validate_install(s, catalog, "case-cm-nr200", "case")["ok"]
    s["installed"]["case-cm-nr200"] = {"slot": "case", "rotation": 0}
    assert validate_install(s, catalog, "mb-test-itx", "motherboard")["ok"]
    s["installed"]["mb-test-itx"] = {"slot": "motherboard", "rotation": 0}
    bad = validate_install(s, catalog, "gpu-asus-rtx4090-strix", "pcie_x16")
    assert bad["ok"] is False and bad["code"] == "GPU_TOO_LONG"
    ok = validate_install(s, catalog, "gpu-sapphire-rx7600", "pcie_x16")
    assert ok["ok"] is True


# Test 4: Cable connection
def test_valid_cable_connects_and_incompatible_cable_rejected():
    s = new_state()
    install(s, "case-nzxt-h5-flow", "case")
    install(s, "mb-asus-prime-z790-p", "motherboard")
    install(s, "psu-corsair-rm750e", "psu_bay")
    ok = connect(s, "atx24", "psu-corsair-rm750e", "mb-asus-prime-z790-p")
    assert ok["ok"] is True and len(s["connections"]) == 1

    bad = connect(s, "atx24", "psu-corsair-rm750e", "case-nzxt-h5-flow")
    assert bad["ok"] is False and bad["code"] == "INCOMPATIBLE_CONNECTOR"

    bad2 = connect(s, "hdmi", "psu-corsair-rm750e", "mb-asus-prime-z790-p")
    assert bad2["ok"] is False

    dup = connect(s, "atx24", "psu-corsair-rm750e", "mb-asus-prime-z790-p")
    assert dup["ok"] is False and dup["code"] == "DUPLICATE_CONNECTION"


# Test 5: Power calculation
def test_power_exceeding_psu_capacity_reports_critical():
    s = new_state()
    install(s, "case-lianli-o11-evo", "case")
    install(s, "mb-asus-prime-z790-p", "motherboard")
    install(s, "cpu-intel-i7-14700k", "cpu_socket")
    install(s, "cooler-nzxt-kraken-240", "cpu_cooler")
    install(s, "ram-corsair-ddr5-32", "dimm_2")
    install(s, "gpu-asus-rtx4090-strix", "pcie_x16")
    install(s, "storage-samsung-990-1tb", "m2_1")
    install(s, "psu-tt-smart-400", "psu_bay")
    power = calculate_power(s, CATALOG)
    assert power["peak_watts"] > 400
    assert power["status"] == "CRITICAL"
    compat = check_compatibility(s, CATALOG)
    assert any(r["rule"] == "psu-wattage" and r["status"] == "INCOMPATIBLE" for r in compat["results"])
    assert any(r["rule"] == "psu-gpu-connectors" and r["status"] == "INCOMPATIBLE" for r in compat["results"])


# Test 6: POST
def test_valid_build_passes_post_and_missing_cpu_power_fails():
    s = base_build()
    post = run_post(s, CATALOG)
    assert post["result"] == "SUCCESS", post["summary"]
    assert post["boot"]["status"] == "BOOTED"

    s2 = copy.deepcopy(s)
    s2["connections"] = [c for c in s2["connections"] if c["type"] != "eps8"]
    post2 = run_post(s2, CATALOG)
    assert post2["result"] == "FAILED"
    codes = [d["code"] for d in post2["diagnostics"] if d["blocks_post"]]
    assert "PWR-004" in codes
    assert post2["boot"]["status"] == "BLOCKED_BY_POST_FAILURE"


# Test 7: Storage
def test_sata_storage_without_cables_not_detected_and_boot_fails():
    s = base_build()
    assert install(s, "storage-crucial-bx500-1tb", "drive_bay_2_5")["ok"]
    post = run_post(s, CATALOG)
    codes = {d["code"] for d in post["diagnostics"]}
    assert "STOR-003" in codes and "STOR-004" in codes
    # Boot device is the M.2 drive, so connect cables to the SATA drive and ensure detection
    assert connect(s, "sata_data", "storage-crucial-bx500-1tb", "mb-asus-prime-z790-p")["ok"]
    assert connect(s, "sata_power", "psu-corsair-rm750e", "storage-crucial-bx500-1tb")["ok"]
    post2 = run_post(s, CATALOG)
    codes2 = {d["code"] for d in post2["diagnostics"]}
    assert "STOR-003" not in codes2 and "STOR-004" not in codes2
    assert any(st["interface"] == "SATA" for st in post2["bios"]["storage"])


def test_m2_sata_drive_rejected_on_nvme_only_board():
    s = new_state()
    install(s, "case-nzxt-h5-flow", "case")
    install(s, "mb-asus-prime-z790-p", "motherboard")
    bad = install(s, "storage-wd-blue-sa510-m2", "m2_1")
    assert bad["ok"] is False and bad["code"] == "INCOMPATIBLE_STORAGE"


def test_no_storage_passes_post_with_warning_and_no_boot():
    s = base_build()
    del s["installed"]["storage-samsung-990-1tb"]
    post = run_post(s, CATALOG)
    assert post["result"] == "SUCCESS_WITH_WARNINGS"
    assert post["boot"]["status"] == "NO_BOOTABLE_DEVICE"


# Test 8: Troubleshooting
def test_diagnostic_engine_identifies_fault_and_resolution_after_repair():
    s = base_build()
    s["connections"] = [c for c in s["connections"] if c["type"] != "cpu_fan"]
    before = diagnose(s, CATALOG)
    codes = {d["code"] for d in before["diagnostics"]}
    assert "CPU-006" in codes
    fan_diag = next(d for d in before["diagnostics"] if d["code"] == "CPU-006")
    assert fan_diag["blocks_post"] is True
    assert fan_diag["solution"] and fan_diag["location"] == "cpu_cooler"
    # Repair
    assert connect(s, "cpu_fan", "cooler-deepcool-ak400", "mb-asus-prime-z790-p")["ok"]
    after = diagnose(s, CATALOG)
    assert "CPU-006" not in {d["code"] for d in after["diagnostics"]}
    assert run_post(s, CATALOG)["result"] == "SUCCESS"


# Test 9: Practice mode manual installation (no auto-correction)
def test_practice_mode_rejects_wrong_orientation_without_auto_correction():
    s = new_state("practice")
    install(s, "case-nzxt-h5-flow", "case")
    install(s, "mb-asus-prime-z790-p", "motherboard")
    bad = install(s, "cpu-intel-i5-13600k", "cpu_socket", rotation=90)
    assert bad["ok"] is False
    assert bad["code"] == "INVALID_ORIENTATION"
    assert "cpu-intel-i5-13600k" not in s["installed"]


# Test 10: Advanced mode assistance
def test_advanced_mode_assistance_settings_do_not_bypass_validation():
    s = new_state("advanced")
    install(s, "case-nzxt-h5-flow", "case")
    install(s, "mb-asus-prime-z790-p", "motherboard")
    # Even with snapping enabled, the server does not silently fix an incorrect orientation.
    bad = install(s, "cpu-intel-i5-13600k", "cpu_socket", rotation=270)
    assert bad["ok"] is False and bad["code"] == "INVALID_ORIENTATION"
    # With correct orientation (as produced by advanced-mode auto alignment) the install succeeds.
    ok = install(s, "cpu-intel-i5-13600k", "cpu_socket", rotation=0)
    assert ok["ok"] is True


# Test 11: Save and restore (state round-trip)
def test_state_roundtrip_preserves_hardware_and_connections():
    s = base_build()
    s["positions"] = {"cpu-intel-i5-13600k": [0.1, 0.2, 0.3]}
    restored = normalize_state(copy.deepcopy(s))
    assert set(restored["installed"].keys()) == set(s["installed"].keys())
    assert [(c["type"], c["from"], c["to"]) for c in restored["connections"]] == [(c["type"], c["from"], c["to"]) for c in s["connections"]]
    assert restored["positions"]["cpu-intel-i5-13600k"] == [0.1, 0.2, 0.3]
    assert run_post(restored, CATALOG)["result"] == "SUCCESS"


# Test 12: Full build and report
def test_full_build_report_score_and_boot():
    s = base_build()
    install(s, "monitor-lg-27gp850", "external")
    connect(s, "hdmi", "gpu-asus-rtx4060-dual", "monitor-lg-27gp850")
    install(s, "keyboard-logitech-k120", "external")
    connect(s, "usb", "keyboard-logitech-k120", "mb-asus-prime-z790-p")
    install(s, "mouse-logitech-m90", "external")
    connect(s, "usb", "mouse-logitech-m90", "mb-asus-prime-z790-p")

    post = run_post(s, CATALOG)
    assert post["result"] == "SUCCESS"
    assert post["boot"]["status"] == "BOOTED"
    assert post["bios"]["cpu"]["model"] == "Intel Core i5-13600K"
    assert post["bios"]["memory"]["total_gb"] == 32

    report = build_report({"id": "b1", "name": "Test Build", "mode": "practice", "status": "completed"}, s, CATALOG, "Tester")
    assert report["score"] == 100
    assert report["boot"]["status"] == "BOOTED"
    assert report["hardware"]["cpu"][0]["id"] == "cpu-intel-i5-13600k"


# Test 13: Regression - Practice rules identical regardless of advanced flags
def test_regression_practice_rules_unaffected_by_advanced_mode():
    s_practice = new_state("practice")
    s_advanced = new_state("advanced")
    for s in (s_practice, s_advanced):
        install(s, "case-nzxt-h5-flow", "case")
        install(s, "mb-asus-prime-z790-p", "motherboard")
    r1 = validate_install(s_practice, CATALOG, "cpu-amd-r5-7600x", "cpu_socket", 0)
    r2 = validate_install(s_advanced, CATALOG, "cpu-amd-r5-7600x", "cpu_socket", 0)
    assert r1["ok"] is False and r2["ok"] is False and r1["code"] == r2["code"] == "INCOMPATIBLE_SOCKET"
    r3 = validate_install(s_practice, CATALOG, "cpu-intel-i5-13600k", "cpu_socket", 180)
    r4 = validate_install(s_advanced, CATALOG, "cpu-intel-i5-13600k", "cpu_socket", 180)
    assert r3["code"] == r4["code"] == "INVALID_ORIENTATION"


def test_removal_rules_protect_dependents():
    s = base_build()
    blocked = validate_removal(s, CATALOG, "cpu-intel-i5-13600k")
    assert blocked["ok"] is False and blocked["code"] == "DEPENDENTS_INSTALLED"
    assert validate_removal(s, CATALOG, "gpu-asus-rtx4060-dual")["ok"] is True
    assert validate_removal(s, CATALOG, "psu-corsair-rm750e")["ok"] is False  # cables attached


def test_external_peripherals_coexist_and_duplicates_are_rejected():
    s = base_build()
    assert install(s, "monitor-lg-27gp850", "external")["ok"]
    assert install(s, "keyboard-logitech-k120", "external")["ok"]
    assert install(s, "mouse-logitech-m90", "external")["ok"]
    assert install(s, "speaker-creative-pebble", "external")["ok"]
    dup_monitor = install(s, "monitor-samsung-s8-4k", "external")
    assert dup_monitor["ok"] is False and dup_monitor["code"] == "ALREADY_INSTALLED"
    dup_keyboard = install(s, "keyboard-logitech-mx-keys", "external")
    assert dup_keyboard["ok"] is False and dup_keyboard["code"] == "ALREADY_INSTALLED"


def test_mini_itx_board_builds_in_compact_case():
    s = new_state("advanced")
    assert install(s, "case-cm-nr200", "case")["ok"]
    assert install(s, "mb-asus-rog-strix-b760-i", "motherboard")["ok"]
    assert install(s, "cpu-intel-i5-13600k", "cpu_socket")["ok"]
    assert install(s, "paste-arctic-mx6", "cpu_thermal")["ok"]
    assert install(s, "cooler-noctua-nh-l9i", "cpu_cooler")["ok"]
    assert install(s, "ram-corsair-ddr5-32", "dimm_1")["ok"]
    assert install(s, "storage-samsung-990-1tb", "m2_1")["ok"]
    assert install(s, "psu-cm-v550-sfx", "psu_bay")["ok"]
    # A 2-module kit plus a single module exceeds the 2 DIMM slots of the Mini-ITX board.
    too_many = install(s, "ram-crucial-ddr5-16-single", "dimm_2")
    assert too_many["ok"] is False and too_many["code"] == "DIMM_SLOTS_FULL"
    assert connect(s, "atx24", "psu-cm-v550-sfx", "mb-asus-rog-strix-b760-i")["ok"]
    assert connect(s, "eps8", "psu-cm-v550-sfx", "mb-asus-rog-strix-b760-i")["ok"]
    assert connect(s, "cpu_fan", "cooler-noctua-nh-l9i", "mb-asus-rog-strix-b760-i")["ok"]
    assert connect(s, "fp_power", "case-cm-nr200", "mb-asus-rog-strix-b760-i")["ok"]
    post = run_post(s, CATALOG)
    assert post["result"] in ("SUCCESS", "SUCCESS_WITH_WARNINGS")
    assert post["boot"]["status"] == "BOOTED"
    assert not any(r["rule"] == "motherboard-case" and r["status"] == "INCOMPATIBLE" for r in check_compatibility(s, CATALOG)["results"])
