#!/usr/bin/env python3
"""Quick test to verify the CampusMate app imports and starts."""

import sys
import os

# Add the Chatbot directory to path
sys.path.insert(0, r"C:\Users\User\Downloads\Domain-Specific-Chatbot-main\Chatbot")

print("Testing imports...")

try:
    from main import app
    print("[OK] main.app imported successfully")
    print(f"   Routes: {len(app.routes)} routes defined")
except Exception as e:
    print(f"[FAIL] main.app import failed: {e}")
    sys.exit(1)

try:
    from backend.config import DOCUMENTS_DIR, STATIC_DIR, COLLEGE_NAME, SYSTEM_NAME, COLLEGE_CODE
    print("[OK] backend.config imported successfully")
    print(f"   COLLEGE_NAME: {COLLEGE_NAME}")
    print(f"   SYSTEM_NAME: {SYSTEM_NAME}")
    print(f"   COLLEGE_CODE: {COLLEGE_CODE}")
except Exception as e:
    print(f"[FAIL] backend.config import failed: {e}")
    sys.exit(1)

try:
    from backend.rag_engine import CampusMateRAG
    print("[OK] backend.rag_engine imported successfully")
except Exception as e:
    print(f"[FAIL] backend.rag_engine import failed: {e}")
    sys.exit(1)

try:
    from backend.routers.chat import router as chat_router
    print("[OK] backend.routers.chat imported successfully")
except Exception as e:
    print(f"[FAIL] backend.routers.chat import failed: {e}")
    sys.exit(1)

try:
    from backend.routers.admin import router as admin_router
    print("[OK] backend.routers.admin imported successfully")
except Exception as e:
    print(f"[FAIL] backend.routers.admin import failed: {e}")
    sys.exit(1)

try:
    from backend.routers.directions import router as directions_router
    print("[OK] backend.routers.directions imported successfully")
except Exception as e:
    print(f"[FAIL] backend.routers.directions import failed: {e}")
    sys.exit(1)

print("\nAll imports test complete! Server ready to start.")