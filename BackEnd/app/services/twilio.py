from twilio.rest import Client
from app.core.config import settings

client = Client(settings.TWILIO_ACCOUNT_SID, settings.TWILIO_AUTH_TOKEN)

def send_emergency_sms(distress_type, confidence, description, urgency, session_id):
    """Alert family contact 1"""
    message_body = f"""
🚨 ELDERCARE EMERGENCY ALERT
Patient: {settings.PATIENT_NAME}
Type: {distress_type} | Urgency: {urgency.upper()}
Confidence: {int(confidence * 100)}%
Details: {description}
⏱️ Auto-dispatch in 3 minutes if not cancelled.
    """.strip()

    try:
        msg = client.messages.create(
            body=message_body,
            from_=settings.TWILIO_PHONE,
            to=settings.EMERGENCY_CONTACT_1_PHONE
        )
        print(f"[Twilio] SMS to contact 1: {msg.sid}")
    except Exception as e:
        print(f"[Twilio] Contact 1 failed: {e}")

def send_dispatch_sms(distress_type, address, nearest_hospital, session_id):
    """Called when timer expires or Call Now clicked"""

    # Message to family
    family_msg = f"""
🚑 EMERGENCY DISPATCHED
Patient: {settings.PATIENT_NAME}
Location: {address}
Nearest Hospital: {nearest_hospital.get('name', 'Unknown')} ({nearest_hospital.get('distance_km', '?')} km)
Incident: {distress_type}
Ambulance has been notified.
    """.strip()

    # Message to ambulance
    ambulance_msg = f"""
🏥 MEDICAL EMERGENCY — PLEASE RESPOND
Patient Name: {settings.PATIENT_NAME}
Incident: {distress_type.replace('_', ' ').upper()}
Address: {address}
Nearest Hospital: {nearest_hospital.get('name', 'Unknown')}
Please dispatch ambulance immediately.
    """.strip()

    # Send to family contact 1
    try:
        msg = client.messages.create(
            body=family_msg,
            from_=settings.TWILIO_PHONE,
            to=settings.EMERGENCY_CONTACT_1_PHONE
        )
        print(f"[Twilio] Family dispatch SMS: {msg.sid}")
    except Exception as e:
        print(f"[Twilio] Family dispatch failed: {e}")

    # Send to family contact 2 if exists
    if settings.EMERGENCY_CONTACT_2_PHONE:
        try:
            msg = client.messages.create(
                body=family_msg,
                from_=settings.TWILIO_PHONE,
                to=settings.EMERGENCY_CONTACT_2_PHONE
            )
            print(f"[Twilio] Contact 2 dispatch SMS: {msg.sid}")
        except Exception as e:
            print(f"[Twilio] Contact 2 dispatch failed: {e}")

    # Send to ambulance
    if settings.AMBULANCE_PHONE:
        try:
            msg = client.messages.create(
                body=ambulance_msg,
                from_=settings.TWILIO_PHONE,
                to=settings.AMBULANCE_PHONE
            )
            print(f"[Twilio] Ambulance notified: {msg.sid}")
        except Exception as e:
            print(f"[Twilio] Ambulance SMS failed: {e}")