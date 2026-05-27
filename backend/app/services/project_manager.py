"""
Project manager — discovers and manages connected dbt projects.
"""

import json
import logging
from pathlib import Path

import yaml

from app.config import settings

logger = logging.getLogger(__name__)

# Registry file that persists imported (non-auto-discovered) project paths
_REGISTRY_DIR = Path.home() / ".dbtaas"
_REGISTRY_FILE = _REGISTRY_DIR / "registry.json"


class ProjectManager:
    """Manages connections to existing dbt projects on the filesystem."""

    def __init__(self):
        self.projects_dir = Path(settings.projects_dir)

    # ── Registry helpers ───────────────────────────────────────────────────────

    def _load_registry(self) -> list[str]:
        """Return list of absolute path strings from the registry file."""
        try:
            if _REGISTRY_FILE.exists():
                data = json.loads(_REGISTRY_FILE.read_text(encoding="utf-8"))
                return [p for p in data.get("paths", []) if isinstance(p, str)]
        except Exception as e:
            logger.warning(f"Failed to read registry: {e}")
        return []

    def _save_registry(self, paths: list[str]) -> None:
        _REGISTRY_DIR.mkdir(parents=True, exist_ok=True)
        _REGISTRY_FILE.write_text(
            json.dumps({"paths": paths}, indent=2),
            encoding="utf-8",
        )

    def import_project(self, path: str) -> dict:
        """Register an existing dbt project by absolute filesystem path."""
        project_path = Path(path).resolve()

        if not project_path.exists() or not project_path.is_dir():
            raise ValueError(f"Directory not found: {path}")

        dbt_yml = self._find_dbt_project_yml(project_path, max_depth=0)
        if not dbt_yml:
            raise ValueError(
                f"No dbt_project.yml found in '{project_path}'. "
                "Is this a valid dbt project root?"
            )

        project_info = self._parse_project(dbt_yml)
        if not project_info:
            raise ValueError("Failed to parse dbt_project.yml")

        # Persist to registry (avoid duplicates)
        paths = self._load_registry()
        abs_str = str(project_path)
        if abs_str not in paths:
            paths.append(abs_str)
            self._save_registry(paths)
            logger.info(f"Imported project: {abs_str}")
        else:
            logger.info(f"Project already in registry: {abs_str}")

        return self._enrich_project(project_info)

    def remove_imported_project(self, project_path: str) -> bool:
        """Remove a project from the registry (does not delete files)."""
        paths = self._load_registry()
        new_paths = [p for p in paths if p != project_path]
        if len(new_paths) == len(paths):
            return False
        self._save_registry(new_paths)
        return True

    def create_project(
        self,
        name: str,
        description: str = "",
        profile: str = "default",
        dataset: str = "dbt_dev",
    ) -> dict:
        """Create a new dbt project with standard directory scaffolding."""
        # Sanitise name to filesystem-safe slug
        slug = name.lower().replace(" ", "-").replace("_", "-")
        project_dir = self.projects_dir / slug

        if project_dir.exists():
            raise ValueError(f"Directory '{slug}' already exists in workspace")

        # Create directories
        project_dir.mkdir(parents=True)
        (project_dir / "models").mkdir()
        (project_dir / "macros").mkdir()
        (project_dir / "tests").mkdir()
        (project_dir / "seeds").mkdir()
        (project_dir / "snapshots").mkdir()
        (project_dir / "analyses").mkdir()

        # dbt_project.yml
        dbt_project = {
            "name": slug.replace("-", "_"),
            "version": "1.0.0",
            "config-version": 2,
            "profile": profile,
            "model-paths": ["models"],
            "analysis-paths": ["analyses"],
            "test-paths": ["tests"],
            "seed-paths": ["seeds"],
            "macro-paths": ["macros"],
            "snapshot-paths": ["snapshots"],
            "target-path": "target",
            "clean-targets": ["target", "dbt_packages"],
        }
        (project_dir / "dbt_project.yml").write_text(
            yaml.dump(dbt_project, default_flow_style=False, sort_keys=False),
            encoding="utf-8",
        )

        # schema.yml with placeholder source
        schema = {
            "version": 2,
            "sources": [
                {
                    "name": "raw",
                    "description": description or f"Sources for {name}",
                    "tables": [
                        {"name": "example_table", "description": "Replace with your actual table"},
                    ],
                }
            ],
        }
        (project_dir / "models" / "schema.yml").write_text(
            yaml.dump(schema, default_flow_style=False, sort_keys=False),
            encoding="utf-8",
        )

        # Example model
        example_sql = f"""-- Example model for {name}
-- Replace this with your actual SQL + Jinja

SELECT
    *
FROM {{{{ source('raw', 'example_table') }}}}
"""
        (project_dir / "models" / "example_model.sql").write_text(example_sql, encoding="utf-8")

        # Example macro
        example_macro = """{% macro clean_string(column_name) %}
  UPPER(TRIM({{ column_name }}))
{% endmacro %}
"""
        (project_dir / "macros" / "clean_string.sql").write_text(example_macro, encoding="utf-8")

        # profiles.yml (local only — won't be committed in real repos)
        profiles = {
            profile: {
                "target": "dev",
                "outputs": {
                    "dev": {
                        "type": "bigquery",
                        "method": "oauth",
                        "project": "your-gcp-project-id",
                        "dataset": dataset,
                        "threads": 4,
                        "location": "europe-west2",
                    }
                },
            }
        }
        (project_dir / "profiles.yml").write_text(
            yaml.dump(profiles, default_flow_style=False, sort_keys=False),
            encoding="utf-8",
        )

        logger.info(f"Created new dbt project: {project_dir}")

        return {
            "id": slug,
            "name": slug.replace("-", "_"),
            "path": str(project_dir),
            "version": "1.0.0",
            "profile": profile,
        }

    def list_projects(self) -> list[dict]:
        """Scan the workspace + registry for dbt projects."""
        seen_paths: set[str] = set()
        projects: list[dict] = []

        # 1. Auto-discover from workspace root
        if self.projects_dir.exists():
            for candidate in self.projects_dir.iterdir():
                if not candidate.is_dir():
                    continue
                dbt_project_file = self._find_dbt_project_yml(candidate)
                if dbt_project_file:
                    project_info = self._parse_project(dbt_project_file)
                    if project_info:
                        canonical = str(Path(project_info["path"]).resolve())
                        if canonical not in seen_paths:
                            seen_paths.add(canonical)
                            projects.append(project_info)

        # 2. Merge imported (registry) projects
        for reg_path_str in self._load_registry():
            reg_path = Path(reg_path_str)
            canonical = str(reg_path.resolve())
            if canonical in seen_paths:
                continue  # already found by auto-discover
            if not reg_path.exists():
                logger.warning(f"Registry path no longer exists: {reg_path_str}")
                continue
            dbt_yml = self._find_dbt_project_yml(reg_path, max_depth=0)
            if dbt_yml:
                project_info = self._parse_project(dbt_yml)
                if project_info:
                    project_info["imported"] = True
                    seen_paths.add(canonical)
                    projects.append(project_info)

        return projects

    def get_project(self, project_id: str) -> dict | None:
        """Get details of a specific project."""
        projects = self.list_projects()
        for p in projects:
            if p["id"] == project_id:
                return self._enrich_project(p)
        return None

    def get_project_macros(self, project_id: str) -> list[dict]:
        """List all macros in a project."""
        project = self.get_project(project_id)
        if not project:
            return []

        macros_dir = Path(project["path"]) / "macros"
        if not macros_dir.exists():
            return []

        macros = []
        for macro_file in macros_dir.glob("**/*.sql"):
            content = macro_file.read_text(encoding="utf-8")
            macros.append({
                "name": macro_file.stem,
                "file": str(macro_file.relative_to(macros_dir)),
                "body": content,
            })
        return macros

    def get_project_sources(self, project_id: str) -> list[dict]:
        """Parse sources from schema.yml."""
        project = self.get_project(project_id)
        if not project:
            return []

        schema_file = Path(project["path"]) / "models" / "schema.yml"
        if not schema_file.exists():
            return []

        try:
            with open(schema_file, "r", encoding="utf-8") as f:
                schema = yaml.safe_load(f)

            sources = []
            for source in schema.get("sources", []):
                source_info = {
                    "name": source.get("name", ""),
                    "tables": [
                        t.get("name", "") for t in source.get("tables", [])
                    ],
                }
                sources.append(source_info)
            return sources
        except Exception as e:
            logger.warning(f"Failed to parse schema.yml: {e}")
            return []

    def get_project_models(self, project_id: str) -> list[str]:
        """List model files in the project."""
        project = self.get_project(project_id)
        if not project:
            return []

        models_dir = Path(project["path"]) / "models"
        if not models_dir.exists():
            return []

        return [
            str(f.relative_to(models_dir))
            for f in models_dir.glob("**/*.sql")
        ]

    # ── File browsing ──────────────────────────────────────────────────────────

    _BROWSABLE_DIRS = ["models", "macros", "tests", "seeds", "snapshots", "analyses"]
    _BROWSABLE_ROOT = ["dbt_project.yml", "profiles.yml", "packages.yml", "README.md", ".sqlfluff"]

    def get_project_files_tree(self, project_id: str) -> list[dict]:
        """Return a file tree of the project (root files + key directories)."""
        project = self.get_project(project_id)
        if not project:
            return []

        project_root = Path(project["path"])
        tree: list[dict] = []

        # Root-level files first
        for fname in self._BROWSABLE_ROOT:
            fpath = project_root / fname
            if fpath.exists():
                tree.append({
                    "name": fname,
                    "path": fname,
                    "type": "file",
                    "language": self._detect_language(fname),
                })

        # Key directories
        for dirname in self._BROWSABLE_DIRS:
            dirpath = project_root / dirname
            if dirpath.exists():
                children = self._scan_directory(dirpath, project_root)
                tree.append({
                    "name": dirname,
                    "path": dirname,
                    "type": "directory",
                    "children": children,
                })

        return tree

    def _scan_directory(self, dir_path: Path, project_root: Path) -> list[dict]:
        """Recursively scan a directory, dirs first then files."""
        nodes: list[dict] = []
        try:
            items = sorted(
                dir_path.iterdir(),
                key=lambda p: (p.is_file(), p.name.lower()),
            )
            for item in items:
                if item.name.startswith(".") or item.name.startswith("__"):
                    continue
                rel = item.relative_to(project_root)
                rel_str = str(rel).replace("\\", "/")
                if item.is_dir():
                    nodes.append({
                        "name": item.name,
                        "path": rel_str,
                        "type": "directory",
                        "children": self._scan_directory(item, project_root),
                    })
                else:
                    nodes.append({
                        "name": item.name,
                        "path": rel_str,
                        "type": "file",
                        "language": self._detect_language(item.name),
                    })
        except PermissionError:
            pass
        return nodes

    def _detect_language(self, filename: str) -> str:
        ext = Path(filename).suffix.lower()
        return {
            ".sql": "sql",
            ".yml": "yaml",
            ".yaml": "yaml",
            ".md": "markdown",
            ".txt": "plaintext",
            ".py": "python",
            ".json": "json",
            ".toml": "toml",
        }.get(ext, "plaintext")

    def get_file_content(self, project_id: str, file_path: str) -> dict | None:
        """Return the content of a single file inside the project tree."""
        project = self.get_project(project_id)
        if not project:
            return None

        project_root = Path(project["path"]).resolve()
        full_path = (project_root / file_path).resolve()

        # Guard against path traversal
        if not str(full_path).startswith(str(project_root)):
            raise ValueError("Path traversal not allowed")

        if not full_path.exists() or not full_path.is_file():
            return None

        return {
            "path": file_path,
            "name": full_path.name,
            "language": self._detect_language(full_path.name),
            "content": full_path.read_text(encoding="utf-8"),
        }

    def save_file_content(self, project_id: str, file_path: str, content: str) -> bool:
        """Overwrite a file inside the project tree with new content."""
        project = self.get_project(project_id)
        if not project:
            return False

        project_root = Path(project["path"]).resolve()
        full_path = (project_root / file_path).resolve()

        if not str(full_path).startswith(str(project_root)):
            raise ValueError("Path traversal not allowed")

        full_path.write_text(content, encoding="utf-8")
        return True

    def _find_dbt_project_yml(self, root: Path, max_depth: int = 3) -> Path | None:
        """Find dbt_project.yml within a directory tree."""
        # Check root level
        candidate = root / "dbt_project.yml"
        if candidate.exists():
            return candidate

        # Check one level deep (common pattern: repo/dbt/project-name/dbt_project.yml)
        if max_depth > 0:
            for child in root.iterdir():
                if child.is_dir() and not child.name.startswith("."):
                    result = self._find_dbt_project_yml(child, max_depth - 1)
                    if result:
                        return result
        return None

    def _parse_project(self, dbt_project_file: Path) -> dict | None:
        """Parse basic info from dbt_project.yml."""
        try:
            with open(dbt_project_file, "r", encoding="utf-8") as f:
                config = yaml.safe_load(f)

            project_dir = dbt_project_file.parent
            return {
                "id": project_dir.name,
                "name": config.get("name", project_dir.name),
                "path": str(project_dir),
                "version": config.get("version", "unknown"),
                "profile": config.get("profile", ""),
            }
        except Exception as e:
            logger.warning(f"Failed to parse {dbt_project_file}: {e}")
            return None

    def _enrich_project(self, project: dict) -> dict:
        """Add macro/model/source counts to project info."""
        project_path = Path(project["path"])

        macros_dir = project_path / "macros"
        models_dir = project_path / "models"

        project["macro_count"] = len(list(macros_dir.glob("**/*.sql"))) if macros_dir.exists() else 0
        project["model_count"] = len(list(models_dir.glob("**/*.sql"))) if models_dir.exists() else 0

        return project
