"""Local execution API — run SQL via DuckDB (no BigQuery credentials needed)."""

import logging
from fastapi import APIRouter, HTTPException

from app.models.schemas import LocalExecuteRequest, ExecutionResult
from app.services.duckdb_executor import DuckDBExecutor
from app.services.project_manager import ProjectManager

router = APIRouter()
logger = logging.getLogger(__name__)
project_manager = ProjectManager()


@router.post("/", response_model=ExecutionResult)
async def execute_local(request: LocalExecuteRequest):
    """
    Execute SQL locally using DuckDB — no BigQuery credentials required.

    Workflow:
    1. Jinja macros are compiled (project macros auto-loaded if project_id given)
    2. BigQuery SQL is transpiled to DuckDB syntax
    3. Mock data tables are registered in an in-memory DuckDB instance
    4. Query executes and rows are returned

    Mock data format:
        "mock_data": {
            "dmn01_cus_fdp_schema__person_detail_current_view": [
                {"persistent_party_id": "P001", "title_tx": "MR", "first_name_tx": "John"}
            ]
        }
    The key pattern is: {source_name}__{table_name}
    (matches the dbt source('source_name', 'table_name') call)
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

    executor = DuckDBExecutor(project_path=project_path)

    result = executor.execute(
        sql=request.sql,
        macros=request.macros if request.macros else None,
        mock_data=request.mock_data,
        row_limit=request.row_limit,
    )

    return ExecutionResult(**{k: v for k, v in result.items() if k in ExecutionResult.model_fields})


@router.post("/transpile", response_model=ExecutionResult)
async def transpile_to_duckdb(request: LocalExecuteRequest):
    """
    Compile Jinja + transpile BQ→DuckDB without executing.

    Returns both the compiled BigQuery SQL and the DuckDB-translated SQL.
    Useful for reviewing what DuckDB will actually run.
    """
    if not request.sql.strip():
        raise HTTPException(status_code=400, detail="SQL cannot be empty")

    project_path = None
    if request.project_id:
        project = project_manager.get_project(request.project_id)
        if project:
            project_path = project["path"]

    executor = DuckDBExecutor(project_path=project_path)

    result = executor.get_transpiled_sql(
        sql=request.sql,
        macros=request.macros if request.macros else None,
    )

    return ExecutionResult(**{k: v for k, v in result.items() if k in ExecutionResult.model_fields})
