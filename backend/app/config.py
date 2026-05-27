from pydantic_settings import BaseSettings
from pathlib import Path


class Settings(BaseSettings):
    """Application settings loaded from environment variables."""

    # App
    app_name: str = "dbtaaS"
    debug: bool = True

    # Redis (for Celery task queue)
    redis_url: str = "redis://localhost:6379/0"

    # dbt defaults
    default_bq_project: str = "your-gcp-project-id"
    default_bq_dataset: str = "dbt_dev"
    default_bq_location: str = "europe-west2"

    # Project storage
    projects_dir: str = str(Path.home() / "Workspace")
    temp_dir: str = str(Path.home() / "Workspace" / "dbtaas" / ".tmp")

    # CORS
    frontend_url: str = "http://localhost:5173"

    class Config:
        env_file = ".env"
        env_file_encoding = "utf-8"


settings = Settings()
