from twilio.rest import Client
from app.core.config import settings

client = Client(settings.TWILIO_ACCOUNT_SID, settings.TWILIO_AUTH_TOKEN)

def send_emergency_sms(distress_type, confidence, description, urgency, session_id):
    message_body = f"""
🚨 ELDERCARE EMERGENCY 🚨
Patient: {settings.PATIENT_NAME}
Type: {distress_type} | Urgency: {urgency.upper()}
Confidence: {int(confidence * 100)}%
Details: {description}
⏱ Auto-dispatch in 3 minutes if not cancelled.
    """.strip()

    # Contact 1 — family member
    for number in [settings.EMERGENCY_CONTACT_1_PHONE]:
        try:
            msg = client.messages.create(
                body=message_body,
                from_=settings.TWILIO_PHONE,
                to=number
            )
            print(f"[Twilio] SMS to contact 1: {msg.sid}")
        except Exception as e:
            print(f"[Twilio] Contact 1 failed: {e}")

def send_dispatch_sms(distress_type, address, nearest_hospital, session_id):
    family_msg = f"""
🚑 EMERGENCY DISPATCHED
Patient: {settings.PATIENT_NAME}
Location: {address}
Nearest Hospital: {nearest_hospital.get('name', 'Unknown')} ({nearest_hospital.get('distance_km', '?')} km)
Incident: {distress_type}
    """.strip()

    hospital_msg = f"""
🏥 MEDICAL EMERGENCY INCOMING
Patient Name: {settings.PATIENT_NAME}
Condition: {distress_type}
ETA Location: {address}
Please prepare emergency ward.
    """.strip()

    # Contact 1 — family
    try:
        client.messages.create(body=family_msg, from_=settings.TWILIO_PHONE, to=settings.EMERGENCY_CONTACT_1_PHONE)
    except Exception as e:
        print(f"[Twilio] Family dispatch failed: {e}")

    # Contact 2 — hospital/on-call
    try:
        client.messages.create(body=hospital_msg, from_=settings.TWILIO_PHONE, to=settings.EMERGENCY_CONTACT_2_PHONE)
        print("[Twilio] Hospital notified")
    except Exception as e:
        print(f"[Twilio] Hospital dispatch failed: {e}")