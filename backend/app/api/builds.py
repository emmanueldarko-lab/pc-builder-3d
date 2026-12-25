"""Build, assembly, connection, simulation, diagnostics and report endpoints."""
from __future__ import annotations

import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import Response
from sqlalchemy.orm import Session

from ..core.security import get_current_user
from ..database.connection import get_db
from ..models import Build, Challenge, DiagnosticEvent, Report, User
from ..schemas import (
    BuildCreate, BuildUpdate, ConnectionCreate, InstallRequest, PositionRequest, PostRequest, RemoveRequest, RotateRequest,
)
from ..services.assembly_engine import validate_install, validate_removal
from ..services.cable_engine import cable_status, validate_connection
from ..services.challenge_engine import evaluate_challenge
from ..services.compatibility_engine import check_compatibility
from ..services.diagnostic_engine import diagnose
from ..services.pdf import build_text_pdf, report_lines
from ..services.post_engine import run_post
from ..services.power_engine import calculate_power
from ..services.report_engine import build_report
from ..services.state import empty_state, installed_of, normalize_state
from ..services.thermal_engine import estimate_thermal
from .deps import build_summary, get_owned_build, load_catalog

router = APIRouter(prefix="/api/builds", tags=["builds"])

CORE_CATEGORIES = ["case", "motherboard", "cpu", "cooler", "ram", "storage", "psu"]
COMPAT_ERROR_CODES = {
    "INCOMPATIBLE_FORM_FACTOR", "INCOMPATIBLE_SOCKET", "INCOMPATIBLE_RAM", "RAM_CAPACITY_EXCEEDED", "DIMM_SLOTS_FULL",
    "COOLER_TOO_TALL", "RADIATOR_NOT_SUPPORTED", "INCOMPATIBLE_COOLER_SOCKET", "GPU_TOO_LONG", "GPU_TOO_THICK",
    "INCOMPATIBLE_PSU_FORM_FACTOR", "INCOMPATIBLE_STORAGE", "NO_M2_SLOT", "NO_SATA_PORT", "NO_DRIVE_BAY", "NO_FAN_HEADER",
    "INCOMPATIBLE_DEVICE",
}


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


def _elapsed(state: dict) -> int:
    stats = state.get("stats") or {}
    started = stats.get("startedAt")
    if not started:
        return int(stats.get("elapsedSeconds") or 0)
    try:
        dt = datetime.fromisoformat(str(started).replace("Z", "+00:00"))
        return max(int(stats.get("elapsedSeconds") or 0), int((datetime.now(timezone.utc) - dt).total_seconds()))
    except Exception:  # noqa: BLE001
        return int(stats.get("elapsedSeconds") or 0)


def _history(state: dict, action: str, ok: bool, message: str, **extra) -> None:
    hist = list(state.get("history") or [])
    hist.append({"at": _now(), "action": action, "ok": ok, "message": message, **extra})
    state["history"] = hist[-150:]


def _progress(state: dict, catalog: dict[str, dict]) -> dict:
    installed_cats = [cat for cat in CORE_CATEGORIES if installed_of(state, catalog, cat)]
    missing = [cat for cat in CORE_CATEGORIES if cat not in installed_cats]
    return {"percent": int(round(len(installed_cats) / len(CORE_CATEGORIES) * 100)), "installed": installed_cats, "missing": missing}


def _enrich(build: Build, catalog: dict[str, dict]) -> dict:
    state = normalize_state(build.state)
    compat = check_compatibility(state, catalog)
    return {
        "build": build_summary(build),
        "state": state,
        "compatibility": compat,
        "power": compat.get("power") or calculate_power(state, catalog),
        "thermal": estimate_thermal(state, catalog),
        "cables": cable_status(state, catalog),
        "progress": _progress(state, catalog),
        "allowed_components": (build.state or {}).get("allowed_components"),
    }


