from conftest import SEA_LION, say


def test_reply_streams_piece_by_piece(owner):
    _, events = say(owner, "Kumusta?")
    assert [e["text"] for e in events if e["type"] == "token"] == ["Kumusta", " ka", " na?"]
    assert events[-1]["type"] == "done"


def test_conversation_survives_a_server_restart(owner, make_client):
    cid, _ = say(owner, "Tandaan mo ito")
    again = make_client()
    again.cookies = owner.cookies
    messages = again.get(f"/api/conversations/{cid}").json()["messages"]
    assert [(m["role"], m["content"]) for m in messages] == [
        ("user", "Tandaan mo ito"), ("assistant", "Kumusta ka na?")]


def test_conversation_is_titled_from_the_first_message(owner):
    cid, _ = say(owner, "Plano para sa bakasyon")
    say(owner, "Ibang usapan", cid)
    assert owner.get("/api/conversations").json()[0]["title"] == "Plano para sa bakasyon"


def test_talking_uses_sea_lion_and_coding_uses_qwen(owner, ollama):
    say(owner, "Kumusta?")
    say(owner, "Gawan mo ako ng script", mode="coding")
    assert [r["model"] for r in ollama.requests] == [SEA_LION, "qwen3.5:4b"]


def test_qwen_thinking_is_off(owner, ollama):
    say(owner, "Gawan mo ako ng script", mode="coding")
    assert ollama.requests[0]["think"] is False


def test_replies_have_a_length_limit(owner, ollama):
    say(owner, "Kumusta?")
    options = ollama.requests[0]["options"]
    assert 0 < options["num_predict"] < options["num_ctx"]


def test_both_modes_are_finn_and_know_the_owner(owner, ollama):
    say(owner, "Kumusta?")
    say(owner, "Kumusta?", mode="coding")
    for request in ollama.requests:
        system = request["messages"][0]
        assert system["role"] == "system"
        assert "Finn" in system["content"] and "Mike" in system["content"]


def test_earlier_messages_are_sent_as_context(owner, ollama):
    cid, _ = say(owner, "Una")
    say(owner, "Pangalawa", cid)
    assert [m["content"] for m in ollama.requests[-1]["messages"][1:]] == [
        "Una", "Kumusta ka na?", "Pangalawa"]


def test_long_history_is_trimmed_but_the_new_message_stays(owner, ollama):
    cid = None
    for i in range(6):
        cid, _ = say(owner, f"{i} " + "x" * 2500, cid)
    sent = ollama.requests[-1]["messages"][1:]
    assert sent[-1]["content"].startswith("5 ")
    assert sum(len(m["content"]) for m in sent) <= 8000


def test_missing_model_falls_back_to_the_other(owner, ollama):
    ollama.models = ["qwen3.5:4b"]
    cid, events = say(owner, "Kumusta?")
    assert events[-1] == {"type": "done", "model": "qwen3.5:4b"}


def test_ollama_offline_gives_a_clear_error_and_keeps_the_message(owner, ollama):
    ollama.online = False
    cid, events = say(owner, "Nandiyan ka ba?")
    assert events == [{"type": "error", "code": "ollama_offline"}]
    messages = owner.get(f"/api/conversations/{cid}").json()["messages"]
    assert [m["content"] for m in messages] == ["Nandiyan ka ba?"]


def test_no_installed_model_gives_a_clear_error(owner, ollama):
    ollama.models = []
    _, events = say(owner, "Kumusta?")
    assert events == [{"type": "error", "code": "model_missing"}]


def test_failure_midway_keeps_the_partial_reply(owner, ollama):
    ollama.break_midway = True
    cid, events = say(owner, "Kumusta?")
    assert events[-1] == {"type": "error", "code": "model_failed"}
    assert owner.get(f"/api/conversations/{cid}").json()["messages"][-1]["content"] == "Kumusta ka na?"


def test_empty_message_is_refused(owner):
    cid = owner.post("/api/conversations").json()["id"]
    r = owner.post(f"/api/conversations/{cid}/messages", json={"text": "   ", "mode": "chat"})
    assert r.status_code == 422


def test_deleted_conversation_is_gone(owner):
    cid, _ = say(owner, "Burahin ito")
    assert owner.delete(f"/api/conversations/{cid}").status_code == 200
    assert owner.get(f"/api/conversations/{cid}").status_code == 404
    assert owner.get("/api/conversations").json() == []


def test_health_reports_models(owner, ollama):
    assert owner.get("/api/health").json() == {"ollama": True, "missing_models": []}
    ollama.models = ["qwen3.5:4b"]
    assert owner.get("/api/health").json() == {"ollama": True, "missing_models": [SEA_LION]}
    ollama.online = False
    assert owner.get("/api/health").json()["ollama"] is False


def test_portrait_comes_from_the_private_data_folder(owner, tmp_path):
    assert owner.get("/api/portrait").status_code == 404
    (tmp_path / "finn.png").write_bytes(b"\x89PNG fake")
    r = owner.get("/api/portrait")
    assert r.content == b"\x89PNG fake" and r.headers["content-type"] == "image/png"
