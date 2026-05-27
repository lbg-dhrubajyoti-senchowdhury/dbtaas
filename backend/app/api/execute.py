"""Execute API — compile + run SQL via dbt."""

import logging
from fastapi import APIRouter, HTTPException

from app.models.schemas import ExecuteRequest, ExecutionResult
from app.services.dbt_executor import DbtExecutor
from app.services.project_manager import ProjectManager
from app.config import settings

router = APIRouter()
logger = logging.getLogger(__name__)
project_manager = ProjectManager()


@router.post("/", response_model=ExecutionResult)
async def execute_sql(request: ExecuteRequest):
    """
    Execute SQL + Jinja against BigQuery via dbt-core.

    Optionally connects to an existing dbt project for macro/source access.
    """
    if not request.sql.strip():
        raise HTTPException(status_code=400, detail="SQL cannot be empty")

    # Resolve project path if provided
    project_path = None
    if request.project_id:
        project = project_manager.get_project(request.project_id)
        if not project:
            raise HTTPException(
                status_code=404,
                detail=f"Project '{request.project_id}' not found",
            )
        project_path = project["path"]

    # Create executor with optional project context
    executor = DbtExecutor(project_path=project_path)

    # Execute
    target_project = request.target_project or settings.default_bq_project
    target_dataset = request.target_dataset or settings.default_bq_dataset

    result = executor.execute(
        sql=request.sql,
        macros=request.macros if request.macros else None,
        compile_only=request.compile_only,
        full_refresh=request.full_refresh,
        target_dataset=target_dataset,
        target_project=target_project,
    )

    return ExecutionResult(**result)
