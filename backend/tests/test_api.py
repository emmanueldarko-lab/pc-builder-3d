"""API integration tests using an isolated temporary SQLite database."""
from __future__ import annotations

import os
import tempfile
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

DB_FILE = Path(tempfile.gettempdir()) / "pcbuilder3d_test.db"
if DB_FILE.exists():
    DB_FILE.unlink()
os.environ["DATABASE_URL"] = f"sqlite:///{DB_FILE.as_posix()}"
os.environ["JWT_SECRET"] = "test-secret"

from app.main import app  # noqa: E402


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as c:
        yield c


def register(client: TestClient, email: str, name: str = "Tester") -> dict:
    r = client.post("/api/auth/register", json={"email": email, "name": name, "password": "Password123"})
    assert r.status_code == 201, r.text
    return {"Authorization": f"Bearer {r.json()['token']}"}


@pytest.fixture(scope="module")
def auth(client):
    return register(client, "user1@test.dev")


@pytest.fixture(scope="module")
def admin_auth(client):
    r = client.post("/api/auth/login", json={"email": "admin@pcbuilder.local", "password": "Admin#12345"})
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['token']}"}


def new_build(client, auth, name="Test Build", mode="practice") -> str:
    r = client.post("/api/builds", json={"name": name, "mode": mode}, headers=auth)
    assert r.status_code == 201, r.text
    return r.json()["build"]["id"]


def do_install(client, auth, bid, cid, slot, rotation=0) -> dict:
    r = client.post(f"/api/builds/{bid}/install", json={"componentId": cid, "slot": slot, "rotation": rotation}, headers=auth)
    assert r.status_code == 200, r.text
    return r.json()


def do_connect(client, auth, bid, ctype, a, b) -> dict:
    r = client.post(f"/api/builds/{bid}/connections", json={"type": ctype, "from": a, "to": b}, headers=auth)
    assert r.status_code == 200, r.text
    return r.json()


def assemble_full(client, auth, bid) -> None:
    for cid, slot in [("case-nzxt-h5-flow", "case"), ("mb-asus-prime-z790-p", "motherboard"), ("cpu-intel-i5-13600k", "cpu_socket"),
                      ("cooler-deepcool-ak400", "cpu_cooler"), ("ram-corsair-ddr5-32", "dimm_2"), ("gpu-asus-rtx4060-dual", "pcie_x16"),
                      ("storage-samsung-990-1tb", "m2_1"), ("psu-corsair-rm750e", "psu_bay"), ("fan-arctic-p12", "fan_mount_1"),
                      ("paste-arctic-mx6", "cpu_thermal")]:
        assert do_install(client, auth, bid, cid, slot)["ok"] is True
    for ctype, a, b in [("atx24", "psu-corsair-rm750e", "mb-asus-prime-z790-p"), ("eps8", "psu-corsair-rm750e", "mb-asus-prime-z790-p"),
                        ("cpu_fan", "cooler-deepcool-ak400", "mb-asus-prime-z790-p"), ("fp_power", "case-nzxt-h5-flow", "mb-asus-prime-z790-p"),
                        ("pcie8", "psu-corsair-rm750e", "gpu-asus-rtx4060-dual"), ("case_fan", "fan-arctic-p12", "mb-asus-prime-z790-p")]:
        assert do_connect(client, auth, bid, ctype, a, b)["ok"] is True


def test_health_and_auth_flow(client):
    assert client.get("/api/health").status_code == 200
    r = client.post("/api/auth/register", json={"email": "bad-email", "name": "X", "password": "Password123"})
    assert r.status_code == 422
    r = client.post("/api/auth/register", json={"email": "weak@test.dev", "name": "X", "password": "short"})
    assert r.status_code == 422
    h = register(client, "flow@test.dev")
    me = client.get("/api/auth/me", headers=h)
    assert me.status_code == 200 and me.json()["user"]["email"] == "flow@test.dev"
    dup = client.post("/api/auth/register", json={"email": "flow@test.dev", "name": "Duplicate User", "password": "Password123"})
    assert dup.status_code == 409
    bad_login = client.post("/api/auth/login", json={"email": "flow@test.dev", "password": "WrongPass1"})
    assert bad_login.status_code == 401
    assert client.get("/api/auth/me").status_code == 401
    # Password reset
    fp = client.post("/api/auth/forgot-password", json={"email": "flow@test.dev"})
    token = fp.json().get("resetToken")
    assert token
    rp = client.post("/api/auth/reset-password", json={"token": token, "password": "NewPassword456"})
    assert rp.status_code == 200
    assert client.post("/api/auth/login", json={"email": "flow@test.dev", "password": "NewPassword456"}).status_code == 200


