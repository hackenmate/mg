from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db.session import get_db
from app.models import Order, Outfit, User
from app.schemas.commerce import OrderOut, OutfitIn, OutfitOut

router = APIRouter(prefix="/api", tags=["orders"])


@router.get("/orders", response_model=list[OrderOut])
def my_orders(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return (
        db.query(Order)
        .filter(Order.user_id == user.id)
        .order_by(Order.created_at.desc())
        .all()
    )


@router.get("/outfits", response_model=list[OutfitOut])
def my_outfits(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return db.query(Outfit).filter(Outfit.user_id == user.id).order_by(Outfit.created_at.desc()).all()


@router.post("/outfits", response_model=OutfitOut, status_code=201)
def save_outfit(
    payload: OutfitIn,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    outfit = Outfit(user_id=user.id, name=payload.name, items=payload.items)
    db.add(outfit)
    db.commit()
    db.refresh(outfit)
    return outfit
