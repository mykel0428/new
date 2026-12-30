import sqlite3

from conftest import OWNER


def login(client, password=OWNER["password"]):
    return client.post("/api/login", json={"username": OWNER["username"], "password": password})


def test_first_run_asks_for_setup(client):
    assert client.get("/api/status").json() == {"setup_needed": True, "user": None}


def test_setup_creates_the_owner_and_signs_in(owner):
    assert owner.get("/api/status").json() == {"setup_needed": False, "user": {"display_name": "Mike"}}


def test_setup_works_only_once(owner):
    assert owner.post("/api/setup", json=OWNER | {"username": "intruder"}).status_code == 409


def test_setup_rejects_a_short_password(client):
    assert client.post("/api/setup", json=OWNER | {"password": "maikli"}).status_code == 422
    assert client.get("/api/status").json()["setup_needed"] is True


def test_chat_data_needs_a_login(owner):
    owner.cookies.clear()
    assert owner.get("/api/conversations").status_code == 401
    assert owner.get("/api/health").status_code == 401
    assert owner.get("/api/portrait").status_code == 401


def test_login_with_the_right_password(owner):
    owner.cookies.clear()
    assert login(owner).status_code == 200
    assert owner.get("/api/conversations").status_code == 200


def test_login_with_a_wrong_password(owner):
    owner.cookies.clear()
    assert login(owner, "mali-ang-password").status_code == 401
    assert owner.get("/api/conversations").status_code == 401


def test_repeated_wrong_passwords_lock_login(owner):
    owner.cookies.clear()
    for _ in range(5):
        assert login(owner, "mali-ang-password").status_code == 401
    assert login(owner).status_code == 429


def test_logout_ends_the_session_on_the_server(owner):
    token = owner.cookies["finn_session"]
    assert owner.post("/api/logout").status_code == 200
    owner.cookies.clear()
    owner.cookies.set("finn_session", token)
    assert owner.get("/api/conversations").status_code == 401


def test_session_cookie_is_hidden_from_scripts_and_other_sites(client):
    header = client.post("/api/setup", json=OWNER).headers["set-cookie"].lower()
    assert "httponly" in header and "samesite=strict" in header


def test_password_and_session_token_are_not_stored_readable(owner, tmp_path):
    dump = "\n".join(sqlite3.connect(tmp_path / "finn.db").iterdump())
    assert OWNER["password"] not in dump
    assert owner.cookies["finn_session"] not in dump


def test_expired_session_is_refused(owner, tmp_path):
    db = sqlite3.connect(tmp_path / "finn.db")
    db.execute("UPDATE sessions SET expires_at = '2020-01-01T00:00:00+00:00'")
    db.commit()
    assert owner.get("/api/conversations").status_code == 401


def test_requests_from_another_website_are_refused(owner):
    r = owner.post("/api/conversations", headers={"Origin": "http://evil.example"})
    assert r.status_code == 403


def test_unknown_host_name_is_refused(owner):
    assert owner.get("/api/status", headers={"Host": "evil.example"}).status_code == 400
