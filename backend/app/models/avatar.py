import uuid
from datetime import datetime

from sqlalchemy import JSON, Boolean, DateTime, ForeignKey, Integer, String, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.session import Base


class Avatar(Base):
    """Identidad digital del cliente: malla 3D, medidas y token seguro reutilizable."""

    __tablename__ = "avatars"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    token: Mapped[str] = mapped_column(
        String(64), unique=True, index=True, default=lambda: uuid.uuid4().hex
    )
    # Medidas corporales extraídas por el motor de escaneo (cm), p.ej.
    # {"altura": 175, "pecho": 96, "cintura": 82, "cadera": 98, ...}
    measurements: Mapped[dict] = mapped_column(JSON, default=dict)
    # Referencia a la malla 3D en object storage (stub en esta fase)
    mesh_url: Mapped[str] = mapped_column(String(512), default="")
    # Modo de visualización: realista | minimalista | estilizado | privacidad
    display_mode: Mapped[str] = mapped_column(String(32), default="realista")
    version: Mapped[int] = mapped_column(Integer, default=1)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    user = relationship("User", back_populates="avatars")
