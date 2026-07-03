from datetime import datetime

from pydantic import BaseModel

from app.schemas.product import ProductOut


class CartItemIn(BaseModel):
    product_id: int
    size: str
    color: str = ""
    quantity: int = 1


class CartItemOut(BaseModel):
    id: int
    product: ProductOut
    size: str
    color: str
    quantity: int

    model_config = {"from_attributes": True}


class CartOut(BaseModel):
    items: list[CartItemOut]
    total: float


class OrderItemOut(BaseModel):
    id: int
    product: ProductOut
    size: str
    color: str
    quantity: int
    unit_price: float

    model_config = {"from_attributes": True}


class OrderOut(BaseModel):
    id: int
    total: float
    status: str
    return_prediction: dict
    created_at: datetime
    items: list[OrderItemOut]

    model_config = {"from_attributes": True}


class OutfitIn(BaseModel):
    name: str
    items: list[dict]


class OutfitOut(BaseModel):
    id: int
    name: str
    items: list
    created_at: datetime

    model_config = {"from_attributes": True}
