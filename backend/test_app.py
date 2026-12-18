import pytest
from app import app

@pytest.fixture(autouse=True)
def fresh_db(tmp_path):
    app.config["DATABASE"] = str(tmp_path / "test.db")
    app.test_cli_runner().invoke(args=["init-db"])

def client(email):
    c = app.test_client()
    user = {"email": email, "password": "password123"}
    c.post("/register", json=user)
    c.post("/login", json=user)
    return c

def test_user_cannot_touch_another_users_application():
    a, b = client("a@example.com"), client("b@example.com")
    job = {"company": "Test Co", "role": "Intern", "applied_on": "2026-12-17"}
    url = f"/applications/{a.post('/applications', json=job).get_json()['id']}"

    assert b.put(url, json=job).status_code == 404
    assert b.delete(url).status_code == 404
    assert b.get("/applications").get_json() == []
    assert len(a.get("/applications").get_json()) == 1

def test_login_required():
    assert app.test_client().get("/applications").status_code == 401


def test_status_history_records_only_status_changes():
    a, b = client("a@example.com"), client("b@example.com")
    job = {"company": "Test Co", "role": "Intern", "applied_on": "2026-12-17"}
    app_id = a.post("/applications", json=job).get_json()["id"]
    a.put(f"/applications/{app_id}", json={**job, "notes": "notes only"})
    a.put(f"/applications/{app_id}", json={**job, "status": "interview"})

    history = a.get(f"/applications/{app_id}/history").get_json()
    assert [h["status"] for h in history] == ["applied", "interview"]
    assert b.get(f"/applications/{app_id}/history").get_json() == []