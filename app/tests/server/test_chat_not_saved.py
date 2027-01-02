"""Chats stay in memory while Finn runs; nothing reaches the disk unless asked."""

import re
from pathlib import Path

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from ultron.server import ultron_brain as b

LINE = {"id": "a", "ts": 5, "role": "user", "text": "sikreto natin ito"}


@pytest.fixture
def web(monkeypatch, tmp_path):
    monkeypatch.setattr(b, "_check", lambda *a, **k: None)
    monkeypatch.setattr(b, "_history_file", lambda: tmp_path / "ultron_history.jsonl")
    monkeypatch.setattr(b, "_CHAT", [])
    monkeypatch.delenv("ULTRON_SAVE_CHAT", raising=False)
    app = FastAPI()
    app.include_router(b.ultron_router)
    return TestClient(app)


def _texts(web):
    return [e["text"] for e in web.get("/v1/ultron/history").json()["entries"]]


def test_a_chat_is_kept_in_memory_and_not_on_disk(web, tmp_path):
    for _ in range(2):  # a retried upload is still not stored twice
        web.post("/v1/ultron/history", json={"entries": [LINE]})
    assert _texts(web) == ["sikreto natin ito"]
    assert list(tmp_path.iterdir()) == []


def test_the_owner_can_choose_to_save(web, monkeypatch, tmp_path):
    monkeypatch.setenv("ULTRON_SAVE_CHAT", "1")
    web.post("/v1/ultron/history", json={"entries": [LINE]})
    assert "sikreto" in (tmp_path / "ultron_history.jsonl").read_text(encoding="utf-8")


def test_memory_does_not_grow_forever(web):
    for n in range(0, 2400, 200):
        rows = [{**LINE, "id": str(i), "ts": i + 1} for i in range(n, n + 200)]
        web.post("/v1/ultron/history", json={"entries": rows})
    assert len(b._CHAT) == 2000 and b._CHAT[-1]["id"] == "2399"


def test_the_desktop_log_never_holds_what_was_heard():
    src = Path(b.__file__).parents[1] / "ultron_desktop.py"
    logged = re.findall(r'log\.info\("(?:Heard|Burst)[^\n]*', src.read_text("utf-8"))
    assert logged and all("len(" in line for line in logged)


def test_the_phone_does_not_save_18_plus_talk():
    page = Path(b.__file__).parents[3] / "frontend/src/pages/UltronPage.tsx"
    assert "if (full && onPhone() && !adult) {" in page.read_text("utf-8")
