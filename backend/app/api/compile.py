"""Compile API — compile SQL only (no execution)."""

import logging
from fastapi import APIRouter, HTTPException

from app.models.schemas import CompileRequest, ExecutionResult
from app.services.jinja_compiler import JinjaCompiler
from app.services.project_manager import ProjectManager
from app.config import settings
from pathlib import Path

router = APIRouter()
logger = logging.getLogger(__name__)
project_manager = ProjectManager()


@router.post("/", response_model=ExecutionResult)
async def compile_sql(request: CompileRequest):
    """
    Compile SQL + Jinja without executing against BigQuery.

    Uses the lightweight Jinja2 compiler for fast local rendering.
    Returns the rendered SQL with all Jinja macros expanded.
    """
    if not request.sql.strip():
        raise HTTPException(status_code=400, detail="SQL cannot be empty")

    # Collect macros
    all_macros = list(request.macros) if request.macros else []

    # Load project macros if connected
    if request.project_id:
        project = project_manager.get_project(request.project_id)
        if project:
            macros_dir = Path(project["path"]) / "macros"
            if macros_dir.exists():
                for macro_file in macros_dir.glob("**/*.sql"):
                    try:
                        all_macros.append(macro_file.read_text(encoding="utf-8"))
                    except Exception:
                        pass

    # Use Jinja compiler (fast, no BQ connection needed)
    compiler = JinjaCompiler(
        project_id=request.project_id,
        bq_project=settings.default_bq_project,
        bq_dataset=settings.default_bq_dataset,
    )

    result = compiler.compile(request.sql, all_macros if all_macros else None)
    return ExecutionResult(**result)
