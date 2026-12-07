import os
from pathlib import Path
from typing import Optional

from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from pydantic import BaseModel

# Load .env from project root or parent directory
try:
    from dotenv import load_dotenv
    env_path = Path(__file__).parent / ".env"
    if not env_path.exists():
        env_path = Path(__file__).parent.parent / ".env"
    load_dotenv(dotenv_path=env_path)
except Exception:
    pass

from backend.config import (
    DOCUMENTS_DIR,
    STATIC_DIR,
    COLLEGE_NAME,
    SYSTEM_NAME,
    COLLEGE_CODE
)
from backend.rag_engine import get_rag
from backend.routers.chat import router as chat_router
from backend.routers.admin import router as admin_router
from backend.routers.directions import router as directions_router
from backend.routers.notifications import router as notifications_router

# Initialize FastAPI application
app = FastAPI(
    title=f"{SYSTEM_NAME} - {COLLEGE_NAME}",
    description="Domain-specific RAG chatbot grounded in official institutional documents for GEC Hassan",
    version="1.0.0"
)
# Initialize shared RAG Engine
rag_engine = get_rag()

# Mount static files
app.mount("/static", StaticFiles(directory=str(STATIC_DIR)), name="static")

# Include modular routers - directions MUST be registered before catch-all/static routes
app.include_router(chat_router)
app.include_router(admin_router)
app.include_router(directions_router, prefix="/api/directions", tags=["directions"])
app.include_router(notifications_router)


@app.get("/")
def read_root():
    """Serve the main student conversational interface."""
    index_file = STATIC_DIR / "index.html"
    if index_file.exists():
        return FileResponse(str(index_file))
    return {"message": "CampusMate backend is running. static/index.html not found.", "status": "ok"}


@app.get("/search-chat")
def read_search_chat():
    """Serve the dedicated Home search chat page (isolated from Student Chat & VTU circulars)."""
    search_chat_file = STATIC_DIR / "search_chat.html"
    if search_chat_file.exists():
        return FileResponse(str(search_chat_file))
    return {"message": "CampusMate search_chat.html not found.", "status": "error"}


@app.get("/health")
def health():
    return {
        "status": "healthy",
        "system": SYSTEM_NAME,
        "college": COLLEGE_NAME,
        "code": COLLEGE_CODE
    }


@app.get("/api/sample-queries")
def get_sample_queries():
    """Provide suggested student questions categorized by institutional domain."""
    return {
        "categories": [
            {
                "category": "Academic Rules & VTU",
                "questions": [
                    "What is the minimum attendance requirement at GEC Hassan?",
                    "What are the passing criteria for CIE and SEE under VTU rules?",
                    "What is the vertical progression/promotion policy?"
                ]
            },
            {
                "category": "Admissions, Fees & Scholarships",
                "questions": [
                    "What scholarships are available and how do I apply for SSP?",
                    "What is the annual fee structure for government quota at GEC Hassan?",
                    "What is the fee waiver under SNQ quota?"
                ]
            },
            {
                "category": "Departments & Placements",
                "questions": [
                    "What branches and laboratories are available at GEC Hassan?",
                    "Which companies visit GEC Hassan for campus placements?",
                    "What is the mandatory VTU internship policy?"
                ]
            },
            {
                "category": "Campus, Facilities & Contacts",
                "questions": [
                    "What facilities are available in the hostel and central library?",
                    "Where is GEC Hassan located and what are the college codes?",
                    "Who are the key administrative contacts and anti-ragging squad?"
                ]
            }
        ]
    }



if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="127.0.0.1", port=8000, reload=True)