from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.deps import get_current_user_optional
from app.db.session import get_db
from app.engines.recommendation import recommend_products
from app.models import User
from app.schemas.product import ProductOut

router = APIRouter(prefix="/api/recommendations", tags=["recommendations"])


@router.get("", response_model=list[ProductOut])
def recommendations(
    limit: int = 8,
    user: User | None = Depends(get_current_user_optional),
    db: Session = Depends(get_db),
):
    return recommend_products(db, user.id if user else None, limit=limit)
