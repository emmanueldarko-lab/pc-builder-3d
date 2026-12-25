"""Scoring and build report generation."""
from __future__ import annotations

from datetime import datetime, timezone

from .cable_engine import cable_status
from .compatibility_engine import check_compatibility
from .diagnostic_engine import diagnose
from .power_engine import calculate_power
from .post_engine import run_post
from .state import installed_items, single_installed, storage_summary, ram_summary
from .thermal_engine import estimate_thermal

CATEGORY_ORDER = ["case", "motherboard", "cpu", "cooler", "ram", "gpu", "storage", "psu", "fan", "thermal_paste"]


def compute_score(stats: dict, compat: dict, post: dict | None, elapsed_seconds: int) -> dict:
    mistakes = int(stats.get("mistakes", 0))
    connection_errors = int(stats.get("connectionErrors", 0))
    compat_errors = int(stats.get("compatibilityErrors", 0))
    installs = int(stats.get("installs", 0))
    deductions: list[dict] = []
    score = 100.0
    if mistakes:
        d = min(30, mistakes * 4)
        score -= d
        deductions.append({"reason": f"{mistakes} incorrect installation attempt(s)", "points": d})
    if connection_errors:
        d = min(20, connection_errors * 5)
        score -= d
        deductions.append({"reason": f"{connection_errors} invalid cable connection attempt(s)", "points": d})
    if compat_errors:
        d = min(20, compat_errors * 8)
        score -= d
        deductions.append({"reason": f"{compat_errors} compatibility error(s) recorded", "points": d})
    minutes = elapsed_seconds / 60.0
    if minutes > 30:
        d = min(10, int((minutes - 30) / 5) + 1)
        score -= d
        deductions.append({"reason": f"Build time {int(minutes)} minutes (over 30 minute target)", "points": d})
    if post is not None:
        if post["result"] == "FAILED":
            score -= 15
            deductions.append({"reason": "POST failed", "points": 15})
        elif post["result"] == "SUCCESS_WITH_WARNINGS":
            score -= 3
            deductions.append({"reason": "POST completed with warnings", "points": 3})
    score = max(0, min(100, round(score)))
    return {
        "score": score,
        "max_score": 100,
        "deductions": deductions,
        "mistakes": mistakes,
        "successful_installs": installs,
        "connection_errors": connection_errors,
        "compatibility_errors": compat_errors,
        "elapsed_seconds": int(elapsed_seconds),
    }


def build_report(build: dict, state: dict, catalog: dict[str, dict], user_name: str | None = None) -> dict:
    compat = check_compatibility(state, catalog)
    power = calculate_power(state, catalog)
    thermal = estimate_thermal(state, catalog)
    cables = cable_status(state, catalog)
    diag = diagnose(state, catalog)
    post = run_post(state, catalog)
    stats = state.get("stats") or {}
    elapsed = int(stats.get("elapsedSeconds") or 0)
    if not elapsed and stats.get("startedAt"):
        try:
            started = datetime.fromisoformat(stats["startedAt"].replace("Z", "+00:00"))
            elapsed = int((datetime.now(timezone.utc) - started).total_seconds())
        except Exception:  # noqa: BLE001
            elapsed = 0
    score = compute_score(stats, compat, post, elapsed)

    hardware: dict[str, list[dict]] = {}
    for comp, info in installed_items(state, catalog):
        hardware.setdefault(comp["category"], []).append({
            "id": comp["id"], "name": comp["name"], "manufacturer": comp["manufacturer"], "model": comp["model"],
            "slot": info.get("slot"), "price": comp.get("price"), "specs": comp.get("specs"),
        })

    total_price = sum(float(c.get("price") or 0) for c, _ in installed_items(state, catalog))
    return {
        "build": {
            "id": build.get("id"), "name": build.get("name"), "mode": build.get("mode"), "status": build.get("status"),
            "user": user_name, "generated_at": datetime.now(timezone.utc).isoformat(),
            "elapsed_seconds": elapsed, "completion_status": "Completed" if post["result"] != "FAILED" else "Not completed - POST failed",
        },
        "hardware": hardware,
        "hardware_total_price": round(total_price, 2),
        "compatibility": {"overall": compat["overall"], "counts": compat.get("counts"), "results": compat["results"]},
        "power": power,
        "cooling": thermal,
        "cables": {"required_total": cables["required_total"], "required_connected": cables["required_connected"],
                   "missing_required": cables["missing_required"], "missing_optional": cables["missing_optional"],
                   "connections": cables["connections"]},
        "post": {"result": post["result"], "summary": post["summary"], "stages": post["stages"]},
        "boot": post["boot"],
        "diagnostics": [{"code": d["code"], "title": d["title"], "severity": d["severity"], "status": d["status"]} for d in diag["diagnostics"]],
        "performance": score,
        "score": score["score"],
    }
