#!/usr/bin/env python3
"""Test script to verify all imports work."""

import sys
import os

# Add the Chatbot directory to path
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

print("Testing imports...")

check = "PASS"
fail = "FAIL"

try:
    from backend.config import DOCUMENTS_DIR, STATIC_DIR, COLLEGE_NAME, SYSTEM_NAME, COLLEGE_CODE
    print(f"  OK backend.config imports successful")
    print(f"    COLLEGE_NAME: {COLLEGE_NAME}")
    print(f"    SYSTEM_NAME: {SYSTEM_NAME}")
    print(f"    COLLEGE_CODE: {COLLEGE_CODE}")
except Exception as e:
    print(f"  FAIL backend.config import failed: {e}")

try:
    from backend.rag_engine import CampusMateRAG
    print("  OK backend.rag_engine imports successful")
except Exception as e:
    print(f"  FAIL backend.rag_engine import failed: {e}")

try:
    from backend.routers.chat import router as chat_router
    print("  OK backend.routers.chat imports successful")
except Exception as e:
    print(f"  FAIL backend.routers.chat import failed: {e}")

try:
    from backend.routers.admin import router as admin_router
    print("  OK backend.routers.admin imports successful")
except Exception as e:
    print(f"  FAIL backend.routers.admin import failed: {e}")

try:
    from backend.routers.directions import router as directions_router
    print("  OK backend.routers.directions imports successful")
except Exception as e:
    print(f"  FAIL backend.routers.directions import failed: {e}")

try:
    from main import app
    print("  OK main app import successful")
    print(f"    Routes: {len(app.routes)} routes defined")
except Exception as e:
    print(f"  FAIL main app import failed: {e}")

print("\nAll import tests complete.")