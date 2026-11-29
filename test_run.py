#!/usr/bin/env python3
"""Test script to start and query the CampusMate API."""

import subprocess
import time
import sys
import os

# Change to the Chatbot directory
os.chdir("C:\\Users\\User\\Downloads\\Domain-Specific-Chatbot-main\\Chatbot")

print("=" * 60)
print("Starting CampusMate FastAPI server...")
print("=" * 60)

# Start the server in background
proc = subprocess.Popen(
    [sys.executable, "main.py"],
    stdout=subprocess.PIPE,
    stderr=subprocess.PIPE,
)

# Wait for server to start
print("Waiting for server to start...")
time.sleep(3)

# Check if process is still running
if proc.poll() is not None:
    stdout, stderr = proc.communicate()
    print(f"Server failed to start!")
    print(f"STDOUT: {stdout.decode()}")
    print(f"STDERR: {stderr.decode()}")
    sys.exit(1)

print("✅ Server started successfully!")
print()

# Test endpoints
import requests

base_url = "http://127.0.0.1:8000"

endpoints = [
    ("/", "GET", "Root endpoint"),
    ("/health", "GET", "Health check"),
    ("/api/sample-queries", "GET", "Sample queries"),
    ("/api/directions?origin=Test+Institution&mode=driving", "GET", "Google Maps directions"),
]

print("Testing endpoints:")
print("-" * 60)

for path, method, description in endpoints:
    try:
        if method == "GET":
            resp = requests.get(f"{base_url}{path}", timeout=10)
            print(f"  ✅ {description}")
            print(f"     Status: {resp.status_code}")
            print(f"     Response: {resp.text[:200]}...")
            print()
    except requests.exceptions.ConnectionError:
        print(f"  ❌ {description} - Connection refused (server may not be ready)")
    except Exception as e:
        print(f"  ❌ {description} - Error: {e}")

# Test admin endpoints (these may need documents uploaded)
print("Testing admin endpoints (may show no documents):")
print("-" * 60)

admin_endpoints = [
    ("/api/admin/stats", "GET", "Admin stats"),
    ("/api/admin/documents", "GET", "List documents"),
]

for path, method, description in admin_endpoints:
    try:
        if method == "GET":
            resp = requests.get(f"{base_url}{path}", timeout=10)
            print(f"  ✅ {description}")
            print(f"     Status: {resp.status_code}")
            print(f"     Response: {resp.text[:300]}...")
            print()
    except requests.exceptions.ConnectionError:
        print(f"  ❌ {description} - Connection refused")
    except Exception as e:
        print(f"  ❌ {description} - Error: {e}")

# Stop the server
print("Stopping server...")
proc.terminate()
proc.wait(timeout=5)
print("✅ Server stopped.")

print()
print("=" * 60)
print("Phase 5 testing complete!")
print("=" * 60)