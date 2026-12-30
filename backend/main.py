import time
import asyncio
import json
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from fastapi import FastAPI, Depends, Query, Request, HTTPException
from fastapi.responses import StreamingResponse
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from sqlalchemy.orm import Session
from backend.database import get_db, init_db, SessionLocal
from backend.models import ProductModel, InventoryModel, OrderModel, ReturnModel, ReviewModel, ApprovalQueueModel
from backend.repositories import (
    ProductRepository, InventoryRepository, OrderRepository, ReturnRepository,
    ReviewRepository, EventRepository, AuditRepository, ApprovalRepository
)
from seed.seed import seed_database
from backend.engine import engine, SentinelGuard, load_policies
from backend.llm_router import llm_router


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    db = SessionLocal()
    try:
        if db.query(ProductModel).count() == 0:
            seed_database()
    finally:
        db.close()
    yield


app = FastAPI(title="CommerceOS", version="0.1.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


class DecisionPayload(BaseModel):
    decision: str


DECISION_STATUS_MAP = {
    "approve": "approved",
    "reject": "rejected",
    "rollback": "rolled_back",
}


@app.get("/api/health")
def health():
    return {"status": "ok", "service": "commerceos-backend", "version": "0.1.0"}


@app.get("/llm/status")
def llm_status():
    return llm_router.get_status()


@app.get("/api/policies")
def get_policies():
    return load_policies()


@app.get("/api/summary")
def get_summary(db: Session = Depends(get_db)):
    policies = load_policies()
    margin_floor = policies["profit_guard"]["margin_floor"]
    products = ProductRepository.get_all(db)
    dead_stock = db.query(InventoryModel).filter(InventoryModel.age_days >= 45).count()
    thin_margin = sum(1 for p in products if p.margin < margin_floor)
    risky_cod = db.query(OrderModel).filter(OrderModel.payment_method == "COD", OrderModel.status == "rto_risk").count()
    tight_returns = db.query(ReturnModel).filter(ReturnModel.reason_text == "tight shoulders").count()
    suspicious_reviews = db.query(ReviewModel).filter(ReviewModel.is_suspicious.is_(True)).count()
    pending_approvals = db.query(ApprovalQueueModel).filter(ApprovalQueueModel.status == "pending").count()
    return {
        "products_count": len(products),
        "dead_stock_count": dead_stock,
        "thin_margin_count": thin_margin,
        "risky_cod_count": risky_cod,
        "tight_shoulders_returns": tight_returns,
        "suspicious_reviews_count": suspicious_reviews,
        "pending_approvals_count": pending_approvals,
        "margin_floor_pct": round(margin_floor * 100, 1),
    }


@app.get("/products")
def get_products(db: Session = Depends(get_db)):
    return ProductRepository.get_all(db)


@app.get("/inventory")
def get_inventory(db: Session = Depends(get_db)):
    return InventoryRepository.get_all(db)


@app.get("/orders")
def get_orders(db: Session = Depends(get_db)):
    return OrderRepository.get_all(db)


@app.get("/returns")
def get_returns(db: Session = Depends(get_db)):
    return ReturnRepository.get_all(db)


@app.get("/reviews")
def get_reviews(db: Session = Depends(get_db)):
    return ReviewRepository.get_all(db)


@app.get("/events")
def get_events(db: Session = Depends(get_db)):
    return EventRepository.get_all(db)


@app.get("/api/activities")
def get_activities():
    return list(reversed(engine.activities[-50:]))


@app.get("/api/approval-queue")
def get_approval_queue(db: Session = Depends(get_db)):
    return ApprovalRepository.get_all(db)


@app.post("/api/approval-queue/{proposal_id}/decide")
def decide_approval(proposal_id: str, body: DecisionPayload, db: Session = Depends(get_db)):
    new_status = DECISION_STATUS_MAP.get(body.decision.lower())
    if not new_status:
        raise HTTPException(status_code=400, detail="decision must be approve, reject, or rollback")

    item = ApprovalRepository.update_status(db, proposal_id, new_status)
    if not item:
        raise HTTPException(status_code=404, detail=f"Proposal {proposal_id} not found")

    result = {
        "proposal_id": item.proposal_id,
        "agent": item.agent,
        "action_type": item.action_type,
        "payload": item.payload,
        "status": item.status,
        "created_at": item.created_at.isoformat() if item.created_at else None,
    }
    audit = AuditRepository.log(
        db,
        action=f"PROPOSAL_{new_status.upper()}",
        agent="Sentinel",
        details=f"{result['proposal_id']} ({result['action_type']}) from {result['agent']} marked {new_status}.",
        status=new_status,
    )
    engine.log_activity(
        agent="Sentinel",
        read=[f"approval_queue.{proposal_id}"],
        wrote=[f"audit_log.{audit.id}"],
        handed_off_to="None",
        reasoning=f"Human operator marked {proposal_id} as {new_status}.",
        provider="mock",
        model="mock-model",
        latency_ms=4,
    )
    return result


@app.get("/api/audit-log")
def get_audit_log(db: Session = Depends(get_db)):
    return AuditRepository.get_all(db)


@app.post("/demo/reset")
def demo_reset():
    start_time = time.time()
    seed_database()
    engine.activities.clear()
    duration = time.time() - start_time
    return {"status": "success", "message": "Database reset successfully", "duration_seconds": round(duration, 4)}


@app.post("/demo/simulate-returns")
def simulate_returns(n: int = Query(5, ge=1, le=50), db: Session = Depends(get_db)):
    payload = {"simulated_returns_count": n}
    event = EventRepository.create(
        db,
        event_type="SIMULATE_RETURNS",
        source_agent="Fulfillment & CX",
        payload=json.dumps(payload),
    )
    engine.log_activity(
        agent="Fulfillment & CX",
        read=["orders", "returns"],
        wrote=[f"events.{event.id}"],
        handed_off_to="Sentinel",
        reasoning=f"Simulated {n} incoming return requests citing fit and sizing checks.",
        provider="mock",
        model="mock-model",
        latency_ms=8,
    )
    return {"status": "success", "simulated_returns": n, "event_id": event.id}


@app.post("/demo/age-inventory")
def age_inventory(days: int = Query(7, ge=1, le=365), db: Session = Depends(get_db)):
    db.query(InventoryModel).update({InventoryModel.age_days: InventoryModel.age_days + days})
    db.commit()
    payload = {"added_days": days}
    event = EventRepository.create(
        db,
        event_type="AGE_INVENTORY",
        source_agent="Ops & Pricing",
        payload=json.dumps(payload),
    )
    engine.log_activity(
        agent="Ops & Pricing",
        read=["inventory"],
        wrote=[f"inventory.age_days+{days}", f"events.{event.id}"],
        handed_off_to="Merchant Co-Pilot",
        reasoning=f"Aged store inventory by {days} days to surface slow-moving SKU clearance candidates.",
        provider="mock",
        model="mock-model",
        latency_ms=9,
    )
    return {"status": "success", "inventory_aged_by_days": days, "event_id": event.id}


@app.post("/event-bus/publish")
async def publish_event(data: dict):
    event_type = data.get("event_type", "search")
    source_agent = data.get("source_agent", "Storefront")
    payload = data.get("payload", {})
    result = await engine.broadcast_event(event_type, source_agent, payload)
    return {"status": "success", "routed": result}


@app.post("/sentinel/evaluate-price")
def evaluate_price(data: dict, db: Session = Depends(get_db)):
    sku = str(data.get("sku", "SKU-TEST"))
    cost = float(data.get("cost", 50.0))
    proposed_price = float(data.get("proposed_price", 55.0))
    raw_orig = data.get("original_price")
    original_price = float(raw_orig) if raw_orig is not None else None
    evaluation = SentinelGuard.evaluate_price_change(sku, cost, proposed_price, original_price)

    AuditRepository.log(
        db,
        action="PRICE_EVALUATED",
        agent="Sentinel",
        details=f"{sku}: {evaluation['decision']} — {evaluation['reason']}",
        status=evaluation["decision"].lower(),
    )
    engine.log_activity(
        agent="Sentinel",
        read=[f"products.{sku}", "policies.yaml"],
        wrote=[f"audit_log.{sku}"],
        handed_off_to="Human" if evaluation["decision"] == "BLOCK" else "None",
        reasoning=evaluation["reason"],
        provider="mock",
        model="mock-model",
        latency_ms=5,
    )
    return evaluation


@app.post("/sentinel/evaluate-refund")
def evaluate_refund(data: dict):
    amount = float(data.get("amount", 50.0))
    return SentinelGuard.evaluate_refund(amount)


@app.post("/sentinel/evaluate-fraud")
def evaluate_fraud(data: dict):
    rto_risk = float(data.get("rto_risk", 0.1))
    is_suspicious = bool(data.get("is_suspicious", False))
    return SentinelGuard.evaluate_fraud(rto_risk, is_suspicious)


async def _create_sse_response(request: Request):
    loop = asyncio.get_running_loop()
    q: asyncio.Queue = asyncio.Queue()
    engine.add_subscriber(loop, q)

    async def event_generator():
        try:
            connected = {"status": "connected", "timestamp": datetime.now(timezone.utc).isoformat()}
            yield f"data: {json.dumps(connected)}\n\n"
            while True:
                if await request.is_disconnected():
                    break
                try:
                    activity = await asyncio.wait_for(q.get(), timeout=15.0)
                    yield f"data: {json.dumps(activity)}\n\n"
                except asyncio.TimeoutError:
                    yield f"data: {json.dumps({'ping': True})}\n\n"
        finally:
            engine.remove_subscriber(q)

    return StreamingResponse(event_generator(), media_type="text/event-stream")


@app.get("/stream")
async def sse_stream(request: Request):
    return await _create_sse_response(request)


@app.get("/api/events/stream")
async def api_events_stream(request: Request):
    return await _create_sse_response(request)
