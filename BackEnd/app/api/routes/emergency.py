from fastapi import APIRouter, Query
from pydantic import BaseModel
from typing import Optional
from app.services.hospital import find_nearest_hospitals, get_address_from_coords
from app.services.twilio import send_dispatch_sms
from app.core.socket import sio

router = APIRouter()

class EmergencyDispatch(BaseModel):
    session_id: str
    lat: float
    lon: float
    distress_type: str

class CancelEmergency(BaseModel):
    session_id: str

@router.get("/hospitals")
async def get_hospitals(
    lat: float = Query(...),
    lon: float = Query(...)
):
    print(f"[HospitalFinder] Searching near {lat}, {lon}")
    hospitals = await find_nearest_hospitals(lat, lon)
    print(f"[HospitalFinder] Found: {len(hospitals)}")
    return {"hospitals": hospitals}

@router.post("/dispatch")
async def dispatch_emergency(body: EmergencyDispatch):
    print(f"[Emergency] Dispatching for session {body.session_id}")
    hospitals = await find_nearest_hospitals(body.lat, body.lon)
    address = await get_address_from_coords(body.lat, body.lon)
    nearest = hospitals[0] if hospitals else {}

    send_dispatch_sms(
        distress_type=body.distress_type,
        address=address,
        nearest_hospital=nearest,
        session_id=body.session_id
    )

    await sio.emit("emergency_dispatched", {
        "session_id": body.session_id,
        "hospitals": hospitals,
        "address": address
    })

    return {"status": "dispatched", "hospitals": hospitals, "address": address}

@router.post("/cancel")
async def cancel_emergency(body: CancelEmergency):
    print(f"[Emergency] Cancelled for session {body.session_id}")
    await sio.emit("emergency_cancelled", {"session_id": body.session_id})
    return {"status": "cancelled", "session_id": body.session_id}

@router.get("/")
async def get_emergency_status():
    return {"status": "emergency route active"}