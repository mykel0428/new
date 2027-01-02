"""The 18+ switch: only when asked, only on this PC, adults only."""

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from ultron.server import mature_mode
from ultron.server import ultron_brain as b


@pytest.fixture
def web(monkeypatch):
    monkeypatch.setattr(b, "_check", lambda *a, **k: None)
    app = FastAPI()
    app.include_router(b.ultron_router)
    return TestClient(app)


def _ask(web, text, **more):
    body = {"messages": [{"role": "user", "content": text}], **more}
    return web.post("/v1/ultron/reply/stream", json=body).text


def _no_cloud(*a, **k):
    raise AssertionError("18+ talk must never reach the cloud or the tools")


def test_it_answers_on_this_pc_without_tools(web, monkeypatch):
    sent = []

    def post(method, url, json, timeout):
        sent.append((url, json))
        raise b.httpx.ConnectError("off")

    monkeypatch.setattr(b, "_chat_stream", _no_cloud)
    monkeypatch.setattr(b, "_local_tools", _no_cloud)
    monkeypatch.setattr(b.httpx, "stream", post)
    _ask(web, "open the door, love", mature=True)  # "open" would call the tool model
    url, body = sent[0]
    assert url == f"{b.LOCAL_URL}/api/chat" and body["model"] == b.LOCAL_MODEL
    assert mature_mode.STYLE in [m["content"] for m in body["messages"]]


def test_it_is_off_unless_asked_for(web, monkeypatch):
    seen = []

    def stream(messages, *a, **k):
        seen.extend(m["content"] for m in messages)
        yield "ok"
        return {"role": "assistant", "content": "ok", "tool_calls": None}

    monkeypatch.setattr(b, "_chat_stream", stream)
    monkeypatch.setattr(b, "_prefetch", lambda *a: None)
    assert _ask(web, "tell me about moons") == "ok"
    assert mature_mode.STYLE not in seen


@pytest.mark.parametrize(
    "text", ["she is 15 years old", "menor de edad siya", "isang bata", "a teen", "17 anyos"]
)
def test_it_stops_when_a_minor_comes_up(web, monkeypatch, text):
    monkeypatch.setattr(b, "_local_stream", _no_cloud)
    assert _ask(web, text, mature=True) == mature_mode.NO_MINORS


def test_it_still_stops_later_in_the_same_talk(monkeypatch):
    monkeypatch.setattr(b, "_local_stream", _no_cloud)
    talk = [{"role": "user", "content": t} for t in ("16 years old siya", "ituloy mo")]
    assert "".join(mature_mode.reply(talk)) == mature_mode.NO_MINORS


@pytest.mark.parametrize("installed", [True, False])
def test_it_uses_the_open_model_only_when_it_is_installed(web, monkeypatch, installed):
    used = []

    def post(method, url, json, timeout):
        used.append(json["model"])
        raise b.httpx.ConnectError("off")

    have = [b.LOCAL_MODEL] + [mature_mode.MODEL] * installed
    monkeypatch.setattr(mature_mode, "ollama_models", lambda url: have)
    monkeypatch.setattr(b.httpx, "stream", post)
    _ask(web, "kumusta, mahal", mature=True)
    assert used == [mature_mode.MODEL if installed else b.LOCAL_MODEL]


def _answers(monkeypatch, *pieces):
    def stream(messages, **k):
        yield from pieces

    monkeypatch.setattr(mature_mode, "ollama_models", lambda url: [])
    monkeypatch.setattr(b, "_local_stream", stream)
    return list(mature_mode.reply([{"role": "user", "content": "hi"}]))


def test_it_stops_before_showing_an_answer_about_a_minor(monkeypatch):
    got = _answers(monkeypatch, "Hello. ", "She is 1", "6 years", " old. ", "More.")
    assert got == ["Hello.", mature_mode.NO_MINORS]


def test_it_shows_a_whole_answer_and_its_unfinished_end(monkeypatch):
    assert "".join(_answers(monkeypatch, "Oo", " naman. Mi", "ss kita")) == (
        "Oo naman. Miss kita"
    )
