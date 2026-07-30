from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from app.agents.graph import eldercare_graph
from app.agents.state import ElderCareState
from app.services.motion import get_motion_detector
import json
import asyncio
import time

router = APIRouter()
active_sessions: dict[str, dict] = {}

@router.websocket("/ws/{session_id}")
async def video_stream(websocket: WebSocket, session_id: str):
    await websocket.accept()
    active_sessions[session_id] = {
        "websocket": websocket,
        "analyzing": False,
        "last_analysis_time": 0,
        "patient_id": None  # Will be set from first message
    }
    detector = get_motion_detector(session_id)
    print(f"Stream started: {session_id}")

    try:
        while True:
            data = await websocket.receive_text()
            message = json.loads(data)

            # Accept patient_id registration message
            if message["type"] == "register":
                patient_id = message.get("patient_id")
                active_sessions[session_id]["patient_id"] = patient_id
                print(f"[Stream] Session {session_id} registered for patient {patient_id}")
                continue

            if message["type"] == "frame":
                frame_b64 = message["data"]
                frame_bytes = detector.decode_base64_frame(frame_b64)
                should_analyze, motion_score = detector.should_analyze(frame_bytes)

                await websocket.send_text(json.dumps({
                    "type": "motion_score",
                    "score": motion_score,
                    "analyzing": should_analyze
                }))

                session = active_sessions.get(session_id, {})
                now = time.time()
                time_since_last = now - session.get("last_analysis_time", 0)

                if (should_analyze
                        and not session.get("analyzing")
                        and time_since_last >= 3.0):

                    active_sessions[session_id]["analyzing"] = True
                    active_sessions[session_id]["last_analysis_time"] = now
                    asyncio.create_task(
                        run_analysis(
                            session_id,
                            frame_b64,
                            websocket,
                            session.get("patient_id")
                        )
                    )

    except WebSocketDisconnect:
        print(f"Stream ended: {session_id}")
        active_sessions.pop(session_id, None)

async def run_analysis(
    session_id: str,
    frame_b64: str,
    websocket: WebSocket,
    patient_id: str = None
):
    try:
        initial_state: ElderCareState = {
            "session_id": session_id,
            "frame_b64": frame_b64,
            "patient_id": patient_id,
            "analysis_result": None,
            "routing_decision": None,
            "alert_sent": False,
            "alert_db_id": None,
            "error": None
        }

        final_state = await eldercare_graph.ainvoke(initial_state)
        result = final_state.get("analysis_result")
        routing = final_state.get("routing_decision")

        print(f"[Graph Complete] session={session_id} routing={routing} patient={patient_id}")

        if session_id in active_sessions and result:
            try:
                await websocket.send_text(json.dumps({
                    "type": "analysis_result",
                    "session_id": session_id,
                    "result": result,
                    "routing": routing
                }))
            except Exception:
                pass

    except Exception as e:
        print(f"[Graph Error] {e}")
    finally:
        if session_id in active_sessions:
            active_sessions[session_id]["analyzing"] = False