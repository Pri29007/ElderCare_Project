import uvicorn

if __name__ == "__main__":
    uvicorn.run(
        "app.main:main_app",
        host="0.0.0.0",
        port=8000,
        reload=True,
        reload_dirs=["app"],  # Only watch app folder, not venv
    )