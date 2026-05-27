"""
DuckDB local execution engine.

Executes compiled BigQuery SQL locally using DuckDB:
  1. Jinja is compiled (source() → table aliases, macros expanded)
  2. SQL is transpiled BQ→DuckDB
  3. Mock data tables are registered in an in-memory DuckDB
  4. Query is executed and results returned as rows
"""

import time
import logging
from pathlib import Path
from typing import Any

import duckdb

from app.services.jinja_compiler import JinjaCompiler
from app.services.bq_to_duckdb import BQToDuckDBTranspiler
from app.config import settings

logger = logging.getLogger(__name__)


class DuckDBExecutor:
    """
    Executes SQL locally using DuckDB as a BigQuery mock.

    Workflow:
      compile SQL + macros (Jinja → SQL)
        → transpile BQ→DuckDB syntax
          → register mock tables
            → execute
              → return rows
    """

    def __init__(self, project_path: str | None = None):
        self.project_path = project_path
        self.transpiler = BQToDuckDBTranspiler()

    def execute(
        self,
        sql: str,
        macros: list[str] | None = None,
        mock_data: dict[str, list[dict]] | None = None,
        row_limit: int = 500,
    ) -> dict:
        """
        Compile + transpile + execute SQL locally via DuckDB.

        Args:
            sql: SQL + Jinja template (user input)
            macros: Custom macro definitions
            mock_data: {source_alias: [{col: val, ...}, ...]}
                       Keys match the alias used by source() calls.
                       e.g. {"dmn01_cus_fdp_schema__person_detail_current_view": [...rows...]}
            row_limit: Max rows to return (default 500)

        Returns:
            dict with success, compiled_sql, duckdb_sql, error, rows, timing
        """
        start = time.time()

        # ── Step 1: Load project macros
        all_macros = list(macros) if macros else []
        if self.project_path:
            all_macros = self._load_project_macros() + all_macros

        # ── Step 2: Compile Jinja → SQL (using DuckDB-aware source() rendering)
        compiler = JinjaCompiler(
            project_id=self.project_path,
            bq_project="local",
            bq_dataset="main",
            use_duckdb_source=True,  # source() → "schema__table" not `project.schema.table`
        )
        compile_result = compiler.compile(sql, all_macros if all_macros else None)

        if not compile_result["success"]:
            return {**compile_result, "duckdb_sql": None, "rows": None}

        compiled_sql = compile_result["compiled_sql"]
        compile_time = compile_result["compile_time_ms"]

        # ── Step 3: Transpile BQ → DuckDB syntax
        try:
            duckdb_sql = self.transpiler.translate(compiled_sql)
        except Exception as e:
            return {
                "success": False,
                "compiled_sql": compiled_sql,
                "duckdb_sql": None,
                "error": f"SQL transpilation error: {e}",
                "rows": None,
                "row_count": None,
                "execution_time_ms": (time.time() - start) * 1000,
                "compile_time_ms": compile_time,
            }

        # ── Step 4: Execute in DuckDB
        exec_start = time.time()
        try:
            conn = duckdb.connect(":memory:")
            self._register_mock_tables(conn, mock_data or {})
            self._register_dbt_macros_as_udf(conn)

            # Apply row limit if not already in query
            limited_sql = self._apply_limit(duckdb_sql, row_limit)

            result = conn.execute(limited_sql).fetchdf()
            conn.close()

            rows = result.to_dict(orient="records")
            exec_time = (time.time() - exec_start) * 1000
            total_time = (time.time() - start) * 1000

            return {
                "success": True,
                "compiled_sql": compiled_sql,
                "duckdb_sql": duckdb_sql,
                "error": None,
                "rows": rows,
                "row_count": len(rows),
                "execution_time_ms": total_time,
                "compile_time_ms": compile_time,
            }

        except duckdb.Error as e:
            total_time = (time.time() - start) * 1000
            return {
                "success": False,
                "compiled_sql": compiled_sql,
                "duckdb_sql": duckdb_sql,
                "error": f"DuckDB error: {str(e)}",
                "rows": None,
                "row_count": None,
                "execution_time_ms": total_time,
                "compile_time_ms": compile_time,
            }
        except Exception as e:
            logger.exception("DuckDB execution failed")
            total_time = (time.time() - start) * 1000
            return {
                "success": False,
                "compiled_sql": compiled_sql,
                "duckdb_sql": duckdb_sql,
                "error": str(e),
                "rows": None,
                "row_count": None,
                "execution_time_ms": total_time,
                "compile_time_ms": compile_time,
            }

    def _register_mock_tables(self, conn: duckdb.DuckDBPyConnection, mock_data: dict[str, list[dict]]):
        """
        Register mock data dicts as DuckDB in-memory tables.

        Table names match the aliased form used by the transpiler:
          `project.schema.table` → "schema__table"
        """
        import pandas as pd

        for table_alias, rows in mock_data.items():
            if not rows:
                continue
            try:
                df = pd.DataFrame(rows)
                # Register WITHOUT outer quotes — the SQL uses "alias" as a quoted
                # identifier which resolves to alias (no surrounding quotes in the name)
                conn.register(table_alias, df)
                logger.debug(f"Registered mock table: {table_alias} ({len(rows)} rows)")
            except Exception as e:
                logger.warning(f"Failed to register mock table {table_alias}: {e}")

    def _register_dbt_macros_as_udf(self, conn: duckdb.DuckDBPyConnection):
        """Register DuckDB-compatible scalar UDFs for common dbt patterns."""
        # LTRIM with chars (BQ LTRIM supports char list, DuckDB ltrim also does)
        # No extra UDFs needed for core macros — they're handled by transpiler
        pass

    def _load_project_macros(self) -> list[str]:
        """Load all macros from the connected project."""
        macros = []
        if not self.project_path:
            return macros
        macros_dir = Path(self.project_path) / "macros"
        if macros_dir.exists():
            for f in macros_dir.glob("**/*.sql"):
                try:
                    macros.append(f.read_text(encoding="utf-8"))
                except Exception:
                    pass
        return macros

    def _apply_limit(self, sql: str, limit: int) -> str:
        """Add LIMIT if not already present."""
        if re.search(r'\bLIMIT\s+\d+', sql, re.IGNORECASE):
            return sql
        return f"{sql.rstrip(';')}\nLIMIT {limit}"

    def get_transpiled_sql(self, sql: str, macros: list[str] | None = None) -> dict:
        """Compile + transpile only (no execution). Useful for previewing DuckDB SQL."""
        all_macros = list(macros) if macros else []
        if self.project_path:
            all_macros = self._load_project_macros() + all_macros

        compiler = JinjaCompiler(
            bq_project="local",
            bq_dataset="main",
            use_duckdb_source=True,
        )
        compile_result = compiler.compile(sql, all_macros if all_macros else None)
        if not compile_result["success"]:
            return {**compile_result, "duckdb_sql": None}

        try:
            duckdb_sql = self.transpiler.translate(compile_result["compiled_sql"])
            return {**compile_result, "duckdb_sql": duckdb_sql, "success": True}
        except Exception as e:
            return {**compile_result, "duckdb_sql": None, "error": str(e), "success": False}


# Fix missing import at module level
import re
