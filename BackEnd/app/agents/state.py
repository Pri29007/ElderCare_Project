from typing import TypedDict, Optional

class ElderCareState(TypedDict):
    session_id: str
    frame_b64: str
    patient_id: Optional[str]
    analysis_result: Optional[dict]
    routing_decision: Optional[str]
    alert_sent: bool
    alert_db_id: Optional[str]
    error: Optional[str]