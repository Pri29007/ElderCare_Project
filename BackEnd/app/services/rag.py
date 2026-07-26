from supabase import create_client
from app.core.config import settings
import httpx
import json

supabase = create_client(settings.SUPABASE_URL, settings.SUPABASE_KEY)

async def get_patient_context(patient_id: str = None) -> str:
    try:
        query = supabase.table("patients").select(
            "name, conditions, mobility, blood_group, "
            "emergency_contact_1_name, emergency_contact_1_phone, "
            "emergency_contact_2_name, emergency_contact_2_phone"
        )

        if patient_id:
            query = query.eq("id", patient_id)

        result = query.limit(1).execute()

        if not result.data:
            return ""

        p = result.data[0]
        context = f"""
PATIENT MEDICAL CONTEXT:
- Name: {p.get('name', 'Unknown')}
- Blood Group: {p.get('blood_group', 'Unknown')}
- Known Conditions: {p.get('conditions', 'None recorded')}
- Mobility: {p.get('mobility', 'Unknown')}
- Emergency Contact 1: {p.get('emergency_contact_1_name')} ({p.get('emergency_contact_1_phone')})
- Emergency Contact 2: {p.get('emergency_contact_2_name', 'None')}

Use this context to improve your distress assessment.
        """.strip()

        return context

    except Exception as e:
        print(f"[RAG] Error: {e}")
        return ""

async def get_alert_history_context() -> str:
    """Get recent alert patterns to inform current analysis"""
    try:
        result = supabase.table("alerts").select(
            "distress_type, confidence, timestamp"
        ).order(
            "timestamp", desc=True
        ).limit(5).execute()

        if not result.data:
            return ""

        alerts = result.data
        fall_count = sum(1 for a in alerts if a.get('distress_type') == 'fall')

        if fall_count == 0:
            return ""

        return f"\nRECENT HISTORY: {fall_count} fall(s) detected in last {len(alerts)} events. Patient may be at elevated risk."

    except Exception as e:
        print(f"[RAG] Alert history error: {e}")
        return ""