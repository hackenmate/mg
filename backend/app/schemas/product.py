from datetime import datetime

from pydantic import BaseModel


class ProductOut(BaseModel):
    id: int
    name: str
    description: str
    category: str
    brand: str
    price: float
    sizes: list
    colors: list
    fabric: dict
    fit: str
    image_url: str
    model_3d_url: str
    stock: int
    created_at: datetime

    model_config = {"from_attributes": True}
