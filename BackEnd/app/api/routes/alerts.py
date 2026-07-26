from fastapi import APIRouter
from pydantic import BaseModel
from datetime import datetime
from typing import Optional

router = APIRouter()

# In-memory for Day 1 (Supabase in Week 3)
alerts_store = []

class Alert(BaseModel):
    session_id: str
    distress_type: str
    confidence: float
    description: str
    urgency: str
    timestamp: Optional[str] = None

@router.post("/")
async def create_alert(alert: Alert):
    alert_dict = alert.dict()
    alert_dict["timestamp"] = datetime.utcnow().isoformat()
    alert_dict["id"] = len(alerts_store) + 1
    alerts_store.append(alert_dict)
    return alert_dict

@router.get("/")
async def get_alerts():
    return {"alerts": alerts_store[-50:]}  # Last 50 alerts

@router.get("/active")
async def get_active_alerts():
    # Alerts in last 10 minutes
    return {"alerts": [a for a in alerts_store if a.get("urgency") in ["high", "critical"]]}
@router.get("/test-memory")
async def test_memory(patient_id: str= None):
    from app.services.memory import get_weekly_pattern
    from app.services.rag import get_patient_context
    pattern = await get_weekly_pattern(patient_id=patient_id)
    context = await get_patient_context(patient_id=patient_id)
    return {
        "pattern": pattern,
        "patient_context_preview": context[:300] if context else "No context"
    }