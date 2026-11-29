#!/usr/bin/env python3
"""Verify all fixes are in place."""
import sys
import os

sys.path.insert(0, r"C:\Users\User\Downloads\Domain-Specific-Chatbot-main\Chatbot")

errors = []
successes = []

# Test 1: Check numpy availability
try:
    import numpy as np
    successes.append("[PASS] numpy is available")
except ImportError:
    successes.append("[WARN] numpy not available - fallback code is in place")

# Test 2: Check config imports
try:
    from backend.config import DOCUMENTS_DIR, STATIC_DIR, COLLEGE_NAME, SYSTEM_NAME, COLLEGE_CODE
    successes.append(f"[PASS] Config imported: COLLEGE_NAME={COLLEGE_NAME}, COLLEGE_CODE={COLLEGE_CODE}")
except Exception as e:
    errors.append(f"[FAIL] Config import failed: {e}")

# Test 3: Check rag_engine imports
try:
    from backend.rag_engine import CampusMateRAG
    successes.append("[PASS] CampusMateRAG imported")
except Exception as e:
    errors.append(f"[FAIL] CampusMateRAG import failed: {e}")

# Test 4: Check routers import
try:
    from backend.routers.chat import router as chat_router
    from backend.routers.admin import router as admin_router
    from backend.routers.directions import router as directions_router
    successes.append("[PASS] All routers imported successfully")
except Exception as e:
    errors.append(f"[FAIL] Router import failed: {e}")

# Test 5: Check main app import
try:
    from main import app
    successes.append(f"[PASS] main.app imported successfully ({len(app.routes)} routes)")
except Exception as e:
    errors.append(f"[FAIL] main.app import failed: {e}")

# Test 6: Check .env has ADMIN_PASSWORD
try:
    from dotenv import load_dotenv
    load_dotenv(dotenv_path=os.path.join(os.path.dirname(__file__), ".env"))
    admin_pass = os.getenv("ADMIN_PASSWORD")
    if admin_pass:
        successes.append(f"[PASS] ADMIN_PASSWORD set: {admin_pass}")
    else:
        errors.append("[FAIL] ADMIN_PASSWORD not set in .env")
except Exception as e:
    errors.append(f"[FAIL] .env loading failed: {e}")

# Test 7: Check COLLEGE_CODE is 4GH
try:
    from backend.config import COLLEGE_CODE
    if COLLEGE_CODE == "4GH":
        successes.append(f"[PASS] COLLEGE_CODE is correct: {COLLEGE_CODE}")
    else:
        errors.append(f"[FAIL] COLLEGE_CODE should be '4GH', got '{COLLEGE_CODE}'")
except Exception as e:
    errors.append(f"[FAIL] COLLEGE_CODE check failed: {e}")

# Test 8: Check requirements.txt has needed packages
try:
    with open("requirements.txt", "r") as f:
        reqs = f.read()
    needed = ["fastapi", "uvicorn", "pydantic", "requests", "python-dotenv", "numpy"]
    for pkg in needed:
        if pkg.lower() in reqs.lower():
            successes.append(f"[PASS] {pkg} in requirements.txt")
        else:
            errors.append(f"[FAIL] {pkg} missing from requirements.txt")
except Exception as e:
    errors.append(f"[FAIL] requirements.txt check failed: {e}")

print("=" * 60)
print("VERIFICATION RESULTS")
print("=" * 60)
for s in successes:
    print(s)
if errors:
    print()
    for e in errors:
        print(e)
print("=" * 60)
print(f"Total: {len(successes)} successes, {len(errors)} errors")
if errors:
    sys.exit(1)
else:
    print("All checks passed!")
    sys.exit(0)