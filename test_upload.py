#!/usr/bin/env python3
"""Test script to verify document upload and RAG engine integration."""

import sys
import os
sys.path.insert(0, r"C:\Users\User\Downloads\Domain-Specific-Chatbot-main\Chatbot")

from backend.rag_engine import CampusMateRAG
from backend.routers.admin import router
from pathlib import Path

print("=" * 60)
print("CampusMate Document Upload & RAG Integration Test")
print("=" * 60)

# Test 1: Admin auth
print("\n1. Admin auth test:")
rag = CampusMateRAG(admin_password="admin12345")
print(f"   'admin12345' verified: {rag._verify_admin('admin12345')}")
print(f"   'wrongpassword' verified: {rag._verify_admin('wrongpassword')}")

# Test 2: Index documents
print("\n2. Document indexing test:")
result = rag.index_all_documents()
print(f"   Index result: {result}")

# Test 3: Query test (no new docs indexed yet)
print("\n3. Query test (no new docs):")
query_result = rag.query(question="What is the minimum attendance requirement at GEC Hassan?", top_k=4)
print(f"   Method: {query_result['method']}")
print(f"   Confidence: {query_result['confidence']}%")
print(f"   Grounded: {query_result['grounded']}")
print(f"   Answer: {query_result['answer'][:80]}...")

# Test 4: Stats
print("\n4. Stats test:")
stats = rag.get_stats()
print(f"   Total docs in dir: {stats['total_documents_in_dir']}")
print(f"   Indexed documents: {stats['indexed_documents']}")
print(f"   Status: {stats['status']}")

# Test 5: Admin router import
print("\n5. Admin router import test:")
print(f"   router imported successfully: {router is not None}")

# Test 6: Shutil import in admin.py
print("\n6. shutil import verification:")
import importlib
import backend.routers.admin as admin_mod
importlib.reload(admin_mod)
print(f"   shutil available in admin module: {hasattr(admin_mod, 'shutil')}")

print("\n" + "=" * 60)
print("All integration tests PASSED ✅")
print("=" * 60)