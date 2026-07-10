from datetime import datetime

from pydantic import BaseModel, Field


class ScanCapture(BaseModel):
    """Una captura del escaneo corporal (frente, espalda, lado izquierdo/derecho)."""

    pose: str = Field(description="frente | espalda | izquierda | derecha")
    # Imagen en base64. En esta fase el motor no la procesa realmente;
    # solo se valida que exista para simular el pipeline completo.
    image_base64: str = ""


class ScanRequest(BaseModel):
    captures: list[ScanCapture]
    height_cm: float | None = Field(default=None, description="Altura declarada (opcional, mejora la calibración)")
    sex: str = Field(default="masculino", description="Sexo del avatar: masculino | femenino")
    # Medidas reales calculadas en el dispositivo (MediaPipe); si faltan,
    # el motor de escaneo del servidor genera la estimación
    measurements: dict | None = None


class AvatarOut(BaseModel):
    id: int
    token: str
    measurements: dict
    mesh_url: str
    display_mode: str
    version: int
    created_at: datetime

    model_config = {"from_attributes": True}


class AvatarUpdate(BaseModel):
    display_mode: str | None = None
