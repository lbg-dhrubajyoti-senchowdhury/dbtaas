"""Macros API — CRUD for user-defined macros."""

import json
import logging
from pathlib import Path
from fastapi import APIRouter, HTTPException

from app.models.schemas import MacroDefinition
from app.config import settings

router = APIRouter()
logger = logging.getLogger(__name__)

# Simple file-based macro storage for MVP
MACROS_STORE = Path(settings.temp_dir) / "user_macros.json"


def _load_macros() -> list[dict]:
    """Load macros from storage."""
    if MACROS_STORE.exists():
        return json.loads(MACROS_STORE.read_text(encoding="utf-8"))
    return []


def _save_macros(macros: list[dict]):
    """Persist macros to storage."""
    MACROS_STORE.parent.mkdir(parents=True, exist_ok=True)
    MACROS_STORE.write_text(json.dumps(macros, indent=2), encoding="utf-8")


@router.get("/")
async def list_macros():
    """List all user-defined macros."""
    return _load_macros()


@router.post("/")
async def create_macro(macro: MacroDefinition):
    """Create a new user-defined macro."""
    macros = _load_macros()

    # Check for duplicates
    if any(m["name"] == macro.name for m in macros):
        raise HTTPException(
            status_code=409,
            detail=f"Macro '{macro.name}' already exists",
        )

    macros.append(macro.model_dump())
    _save_macros(macros)
    return {"message": f"Macro '{macro.name}' created", "macro": macro.model_dump()}


@router.put("/{macro_name}")
async def update_macro(macro_name: str, macro: MacroDefinition):
    """Update an existing macro."""
    macros = _load_macros()

    for i, m in enumerate(macros):
        if m["name"] == macro_name:
            macros[i] = macro.model_dump()
            _save_macros(macros)
            return {"message": f"Macro '{macro_name}' updated", "macro": macro.model_dump()}

    raise HTTPException(status_code=404, detail=f"Macro '{macro_name}' not found")


@router.delete("/{macro_name}")
async def delete_macro(macro_name: str):
    """Delete a macro."""
    macros = _load_macros()
    original_count = len(macros)
    macros = [m for m in macros if m["name"] != macro_name]

    if len(macros) == original_count:
        raise HTTPException(status_code=404, detail=f"Macro '{macro_name}' not found")

    _save_macros(macros)
    return {"message": f"Macro '{macro_name}' deleted"}
