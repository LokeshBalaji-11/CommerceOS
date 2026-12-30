import os
from fastapi.testclient import TestClient
from backend.main import app
from backend.llm_router import llm_router
from seed.seed import seed_database

client = TestClient(app)


def test_summary_and_contract_endpoints():
    seed_database()
    summary = client.get("/api/summary")
    assert summary.status_code == 200
    data = summary.json()
    assert data["products_count"] >= 25
    assert data["dead_stock_count"] >= 4
    assert data["margin_floor_pct"] == 12.0

    queue = client.get("/api/approval-queue")
    assert queue.status_code == 200
    items = queue.json()
    assert len(items) >= 1
    pid = items[0]["proposal_id"]

    bad_decision = client.post(f"/api/approval-queue/{pid}/decide", json={"decision": "ignore"})
    assert bad_decision.status_code == 400

    missing = client.post("/api/approval-queue/NO-SUCH-ID/decide", json={"decision": "approve"})
    assert missing.status_code == 404

    ok = client.post(f"/api/approval-queue/{pid}/decide", json={"decision": "reject"})
    assert ok.status_code == 200
    assert ok.json()["status"] == "rejected"

    audit = client.get("/api/audit-log")
    assert audit.status_code == 200
    assert any(pid in entry["details"] for entry in audit.json())


def test_llm_cache_write_and_replay_hit():
    os.environ["LLM_MODE"] = "mock"
    msg = [{"role": "user", "content": "cache-regression-check-unique"}]
    first = llm_router.complete("agent_reasoning", msg)
    assert first["provider"] == "mock"

    os.environ["LLM_MODE"] = "replay"
    second = llm_router.complete("agent_reasoning", msg)
    assert second["cache_hit"] is True
    assert second["provider"] == "mock"
    os.environ["LLM_MODE"] = "mock"
