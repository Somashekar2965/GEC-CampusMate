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
    with open("requirements.txt", "r", encoding="utf-8") as f:
        reqs = f.read()
    needed = ["fastapi", "uvicorn", "pydantic", "requests", "python-dotenv", "numpy"]
    for pkg in needed:
        if pkg.lower() in reqs.lower():
            successes.append(f"[PASS] {pkg} in requirements.txt")
        else:
            errors.append(f"[FAIL] {pkg} missing from requirements.txt")
except Exception as e:
    errors.append(f"[FAIL] requirements.txt check failed: {e}")

# Test 9: Check for TypeScript-style type annotations in script.js
try:
    with open("static/script.js", "r", encoding="utf-8") as f:
        script_content = f.read()
    if ": Event" in script_content or ": string" in script_content or ": number" in script_content:
        errors.append("[FAIL] TypeScript-style type annotations found in script.js")
    else:
        successes.append("[PASS] No TypeScript-style type annotations in script.js")
except Exception as e:
    errors.append(f"[FAIL] Could not check script.js for type annotations: {e}")

# Test 10: Check for merge conflict markers in script.js
try:
    with open("static/script.js", "r", encoding="utf-8") as f:
        script_content = f.read()
    if "<<<<<<< HEAD" in script_content or "=======" in script_content or ">>>>>>>" in script_content:
        errors.append("[FAIL] Merge conflict markers found in static/script.js")
    else:
        successes.append("[PASS] No merge conflicts in static/script.js")
except Exception as e:
    errors.append(f"[FAIL] Could not check script.js for conflicts: {e}")

# Test 11: Check for merge conflict markers in style.css
try:
    with open("static/style.css", "r", encoding="utf-8") as f:
        css_content = f.read()
    if "<<<<<<< HEAD" in css_content or "=======" in css_content or ">>>>>>>" in css_content:
        errors.append("[FAIL] Merge conflict markers found in static/style.css")
    else:
        successes.append("[PASS] No merge conflicts in static/style.css")
except Exception as e:
    errors.append(f"[FAIL] Could not check style.css for conflicts: {e}")

# Test 12: Check for merge conflict markers in index.html
try:
    with open("static/index.html", "r", encoding="utf-8") as f:
        html_content = f.read()
    if "<<<<<<< HEAD" in html_content or "=======" in html_content or ">>>>>>>" in html_content:
        errors.append("[FAIL] Merge conflict markers found in static/index.html")
    else:
        successes.append("[PASS] No merge conflicts in static/index.html")
except Exception as e:
    errors.append(f"[FAIL] Could not check index.html for conflicts: {e}")

# Test 13: Check frontend API endpoint paths
try:
    with open("static/script.js", "r", encoding="utf-8") as f:
        script_content = f.read()
    # Check that admin endpoints use correct paths (without /admin prefix since router has /api prefix)
    if "/api/admin/upload-with-auth" in script_content:
        errors.append("[FAIL] script.js uses incorrect path /api/admin/upload-with-auth")
    elif '"/api/upload-with-auth"' in script_content or "'/api/upload-with-auth'" in script_content:
        successes.append("[PASS] script.js uses correct upload endpoint path")
    else:
        errors.append("[WARN]: Could not verify upload endpoint path in script.js")
except Exception as e:
    errors.append(f"[FAIL] Could not check script.js endpoint paths: {e}")

# Test 14: Check that main.py has no duplicate routes
try:
    with open("main.py", "r", encoding="utf-8") as f:
        main_content = f.read()
    # Count occurrences of @app.get or @app.post decorators
    import re
    app_gets = re.findall(r'@app\.get\(', main_content)
    app_posts = re.findall(r'@app\.post\(', main_content)
    total_app_routes = len(app_gets) + len(app_posts)
    if total_app_routes > 3:  # root, health, sample-queries
        errors.append(f"[WARN] main.py has {total_app_routes} @app routes (expected 3)")
    else:
        successes.append(f"[PASS] main.py has correct number of direct routes ({total_app_routes})")
except Exception as e:
    errors.append(f"[FAIL] Could not check main.py for duplicate routes: {e}")

# Test 15: Check RAG engine query method handles empty collection
try:
    # Test that the query method doesn't crash with empty collection
    from backend.rag_engine import CampusMateRAG
    from pathlib import Path
    import tempfile

    with tempfile.TemporaryDirectory() as tmpdir:
        rag = CampusMateRAG(
            chroma_dir=Path(tmpdir) / "chroma",
            documents_dir=Path(tmpdir) / "docs"
        )
        result = rag.query("test query")
        if "answer" in result and "confidence" in result:
            successes.append("[PASS] RAG query handles empty collection gracefully")
        else:
            errors.append("[FAIL] RAG query did not return expected structure")
except Exception as e:
    errors.append(f"[FAIL] RAG query test failed: {e}")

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
    sys.exit(1)
else:
    print("=" * 60)
    print(f"Total: {len(successes)} successes, {len(errors)} errors")
    print("All checks passed!")
    sys.exit(0)