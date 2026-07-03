"""Motor de recomendación de talla (stub).

Implementación real prevista: modelo LightGBM entrenado con medidas
corporales, calibración por marca, historial de compras y devoluciones.
El stub compara las medidas del avatar contra la tabla de tallas del
producto y elige la de menor desviación.
"""

# Tabla de referencia genérica: pecho (cm) por talla
SIZE_CHART = {"XS": 84, "S": 90, "M": 96, "L": 104, "XL": 112, "XXL": 120}


def recommend_size(measurements: dict, product: dict) -> dict:
    pecho = measurements.get("pecho_cm", 96)
    fit = product.get("fit", "regular")

    # El corte slim requiere holgura extra; el oversize permite bajar una referencia
    adjusted = pecho + (4 if fit == "slim" else -4 if fit == "oversize" else 0)

    available = [s for s in product.get("sizes", []) if s in SIZE_CHART] or list(SIZE_CHART)
    best = min(available, key=lambda s: abs(SIZE_CHART[s] - adjusted))
    deviation = abs(SIZE_CHART[best] - adjusted)
    confidence = round(max(0.6, 0.98 - deviation * 0.015), 2)

    reasons = [
        f"Medida de pecho del avatar: {pecho} cm",
        f"Corte del producto: {fit}",
        "Calibración de tallas de la marca MG",
    ]
    if deviation > 6:
        reasons.append("Tu medida queda entre dos tallas; revisa el análisis de ajuste")

    return {"recommended_size": best, "confidence": confidence, "reasons": reasons}
