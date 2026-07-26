from pydantic_settings import BaseSettings

class Settings(BaseSettings):
    # App
    APP_NAME: str = "ElderCare AI"
    DEBUG: bool = True
    
    # Supabase
    SUPABASE_URL: str
    SUPABASE_KEY: str
    SUPABASE_SERVICE_ROLE_KEY: str
    
    # AI
    GROQ_API_KEY: str
    GEMINI_API_KEY: str
    OPENROUTER_API_KEY: str =""
    
    # Redis
    REDIS_URL: str = "redis://localhost:6379"
    
    # Twilio
    TWILIO_ACCOUNT_SID: str
    TWILIO_AUTH_TOKEN: str
    TWILIO_PHONE: str
    PATIENT_NAME: str
    EMERGENCY_CONTACT_1_PHONE: str  # Add this line with the others
    EMERGENCY_CONTACT_2_PHONE: str
    AMBULANCE_PHONE: str
    # CORS
    FRONTEND_URL: str = "http://localhost:5173"

    class Config:
        env_file = ".env"

settings = Settings()