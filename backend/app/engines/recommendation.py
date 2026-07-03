"""Motor de recomendaciones de moda (stub).

Implementación real prevista: filtrado colaborativo + ranking con señales de
navegación, compras, temporada, clima y tendencias. El stub prioriza
productos de la misma categoría que el historial del usuario (si existe)
y completa con los más recientes en stock.
"""

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Order, OrderItem, Product


def recommend_products(db: Session, user_id: int | None, limit: int = 8) -> list[Product]:
    preferred_categories: list[str] = []
    if user_id:
        rows = db.execute(
            select(Product.category)
            .join(OrderItem, OrderItem.product_id == Product.id)
            .join(Order, Order.id == OrderItem.order_id)
            .where(Order.user_id == user_id)
        ).scalars().all()
        preferred_categories = list(dict.fromkeys(rows))

    query = select(Product).where(Product.stock > 0)
    if preferred_categories:
        query = query.order_by(
            Product.category.in_(preferred_categories).desc(), Product.created_at.desc()
        )
    else:
        query = query.order_by(Product.created_at.desc())

    return list(db.execute(query.limit(limit)).scalars().all())
