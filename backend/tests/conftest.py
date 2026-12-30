import json

import httpx
import pytest
from fastapi.testclient import TestClient

from finn.app import create_app

OWNER = {"username": "mike", "display_name": "Mike", "password": "tamang-password-123"}
BASE = "http://127.0.0.1:8765"
SEA_LION = "aisingapore/Gemma-SEA-LION-v4-4B-VL"


class FakeOllama:
    """Speaks Ollama's HTTP API: /api/tags and streaming /api/chat."""

    def __init__(self):
        self.online = True
        self.models = [f"{SEA_LION}:latest", "qwen3.5:4b"]
        self.reply = ["Kumusta", " ka", " na?"]
        self.break_midway = False
        self.requests = []

    def handle(self, request):
        if not self.online:
            raise httpx.ConnectError("refused", request=request)
        if request.url.path == "/api/tags":
            return httpx.Response(200, json={"models": [{"name": m} for m in self.models]})
        body = json.loads(request.content)
        self.requests.append(body)
        wanted = body["model"] if ":" in body["model"] else body["model"] + ":latest"
        if wanted not in self.models:
            return httpx.Response(404, json={"error": "model not found"})
        lines = [{"message": {"role": "assistant", "content": p}, "done": False} for p in self.reply]
        lines.append({"error": "GPU ran out of memory"} if self.break_midway
                     else {"message": {"content": ""}, "done": True})
        return httpx.Response(200, content="\n".join(map(json.dumps, lines)))


@pytest.fixture
def ollama():
    return FakeOllama()


@pytest.fixture
def make_client(tmp_path, ollama):
    clients = []

    def make():
        app = create_app(tmp_path, ollama_transport=httpx.MockTransport(ollama.handle))
        client = TestClient(app, base_url=BASE)
        client.__enter__()
        clients.append(client)
        return client

    yield make
    for client in clients:
        client.__exit__(None, None, None)


@pytest.fixture
def client(make_client):
    return make_client()


@pytest.fixture
def owner(client):
    assert client.post("/api/setup", json=OWNER).status_code == 200
    return client


def say(client, text, conversation=None, mode="chat"):
    """Send a message and return (conversation id, streamed events)."""
    if conversation is None:
        conversation = client.post("/api/conversations").json()["id"]
    r = client.post(f"/api/conversations/{conversation}/messages", json={"text": text, "mode": mode})
    assert r.status_code == 200, r.text
    return conversation, [json.loads(line) for line in r.text.splitlines()]
