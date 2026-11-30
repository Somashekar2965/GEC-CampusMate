"""Admin & Documents endpoint router for CampusMate.

Provides public read/search/preview/download access to institutional documents,
and admin-only write operations (upload, update/replace, delete, re-index)
authenticated via signed HMAC session tokens or ADMIN_PASSWORD.
"""

import base64
import hashlib
import hmac
import json
import os
import secrets
import shutil
import time
from pathlib import Path
from typing import Optional
from urllib.parse import quote

from fastapi import APIRouter, Body, File, Form, Header, HTTPException, UploadFile
from fastapi.responses import FileResponse
from pydantic import BaseModel

from backend.config import DOCUMENTS_DIR
from backend.rag_engine import get_rag

router = APIRouter(prefix="/api", tags=["admin"])

SUPPORTED_EXTENSIONS = {".md", ".txt", ".pdf", ".docx", ".json", ".csv"}
META_FILE = DOCUMENTS_DIR.parent / "documents_meta.json"
TOKEN_TTL_SECONDS = 8 * 60 * 60  # 8 hours
_PROCESS_SALT = secrets.token_hex(16)


class AdminAuthRequest(BaseModel):
    admin_password: str


class DeleteDocumentRequest(BaseModel):
    filename: str
    admin_password: Optional[str] = None


# ── Token & Auth Helpers ──

def _signing_key() -> bytes:
    rag = get_rag()
    configured = (rag.admin_password or os.getenv("ADMIN_PASSWORD", "")).strip()
    secret_material = f"{configured}::{_PROCESS_SALT}" if configured else _PROCESS_SALT
    return hashlib.sha256(secret_material.encode("utf-8")).digest()


def _issue_admin_token() -> str:
    exp = int(time.time()) + TOKEN_TTL_SECONDS
    payload = base64.urlsafe_b64encode(
        json.dumps({"role": "admin", "exp": exp}).encode("utf-8")
    ).decode("ascii")
    sig = hmac.new(_signing_key(), payload.encode("ascii"), hashlib.sha256).hexdigest()
    return f"{payload}.{sig}"


def _verify_admin_token(token: Optional[str]) -> bool:
    if not token or "." not in token:
        return False
    try:
        payload, sig = token.split(".", 1)
        expected_sig = hmac.new(_signing_key(), payload.encode("ascii"), hashlib.sha256).hexdigest()
        if not hmac.compare_digest(sig, expected_sig):
            return False
        # Restore base64 padding if stripped
        padded = payload + "=" * (-len(payload) % 4)
        data = json.loads(base64.urlsafe_b64decode(padded.encode("ascii")).decode("utf-8"))
        if data.get("role") != "admin":
            return False
        return int(data.get("exp", 0)) >= int(time.time())
    except Exception:
        return False


def _extract_bearer(authorization: Optional[str], x_admin_token: Optional[str]) -> Optional[str]:
    if x_admin_token and x_admin_token.strip():
        return x_admin_token.strip()
    if authorization and authorization.lower().startswith("bearer "):
        return authorization[7:].strip()
    return None


def _require_admin(
    authorization: Optional[str] = None,
    x_admin_token: Optional[str] = None,
    admin_password: Optional[str] = None,
) -> None:
    token = _extract_bearer(authorization, x_admin_token)
    if _verify_admin_token(token):
        return
    if admin_password and get_rag()._verify_admin(admin_password):
        return
    raise HTTPException(status_code=401, detail="Unauthorized: Valid admin authentication required.")


# ── Safe File & Metadata Helpers ──

def _safe_doc_path(filename: str) -> Path:
    if not filename or "/" in filename or "\\" in filename or ".." in filename:
        raise HTTPException(status_code=400, detail="Invalid filename.")
    clean_name = Path(filename).name
    target = (DOCUMENTS_DIR / clean_name).resolve()
    docs_root = DOCUMENTS_DIR.resolve()
    if target.parent != docs_root:
        raise HTTPException(status_code=400, detail="Invalid document path.")
    return target


def _load_doc_meta() -> dict:
    if not META_FILE.exists():
        return {}
    try:
        return json.loads(META_FILE.read_text(encoding="utf-8"))
    except Exception:
        return {}


def _save_doc_meta(meta: dict) -> None:
    META_FILE.parent.mkdir(parents=True, exist_ok=True)
    META_FILE.write_text(json.dumps(meta, indent=2, ensure_ascii=False), encoding="utf-8")


def _format_default_title(filename: str) -> str:
    stem = Path(filename).stem
    return stem.replace("_", " ").replace("-", " ").strip().title()


# ── Public Read Endpoints ──

@router.get("/stats")
@router.get("/admin/stats")
def get_stats() -> dict:
    """Get system and knowledge base statistics (public read-only)."""
    stats = get_rag().get_stats()
    return {
        **stats,
        "total_documents": stats.get("total_documents_in_dir", 0),
        "total_vector_chunks": stats.get("indexed_documents", 0),
        "vector_store": "ChromaDB",
    }


