from datetime import datetime

from sqlalchemy import JSON, DateTime, Numeric, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column

from app.db.session import Base


class Product(Base):
    __tablename__ = "products"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(255))
    description: Mapped[str] = mapped_column(Text, default="")
    # Categorías: camisetas, camisas, pantalones, chaquetas, vestidos,
    # zapatos, accesorios, deportivo, formal...
    category: Mapped[str] = mapped_column(String(64), index=True)
    brand: Mapped[str] = mapped_column(String(128), default="MG")
    price: Mapped[float] = mapped_column(Numeric(10, 2))
    # Tallas disponibles con medidas de referencia por talla (calibración por marca)
    sizes: Mapped[list] = mapped_column(JSON, default=list)
    colors: Mapped[list] = mapped_column(JSON, default=list)
    # Tipo de tela y parámetros físicos para el motor de simulación
    fabric: Mapped[dict] = mapped_column(JSON, default=dict)
    # Ajuste de corte: slim | regular | oversize
    fit: Mapped[str] = mapped_column(String(32), default="regular")
    image_url: Mapped[str] = mapped_column(String(512), default="")
    model_3d_url: Mapped[str] = mapped_column(String(512), default="")
    stock: Mapped[int] = mapped_column(default=0)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
