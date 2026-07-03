"""Asistente de moda con IA (stub).

Implementación real prevista: LLM (API de Claude) con contexto del catálogo,
el avatar y el historial del usuario. El stub responde en español con reglas
simples por palabra clave y sugiere productos del catálogo.
"""

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Product

KEYWORD_CATEGORY = {
    "zapato": "zapatos",
    "calzado": "zapatos",
    "pantalon": "pantalones",
    "pantalón": "pantalones",
    "jean": "pantalones",
    "camisa": "camisas",
    "camiseta": "camisetas",
    "chaqueta": "chaquetas",
    "vestido": "vestidos",
    "formal": "formal",
    "negocio": "formal",
    "casual": "casual",
    "deport": "deportivo",
    "accesorio": "accesorios",
}


def chat(db: Session, message: str) -> tuple[str, list[int]]:
    text = message.lower()

    category = next((cat for kw, cat in KEYWORD_CATEGORY.items() if kw in text), None)

    # Filtro de presupuesto: "menos de 80", "bajo $50"
    budget = None
    for token in text.replace("$", " ").split():
        if token.isdigit():
            budget = float(token)
            break

    query = select(Product).where(Product.stock > 0)
    if category:
        query = query.where(Product.category == category)
    if budget:
        query = query.where(Product.price <= budget)
    products = list(db.execute(query.limit(4)).scalars().all())

    if products:
        names = ", ".join(p.name for p in products)
        reply = f"¡Claro! Te recomiendo estas opciones: {names}. Pruébalas en tu avatar para ver cómo te quedan."
    elif category or budget:
        reply = "No encontré productos que cumplan ese criterio ahora mismo. ¿Quieres que busque en otra categoría o rango de precio?"
    else:
        reply = (
            "Soy tu asistente de moda MG. Puedo recomendarte outfits, combinar colores "
            "o buscar por presupuesto. Por ejemplo: «Muéstrame ropa casual» o «Sugiere zapatos por menos de 80»."
        )

    return reply, [p.id for p in products]
