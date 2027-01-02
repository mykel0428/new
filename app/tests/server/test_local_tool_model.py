"""Two local models: the chat model talks, the tool model acts."""

from __future__ import annotations

import json

import httpx
import pytest

from ultron.server import ultron_brain as b


def _user(text):
    return [{"role": "user", "content": text}]


@pytest.mark.parametrize(
    "said",
    [
        "buksan mo ang YouTube",
        "Finn, open Chrome",
        "paki-search ng murang laptop".replace("paki-search", "paki search"),
        "ipaalala mo sa akin bukas ng 8",
        "hanapin mo yung resume ko",
        "may bago ba akong email?",
        "gawan mo ako ng python script",
        "i-check mo ang calendar ko",
    ],
)
def test_requests_go_to_the_tool_model(said):
    assert b._wants_tool_model(_user(said))


@pytest.mark.parametrize(
    "said",
    [
        "kumusta ka Finn?",
        "pagod na ako ngayon",
        "bukas pa ang pasok ko",
        "ano ang photosynthesis?",
        "kwentuhan mo naman ako",
        "I love you",
    ],
)
def test_talk_stays_with_the_chat_model(said):
    assert not b._wants_tool_model(_user(said))


def _run(gen):
    out = []
    while True:
        try:
            out.append(next(gen))
        except StopIteration as stop:
            return out, stop.value


def _reply(monkeypatch, message, status=200):
    sent = []

    def post(url, json, timeout):
        sent.append(json)
        return httpx.Response(
            status, json={"message": message}, request=httpx.Request("POST", url)
        )

    monkeypatch.setattr(b.httpx, "post", post)
    return sent


def test_a_tool_call_comes_back_in_the_loops_shape(monkeypatch):
    sent = _reply(
        monkeypatch,
        {
            "content": "",
            "tool_calls": [{"function": {"name": "open_app", "arguments": {"name": "Chrome"}}}],
        },
    )
    said, msg = _run(b._local_stream(_user("buksan mo ang Chrome")))
    assert said == []
    call = msg["tool_calls"][0]
    assert call["function"]["name"] == "open_app"
    assert json.loads(call["function"]["arguments"]) == {"name": "Chrome"}
    assert sent[0]["model"] == b.LOCAL_TOOL_MODEL and sent[0]["think"] is False
    names = {t["function"]["name"] for t in sent[0]["tools"]}
    assert "open_app" in names and "self_dev" not in names


def test_the_result_goes_back_to_the_tool_model(monkeypatch):
    sent = _reply(monkeypatch, {"content": "Bukas na ang Chrome."})
    call = {"id": "c1", "function": {"name": "open_app", "arguments": '{"name": "Chrome"}'}}
    said, _ = _run(
        b._local_stream(
            [
                *_user("buksan mo ang Chrome"),
                {"role": "assistant", "content": "", "tool_calls": [call]},
                {"role": "tool", "tool_call_id": "c1", "content": "Opened Chrome."},
            ]
        )
    )
    assert said == ["Bukas na ang Chrome."]
    asked = sent[0]["messages"]
    assert asked[1]["tool_calls"][0]["function"]["arguments"] == {"name": "Chrome"}
    assert asked[2] == {"role": "tool", "content": "Opened Chrome.", "tool_name": "open_app"}


def test_without_the_tool_model_the_chat_model_answers(monkeypatch):
    _reply(monkeypatch, {}, status=404)  # not pulled
    asked = []

    class Stream:
        status_code = 200
        is_error = False

        def __enter__(self):
            return self

        def __exit__(self, *a):
            return False

        def raise_for_status(self):
            return self

        def iter_lines(self):
            yield json.dumps({"message": {"content": "Hindi ko pa kaya."}, "done": True})

    def stream(method, url, json, timeout):
        asked.append(json["model"])
        return Stream()

    monkeypatch.setattr(b.httpx, "stream", stream)
    said, _ = _run(b._local_stream(_user("buksan mo ang Chrome")))
    assert said == ["Hindi ko pa kaya."] and asked == [b.LOCAL_MODEL]
