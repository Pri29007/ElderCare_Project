from supabase import create_client
from app.core.config import settings
import base64

supabase = create_client(settings.SUPABASE_URL, settings.SUPABASE_KEY)

async def save_alert(
    session_id: str,
    distress_type: str,
    confidence: float,
    description: str,
    urgency: str,
    patient_id: str = None,
    video_url: str = None
) -> dict:
    try:
        result = supabase.table("alerts").insert({
            "session_id": session_id,
            "patient_id": patient_id,  # Now properly passed
            "distress_type": distress_type,
            "confidence": confidence,
            "description": description,
            "urgency": urgency,
            "outcome": "pending",
            "video_url": video_url
        }).execute()
        print(f"[DB] Alert saved with patient_id: {patient_id}")
        return result.data[0] if result.data else None
    except Exception as e:
        print(f"[DB] Save alert error: {e}")
        return None

async def update_alert_outcome(alert_id: str, outcome: str) -> dict:
    """Update alert with outcome — called/safe/dispatched"""
    try:
        result = supabase.table("alerts").update({
            "outcome": outcome
        }).eq("id", alert_id).execute()
        return result.data[0] if result.data else None
    except Exception as e:
        print(f"[DB] Update outcome error: {e}")
        return None

async def get_alerts(patient_id: str = None, limit: int = 50) -> list:
    """Get alerts from DB"""
    try:
        query = supabase.table("alerts").select("*").order("timestamp", desc=True).limit(limit)
        if patient_id:
            query = query.eq("patient_id", patient_id)
        result = query.execute()
        return result.data or []
    except Exception as e:
        print(f"[DB] Get alerts error: {e}")
        return []

async def get_patient(patient_id: str = None) -> dict:
    """Get patient data"""
    try:
        query = supabase.table("patients").select("*")
        if patient_id:
            query = query.eq("id", patient_id)
        result = query.limit(1).execute()
        return result.data[0] if result.data else None
    except Exception as e:
        print(f"[DB] Get patient error: {e}")
        return None

async def upload_video(video_bytes: bytes, filename: str) -> str:
    """Upload emergency video to Supabase storage"""
    try:
        result = supabase.storage.from_("emergency-videos").upload(
            path=filename,
            file=video_bytes,
            file_options={"content-type": "video/webm"}
        )
        url = supabase.storage.from_("emergency-videos").get_public_url(filename)
        return url
    except Exception as e:
        print(f"[DB] Video upload error: {e}")
        return None

async def upload_medical_report(
    file_bytes: bytes,
    filename: str,
    patient_id: str
) -> dict:
    """Upload PDF to storage and save record"""
    try:
        path = f"{patient_id}/{filename}"
        supabase.storage.from_("medical-reports").upload(
            path=path,
            file=file_bytes,
            file_options={"content-type": "application/pdf"}
        )
        url = supabase.storage.from_("medical-reports").get_public_url(path)
        
        result = supabase.table("medical_reports").insert({
            "patient_id": patient_id,
            "file_name": filename,
            "file_url": url
        }).execute()
        return result.data[0] if result.data else None
    except Exception as e:
        print(f"[DB] Report upload error: {e}")
        return None

async def get_medical_reports(patient_id: str) -> list:
    try:
        result = supabase.table("medical_reports").select("*").eq(
            "patient_id", patient_id
        ).order("uploaded_at", desc=True).execute()
        return result.data or []
    except Exception as e:
        print(f"[DB] Get reports error: {e}")
        return []