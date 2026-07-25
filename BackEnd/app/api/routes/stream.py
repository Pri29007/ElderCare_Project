from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from app.core.socket import sio
from app.services.motion import get_motion_detector
from app.agents.graph import eldercare_graph
from app.agents.state import ElderCareState
import json
import asyncio

router = APIRouter()
active_sessions: dict[str, dict] = {}

@router.websocket("/ws/{session_id}")
async def video_stream(websocket: WebSocket, session_id: str):
    await websocket.accept()
    active_sessions[session_id] = {"websocket": websocket, "analyzing": False}
    detector = get_motion_detector(session_id)
    
    print(f"Stream started: {session_id}")
    
    try:
        while True:
            data = await websocket.receive_text()
            message = json.loads(data)
            
            if message["type"] == "frame":
                frame_b64 = message["data"]
                frame_bytes = detector.decode_base64_frame(frame_b64)
                should_analyze, motion_score = detector.should_analyze(frame_bytes)
                
                await websocket.send_text(json.dumps({
                    "type": "motion_score",
                    "score": motion_score,
                    "analyzing": should_analyze
                }))
                
                if should_analyze and not active_sessions[session_id]["analyzing"]:
                    active_sessions[session_id]["analyzing"] = True
                    asyncio.create_task(
                        run_analysis(session_id, frame_b64, websocket)
                    )
    
    except WebSocketDisconnect:
        print(f"Stream ended: {session_id}")
        active_sessions.pop(session_id, None)

async def run_analysis(session_id: str, frame_b64: str, websocket: WebSocket):
    """Run frame through the full LangGraph pipeline"""
    try:
        # Build initial state
        initial_state: ElderCareState = {
            "session_id": session_id,
            "frame_b64": frame_b64,
            "analysis_result": None,
            "routing_decision": None,
            "alert_sent": False,
            "error": None
        }
        
        # Run through LangGraph
        final_state = await eldercare_graph.ainvoke(initial_state)
        
        result = final_state.get("analysis_result")
        routing = final_state.get("routing_decision")
        
        print(f"[Graph Complete] session={session_id} routing={routing}")
        
        # Send result back to frontend if websocket still open
        if session_id in active_sessions and result:
            try:
                await websocket.send_text(json.dumps({
                    "type": "analysis_result",
                    "session_id": session_id,
                    "result": result,
                    "routing": routing
                }))
            except Exception:
                pass  # Websocket closed, ignore
    
    except Exception as e:
        print(f"[Graph Error] {e}")
    
    finally:
        if session_id in active_sessions:
            active_sessions[session_id]["analyzing"] = False