from supabase import create_client
from app.core.config import settings
from datetime import datetime, timedelta

supabase = create_client(settings.SUPABASE_URL, settings.SUPABASE_KEY)

async def get_weekly_pattern(patient_id: str = None) -> dict:
    try:
        week_ago = (datetime.utcnow() - timedelta(days=7)).isoformat()
        query = supabase.table("alerts").select(
            "distress_type, urgency, confidence, timestamp"
        ).gte("timestamp", week_ago)

        # Filter by patient if provided
        if patient_id:
            query = query.eq("patient_id", patient_id)

        result = query.execute()
        alerts = result.data or []

        falls = [a for a in alerts if a.get('distress_type') == 'fall']
        high_urgency = [a for a in alerts if a.get('urgency') in ['high', 'critical']]
        avg_confidence = (
            sum(a.get('confidence', 0) for a in alerts) / len(alerts)
        ) if alerts else 0

        recent_3_days = [
            a for a in falls
            if a.get('timestamp', '') > (
                datetime.utcnow() - timedelta(days=3)
            ).isoformat()
        ]

        pattern = {
            "total_alerts_week": len(alerts),
            "falls_this_week": len(falls),
            "falls_last_3_days": len(recent_3_days),
            "high_urgency_events": len(high_urgency),
            "avg_confidence": round(avg_confidence, 2),
            "risk_level": _calculate_risk(len(falls), len(recent_3_days))
        }

        print(f"[Memory] Weekly pattern for patient {patient_id}: {pattern}")
        return pattern

    except Exception as e:
        print(f"[Memory] Error: {e}")
        return {
            "total_alerts_week": 0, "falls_this_week": 0,
            "falls_last_3_days": 0, "high_urgency_events": 0,
            "avg_confidence": 0, "risk_level": "normal"
        }

def _calculate_risk(falls_week: int, falls_3_days: int) -> str:
    if falls_3_days >= 3 or falls_week >= 7:
        return "critical"
    elif falls_3_days >= 2 or falls_week >= 4:
        return "elevated"
    elif falls_week >= 2:
        return "moderate"
    return "normal"

async def should_escalate_urgency(
    current_urgency: str,
    distress_type: str
) -> tuple[str, str]:
    """
    Based on weekly pattern, decide if we should escalate urgency.
    Returns (new_urgency, reason)
    """
    pattern = await get_weekly_pattern()
    risk = pattern["risk_level"]

    if distress_type == "fall" and risk == "critical":
        return "critical", f"Escalated: {pattern['falls_this_week']} falls this week"
    elif distress_type == "fall" and risk == "elevated":
        if current_urgency == "none":
            return "high", f"Escalated: {pattern['falls_last_3_days']} falls in 3 days"
    return current_urgency, ""