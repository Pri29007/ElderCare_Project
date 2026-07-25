from app.agents.state import ElderCareState
from app.services.vision import analyze_frame

async def analyze_node(state: ElderCareState) -> ElderCareState:
    """Node 1: Send frame to AI vision model"""
    print(f"[AnalyzeAgent] Analyzing frame for session {state['session_id']}")
    
    try:
        result = await analyze_frame(state["frame_b64"])
        return {
            **state,
            "analysis_result": result,
            "error": None
        }
    except Exception as e:
        print(f"[AnalyzeAgent] Error: {e}")
        return {
            **state,
            "analysis_result": None,
            "error": str(e)
        }