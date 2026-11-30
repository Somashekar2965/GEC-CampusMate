from pathlib import Path
import os

try:
    from dotenv import load_dotenv
    # Load .env from the project root (parent of backend/)
    load_dotenv(dotenv_path=Path(__file__).resolve().parent.parent / ".env")
except Exception:
    # dotenv not installed or failed to load - fall back to os.environ only
    pass

BASE_DIR = Path(__file__).resolve().parent.parent
BACKEND_DIR = Path(__file__).resolve().parent

DOCUMENTS_DIR = BACKEND_DIR / "data" / "documents"
DOCUMENTS_DIR.mkdir(parents=True, exist_ok=True)

CHROMA_DIR = BACKEND_DIR / "data" / "chroma"
CHROMA_DIR.mkdir(parents=True, exist_ok=True)

SYSTEM_NAME = "CampusMate"
COLLEGE_NAME = "Government Engineering College, Hassan"
COLLEGE_CODE = "4GH"  # VTU code
ADMIN_PASSWORD = os.getenv("ADMIN_PASSWORD", "")

STATIC_DIR = BASE_DIR / "static"
STATIC_DIR.mkdir(parents=True, exist_ok=True)

VTU_NOTIFICATIONS_URL = os.getenv("VTU_NOTIFICATIONS_URL", "https://vtucircle.com/").strip() or "https://vtucircle.com/"