@router.get("/documents")
def list_documents() -> dict:
    """List all documents currently in the knowledge base (public read-only)."""
    meta_map = _load_doc_meta()
    files = []
    for f in DOCUMENTS_DIR.glob("*.*"):
        if f.is_file() and f.suffix.lower() in SUPPORTED_EXTENSIONS:
            size_kb = round(f.stat().st_size / 1024, 2)
            doc_meta = meta_map.get(f.name, {})
            encoded_name = quote(f.name, safe="")
            files.append({
                "name": f.name,
                "title": doc_meta.get("title") or _format_default_title(f.name),
                "description": doc_meta.get("description") or "",
                "category": doc_meta.get("category") or "Institutional Document",
                "type": f.suffix.lstrip(".").upper() or "FILE",
                "size_kb": size_kb,
                "modified": f.stat().st_mtime,
                "download_url": f"/api/documents/{encoded_name}/download",
                "preview_url": f"/api/documents/{encoded_name}/preview",
            })
    return {"documents": sorted(files, key=lambda x: x["name"].lower())}


@router.get("/documents/{filename}/download")
def download_document(filename: str):
    """Download an institutional document (public read access)."""
    target = _safe_doc_path(filename)
    if not target.exists() or not target.is_file():
        raise HTTPException(status_code=404, detail="Document not found.")
    return FileResponse(
        path=str(target),
        filename=target.name,
        media_type="application/octet-stream",
    )


@router.get("/documents/{filename}/preview")
def preview_document(filename: str, raw: bool = False):
    """Preview an institutional document (public read access)."""
    target = _safe_doc_path(filename)
    if not target.exists() or not target.is_file():
        raise HTTPException(status_code=404, detail="Document not found.")

    ext = target.suffix.lower()
    if ext == ".pdf":
        if raw:
            return FileResponse(
                path=str(target),
                media_type="application/pdf",
                headers={"Content-Disposition": f'inline; filename="{target.name}"'},
            )
        extracted = get_rag()._read_file_text(target)
        encoded = quote(target.name, safe="")
        return {
            "filename": target.name,
            "type": "PDF",
            "size_kb": round(target.stat().st_size / 1024, 2),
            "raw_url": f"/api/documents/{encoded}/preview?raw=true",
            "content": extracted or "PDF preview can be opened directly in the embedded viewer or downloaded.",
        }

    content = get_rag()._read_file_text(target)
    return {
        "filename": target.name,
        "type": ext.lstrip(".").upper(),
        "size_kb": round(target.stat().st_size / 1024, 2),
        "content": content,
    }


# ── Admin Auth Endpoints ──

@router.post("/authenticate-admin")
def authenticate_admin(auth: AdminAuthRequest) -> dict:
    """Authenticate admin access and issue a signed session token."""
    rag = get_rag()
    if not rag._verify_admin(auth.admin_password):
        raise HTTPException(status_code=401, detail="Unauthorized: Invalid admin password.")

    token = _issue_admin_token()
    return {
        "status": "authorized",
        "message": "Admin authentication successful.",
        "admin": True,
        "token": token,
        "expires_in": TOKEN_TTL_SECONDS,
    }


@router.get("/verify-admin")
def verify_admin_session(
    authorization: Optional[str] = Header(None),
    x_admin_token: Optional[str] = Header(None),
) -> dict:
    """Verify whether the current admin session token is valid."""
    token = _extract_bearer(authorization, x_admin_token)
    return {"authenticated": _verify_admin_token(token)}


# ── Admin-Only Write Endpoints ──

