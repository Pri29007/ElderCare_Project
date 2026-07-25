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