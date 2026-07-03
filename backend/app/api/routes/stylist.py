from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.engines.stylist import chat as stylist_chat
from app.schemas.tryon import ChatRequest, ChatResponse

router = APIRouter(prefix="/api/stylist", tags=["stylist"])


@router.post("/chat", response_model=ChatResponse)
def chat(payload: ChatRequest, db: Session = Depends(get_db)):
    reply, product_ids = stylist_chat(db, payload.message)
    return ChatResponse(reply=reply, suggested_product_ids=product_ids)
