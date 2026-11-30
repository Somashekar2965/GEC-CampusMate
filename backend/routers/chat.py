"""Chat endpoint router for CampusMate."""

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from backend.rag_engine import get_rag

router = APIRouter(prefix="/api", tags=["chat"])


class QueryRequest(BaseModel):
    query: str
    top_k: int = 4


@router.post("/chat")
def chat(request: QueryRequest) -> dict:
    """Process student query against grounded GEC Hassan knowledge base."""
    if not request.query or not request.query.strip():
        raise HTTPException(status_code=400, detail="Query cannot be empty.")

    rag_engine = get_rag()
    response = rag_engine.query(question=request.query, top_k=request.top_k)
    return response