def test_hardware_library_and_categories(client, auth):
    r = client.get("/api/hardware", headers=auth)
    assert r.status_code == 200 and r.json()["total"] >= 60
    r = client.get("/api/hardware?category=cpu", headers=auth)
    assert all(i["category"] == "cpu" for i in r.json()["items"])
    r = client.get("/api/hardware?search=ryzen", headers=auth)
    assert r.json()["total"] >= 1
    r = client.get("/api/hardware/cpu-amd-r5-7600x/compatible-components", headers=auth)
    ids = [c["id"] for c in r.json()["compatible"]]
    assert "mb-asus-tuf-b650-plus" in ids and "mb-asus-prime-z790-p" not in ids


def test_build_install_rejection_and_stats(client, auth):
    bid = new_build(client, auth, "Rejection Test")
    assert do_install(client, auth, bid, "case-nzxt-h5-flow", "case")["ok"]
    assert do_install(client, auth, bid, "mb-asus-prime-z790-p", "motherboard")["ok"]
    bad = do_install(client, auth, bid, "cpu-amd-r5-7600x", "cpu_socket")
    assert bad["ok"] is False and bad["code"] == "INCOMPATIBLE_SOCKET"
    assert bad["state"]["stats"]["mistakes"] == 1
    assert bad["state"]["stats"]["compatibilityErrors"] == 1
    wrong_rot = do_install(client, auth, bid, "cpu-intel-i5-13600k", "cpu_socket", rotation=90)
    assert wrong_rot["ok"] is False and wrong_rot["code"] == "INVALID_ORIENTATION"
    ok = do_install(client, auth, bid, "cpu-intel-i5-13600k", "cpu_socket")
    assert ok["ok"] is True and ok["state"]["stats"]["installs"] == 3


def test_full_build_post_diagnostics_report_and_pdf(client, auth):
    bid = new_build(client, auth, "Full Build")
    assemble_full(client, auth, bid)
    r = client.post(f"/api/builds/{bid}/post", json={"powerSwitch": True}, headers=auth)
    assert r.status_code == 200
    post = r.json()["post"]
    assert post["result"] == "SUCCESS", post["summary"]
    assert post["boot"]["status"] == "BOOTED"
    assert post["bios"]["cpu"]["model"] == "Intel Core i5-13600K"
    assert client.get(f"/api/builds/{bid}", headers=auth).json()["build"]["status"] == "booted"

    # Fault injection: disconnect CPU power, POST fails, diagnostic recorded
    conns = client.get(f"/api/builds/{bid}", headers=auth).json()["state"]["connections"]
    eps = next(c for c in conns if c["type"] == "eps8")
    r = client.delete(f"/api/builds/{bid}/connections/{eps['id']}", headers=auth)
    assert r.status_code == 200
    r = client.post(f"/api/builds/{bid}/post", headers=auth)
    post2 = r.json()["post"]
    assert post2["result"] == "FAILED"
    assert any(d["code"] == "PWR-004" for d in post2["diagnostics"])
    diags = client.get(f"/api/builds/{bid}/diagnostics", headers=auth).json()
    ev = next(e for e in diags["history"] if e["code"] == "PWR-004" and e["status"] == "OPEN")
    assert ev["solution"]
    # Retest while still broken
    r = client.post(f"/api/builds/{bid}/diagnostics/{ev['id']}/retest", headers=auth)
    assert r.json()["outcome"] == "STILL_PRESENT"
    # Repair and retest
    assert do_connect(client, auth, bid, "eps8", "psu-corsair-rm750e", "mb-asus-prime-z790-p")["ok"]
    r = client.post(f"/api/builds/{bid}/diagnostics/{ev['id']}/retest", headers=auth)
    assert r.json()["outcome"] == "RESOLVED"
    r = client.post(f"/api/builds/{bid}/post", headers=auth)
    assert r.json()["post"]["result"] == "SUCCESS"

    rep = client.post(f"/api/builds/{bid}/report", headers=auth)
    assert rep.status_code == 200
    data = rep.json()["report"]["data"]
    assert data["score"] >= 90 and data["post"]["result"] == "SUCCESS"
    pdf = client.get(f"/api/builds/{bid}/report/pdf", headers=auth)
    assert pdf.status_code == 200 and pdf.content.startswith(b"%PDF-1.4")


