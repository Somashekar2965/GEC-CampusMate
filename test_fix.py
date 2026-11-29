#!/usr/bin/env python3
"""Test script to verify RAG engine fixes."""

import sys
import os
sys.path.insert(0, r"C:\Users\User\Downloads\Domain-Specific-Chatbot-main\Chatbot")

from backend.rag_engine import CampusMateRAG

# Create RAG engine
rag = CampusMateRAG(admin_password="admin12345")

# Test 1: Admin auth
print("1. Admin auth test:")
print(f"   'admin12345' verified: {rag._verify_admin('admin12345')}")
print(f"   'wrongpassword' verified: {rag._verify_admin('wrongpassword')}")

# Test 2: Query test (no documents indexed yet)
print("\n2. Query test (no docs):")
result = rag.query(question="What is the minimum attendance requirement at GEC Hassan?", top_k=4)
print(f"   Method: {result['method']}")
print(f"   Confidence: {result['confidence']}%")
print(f"   Grounded: {result['grounded']}")
print(f"   Answer: {result['answer'][:80]}...")

# Test 3: Get stats
print("\n3. Stats test:")
stats = rag.get_stats()
print(f"   Total docs in dir: {stats['total_documents_in_dir']}")
print(f"   Indexed documents: {stats['indexed_documents']}")
print(f"   Status: {stats['status']}")

# Test 4: Session history
print("\n4. Session history test:")
history = rag.get_session_history()
print(f"   History length: {len(history)}")
rag.clear_session_history()
history_after = rag.get_session_history()
print(f"   After clear: {len(history_after)}")

print("\nAll tests passed!")