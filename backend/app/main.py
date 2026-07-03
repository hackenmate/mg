from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import auth, avatars, cart, orders, products, recommendations, stylist, tryon
from app.core.config import settings
from app.db.session import Base, SessionLocal, engine
from app.db.seed import seed_products


@asynccontextmanager
async def lifespan(app: FastAPI):
    # En producción esto se reemplaza por migraciones (Alembic)
    Base.metadata.create_all(bind=engine)
    with SessionLocal() as db:
        seed_products(db)
    yield


app = FastAPI(
    title=settings.app_name,
    description="Plataforma de probador virtual con IA — API del backend",
    version="0.1.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_origin_regex=r"http://(localhost|127\.0\.0\.1):\d+",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

for router_module in (auth, avatars, products, tryon, recommendations, stylist, cart, orders):
    app.include_router(router_module.router)


@app.get("/health", tags=["health"])
def health():
    return {"status": "ok", "service": settings.app_name}