def _save_state(db: Session, build: Build, state: dict) -> None:
    state["stats"]["elapsedSeconds"] = _elapsed(state)
    build.state = state
    build.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(build)


def _sync_diagnostics(db: Session, build: Build, current: list[dict]) -> list[DiagnosticEvent]:
    events = db.query(DiagnosticEvent).filter(DiagnosticEvent.build_id == build.id).all()
    by_code = {e.code: e for e in events if e.status == "OPEN"}
    current_codes = set()
    for d in current:
        current_codes.add(d["code"])
        ev = by_code.get(d["code"])
        if ev is None:
            ev = DiagnosticEvent(build_id=build.id, code=d["code"])
            db.add(ev)
        ev.title = d["title"]
        ev.severity = d["severity"]
        ev.component_id = d.get("component_id")
        ev.component_label = d.get("component_label")
        ev.cause = d["cause"]
        ev.evidence = d["evidence"]
        ev.solution = d["solution"]
        ev.location = {"anchor": d["location"], "stage": d["stage"], "category": d["category"], "blocks_post": d["blocks_post"]}
        ev.status = "OPEN"
        ev.resolved_at = None
    now = datetime.now(timezone.utc)
    for code, ev in by_code.items():
        if code not in current_codes:
            ev.status = "RESOLVED"
            ev.resolved_at = now
    db.commit()
    return db.query(DiagnosticEvent).filter(DiagnosticEvent.build_id == build.id).order_by(DiagnosticEvent.created_at.desc()).all()


def _serialize_event(e: DiagnosticEvent) -> dict:
    return {
        "id": e.id, "code": e.code, "title": e.title, "severity": e.severity, "componentId": e.component_id,
        "componentLabel": e.component_label, "cause": e.cause, "evidence": e.evidence, "solution": e.solution,
        "location": e.location, "status": e.status,
        "createdAt": e.created_at.isoformat() if e.created_at else None,
        "resolvedAt": e.resolved_at.isoformat() if e.resolved_at else None,
    }


