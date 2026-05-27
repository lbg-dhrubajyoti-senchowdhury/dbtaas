from pydantic import BaseModel, Field


class ExecuteRequest(BaseModel):
    """Request to compile and execute SQL via dbt."""

    sql: str = Field(..., description="SQL + Jinja template to execute")
    macros: list[str] = Field(default_factory=list, description="Custom macro definitions (raw Jinja SQL)")
    project_id: str | None = Field(None, description="Connected dbt project ID (directory name)")
    target_dataset: str = Field("dbt_dev", description="BigQuery target dataset")
    target_project: str = Field("", description="BigQuery target GCP project")
    compile_only: bool = Field(False, description="If true, only compile — do not execute")
    full_refresh: bool = Field(True, description="If true, run with --full-refresh")


class CompileRequest(BaseModel):
    """Request to compile SQL only (no execution)."""

    sql: str = Field(..., description="SQL + Jinja template to compile")
    macros: list[str] = Field(default_factory=list, description="Custom macro definitions")
    project_id: str | None = Field(None, description="Connected dbt project ID")


class MacroDefinition(BaseModel):
    """A user-defined macro."""

    name: str = Field(..., description="Macro name (without {% macro %} wrapper)")
    body: str = Field(..., description="Full macro definition including {% macro %} tags")
    description: str = Field("", description="Human-readable description")


class ExecutionResult(BaseModel):
    """Result of a dbt execution."""

    success: bool
    compiled_sql: str | None = None
    duckdb_sql: str | None = None
    error: str | None = None
    rows: list[dict] | None = None
    row_count: int | None = None
    execution_time_ms: float | None = None
    compile_time_ms: float | None = None


class LocalExecuteRequest(BaseModel):
    """Request to execute SQL locally via DuckDB (no BigQuery needed)."""

    sql: str = Field(..., description="SQL + Jinja template")
    macros: list[str] = Field(default_factory=list, description="Custom macro definitions")
    project_id: str | None = Field(None, description="Connected dbt project ID")
    mock_data: dict[str, list[dict]] = Field(
        default_factory=dict,
        description=(
            "Mock source tables. Keys are 'source_name__table_name' "
            "(matching the dbt source() alias). Values are lists of row dicts."
        ),
    )
    row_limit: int = Field(500, description="Max rows to return")


class ProjectInfo(BaseModel):
    """Information about a connected dbt project."""

    id: str
    name: str
    path: str
    sources: list[dict] = Field(default_factory=list)
    macros: list[str] = Field(default_factory=list)
    models: list[str] = Field(default_factory=list)
