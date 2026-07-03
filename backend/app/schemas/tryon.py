from pydantic import BaseModel


class TryOnRequest(BaseModel):
    product_id: int
    size: str | None = None


class FitZone(BaseModel):
    zone: str
    rating: str
    detail: str


class SizeRecommendation(BaseModel):
    recommended_size: str
    confidence: float
    reasons: list[str]


class TryOnResponse(BaseModel):
    product_id: int
    size_recommendation: SizeRecommendation
    fit_analysis: list[FitZone]
    comfort_score: float
    # Parámetros que el motor de simulación de tela entrega al visor 3D
    simulation_params: dict


class ChatRequest(BaseModel):
    message: str


class ChatResponse(BaseModel):
    reply: str
    suggested_product_ids: list[int] = []
