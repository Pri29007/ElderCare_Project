from fastapi import APIRouter, Header, HTTPException
from supabase import create_client
from app.core.config import settings

router = APIRouter()

# Service role client — can delete auth users
admin_supabase = create_client(
    settings.SUPABASE_URL,
    settings.SUPABASE_SERVICE_ROLE_KEY  # Add this to .env
)

@router.delete("/{patient_id}")
async def delete_patient(
    patient_id: str,
    authorization: str = Header(None)
):
    try:
        # Delete patient row
        admin_supabase.table("patients").delete().eq("id", patient_id).execute()
        # Delete auth user
        admin_supabase.auth.admin.delete_user(patient_id)
        return {"status": "deleted"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))