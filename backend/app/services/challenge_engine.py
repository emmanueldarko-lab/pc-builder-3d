"""Challenge evaluation."""
from __future__ import annotations

from .cable_engine import required_cables
from .compatibility_engine import check_compatibility
from .power_engine import calculate_power
from .state import installed_of, single_installed


def evaluate_challenge(challenge: dict, state: dict, catalog: dict[str, dict], post: dict, compat: dict, elapsed_seconds: int) -> dict:
    cond = challenge.get("conditions") or {}
    checks: list[dict] = []

    def check(label: str, passed: bool, detail: str) -> None:
        checks.append({"label": label, "passed": bool(passed), "detail": detail})

    required_cats = cond.get("required_categories") or []
    if required_cats:
        missing = [c for c in required_cats if not installed_of(state, catalog, c)]
        check("Required component categories installed", not missing,
              "All required categories present." if not missing else f"Missing: {', '.join(missing)}")

    if cond.get("require_gpu"):
        gpu = single_installed(state, catalog, "gpu")
        check("Dedicated graphics card installed", gpu is not None, gpu["name"] if gpu else "No graphics card installed.")

    max_compat_errors = cond.get("max_compatibility_errors")
    if max_compat_errors is not None:
        errors = [r for r in compat["results"] if r["status"] == "INCOMPATIBLE"]
        check("No compatibility errors", len(errors) <= int(max_compat_errors),
              "No incompatible components." if not errors else f"{len(errors)} incompatibility issue(s): {errors[0]['title']}")
    max_warnings = cond.get("max_compatibility_warnings")
    if max_warnings is not None:
        warnings = [r for r in compat["results"] if r["status"] == "WARNING"]
        check("No compatibility warnings", len(warnings) <= int(max_warnings),
              "No warnings." if not warnings else f"{len(warnings)} warning(s): {warnings[0]['title']}")

    if cond.get("require_cables"):
        reqs = {r["cable_type"]: r for r in required_cables(state, catalog)}
        conn_types = {c.get("type") for c in state.get("connections") or []}
        missing = [t for t in cond["require_cables"] if t not in conn_types]
        check("Required cables connected", not missing, "All required cables connected." if not missing else f"Missing cables: {', '.join(missing)}")

    if cond.get("require_post"):
        passed = post["result"] in ("SUCCESS", "SUCCESS_WITH_WARNINGS")
        check("POST completed", passed, post["summary"])
    if cond.get("require_boot"):
        passed = post["boot"]["status"] == "BOOTED"
        check("Operating system boot", passed, post["boot"]["message"])

    time_limit = challenge.get("time_limit_seconds")
    if time_limit:
        check("Within time limit", elapsed_seconds <= int(time_limit),
              f"Elapsed {elapsed_seconds}s of {time_limit}s allowed.")

    passed = all(c["passed"] for c in checks)
    if passed:
        penalty = int((state.get("stats") or {}).get("mistakes", 0)) * 3 + int((state.get("stats") or {}).get("connectionErrors", 0)) * 3
        score = max(40, 100 - penalty)
    else:
        score = max(0, 60 - 10 * sum(1 for c in checks if not c["passed"]))
    return {"passed": passed, "score": score, "checks": checks}