@router.post("", status_code=201)
def create_build(body: BuildCreate, db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> dict:
    catalog = load_catalog(db)
    state = empty_state()
    challenge = None
    if body.challenge_id:
        challenge = db.get(Challenge, body.challenge_id)
        if challenge is None:
            raise HTTPException(status_code=404, detail="Challenge not found.")
        initial = challenge.initial_state or {}
        state = normalize_state({**state, "installed": initial.get("installed") or {}, "connections": initial.get("connections") or []})
        if initial.get("allowed_components"):
            state["allowed_components"] = initial["allowed_components"]
        state["challengeId"] = challenge.id
        state["stats"]["startedAt"] = _now()
    build = Build(user_id=user.id, name=body.name.strip(), mode=body.mode, status="in_progress",
                  challenge_id=body.challenge_id, state=state)
    db.add(build)
    db.commit()
    db.refresh(build)
    return _enrich(build, catalog)


@router.get("")
def list_builds(db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> dict:
    builds = db.query(Build).filter(Build.user_id == user.id).order_by(Build.updated_at.desc()).all()
    return {"items": [build_summary(b) for b in builds]}


@router.get("/{build_id}")
def get_build(build_id: str, db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> dict:
    build = get_owned_build(build_id, db, user)
    return _enrich(build, load_catalog(db))


@router.put("/{build_id}")
def update_build(build_id: str, body: BuildUpdate, db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> dict:
    build = get_owned_build(build_id, db, user)
    if body.name is not None:
        build.name = body.name.strip()
    if body.mode is not None:
        build.mode = body.mode
    if body.status is not None:
        build.status = body.status
    if body.state is not None:
        state = normalize_state(body.state)
        # Preserve server-managed fields that clients must not forge.
        old = normalize_state(build.state)
        state["stats"]["startedAt"] = old["stats"].get("startedAt") or state["stats"].get("startedAt")
        if old.get("allowed_components"):
            state["allowed_components"] = old["allowed_components"]
        if build.challenge_id:
            state["challengeId"] = build.challenge_id
        build.state = state
    build.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(build)
    return _enrich(build, load_catalog(db))


@router.delete("/{build_id}")
def delete_build(build_id: str, db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> dict:
    build = get_owned_build(build_id, db, user)
    db.delete(build)
    db.commit()
    return {"ok": True}


@router.post("/{build_id}/duplicate", status_code=201)
def duplicate_build(build_id: str, db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> dict:
    build = get_owned_build(build_id, db, user)
    state = normalize_state(build.state)
    state["stats"]["startedAt"] = _now()
    state["stats"]["elapsedSeconds"] = 0
    copy = Build(user_id=user.id, name=f"{build.name} (copy)", mode=build.mode, status="in_progress",
                 challenge_id=build.challenge_id, state=state)
    db.add(copy)
    db.commit()
    db.refresh(copy)
    return _enrich(copy, load_catalog(db))


@router.post("/{build_id}/install")
def install_component(build_id: str, body: InstallRequest, db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> dict:
    build = get_owned_build(build_id, db, user)
    catalog = load_catalog(db, include_inactive=True)
    state = normalize_state(build.state)
    if build.challenge_id and state.get("allowed_components") and body.componentId not in state["allowed_components"]:
        return {"ok": False, "code": "NOT_IN_CHALLENGE_INVENTORY", "message": "This component is not available in this challenge's inventory.", "build": build_summary(build)}
    result = validate_install(state, catalog, body.componentId, body.slot, body.rotation)
    stats = state["stats"]
    if result["ok"]:
        state["installed"][body.componentId] = {"slot": body.slot, "rotation": 0, "installedAt": _now()}
        stats["installs"] = int(stats.get("installs", 0)) + 1
        _history(state, "install", True, result["message"], componentId=body.componentId, slot=body.slot)
        build.status = "in_progress" if build.status in ("completed",) else build.status
        _save_state(db, build, state)
        comp = catalog.get(body.componentId)
        if comp and comp["category"] in ("case", "motherboard", "cpu", "cooler", "ram", "gpu", "psu", "storage", "fan", "thermal_paste"):
            _history(state, "compatibility", True, "Installation validated.")
        payload = _enrich(build, catalog)
        return {"ok": True, "code": "OK", "message": result["message"], **payload}
    stats["mistakes"] = int(stats.get("mistakes", 0)) + 1
    if result["code"] in COMPAT_ERROR_CODES:
        stats["compatibilityErrors"] = int(stats.get("compatibilityErrors", 0)) + 1
    _history(state, "install", False, result["message"], componentId=body.componentId, slot=body.slot, code=result["code"])
    _save_state(db, build, state)
    payload = _enrich(build, catalog)
    return {"ok": False, "code": result["code"], "message": result["message"], "suggestion": result.get("suggestion"), **payload}


@router.post("/{build_id}/remove")
def remove_component(build_id: str, body: RemoveRequest, db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> dict:
    build = get_owned_build(build_id, db, user)
    catalog = load_catalog(db, include_inactive=True)
    state = normalize_state(build.state)
    result = validate_removal(state, catalog, body.componentId)
    if not result["ok"]:
        return {"ok": False, "code": result["code"], "message": result["message"], **_enrich(build, catalog)}
    del state["installed"][body.componentId]
    state["connections"] = result["remaining_connections"]
    state["stats"]["removals"] = int(state["stats"].get("removals", 0)) + 1
    _history(state, "remove", True, result["message"], componentId=body.componentId)
    _save_state(db, build, state)
    return {"ok": True, "code": "OK", "message": result["message"], "disconnected": result.get("disconnected", 0), **_enrich(build, catalog)}


@router.post("/{build_id}/position")
def position_component(build_id: str, body: PositionRequest, db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> dict:
    build = get_owned_build(build_id, db, user)
    catalog = load_catalog(db, include_inactive=True)
    state = normalize_state(build.state)
    comp = catalog.get(body.componentId)
    if not comp:
        raise HTTPException(status_code=404, detail="Component not found.")
    positions = dict(state.get("positions") or {})
    positions[body.componentId] = [float(v) for v in body.position]
    state["positions"] = positions
    _save_state(db, build, state)
    return {"ok": True, "positions": positions, "state": state}


@router.post("/{build_id}/rotate")
def rotate_component(build_id: str, body: RotateRequest, db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> dict:
    build = get_owned_build(build_id, db, user)
    catalog = load_catalog(db, include_inactive=True)
    state = normalize_state(build.state)
    comp = catalog.get(body.componentId)
    if not comp:
        raise HTTPException(status_code=404, detail="Component not found.")
    rotation = int(body.rotation) % 360
    installed = state["installed"].get(body.componentId)
    if installed:
        if rotation != 0:
            return {"ok": False, "code": "INVALID_ORIENTATION",
                    "message": "An installed component cannot be re-oriented while seated. Remove it first.", "state": state}
        return {"ok": True, "rotation": 0, "state": state}
    held = dict(state.get("held") or {})
    held[body.componentId] = {"rotation": rotation}
    state["held"] = held
    _save_state(db, build, state)
    return {"ok": True, "rotation": rotation, "state": state}


@router.post("/{build_id}/connections")
def create_connection(build_id: str, body: ConnectionCreate, db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> dict:
    build = get_owned_build(build_id, db, user)
    catalog = load_catalog(db, include_inactive=True)
    state = normalize_state(build.state)
    from_id = body.from_component or body.to_component
    to_id = body.to_component if body.from_component else None
    # If only one component is supplied, connect it to the other endpoint automatically where unambiguous.
    if from_id and not to_id:
        from ..services.catalog import CABLES
        spec = CABLES.get(body.type)
        if spec:
            candidates = []
            for cid in state["installed"]:
                comp = catalog.get(cid)
                if comp and cid != from_id:
                    from ..services.state import component_ports
                    ports = component_ports(comp)
                    if ports.get(spec["a"], 0) or ports.get(spec["b"], 0):
                        candidates.append(cid)
            # Prefer the motherboard for front-panel/USB/audio cables, PSU for power cables.
            def score(cid: str) -> int:
                comp = catalog.get(cid)
                if not comp:
                    return 99
                if body.type in ("fp_power", "fp_reset", "fp_power_led", "fp_hdd_led", "front_usb", "front_audio", "sata_data"):
                    return 0 if comp["category"] == "motherboard" else 5
                if body.type in ("atx24", "eps8", "pcie8", "12v2x6", "sata_power"):
                    return 0 if comp["category"] == "psu" else 5
                return 1
            candidates.sort(key=score)
            if len(candidates) >= 1:
                to_id = candidates[0]
    result = validate_connection(state, catalog, body.type, from_id, to_id, body.fromPort, body.toPort)
    if not result["ok"]:
        state["stats"]["connectionErrors"] = int(state["stats"].get("connectionErrors", 0)) + 1
        _history(state, "connect", False, result["message"], cable=body.type, **{"from": from_id, "to": to_id}, code=result["code"])
        _save_state(db, build, state)
        return {"ok": False, "code": result["code"], "message": result["message"], **_enrich(build, catalog)}
    conn = {"id": uuid.uuid4().hex[:10], "type": body.type, "from": from_id, "to": to_id, "connectedAt": _now()}
    state["connections"].append(conn)
    _history(state, "connect", True, result["message"], cable=body.type, **{"from": from_id, "to": to_id})
    _save_state(db, build, state)
    return {"ok": True, "code": "OK", "message": result["message"], "connection": conn, **_enrich(build, catalog)}


@router.delete("/{build_id}/connections/{connection_id}")
def delete_connection(build_id: str, connection_id: str, db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> dict:
    build = get_owned_build(build_id, db, user)
    catalog = load_catalog(db, include_inactive=True)
    state = normalize_state(build.state)
    conns = state.get("connections") or []
    target = next((c for c in conns if c.get("id") == connection_id), None)
    if not target:
        raise HTTPException(status_code=404, detail="Connection not found.")
    state["connections"] = [c for c in conns if c.get("id") != connection_id]
    _history(state, "disconnect", True, f"Disconnected cable '{target.get('type')}'.", cable=target.get("type"))
    _save_state(db, build, state)
    return {"ok": True, "message": "Cable disconnected.", **_enrich(build, catalog)}


@router.post("/{build_id}/validate")
def validate_build(build_id: str, db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> dict:
    build = get_owned_build(build_id, db, user)
    catalog = load_catalog(db, include_inactive=True)
    state = normalize_state(build.state)
    compat = check_compatibility(state, catalog)
    state["stats"]["compatibilityErrors"] = max(int(state["stats"].get("compatibilityErrors", 0)), compat.get("counts", {}).get("INCOMPATIBLE", 0))
    _save_state(db, build, state)
    return {"compatibility": compat, "power": compat.get("power") or calculate_power(state, catalog)}


@router.post("/{build_id}/simulate")
def simulate_build(build_id: str, db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> dict:
    build = get_owned_build(build_id, db, user)
    catalog = load_catalog(db, include_inactive=True)
    state = normalize_state(build.state)
    diag = diagnose(state, catalog)
    return {
        "compatibility": check_compatibility(state, catalog),
        "power": diag["power"],
        "thermal": diag["thermal"],
        "cables": cable_status(state, catalog),
        "diagnostics": diag["diagnostics"],
        "counts": diag["counts"],
        "progress": _progress(state, catalog),
    }


@router.post("/{build_id}/post")
def post_build(build_id: str, body: PostRequest | None = None, db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> dict:
    build = get_owned_build(build_id, db, user)
    catalog = load_catalog(db, include_inactive=True)
    state = normalize_state(build.state)
    if body is not None and body.powerSwitch is not None:
        state["powerSwitch"] = bool(body.powerSwitch)
    state["stats"]["elapsedSeconds"] = _elapsed(state)
    result = run_post(state, catalog)
    _sync_diagnostics(db, build, result["diagnostics"])
    if result["result"] == "FAILED":
        build.status = "post_failed"
        _history(state, "post", False, result["summary"])
    else:
        build.status = "booted" if result["boot"]["status"] == "BOOTED" else "post_passed"
        _history(state, "post", True, result["summary"])
    build.state = state
    build.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(build)
    payload = _enrich(build, catalog)
    return {"post": result, **payload}


@router.get("/{build_id}/status")
def build_status(build_id: str, db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> dict:
    build = get_owned_build(build_id, db, user)
    catalog = load_catalog(db, include_inactive=True)
    state = normalize_state(build.state)
    diag = diagnose(state, catalog)
    return {
        "build": build_summary(build),
        "progress": _progress(state, catalog),
        "power": diag["power"],
        "thermal": diag["thermal"],
        "cables": {"required_total": len([r for r in cable_status(state, catalog)["requirements"] if r["required"]]),
                   "missing_required": cable_status(state, catalog)["missing_required"]},
        "diagnostics": {"counts": diag["counts"], "blocking_count": diag["blocking_count"]},
        "installed": list((state.get("installed") or {}).keys()),
        "connections": state.get("connections") or [],
        "elapsedSeconds": _elapsed(state),
    }


@router.post("/{build_id}/diagnostics")
def run_diagnostics(build_id: str, db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> dict:
    build = get_owned_build(build_id, db, user)
    catalog = load_catalog(db, include_inactive=True)
    state = normalize_state(build.state)
    diag = diagnose(state, catalog)
    events = _sync_diagnostics(db, build, diag["diagnostics"])
    return {"diagnostics": diag["diagnostics"], "counts": diag["counts"], "blocking_count": diag["blocking_count"],
            "power": diag["power"], "thermal": diag["thermal"], "history": [_serialize_event(e) for e in events]}


@router.get("/{build_id}/diagnostics")
def get_diagnostics(build_id: str, db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> dict:
    build = get_owned_build(build_id, db, user)
    catalog = load_catalog(db, include_inactive=True)
    state = normalize_state(build.state)
    diag = diagnose(state, catalog)
    events = db.query(DiagnosticEvent).filter(DiagnosticEvent.build_id == build.id).order_by(DiagnosticEvent.created_at.desc()).all()
    return {"current": diag["diagnostics"], "counts": diag["counts"], "blocking_count": diag["blocking_count"],
            "history": [_serialize_event(e) for e in events]}


@router.post("/{build_id}/diagnostics/{diagnostic_id}/retest")
def retest_diagnostic(build_id: str, diagnostic_id: str, db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> dict:
    build = get_owned_build(build_id, db, user)
    catalog = load_catalog(db, include_inactive=True)
    state = normalize_state(build.state)
    event = db.get(DiagnosticEvent, diagnostic_id)
    if event is None or event.build_id != build.id:
        raise HTTPException(status_code=404, detail="Diagnostic event not found.")
    diag = diagnose(state, catalog)
    current = {d["code"]: d for d in diag["diagnostics"]}
    if event.code in current:
        d = current[event.code]
        event.title, event.severity, event.cause, event.evidence, event.solution = d["title"], d["severity"], d["cause"], d["evidence"], d["solution"]
        event.status = "OPEN"
        event.resolved_at = None
        outcome = "STILL_PRESENT"
        message = f"{d['title']} is still present. {d['cause']}"
    else:
        event.status = "RESOLVED"
        event.resolved_at = datetime.now(timezone.utc)
        outcome = "RESOLVED"
        message = f"{event.title} is no longer detected. The repair was successful."
    db.commit()
    db.refresh(event)
    return {"outcome": outcome, "message": message, "event": _serialize_event(event), "diagnostics": diag["diagnostics"], "counts": diag["counts"]}


@router.post("/{build_id}/report")
def generate_report(build_id: str, db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> dict:
    build = get_owned_build(build_id, db, user)
    catalog = load_catalog(db, include_inactive=True)
    state = normalize_state(build.state)
    state["stats"]["elapsedSeconds"] = _elapsed(state)
    build.state = state
    report_data = build_report({"id": build.id, "name": build.name, "mode": build.mode, "status": build.status}, state, catalog, user.name)
    if report_data["post"]["result"] != "FAILED":
        build.status = "completed"
    report = Report(build_id=build.id, user_id=user.id, data=report_data)
    db.add(report)
    db.commit()
    db.refresh(report)
    db.refresh(build)
    return {"report": {"id": report.id, "buildId": build.id, "createdAt": report.created_at.isoformat(), "data": report.data}}


@router.get("/{build_id}/report")
def get_report(build_id: str, db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> dict:
    build = get_owned_build(build_id, db, user)
    report = db.query(Report).filter(Report.build_id == build.id).order_by(Report.created_at.desc()).first()
    if report is None:
        raise HTTPException(status_code=404, detail="No report has been generated for this build yet.")
    return {"report": {"id": report.id, "buildId": build.id, "createdAt": report.created_at.isoformat(), "data": report.data}}


@router.get("/{build_id}/report/pdf")
def get_report_pdf(build_id: str, db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> Response:
    build = get_owned_build(build_id, db, user)
    report = db.query(Report).filter(Report.build_id == build.id).order_by(Report.created_at.desc()).first()
    if report is None:
        raise HTTPException(status_code=404, detail="Generate a report before downloading the PDF.")
    pdf = build_text_pdf(f"PC BUILDER 3D - Build Report: {build.name}", report_lines(report.data))
    filename = f"build-report-{build.id}.pdf"
    return Response(content=pdf, media_type="application/pdf", headers={"Content-Disposition": f'attachment; filename="{filename}"'})
