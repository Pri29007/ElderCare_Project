from fastapi import APIRouter, UploadFile, File, Form
from app.services.database import (
    upload_medical_report, get_medical_reports,
    update_alert_outcome, get_alerts
)

router = APIRouter()

@router.post("/upload")
async def upload_report(
    file: UploadFile = File(...),
    patient_id: str = Form(...)
):
    contents = await file.read()
    result = await upload_medical_report(
        file_bytes=contents,
        filename=file.filename,
        patient_id=patient_id
    )
    return {"status": "uploaded", "report": result}

@router.get("/reports/{patient_id}")
async def list_reports(patient_id: str):
    reports = await get_medical_reports(patient_id)
    return {"reports": reports}

@router.patch("/alerts/{alert_id}/outcome")
async def set_outcome(alert_id: str, outcome: str):
    """Called when user clicks I'm Safe or Call Now"""
    result = await update_alert_outcome(alert_id, outcome)
    return {"status": "updated", "alert": result}

@router.get("/alerts")
async def list_alerts(patient_id: str = None):
    alerts = await get_alerts(patient_id)
    return {"alerts": alerts}