"""Motor de simulación de tela (stub).

Implementación real prevista: simulación física (posición-based dynamics)
ejecutada en el cliente 3D con parámetros de material provistos por este
servicio. El stub traduce el tipo de tela del producto a parámetros físicos
que el visor Three.js del frontend puede aplicar.
"""

FABRIC_PRESETS = {
    "algodon": {"stiffness": 0.55, "weight": 0.4, "elasticity": 0.25, "wrinkle": 0.6},
    "denim": {"stiffness": 0.85, "weight": 0.8, "elasticity": 0.1, "wrinkle": 0.3},
    "lana": {"stiffness": 0.6, "weight": 0.7, "elasticity": 0.3, "wrinkle": 0.4},
    "seda": {"stiffness": 0.2, "weight": 0.2, "elasticity": 0.35, "wrinkle": 0.8},
    "poliester": {"stiffness": 0.45, "weight": 0.35, "elasticity": 0.5, "wrinkle": 0.35},
    "cuero": {"stiffness": 0.95, "weight": 0.9, "elasticity": 0.05, "wrinkle": 0.15},
}


def simulation_params(product: dict) -> dict:
    fabric_type = (product.get("fabric") or {}).get("tipo", "algodon")
    preset = FABRIC_PRESETS.get(fabric_type, FABRIC_PRESETS["algodon"])
    return {
        "fabric_type": fabric_type,
        **preset,
        "gravity": 9.81,
        "collision_detection": True,
        "wind": 0.0,
    }
