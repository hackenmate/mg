"""Motor de predicción de devoluciones (stub).

Implementación real prevista: clasificador entrenado con historial de
devoluciones, precisión de talla y análisis de ajuste. El stub estima el
riesgo según qué tan cerca está cada artículo de la talla recomendada
para el avatar del usuario.
"""

from app.engines.size_prediction import recommend_size


def predict_return_risk(measurements: dict | None, items: list[dict]) -> dict:
    if not items:
        return {"risk": "desconocido", "confidence": 0.0, "reasons": []}

    if not measurements:
        return {
            "risk": "medio",
            "confidence": 0.55,
            "reasons": ["Sin avatar escaneado no podemos validar el ajuste de las tallas"],
        }

    mismatches = 0
    for item in items:
        rec = recommend_size(measurements, item["product"])
        if item["size"] != rec["recommended_size"]:
            mismatches += 1

    ratio = mismatches / len(items)
    if ratio == 0:
        return {
            "risk": "bajo",
            "confidence": 0.97,
            "reasons": ["Todas las tallas coinciden con la recomendación de tu avatar", "Ajuste excelente"],
        }
    if ratio < 0.5:
        return {
            "risk": "medio",
            "confidence": 0.8,
            "reasons": [f"{mismatches} artículo(s) difieren de la talla recomendada"],
        }
    return {
        "risk": "alto",
        "confidence": 0.85,
        "reasons": ["La mayoría de las tallas elegidas no coinciden con tu avatar; revisa antes de comprar"],
    }
