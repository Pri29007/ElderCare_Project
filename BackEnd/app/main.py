from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import socketio
import os
from app.core.config import settings
from app.core.socket import sio
from app.api.routes import stream, alerts, emergency, medical, patient
# FastAPI app
app = FastAPI(title=settings.APP_NAME)

app.include_router(patient.router, prefix="/api/patient", tags=["patient"])
# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        settings.FRONTEND_URL,
        "http://localhost:5173",
        "http://localhost:3000"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount Socket.IO
socket_app = socketio.ASGIApp(sio, other_asgi_app=app)

# Routes
app.include_router(stream.router, prefix="/api/stream", tags=["stream"])
app.include_router(alerts.router, prefix="/api/alerts", tags=["alerts"])
app.include_router(emergency.router, prefix="/api/emergency", tags=["emergency"])
app.include_router(medical.router, prefix="/api/medical", tags=["medical"])

@app.get("/")
async def root():
    return {"status": "ElderCare AI Backend Running"}

@app.get("/health")
async def health():
    return {"status": "healthy"}

# Export socket_app for Railway (use this as entrypoint)
main_app = socket_app