def _save_uploaded_file(file: UploadFile, destination: Path) -> None:
    ext = destination.suffix.lower()
    if ext not in SUPPORTED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail="Only .pdf, .md, .txt, .docx, .json, and .csv files are supported.",
        )
    try:
        with open(destination, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Failed to save file: {exc}")


@router.post("/upload")
@router.post("/upload-with-auth")
def upload_document(
    file: UploadFile = File(...),
    admin_password: Optional[str] = Form(None),
    title: Optional[str] = Form(None),
    description: Optional[str] = Form(None),
    category: Optional[str] = Form(None),
    authorization: Optional[str] = Header(None),
    x_admin_token: Optional[str] = Header(None),
) -> dict:
    """Upload a document and index it (Admin-only)."""
    _require_admin(authorization=authorization, x_admin_token=x_admin_token, admin_password=admin_password)

    if not file.filename:
        raise HTTPException(status_code=400, detail="Filename is required.")
    destination = _safe_doc_path(Path(file.filename).name)
    _save_uploaded_file(file, destination)

    if title or description or category:
        meta_map = _load_doc_meta()
        meta_map[destination.name] = {
            "title": (title or "").strip() or _format_default_title(destination.name),
            "description": (description or "").strip(),
            "category": (category or "").strip() or "Institutional Document",
        }
        _save_doc_meta(meta_map)

    index_result = get_rag().index_all_documents()
    return {
        "status": "success",
        "message": f"File '{destination.name}' uploaded and knowledge base updated successfully.",
        "indexing_details": index_result,
    }


@router.post("/documents/update")
@router.post("/replace")
@router.post("/replace-with-auth")
def update_or_replace_document(
    filename: Optional[str] = Form(None),
    new_filename: Optional[str] = Form(None),
    title: Optional[str] = Form(None),
    description: Optional[str] = Form(None),
    category: Optional[str] = Form(None),
    file: Optional[UploadFile] = File(None),
    admin_password: Optional[str] = Form(None),
    authorization: Optional[str] = Header(None),
    x_admin_token: Optional[str] = Header(None),
) -> dict:
    """Update document metadata, rename, and/or replace file content (Admin-only)."""
    _require_admin(authorization=authorization, x_admin_token=x_admin_token, admin_password=admin_password)

    rag = get_rag()
    target_name = Path(filename).name if filename else (Path(file.filename).name if file and file.filename else "")
    if not target_name:
        raise HTTPException(status_code=400, detail="Target filename is required.")

    current_path = _safe_doc_path(target_name)
    final_name = Path(new_filename).name if new_filename and new_filename.strip() else current_path.name
    final_path = _safe_doc_path(final_name)

    if file is not None and file.filename:
        if current_path.exists() and final_path != current_path:
            current_path.unlink()
        _save_uploaded_file(file, final_path)
    elif final_path != current_path:
        if not current_path.exists():
            raise HTTPException(status_code=404, detail="Document not found.")
        if final_path.suffix.lower() not in SUPPORTED_EXTENSIONS:
            raise HTTPException(status_code=400, detail="Unsupported file extension.")
        current_path.rename(final_path)
    elif not current_path.exists():
        raise HTTPException(status_code=404, detail="Document not found.")

    meta_map = _load_doc_meta()
    prev_meta = meta_map.pop(current_path.name, {})
    meta_map[final_path.name] = {
        "title": (title if title is not None else prev_meta.get("title", "")).strip() or _format_default_title(final_path.name),
        "description": (description if description is not None else prev_meta.get("description", "")).strip(),
        "category": (category if category is not None else prev_meta.get("category", "")).strip() or "Institutional Document",
    }
    _save_doc_meta(meta_map)

    index_result = rag.index_all_documents()
    return {
        "status": "success",
        "message": f"Document '{final_path.name}' updated and re-indexed successfully.",
        "filename": final_path.name,
        "indexing_details": index_result,
    }


@router.post("/delete")
def delete_document_post(
    payload: DeleteDocumentRequest = Body(...),
    authorization: Optional[str] = Header(None),
    x_admin_token: Optional[str] = Header(None),
) -> dict:
    """Delete a document from disk and vector store (Admin-only)."""
    _require_admin(
        authorization=authorization,
        x_admin_token=x_admin_token,
        admin_password=payload.admin_password,
    )
    return _perform_delete(payload.filename)


@router.delete("/documents/{filename}")
def delete_document_rest(
    filename: str,
    authorization: Optional[str] = Header(None),
    x_admin_token: Optional[str] = Header(None),
) -> dict:
    """REST delete endpoint for a document (Admin-only)."""
    _require_admin(authorization=authorization, x_admin_token=x_admin_token)
    return _perform_delete(filename)


def _perform_delete(filename: str) -> dict:
    target = _safe_doc_path(filename)
    existed = target.exists() and target.is_file()
    if existed:
        try:
            target.unlink()
        except Exception as exc:
            raise HTTPException(status_code=500, detail=f"Failed to delete file: {exc}")

    meta_map = _load_doc_meta()
    if target.name in meta_map:
        meta_map.pop(target.name, None)
        _save_doc_meta(meta_map)

    rag = get_rag()
    # Purge chunks directly since admin access was already verified above
    if rag.chroma and rag.chroma.chunks:
        deleted_count = sum(
            1 for c in rag.chroma.chunks
            if c.get("metadata", {}).get("filename") == target.name
        )
        rag.chroma.chunks = [
            c for c in rag.chroma.chunks
            if c.get("metadata", {}).get("filename") != target.name
        ]
        rag.file_chunk_ids.pop(target.name, None)
        rag.chroma._save()
    else:
        deleted_count = 0

    if not existed and deleted_count == 0:
        raise HTTPException(status_code=404, detail="Document not found.")

    return {
        "status": "success",
        "message": f"Document '{target.name}' deleted ({deleted_count} vector chunks purged).",
    }


@router.post("/rebuild-index")
def rebuild_index(
    authorization: Optional[str] = Header(None),
    x_admin_token: Optional[str] = Header(None),
    payload: Optional[AdminAuthRequest] = Body(None),
) -> dict:
    """Trigger full re-indexing of the knowledge base (Admin-only)."""
    _require_admin(
        authorization=authorization,
        x_admin_token=x_admin_token,
        admin_password=payload.admin_password if payload else None,
    )
    result = get_rag().index_all_documents()
    return {
        **result,
        "total_files": result.get("total_documents", 0),
    }
