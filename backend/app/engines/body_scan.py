"""Motor de escaneo corporal (stub).

Implementación real prevista: MediaPipe Pose + segmentación con OpenCV para
extraer landmarks, y estimación de profundidad para calcular circunferencias.
El stub deriva medidas plausibles y deterministas a partir de las capturas
recibidas, de modo que el mismo escaneo siempre produce el mismo avatar.
"""

import hashlib


def extract_measurements(
    captures: list[dict], height_cm: float | None = None, sex: str = "masculino"
) -> dict:
    if not captures:
        raise ValueError("Se requiere al menos una captura para el escaneo")

    # Semilla determinista a partir del contenido de las capturas
    seed_material = "".join(c.get("pose", "") + c.get("image_base64", "")[:64] for c in captures)
    seed = int(hashlib.sha256(seed_material.encode()).hexdigest()[:8], 16)

    def vary(base: float, spread: float) -> float:
        # Variación pseudoaleatoria pero determinista en [-spread, +spread]
        nonlocal seed
        seed = (seed * 1103515245 + 12345) % (2**31)
        return round(base + (seed / 2**31 - 0.5) * 2 * spread, 1)

    fem = sex == "femenino"
    # Antropometría base por sexo (percentil medio, cm)
    base_altura = 162.0 if fem else 175.0
    altura = height_cm if height_cm else vary(base_altura, 10.0)
    factor = altura / base_altura

    proportions = {
        "ancho_hombros_cm": (39.0 if fem else 45.5, 2.5),
        "pecho_cm": (90.0 if fem else 98.0, 7.0),
        "cintura_cm": (72.0 if fem else 86.0, 7.0),
        "cadera_cm": (100.0 if fem else 97.0, 6.0),
        "largo_brazo_cm": (56.0 if fem else 61.0, 3.0),
        "largo_pierna_cm": (76.0 if fem else 82.0, 4.0),
        "cuello_cm": (33.0 if fem else 38.5, 2.0),
        "peso_estimado_kg": (60.0 if fem else 76.0, 9.0),
    }

    shapes = (
        ["reloj de arena", "triangular", "rectangular", "ovalada"]
        if fem
        else ["rectangular", "trapecio", "triangular invertida", "ovalada"]
    )

    return {
        "sexo": sex,
        "altura_cm": round(altura, 1),
        **{k: vary(base * factor, spread) for k, (base, spread) in proportions.items()},
        "forma_corporal": shapes[seed % 4],
        "postura": "natural",
        "capturas_procesadas": len(captures),
    }
