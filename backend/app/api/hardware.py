"""Hardware library endpoints."""
from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..core.security import get_current_user
from ..database.connection import get_db
from ..models import HardwareComponent, User
from ..services.catalog import CABLES, CATEGORY_LABELS
from ..services.compatibility_engine import alternatives
from .deps import load_catalog, serialize_component

router = APIRouter(prefix="/api/hardware", tags=["hardware"])


@router.get("/categories")
def categories(db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> dict:
    counts: dict[str, int] = {}
    for c in db.scalars(select(HardwareComponent).where(HardwareComponent.status == "active")).all():
        counts[c.category] = counts.get(c.category, 0) + 1
    return {"categories": [{"key": k, "label": v, "count": counts.get(k, 0)} for k, v in CATEGORY_LABELS.items()],
            "cables": [{"type": k, **v} for k, v in CABLES.items()]}


@router.get("")
def list_hardware(
    category: str | None = None,
    search: str | None = Query(default=None, max_length=80),
    include_inactive: bool = False,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> dict:
    query = db.query(HardwareComponent)
    if not include_inactive:
        query = query.filter(HardwareComponent.status == "active")
    if category:
        query = query.filter(HardwareComponent.category == category)
    if search:
        like = f"%{search.strip().lower()}%"
        query = query.filter(
            HardwareComponent.name.ilike(like) | HardwareComponent.manufacturer.ilike(like) | HardwareComponent.model.ilike(like)
        )
    items = [serialize_component(c) for c in query.order_by(HardwareComponent.category, HardwareComponent.name).all()]
    return {"items": items, "total": len(items)}


@router.get("/{component_id}")
def get_hardware(component_id: str, db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> dict:
    comp = db.get(HardwareComponent, component_id)
    if comp is None:
        raise HTTPException(status_code=404, detail="Hardware component not found.")
    return {"component": serialize_component(comp)}


@router.get("/{component_id}/compatible-components")
def compatible_components(component_id: str, db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> dict:
    comp = db.get(HardwareComponent, component_id)
    if comp is None:
        raise HTTPException(status_code=404, detail="Hardware component not found.")
    catalog = load_catalog(db)
    s = comp.specs or {}
    cat = comp.category
    results: list[dict] = []
    if cat == "cpu":
        results = alternatives(catalog, "motherboard", socket=s.get("socket")) + alternatives(catalog, "cooler", cooler_socket=s.get("socket"))
        if s.get("socket"):
            results += [c for c in catalog.values() if c["category"] == "motherboard" and (c["specs"] or {}).get("socket") == s.get("socket")]
    elif cat == "motherboard":
        results = alternatives(catalog, "cpu", socket=s.get("socket")) + alternatives(catalog, "ram", ram_type=s.get("ram_type"))
        results += alternatives(catalog, "case", form_factors=[s.get("form_factor")]) if s.get("form_factor") else []
        results += [c for c in catalog.values() if c["category"] == "cooler" and s.get("socket") in ((c["specs"] or {}).get("socket_support") or [])]
    elif cat == "gpu":
        results = alternatives(catalog, "case", max_gpu_length=None)
        results = [c for c in catalog.values() if c["category"] == "case"
                   and float(s.get("length_mm") or 0) <= float((c["specs"] or {}).get("max_gpu_length_mm") or 0)
                   and float(s.get("slot_thickness") or 0) <= float((c["specs"] or {}).get("max_gpu_slots") or 0)]
    elif cat == "case":
        results = alternatives(catalog, "motherboard", form_factors=s.get("supported_form_factors") or [])
        results += alternatives(catalog, "psu", psu_forms=s.get("psu_form_factors") or [])
        results += alternatives(catalog, "gpu", max_gpu_length=s.get("max_gpu_length_mm"), max_gpu_slots=s.get("max_gpu_slots"))
    elif cat == "psu":
        results = alternatives(catalog, "case", psu_forms=[s.get("form_factor")])
    elif cat == "cooler":
        results = [c for c in catalog.values() if c["category"] == "cpu" and (c["specs"] or {}).get("socket") in (s.get("socket_support") or [])]
    # De-duplicate by id.
    seen: set[str] = set()
    unique = []
    for r in results:
        if r["id"] not in seen:
            seen.add(r["id"])
            unique.append({"id": r["id"], "name": r["name"], "category": r["category"], "specs": r["specs"]})
    return {"component_id": component_id, "compatible": unique}
