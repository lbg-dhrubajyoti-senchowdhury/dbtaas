"""
Lightweight Jinja2-based SQL compiler.

Provides basic Jinja2 rendering for SQL templates without requiring dbt-core.
Supports custom macros and basic source()/ref() stubs.
Used as fallback when dbt-core is not installed or for faster compile-only preview.
"""

import time
import logging
from typing import Any
from jinja2 import Environment, BaseLoader, TemplateSyntaxError

logger = logging.getLogger(__name__)


class JinjaCompiler:
    """Renders SQL + Jinja templates with macro support."""

    def __init__(
        self,
        project_id: str | None = None,
        bq_project: str = "",
        bq_dataset: str = "",
        use_duckdb_source: bool = False,
    ):
        self.project_id = project_id
        self.bq_project = bq_project
        self.bq_dataset = bq_dataset
        # When True, source() renders as "schema__table" (DuckDB alias) instead of `project.schema.table`
        self.use_duckdb_source = use_duckdb_source
        self._env = self._create_environment()

    def compile(self, sql: str, macros: list[str] | None = None) -> dict:
        """Compile SQL + Jinja to rendered SQL."""
        start = time.time()

        try:
            # Build template: all macros defined first, then user SQL
            parts = []
            if macros:
                for macro in macros:
                    parts.append(macro.strip())
            parts.append(sql)

            template_source = "\n\n".join(parts)
            template = self._env.from_string(template_source)
            rendered = template.render()

            # Strip empty lines from macro definitions (they produce blank output)
            lines = [line for line in rendered.split("\n") if line.strip()]
            compiled_sql = "\n".join(lines)

            compile_time = (time.time() - start) * 1000
            return {
                "success": True,
                "compiled_sql": compiled_sql,
                "error": None,
                "rows": None,
                "row_count": None,
                "execution_time_ms": compile_time,
                "compile_time_ms": compile_time,
            }

        except TemplateSyntaxError as e:
            compile_time = (time.time() - start) * 1000
            return {
                "success": False,
                "compiled_sql": None,
                "error": f"Jinja syntax error on line {e.lineno}: {e.message}",
                "rows": None,
                "row_count": None,
                "execution_time_ms": compile_time,
                "compile_time_ms": compile_time,
            }
        except Exception as e:
            compile_time = (time.time() - start) * 1000
            return {
                "success": False,
                "compiled_sql": None,
                "error": f"Compilation error: {str(e)}",
                "rows": None,
                "row_count": None,
                "execution_time_ms": compile_time,
                "compile_time_ms": compile_time,
            }

    def _load_macros_into_env(self, macros: list[str]):
        """Legacy method — kept for compatibility."""
        pass

    def _create_environment(self) -> Environment:
        """Create Jinja2 environment with dbt-like globals."""
        env = Environment(
            loader=BaseLoader(),
            extensions=["jinja2.ext.do", "jinja2.ext.loopcontrols"],
            # dbt uses these delimiters
            block_start_string="{%",
            block_end_string="%}",
            variable_start_string="{{",
            variable_end_string="}}",
            comment_start_string="{#",
            comment_end_string="#}",
        )

        # Register dbt-like global functions
        env.globals["source"] = self._source
        env.globals["ref"] = self._ref
        env.globals["config"] = self._config
        env.globals["this"] = self._this()
        env.globals["is_incremental"] = self._is_incremental
        env.globals["var"] = self._var
        env.globals["env_var"] = self._env_var
        env.globals["log"] = self._log
        env.globals["exceptions"] = self._exceptions()
        env.globals["execute"] = False  # Compile-only mode
        env.globals["run_query"] = self._run_query
        env.globals["run_started_at"] = __import__("datetime").datetime.now()
        env.globals["adapter"] = self._adapter_stub()
        env.globals["target"] = {
            "name": "dev",
            "schema": self.bq_dataset,
            "type": "bigquery",
            "project": self.bq_project,
        }

        return env

    def _source(self, source_name: str, table_name: str) -> str:
        """Simulate dbt source() — returns table reference."""
        if self.use_duckdb_source:
            # DuckDB mode: return alias matching what the transpiler creates from backticks
            return f'"{source_name}__{table_name}"'
        return f"`{self.bq_project}.{source_name}.{table_name}`"

    def _ref(self, model_name: str) -> str:
        """Simulate dbt ref() — returns reference to model as table."""
        if self.use_duckdb_source:
            return f'"{self.bq_dataset}__{model_name}"'
        return f"`{self.bq_project}.{self.bq_dataset}.{model_name}`"

    def _config(self, **kwargs: Any) -> str:
        """Simulate dbt config() — no-op, returns empty string."""
        return ""

    def _this(self) -> str:
        """Simulate dbt this — returns target table reference."""
        return f"`{self.bq_project}.{self.bq_dataset}.user_query`"

    def _is_incremental(self) -> bool:
        """Simulate dbt is_incremental() — returns False for ad-hoc queries."""
        return False

    def _var(self, name: str, default: Any = None) -> Any:
        """Simulate dbt var() — returns default value."""
        return default if default is not None else ""

    def _env_var(self, name: str, default: str = "") -> str:
        """Simulate dbt env_var() — returns environment variable or default."""
        import os
        return os.environ.get(name, default)

    def _log(self, msg: str, info: bool = False) -> str:
        """Simulate dbt log() — no-op in compile mode, returns empty string."""
        return ""

    def _run_query(self, query: str) -> None:
        """Simulate dbt run_query() — returns None in compile mode."""
        return None

    @staticmethod
    def _exceptions():
        """Simulate dbt exceptions module."""
        class _Exceptions:
            @staticmethod
            def raise_compiler_error(msg: str):
                raise Exception(f"Compiler Error: {msg}")
        return _Exceptions()

    @staticmethod
    def _adapter_stub():
        """Simulate dbt adapter object for compile mode."""
        class _Adapter:
            @staticmethod
            def dispatch(macro_name: str, *args, **kwargs):
                return lambda *a, **kw: ""
        return _Adapter()
