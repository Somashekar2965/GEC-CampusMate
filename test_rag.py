#!/usr/bin/env python3
"""Test script for the Gemini-powered CampusMate RAG engine."""

import sys
import os
from pathlib import Path

# Add the Chatbot directory to path
sys.path.insert(0, r"C:\Users\User\Downloads\Domain-Specific-Chatbot-main\Chatbot")

print("Testing RAG engine imports...")

try:
    from backend.rag_engine import CampusMateRAG
    print("[OK] backend.rag_engine imported successfully")
except Exception as e:
    print("[FAIL] backend.rag_engine import failed: " + str(e))
    import traceback
    traceback.print_exc()
    sys.exit(1)

try:
    from backend.config import DOCUMENTS_DIR, CHROMA_DIR, COLLEGE_NAME, SYSTEM_NAME, COLLEGE_CODE, ADMIN_PASSWORD
    print("[OK] backend.config imported successfully")
    print("   COLLEGE_NAME: " + COLLEGE_NAME)
    print("   SYSTEM_NAME: " + SYSTEM_NAME)
    print("   COLLEGE_CODE: " + COLLEGE_CODE)
    print("   ADMIN_PASSWORD set: " + str(bool(ADMIN_PASSWORD)))
except Exception as e:
    print("[FAIL] backend.config import failed: " + str(e))
    import traceback
    traceback.print_exc()
    sys.exit(1)

print("\nAll imports test complete!")

# Test the RAG engine
print("\n" + "=" * 60)
print("Testing RAG engine functionality...")
print("=" * 60)

from backend.rag_engine import CampusMateRAG

# Create RAG engine with admin password
rag = CampusMateRAG(admin_password="admin12345")

# Test 1: Ingest the college rules document
docs_dir = Path("static")
college_rules = docs_dir / "college_rules.txt"
if college_rules.exists():
    print("\n>>> Testing document ingestion from college_rules.txt")
    result = rag.index_all_documents()
    print("Status: " + result['status'])
    print("Total documents: " + str(result['total_documents']))
    print("Total chunks: " + str(result['total_chunks']))
    print("Chunk strategy: " + result['chunk_strategy'])
else:
    print("\n>>> college_rules.txt not found, testing with empty state")

# Test 2: Query the RAG engine
print("\n>>> Testing query functionality")
test_queries = [
    "What is the minimum attendance requirement at GEC Hassan?",
    "What are the passing criteria for CIE and SEE?",
    "Tell me about scholarships at GEC Hassan",
    "Which companies visit GEC Hassan for placements?",
    "Where is the Central Library at GEC Hassan?"
]

for query in test_queries:
    print("\n--- Query: " + query + " ---")
    result = rag.query(question=query, top_k=4)
    print("Answer: " + result['answer'])
    print("Method: " + result['method'])
    print("Confidence: " + str(result['confidence']) + "%")
    print("Grounded: " + str(result['grounded']))
    if result['sources']:
        print("Sources: " + str(len(result['sources'])) + " chunks retrieved")
    else:
        print("Sources: None")

# Test 3: Get stats
print("\n>>> Testing get_stats()")
stats = rag.get_stats()
print("Total documents in dir: " + str(stats['total_documents_in_dir']))
print("Indexed documents: " + str(stats['indexed_documents']))
print("Status: " + stats['status'])
print("Query count: " + str(stats['query_count']))
print("Successful queries: " + str(stats['successful_queries']))

# Test 4: Admin auth
print("\n>>> Testing admin authentication")
auth_result = rag._verify_admin("admin12345")
print("Admin password 'admin12345' verified: " + str(auth_result))
auth_result2 = rag._verify_admin("wrongpassword")
print("Admin password 'wrongpassword' verified: " + str(auth_result2))

# Test 5: Session history
print("\n>>> Testing session history")
history = rag.get_session_history()
print("Session history length: " + str(len(history)))
rag.clear_session_history()
history_after_clear = rag.get_session_history()
print("Session history after clear: " + str(len(history_after_clear)))

print("\n" + "=" * 60)
print("All tests complete!")
print("=" * 60)