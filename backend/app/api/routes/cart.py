from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import get_active_avatar, get_current_user
from app.db.session import get_db
from app.engines.return_prediction import predict_return_risk
from app.models import CartItem, Order, OrderItem, Product, User
from app.schemas.commerce import CartItemIn, CartOut, OrderOut

router = APIRouter(prefix="/api/cart", tags=["cart"])


def _cart_query(db: Session, user_id: int) -> list[CartItem]:
    return db.query(CartItem).filter(CartItem.user_id == user_id).all()


def _cart_out(items: list[CartItem]) -> CartOut:
    total = sum(float(i.product.price) * i.quantity for i in items)
    return CartOut(items=items, total=round(total, 2))


@router.get("", response_model=CartOut)
def get_cart(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return _cart_out(_cart_query(db, user.id))


@router.post("/items", response_model=CartOut, status_code=status.HTTP_201_CREATED)
def add_item(
    payload: CartItemIn,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    product = db.get(Product, payload.product_id)
    if product is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Producto no encontrado")
    if product.stock < payload.quantity:
        raise HTTPException(status.HTTP_409_CONFLICT, "Stock insuficiente")
    if payload.size not in product.sizes:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Talla no disponible para este producto")

    db.add(
        CartItem(
            user_id=user.id,
            product_id=product.id,
            size=payload.size,
            color=payload.color,
            quantity=payload.quantity,
        )
    )
    db.commit()
    return _cart_out(_cart_query(db, user.id))


@router.delete("/items/{item_id}", response_model=CartOut)
def remove_item(item_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    item = db.get(CartItem, item_id)
    if item is None or item.user_id != user.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Artículo no encontrado en tu carrito")
    db.delete(item)
    db.commit()
    return _cart_out(_cart_query(db, user.id))


@router.post("/checkout", response_model=OrderOut, status_code=status.HTTP_201_CREATED)
def checkout(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    items = _cart_query(db, user.id)
    if not items:
        raise HTTPException(status.HTTP_409_CONFLICT, "El carrito está vacío")

    avatar = get_active_avatar(user, db)
    risk = predict_return_risk(
        avatar.measurements if avatar else None,
        [
            {"size": i.size, "product": {"fit": i.product.fit, "sizes": i.product.sizes}}
            for i in items
        ],
    )

    total = sum(float(i.product.price) * i.quantity for i in items)
    order = Order(user_id=user.id, total=round(total, 2), return_prediction=risk)
    db.add(order)
    db.flush()
    for i in items:
        db.add(
            OrderItem(
                order_id=order.id,
                product_id=i.product_id,
                size=i.size,
                color=i.color,
                quantity=i.quantity,
                unit_price=i.product.price,
            )
        )
        i.product.stock = max(0, i.product.stock - i.quantity)
        db.delete(i)
    db.commit()
    db.refresh(order)
    return order
