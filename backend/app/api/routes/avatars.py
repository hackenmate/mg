from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import get_active_avatar, get_current_user
from app.db.session import get_db
from app.engines.avatar_generation import generate_avatar_mesh
from app.engines.body_scan import extract_measurements
from app.models import Avatar, User
from app.schemas.avatar import AvatarOut, AvatarUpdate, ScanRequest

router = APIRouter(prefix="/api/avatars", tags=["avatars"])

DISPLAY_MODES = {"realista", "minimalista", "estilizado", "privacidad"}


@router.post("/scan", response_model=AvatarOut, status_code=status.HTTP_201_CREATED)
def scan_body(
    payload: ScanRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not payload.captures:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Se requieren capturas del escaneo")
    if payload.sex not in {"masculino", "femenino"}:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Sexo inválido; usa masculino o femenino")

    def _client_measurements_valid(m: dict | None) -> bool:
        if not isinstance(m, dict):
            return False
        for key in ("altura_cm", "pecho_cm", "cintura_cm", "cadera_cm"):
            try:
                value = float(m.get(key, 0))
            except (TypeError, ValueError):
                return False
            if not 25 <= value <= 250:
                return False
        return True

    # Medidas reales del cliente (MediaPipe) o estimación del servidor
    if _client_measurements_valid(payload.measurements):
        measurements = {**payload.measurements, "sexo": payload.sex}
    else:
        measurements = extract_measurements(
            [c.model_dump() for c in payload.captures], payload.height_cm, payload.sex
        )
    mesh_url = generate_avatar_mesh(measurements)

    previous = get_active_avatar(user, db)
    version = previous.version + 1 if previous else 1
    if previous:
        previous.is_active = False

    avatar = Avatar(
        user_id=user.id,
        measurements=measurements,
        mesh_url=mesh_url,
        version=version,
    )
    db.add(avatar)
    db.commit()
    db.refresh(avatar)
    return avatar


@router.get("/me", response_model=AvatarOut)
def my_avatar(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    avatar = get_active_avatar(user, db)
    if avatar is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Aún no has creado tu avatar")
    return avatar


@router.patch("/me", response_model=AvatarOut)
def update_avatar(
    payload: AvatarUpdate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    avatar = get_active_avatar(user, db)
    if avatar is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Aún no has creado tu avatar")
    if payload.display_mode:
        if payload.display_mode not in DISPLAY_MODES:
            raise HTTPException(
                status.HTTP_422_UNPROCESSABLE_ENTITY,
                f"Modo inválido; usa uno de: {', '.join(sorted(DISPLAY_MODES))}",
            )
        avatar.display_mode = payload.display_mode
    db.commit()
    db.refresh(avatar)
    return avatar


@router.delete("/me", status_code=status.HTTP_204_NO_CONTENT)
def delete_avatar(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    # Derecho al olvido: elimina todas las versiones del avatar del usuario
    db.query(Avatar).filter(Avatar.user_id == user.id).delete()
    db.commit()
