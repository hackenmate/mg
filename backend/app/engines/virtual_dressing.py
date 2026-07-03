"""Motor de vestido virtual + análisis de ajuste (stub).

Implementación real prevista: ajuste de la prenda 3D sobre la malla del
avatar con detección de colisiones, y análisis de tensión de tela por zona.
El stub evalúa cada zona comparando medidas contra la talla elegida.
"""

from app.engines.size_prediction import SIZE_CHART

ZONES = ["pecho", "hombros", "mangas", "cintura", "largo"]


def analyze_fit(measurements: dict, product: dict, size: str) -> tuple[list[dict], float]:
    target = SIZE_CHART.get(size, 96)
    pecho = measurements.get("pecho_cm", 96)
    delta = target - pecho  # positivo = holgado, negativo = ajustado

    def rate(offset: float) -> tuple[str, str]:
        d = delta + offset
        if -3 <= d <= 5:
            return "perfecto", "Ajuste ideal para tu cuerpo"
        if d > 5:
            return "holgado", f"Queda {abs(round(d))} cm holgado aprox."
        return "ajustado", f"Queda {abs(round(d))} cm ajustado aprox."

    analysis = []
    offsets = {"pecho": 0, "hombros": 1, "mangas": 3, "cintura": -1, "largo": 2}
    for zone in ZONES:
        rating, detail = rate(offsets[zone])
        analysis.append({"zone": zone, "rating": rating, "detail": detail})

    perfect_count = sum(1 for a in analysis if a["rating"] == "perfecto")
    comfort = round(0.6 + 0.4 * perfect_count / len(ZONES), 2)
    return analysis, comfort
