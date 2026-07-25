from app.agents.state import ElderCareState
from app.core.socket import sio
from app.services.twilio import send_emergency_sms
from app.services.database import save_alert
from datetime import datetime
import asyncio

async def emergency_node(state: ElderCareState) -> ElderCareState:
    result = state["analysis_result"]
    print(f"[EmergencyAgent] 🚨 EMERGENCY for session {state['session_id']}")

    # Save to Supabase
    alert_record = await save_alert(
        session_id=state["session_id"],
        distress_type=result.get("distress_type"),
        confidence=result.get("confidence"),
        description=result.get("description"),
        urgency=result.get("urgency"),
    )

    alert = {
        "db_id": alert_record["id"] if alert_record else None,
        "session_id": state["session_id"],
        "distress_type": result.get("distress_type"),
        "confidence": result.get("confidence"),
        "description": result.get("description"),
        "urgency": result.get("urgency"),
        "timestamp": datetime.utcnow().isoformat(),
        "outcome": "pending"
    }

    await sio.emit("distress_alert", {
        "session_id": state["session_id"],
        "result": result,
        "alert": alert
    })

    asyncio.create_task(send_sms_async(result, state["session_id"]))

    return {**state, "alert_sent": True, "alert_db_id": alert_record["id"] if alert_record else None}

async def send_sms_async(result: dict, session_id: str):
    loop = asyncio.get_event_loop()
    await loop.run_in_executor(
        None,
        lambda: send_emergency_sms(
            distress_type=result.get("distress_type", "unknown"),
            confidence=result.get("confidence", 0),
            description=result.get("description", ""),
            urgency=result.get("urgency", "high"),
            session_id=session_id
        )
    )

async def monitor_node(state: ElderCareState) -> ElderCareState:
    await sio.emit("monitor_alert", {
        "session_id": state["session_id"],
        "result": state["analysis_result"],
        "message": "Possible distress — please check the feed"
    })
    return {**state, "alert_sent": True}

async def normal_node(state: ElderCareState) -> ElderCareState:
    return {**state, "alert_sent": False}