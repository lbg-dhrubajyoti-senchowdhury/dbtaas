from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.api import execute, compile, macros, projects, local_execute

app = FastAPI(
    title=settings.app_name,
    description="dbt-as-a-Service: Execute SQL + Jinja against BigQuery via dbt-core",
    version="0.1.0",
)

# CORS for frontend dev server
app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.frontend_url, "http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register routers
app.include_router(execute.router, prefix="/api/execute", tags=["execute"])
app.include_router(compile.router, prefix="/api/compile", tags=["compile"])
app.include_router(macros.router, prefix="/api/macros", tags=["macros"])
app.include_router(projects.router, prefix="/api/projects", tags=["projects"])
app.include_router(local_execute.router, prefix="/api/local", tags=["local"])


@app.get("/health")
async def health():
    return {"status": "healthy", "service": settings.app_name}
