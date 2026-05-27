"""Projects API — discover, connect, and create dbt projects."""

import logging
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from app.services.project_manager import ProjectManager

router = APIRouter()
logger = logging.getLogger(__name__)
project_manager = ProjectManager()


class CreateProjectRequest(BaseModel):
    name: str
    description: str = ""
    profile: str = "default"
    dataset: str = "dbt_dev"


class ImportProjectRequest(BaseModel):
    path: str  # absolute filesystem path to an existing dbt project root


@router.get("/")
async def list_projects():
    """List all discoverable dbt projects in the workspace."""
    projects = project_manager.list_projects()
    return {"projects": projects}


@router.post("/import")
async def import_project(request: ImportProjectRequest):
    """Register an existing dbt project by its filesystem path."""
    try:
        project = project_manager.import_project(request.path)
        return {"project": project, "message": f"Project imported from '{request.path}'"}
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.exception("Failed to import project")
        raise HTTPException(status_code=500, detail=f"Failed to import project: {e}")


@router.delete("/import")
async def remove_imported_project(path: str):
    """Remove an imported project from the registry (does not delete files)."""
    removed = project_manager.remove_imported_project(path)
    if not removed:
        raise HTTPException(status_code=404, detail="Project not found in registry")
    return {"success": True}


@router.post("/")
async def create_project(request: CreateProjectRequest):
    """Create a new dbt project with standard scaffolding."""
    try:
        project = project_manager.create_project(
            name=request.name,
            description=request.description,
            profile=request.profile,
            dataset=request.dataset,
        )
        return {"project": project, "message": f"Project '{request.name}' created successfully"}
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.exception("Failed to create project")
        raise HTTPException(status_code=500, detail=f"Failed to create project: {e}")


@router.get("/{project_id}")
async def get_project(project_id: str):
    """Get details of a specific dbt project."""
    project = project_manager.get_project(project_id)
    if not project:
        raise HTTPException(status_code=404, detail=f"Project '{project_id}' not found")
    return project


@router.get("/{project_id}/macros")
async def get_project_macros(project_id: str):
    """List all macros available in the connected dbt project."""
    project = project_manager.get_project(project_id)
    if not project:
        raise HTTPException(status_code=404, detail=f"Project '{project_id}' not found")

    macros = project_manager.get_project_macros(project_id)
    return {"macros": macros}


@router.get("/{project_id}/sources")
async def get_project_sources(project_id: str):
    """List all sources defined in the dbt project's schema.yml."""
    project = project_manager.get_project(project_id)
    if not project:
        raise HTTPException(status_code=404, detail=f"Project '{project_id}' not found")

    sources = project_manager.get_project_sources(project_id)
    return {"sources": sources}


@router.get("/{project_id}/models")
async def get_project_models(project_id: str):
    """List all model files in the dbt project."""
    project = project_manager.get_project(project_id)
    if not project:
        raise HTTPException(status_code=404, detail=f"Project '{project_id}' not found")

    models = project_manager.get_project_models(project_id)
    return {"models": models}


@router.get("/{project_id}/files")
async def get_project_files(project_id: str):
    """Return a full file tree of the project (models, macros, tests, etc.)."""
    project = project_manager.get_project(project_id)
    if not project:
        raise HTTPException(status_code=404, detail=f"Project '{project_id}' not found")
    tree = project_manager.get_project_files_tree(project_id)
    return {"tree": tree}


@router.get("/{project_id}/file")
async def get_file_content(project_id: str, path: str):
    """Get the content of a specific file inside the project."""
    project = project_manager.get_project(project_id)
    if not project:
        raise HTTPException(status_code=404, detail=f"Project '{project_id}' not found")
    try:
        result = project_manager.get_file_content(project_id, path)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    if not result:
        raise HTTPException(status_code=404, detail=f"File '{path}' not found")
    return result


class SaveFileRequest(BaseModel):
    path: str
    content: str


@router.put("/{project_id}/file")
async def save_file_content(project_id: str, request: SaveFileRequest):
    """Save edited content back to a file inside the project."""
    project = project_manager.get_project(project_id)
    if not project:
        raise HTTPException(status_code=404, detail=f"Project '{project_id}' not found")
    try:
        saved = project_manager.save_file_content(project_id, request.path, request.content)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    if not saved:
        raise HTTPException(status_code=404, detail=f"Could not save '{request.path}'")
    return {"success": True, "message": f"Saved '{request.path}'"}
