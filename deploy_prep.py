#!/usr/bin/env python3
"""Deployment preparation script for CampusMate."""

import os
import sys

CHATBOT_DIR = r"C:\Users\User\Downloads\Domain-Specific-Chatbot-main\Chatbot"

print("=" * 60)
print("CAMPUSMATE - DEPLOYMENT PREPARATION CHECKLIST")
print("=" * 60)

# 1. Check Python packages
print("\n1. Checking Python packages...")
packages = [
    ("fastapi", "0.162.5"),
    ("uvicorn", "0.54.0"),
    ("pydantic", "2.14.4"),
    ("requests", "2.34.2"),
    ("sentence-transformers", ""),
    ("numpy", ""),
    ("scikit-learn", ""),
]

for pkg, expected_ver in packages:
    try:
        __import__(pkg.replace("-", "_"))
        # Try to get version for specific packages
        if pkg == "fastapi":
            import fastapi
            print(f"   ✅ {pkg}: installed (v{fastapi.__version__})")
        elif pkg == "uvicorn":
            import uvicorn
            print(f"   ✅ {pkg}: installed")
        else:
            print(f"   ✅ {pkg}: installed")
    except ImportError:
        print(f"   ⚠️ {pkg}: NOT installed")

# 2. Check project structure
print("\n2. Checking project structure...")

import_paths = [
    "main.py",
    "backend/__init__.py",
    "backend/config.py",
    "backend/rag_engine.py",
    "backend/routers/__init__.py",
    "backend/routers/chat.py",
    "backend/routers/admin.py",
    "backend/routers/directions.py",
    "static/index.html",
    "static/script.js",
    "static/style.css",
    "static/college_rules.txt",
    "requirements.txt",
    "requirements_phase7.txt",
    ".env",
]

for path in import_paths:
    full_path = os.path.join(CHATBOT_DIR, path)
    if os.path.exists(full_path):
        size = os.path.getsize(full_path)
        print(f"   ✅ {path} ({size} bytes)")
    else:
        print(f"   ❌ {path} MISSING")

# 3. Verify rag_engine capabilities
print("\n3. Verifying RAG engine capabilities...")
try:
    from backend.rag_engine import CampusMateRAG
    from backend.config import DOCUMENTS_DIR

    rag = CampusMateRAG()

    # Test all methods
    methods = [
        ("ingest_documents", lambda: rag.ingest_documents()),
        ("get_stats", lambda: rag.get_stats()),
        ("index_all_documents", lambda: rag.index_all_documents()),
        ("get_session_history", lambda: rag.get_session_history()),
        ("clear_session_history", lambda: rag.clear_session_history()),
    ]

    for name, method in methods:
        try:
            result = method()
            print(f"   ✅ {name}: functional")
        except Exception as e:
            print(f"   ⚠️ {name}: error - {str(e)[:50]}")

    # Test query (may return placeholder if no embeddings)
    try:
        result = rag.query("What is the minimum attendance requirement?", top_k=3)
        print(f"   ✅ query: functional (method={result['method']}, confidence={result['confidence']}%)")
    except Exception as e:
        print(f"   ⚠️ query: error - {str(e)[:50]}")

except Exception as e:
    print(f"   ❌ RAG engine verification failed: {str(e)[:100]}")

# 4. Verify API routes
print("\n4. Verifying API routes...")
try:
    from main import app
    route_names = [r.name for r in app.routes if hasattr(r, 'name') and r.name]
    expected_routes = ["", "health", "sample-queries", "directions", "chat",
                       "admin-stats", "admin-documents", "admin-upload", "admin-rebuild-index"]

    for route in expected_routes:
        if route in route_names:
            print(f"   ✅ Route: /{route}")
        else:
            print(f"   ⚠️ Route: /{route} NOT found (available: {route_names})")

    print(f"   Total routes: {len(route_names)}")
except Exception as e:
    print(f"   ❌ Route verification failed: {str(e)[:100]}")

print("\n" + "=" * 60)
print("DEPLOYMENT CHECKLIST COMPLETE")
print("=" * 60)
print("\nNext steps:")
print("1. Run: python3 main.py (in Chatbot directory)")
print("2. Open: http://127.0.0.1:8000 in browser")
print("3. Test: Chat queries, document upload, admin functions")
print("4. Verify: Confidence scores, source citations, grounded indicators")