from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.models import Product
from app.schemas.product import ProductOut

router = APIRouter(prefix="/api/products", tags=["products"])


@router.get("", response_model=list[ProductOut])
def list_products(
    category: str | None = Query(default=None, description="Filtrar por categoría"),
    search: str | None = Query(default=None, description="Búsqueda por nombre"),
    max_price: float | None = Query(default=None),
    db: Session = Depends(get_db),
):
    query = select(Product)
    if category:
        query = query.where(Product.category == category)
    if search:
        query = query.where(Product.name.ilike(f"%{search}%"))
    if max_price is not None:
        query = query.where(Product.price <= max_price)
    return list(db.execute(query.order_by(Product.created_at.desc())).scalars().all())


@router.get("/categories", response_model=list[str])
def list_categories(db: Session = Depends(get_db)):
    rows = db.execute(select(Product.category).distinct().order_by(Product.category)).scalars()
    return list(rows)


@router.get("/{product_id}", response_model=ProductOut)
def get_product(product_id: int, db: Session = Depends(get_db)):
    product = db.get(Product, product_id)
    if product is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Producto no encontrado")
    return product
