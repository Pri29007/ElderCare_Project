from app.agents.state import ElderCareState
from app.core.socket import sio
from app.services.twilio import send_emergency_sms
from app.services.database import save_alert
from app.services.memory import should_escalate_urgency, get_weekly_pattern
from supabase import create_client
from app.core.config import settings
from datetime import datetime
import asyncio

supabase = create_client(settings.SUPABASE_URL, settings.SUPABASE_KEY)

def get_first_patient_id() -> str | None:
    """Get the first patient's ID from DB"""
    try:
        result = supabase.table("patients").select("id").limit(1).execute()
        if result.data:
            return result.data[0]["id"]
    except Exception as e:
        print(f"[EmergencyAgent] Could not fetch patient_id: {e}")
    return None

async def emergency_node(state: ElderCareState) -> ElderCareState:
    result = state["analysis_result"]
    print(f"[EmergencyAgent] 🚨 EMERGENCY for session {state['session_id']}")

    urgency = result.get("urgency", "high")
    distress_type = result.get("distress_type", "fall")
    new_urgency, escalation_reason = await should_escalate_urgency(urgency, distress_type)

    if escalation_reason:
        print(f"[EmergencyAgent] Urgency escalated: {escalation_reason}")
        result = {**result, "urgency": new_urgency}

    pattern = await get_weekly_pattern()

    # Get patient_id
    patient_id = get_first_patient_id()
    print(f"[EmergencyAgent] Saving alert with patient_id: {patient_id}")

    try:
        alert_record = await save_alert(
            session_id=state["session_id"],
            distress_type=distress_type,
            confidence=result.get("confidence"),
            description=result.get("description"),
            urgency=new_urgency,
            patient_id=patient_id
        )
        db_id = alert_record["id"] if alert_record else None
    except Exception as e:
        print(f"[EmergencyAgent] DB save failed: {e}")
        db_id = None

    alert = {
        "db_id": db_id,
        "session_id": state["session_id"],
        "distress_type": distress_type,
        "confidence": result.get("confidence"),
        "description": result.get("description"),
        "urgency": new_urgency,
        "timestamp": datetime.utcnow().isoformat(),
        "outcome": "pending",
        "weekly_falls": pattern.get("falls_this_week", 0),
        "risk_level": pattern.get("risk_level", "normal")
    }

    await sio.emit("distress_alert", {
        "session_id": state["session_id"],
        "result": result,
        "alert": alert,
        "pattern": pattern
    })

    asyncio.create_task(send_sms_async(result, state["session_id"], pattern))
    return {**state, "alert_sent": True, "alert_db_id": db_id}

async def send_sms_async(result: dict, session_id: str, pattern: dict):
    loop = asyncio.get_event_loop()
    extra_context = ""
    if pattern.get("falls_this_week", 0) > 1:
        extra_context = f" NOTE: {pattern['falls_this_week']} falls this week."
    await loop.run_in_executor(
        None,
        lambda: send_emergency_sms(
            distress_type=result.get("distress_type", "unknown"),
            confidence=result.get("confidence", 0),
            description=result.get("description", "") + extra_context,
            urgency=result.get("urgency", "high"),
            session_id=session_id
        )
    )

async def monitor_node(state: ElderCareState) -> ElderCareState:
    result = state["analysis_result"]
    patient_id = get_first_patient_id()
    try:
        await save_alert(
            session_id=state["session_id"],
            distress_type=result.get("distress_type"),
            confidence=result.get("confidence"),
            description=result.get("description"),
            urgency="low",
            patient_id=patient_id
        )
    except Exception as e:
        print(f"[MonitorAgent] DB save failed: {e}")

    await sio.emit("monitor_alert", {
        "session_id": state["session_id"],
        "result": result,
        "message": "Possible distress — please check the feed"
    })
    return {**state, "alert_sent": True}

async def normal_node(state: ElderCareState) -> ElderCareState:
    return {**state, "alert_sent": False}