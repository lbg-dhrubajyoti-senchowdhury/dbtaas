"""
Core dbt execution engine.

Creates ephemeral dbt projects on-the-fly, injects user SQL + macros,
and invokes dbtRunner programmatically.
"""

import shutil
import tempfile
import time
import logging
from pathlib import Path

from app.config import settings

logger = logging.getLogger(__name__)


class DbtExecutor:
    """Executes SQL via dbt-core's programmatic API."""

    def __init__(self, project_path: str | None = None):
        """
        Args:
            project_path: Path to an existing dbt project to connect to.
                         If provided, macros and sources from this project
                         will be available in the execution context.
        """
        self.project_path = project_path

    def execute(
        self,
        sql: str,
        macros: list[str] | None = None,
        compile_only: bool = False,
        full_refresh: bool = True,
        target_dataset: str | None = None,
        target_project: str | None = None,
    ) -> dict:
        """
        Execute or compile SQL using dbt-core.

        Creates a temporary dbt project, injects the SQL as a model,
        and runs dbtRunner.

        Returns dict with: success, compiled_sql, error, rows, timing
        """
        target_dataset = target_dataset or settings.default_bq_dataset
        target_project = target_project or settings.default_bq_project

        tmp_dir = tempfile.mkdtemp(
            prefix="dbtaas_", dir=settings.temp_dir
        )

        try:
            # 1. Scaffold temp project
            self._scaffold_project(tmp_dir, target_dataset, target_project)

            # 2. Inject user macros
            if macros:
                self._inject_macros(tmp_dir, macros)

            # 3. Link existing project context (macros + sources)
            if self.project_path:
                self._link_project_context(tmp_dir)

            # 4. Write user SQL as a model
            model_path = Path(tmp_dir) / "models" / "user_query.sql"
            model_sql = self._wrap_model_sql(sql, compile_only)
            model_path.write_text(model_sql, encoding="utf-8")

            # 5. Invoke dbtRunner
            compile_start = time.time()

            try:
                from dbt.cli.main import dbtRunner

                runner = dbtRunner()

                if compile_only:
                    command = [
                        "compile",
                        "--select", "user_query",
                        "--project-dir", tmp_dir,
                        "--profiles-dir", tmp_dir,
                    ]
                else:
                    command = [
                        "run",
                        "--select", "user_query",
                        "--project-dir", tmp_dir,
                        "--profiles-dir", tmp_dir,
                    ]
                    if full_refresh:
                        command.append("--full-refresh")

                result = runner.invoke(command)
                compile_time = (time.time() - compile_start) * 1000

                # Read compiled SQL
                compiled_sql = self._read_compiled_sql(tmp_dir)

                if result.success:
                    return {
                        "success": True,
                        "compiled_sql": compiled_sql,
                        "error": None,
                        "rows": None,
                        "execution_time_ms": compile_time,
                        "compile_time_ms": compile_time,
                    }
                else:
                    error_msg = str(result.exception) if result.exception else "dbt execution failed"
                    return {
                        "success": False,
                        "compiled_sql": compiled_sql,
                        "error": error_msg,
                        "rows": None,
                        "execution_time_ms": compile_time,
                        "compile_time_ms": compile_time,
                    }

            except (ImportError, Exception) as e:
                # dbt-core not installed or failed — use Jinja compiler fallback
                logger.info(f"dbt-core unavailable ({e}), using Jinja compiler fallback")
                return self._jinja_fallback(sql, macros, target_dataset, target_project, compile_start)

        except Exception as e:
            logger.exception("dbt execution failed")
            return {
                "success": False,
                "compiled_sql": None,
                "error": str(e),
                "rows": None,
                "execution_time_ms": None,
                "compile_time_ms": None,
            }
        finally:
            # Cleanup temp directory
            shutil.rmtree(tmp_dir, ignore_errors=True)

    def compile_only(self, sql: str, macros: list[str] | None = None) -> dict:
        """Convenience method for compile-only mode."""
        return self.execute(sql, macros=macros, compile_only=True)

    def _scaffold_project(self, tmp_dir: str, dataset: str, project: str):
        """Create minimal dbt_project.yml + profiles.yml."""
        project_yml = Path(tmp_dir) / "dbt_project.yml"
        project_yml.write_text(
            f"""name: dbtaas_ephemeral
version: '1.0.0'
config-version: 2
profile: dbtaas
model-paths: ["models"]
macro-paths: ["macros"]
""",
            encoding="utf-8",
        )

        profiles_yml = Path(tmp_dir) / "profiles.yml"
        profiles_yml.write_text(
            f"""dbtaas:
  target: dev
  outputs:
    dev:
      type: bigquery
      method: oauth
      project: {project}
      dataset: {dataset}
      location: {settings.default_bq_location}
      threads: 4
      timeout_seconds: 300
""",
            encoding="utf-8",
        )

        # Create required directories
        (Path(tmp_dir) / "models").mkdir(exist_ok=True)
        (Path(tmp_dir) / "macros").mkdir(exist_ok=True)

    def _inject_macros(self, tmp_dir: str, macros: list[str]):
        """Write user-defined macros into the temp project."""
        macros_dir = Path(tmp_dir) / "macros"
        for i, macro_body in enumerate(macros):
            macro_file = macros_dir / f"user_macro_{i}.sql"
            macro_file.write_text(macro_body, encoding="utf-8")

    def _link_project_context(self, tmp_dir: str):
        """Copy macros and schema from connected dbt project."""
        src_project = Path(self.project_path)

        # Copy macros
        src_macros = src_project / "macros"
        if src_macros.exists():
            dst_macros = Path(tmp_dir) / "macros" / "project"
            shutil.copytree(src_macros, dst_macros, dirs_exist_ok=True)

        # Copy schema.yml for source() resolution
        src_schema = src_project / "models" / "schema.yml"
        if src_schema.exists():
            shutil.copy2(src_schema, Path(tmp_dir) / "models" / "schema.yml")

        # Copy any other .yml files in models/ that define sources
        models_dir = src_project / "models"
        if models_dir.exists():
            for yml_file in models_dir.glob("**/*.yml"):
                if yml_file.name != "schema.yml":
                    dest = Path(tmp_dir) / "models" / yml_file.relative_to(models_dir)
                    dest.parent.mkdir(parents=True, exist_ok=True)
                    shutil.copy2(yml_file, dest)

    def _wrap_model_sql(self, sql: str, compile_only: bool) -> str:
        """Wrap user SQL with dbt model config."""
        if compile_only:
            # For compile-only, use ephemeral to avoid any BQ interaction
            config = "{{ config(materialized='ephemeral') }}"
        else:
            # For execution, create a view (lightweight, fast)
            config = "{{ config(materialized='view') }}"
        return f"{config}\n\n{sql}\n"

    def _read_compiled_sql(self, tmp_dir: str) -> str | None:
        """Read the compiled SQL output from dbt's target directory."""
        compiled_path = (
            Path(tmp_dir) / "target" / "compiled" / "dbtaas_ephemeral" / "models" / "user_query.sql"
        )
        if compiled_path.exists():
            return compiled_path.read_text(encoding="utf-8")
        return None

    def _simulate_compile(self, tmp_dir: str, sql: str, start_time: float) -> dict:
        """
        Fallback when dbt-core is not installed.
        Returns the raw SQL without Jinja rendering (for local dev/testing).
        """
        compile_time = (time.time() - start_time) * 1000
        return {
            "success": True,
            "compiled_sql": f"-- [SIMULATED - dbt-core not available]\n-- Raw SQL (Jinja not rendered):\n{sql}",
            "error": None,
            "rows": None,
            "execution_time_ms": compile_time,
            "compile_time_ms": compile_time,
        }

    def _jinja_fallback(
        self,
        sql: str,
        macros: list[str] | None,
        target_dataset: str,
        target_project: str,
        start_time: float,
    ) -> dict:
        """Use lightweight Jinja compiler when dbt-core is unavailable."""
        from app.services.jinja_compiler import JinjaCompiler

        compiler = JinjaCompiler(
            project_id=self.project_path,
            bq_project=target_project,
            bq_dataset=target_dataset,
        )

        # Load project macros if connected
        all_macros = list(macros) if macros else []
        if self.project_path:
            project_macros_dir = Path(self.project_path) / "macros"
            if project_macros_dir.exists():
                for macro_file in project_macros_dir.glob("**/*.sql"):
                    try:
                        all_macros.append(macro_file.read_text(encoding="utf-8"))
                    except Exception:
                        pass

        return compiler.compile(sql, all_macros if all_macros else None)
