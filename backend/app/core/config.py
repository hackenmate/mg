from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    """Configuración global del backend (variables de entorno)."""

    app_name: str = "MG VirtualFit AI"
    database_url: str = "postgresql+psycopg://mg:mg_dev_password@localhost:5432/virtualfit"
    jwt_secret: str = "dev-secret-cambiar-en-produccion"
    jwt_algorithm: str = "HS256"
    jwt_expires_minutes: int = 1440
    cors_origins: str = "http://localhost:3000"

    class Config:
        env_file = ".env"

    @property
    def cors_origins_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


settings = Settings()
