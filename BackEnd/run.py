import uvicorn
import os

if __name__ == "__main__":
    port = int(os.environ.get("PORT", 8000))
    is_prod = os.environ.get("RAILWAY_ENVIRONMENT") == "production"

    uvicorn.run(
        "app.main:main_app",
        host="0.0.0.0",
        port=port,
        reload=not is_prod,
        reload_dirs=["app"] if not is_prod else None,
        workers=1  # Keep at 1 — Socket.IO needs single worker
    )