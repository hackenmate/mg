from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import get_active_avatar, get_current_user
from app.db.session import get_db
from app.engines.cloth_simulation import simulation_params
from app.engines.size_prediction import recommend_size
from app.engines.virtual_dressing import analyze_fit
from app.models import Product, User
from app.schemas.tryon import TryOnRequest, TryOnResponse

router = APIRouter(prefix="/api/tryon", tags=["tryon"])


@router.post("", response_model=TryOnResponse)
def try_on(
    payload: TryOnRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    product = db.get(Product, payload.product_id)
    if product is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Producto no encontrado")

    avatar = get_active_avatar(user, db)
    if avatar is None:
        raise HTTPException(
            status.HTTP_409_CONFLICT, "Crea tu avatar antes de usar el probador virtual"
        )

    product_dict = {"fit": product.fit, "sizes": product.sizes, "fabric": product.fabric}
    recommendation = recommend_size(avatar.measurements, product_dict)
    size = payload.size or recommendation["recommended_size"]
    fit_analysis, comfort = analyze_fit(avatar.measurements, product_dict, size)

    return TryOnResponse(
        product_id=product.id,
        size_recommendation=recommendation,
        fit_analysis=fit_analysis,
        comfort_score=comfort,
        simulation_params=simulation_params(product_dict),
    )