def test_save_restore_and_duplicate(client, auth):
    bid = new_build(client, auth, "Persisted")
    assemble_full(client, auth, bid)
    before = client.get(f"/api/builds/{bid}", headers=auth).json()
    # Save explicit state via PUT
    r = client.put(f"/api/builds/{bid}", json={"name": "Persisted Renamed", "state": before["state"]}, headers=auth)
    assert r.status_code == 200 and r.json()["build"]["name"] == "Persisted Renamed"
    after = client.get(f"/api/builds/{bid}", headers=auth).json()
    assert set(after["state"]["installed"].keys()) == set(before["state"]["installed"].keys())
    assert len(after["state"]["connections"]) == len(before["state"]["connections"])
    dup = client.post(f"/api/builds/{bid}/duplicate", headers=auth)
    assert dup.status_code == 201 and dup.json()["state"]["installed"].keys() == before["state"]["installed"].keys()
    lst = client.get("/api/builds", headers=auth).json()["items"]
    assert any(b["name"] == "Persisted Renamed" for b in lst)


def test_build_isolation_between_users(client, auth):
    other = register(client, "other@test.dev", "Other")
    bid = new_build(client, auth, "Private Build")
    assert client.get(f"/api/builds/{bid}", headers=other).status_code == 404
    assert client.post(f"/api/builds/{bid}/install", json={"componentId": "case-cm-q300l", "slot": "case"}, headers=other).status_code == 404
    assert client.delete(f"/api/builds/{bid}", headers=other).status_code == 404


def test_admin_permissions_and_hardware_crud(client, auth, admin_auth):
    assert client.get("/api/admin/stats", headers=auth).status_code == 403
    assert client.post("/api/admin/hardware", json={"category": "cpu", "name": "X", "manufacturer": "Y", "model": "Z"}, headers=auth).status_code == 403
    stats = client.get("/api/admin/stats", headers=admin_auth)
    assert stats.status_code == 200 and stats.json()["hardware"] >= 60
    new_item = {"id": "cpu-test-admin", "category": "cpu", "name": "Test CPU", "manufacturer": "Test", "model": "T1",
                "specs": {"socket": "LGA1700", "tdp_watts": 65, "cores": 4, "threads": 4}}
    r = client.post("/api/admin/hardware", json=new_item, headers=admin_auth)
    assert r.status_code == 201
    r = client.put("/api/admin/hardware/cpu-test-admin", json={"price": 99.5}, headers=admin_auth)
    assert r.json()["component"]["price"] == 99.5
    r = client.delete("/api/admin/hardware/cpu-test-admin", headers=admin_auth)
    assert r.status_code == 200
    assert client.get("/api/hardware/cpu-test-admin", headers=auth).json()["component"]["status"] == "inactive"


def test_lessons_quizzes_and_completion(client, auth):
    r = client.get("/api/lessons", headers=auth)
    assert r.status_code == 200 and r.json()["total"] == 14
    lesson = client.get("/api/lessons/lesson-01", headers=auth).json()["lesson"]
    assert lesson["content"]["sections"] and len(lesson["quiz"]) >= 2
    r = client.post("/api/lessons/lesson-01/complete", json={"quizScore": 100}, headers=auth)
    assert r.status_code == 200
    assert any(i["id"] == "lesson-01" and i["completed"] for i in client.get("/api/lessons", headers=auth).json()["items"])


def test_challenge_start_and_complete(client, auth):
    lst = client.get("/api/challenges", headers=auth).json()["items"]
    assert len(lst) == 5
    # Fix-the-computer challenge can be repaired and completed
    r = client.post("/api/challenges/challenge-fix-computer/start", headers=auth)
    assert r.status_code == 201
    bid = r.json()["build"]["id"]
    state = r.json()["state"]
    # Initial state has RAM installed; the seeded faults are a missing CPU power cable and disconnected RAM module state.
    assert do_connect(client, auth, bid, "eps8", "psu-evga-500-br", "mb-msi-pro-b760m-a")["ok"] is True
    res = client.post("/api/challenges/challenge-fix-computer/complete", json={"buildId": bid}, headers=auth)
    assert res.status_code == 200
    body = res.json()
    assert body["postResult"] in ("SUCCESS", "SUCCESS_WITH_WARNINGS"), body
    assert body["passed"] is True


def test_dashboard_and_compatibility_endpoint(client, auth):
    r = client.get("/api/dashboard", headers=auth)
    assert r.status_code == 200 and "stats" in r.json()
    r = client.post("/api/compatibility/check", json={"installed": {"case-nzxt-h5-flow": {"slot": "case"}, "mb-asus-prime-z790-p": {"slot": "motherboard"}}, "connections": []}, headers=auth)
    assert r.status_code == 200
    rules = {x["rule"]: x["status"] for x in r.json()["compatibility"]["results"]}
    assert rules["motherboard-case"] == "COMPATIBLE"
