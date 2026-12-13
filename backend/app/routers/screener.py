"""/api/screener route — curated-universe stock screener."""
from fastapi import APIRouter, HTTPException

from ..services import screener

router = APIRouter(prefix="/api/screener", tags=["screener"])


@router.get("")
def screen():
    try:
        return screener.screen()
    except Exception as e:  # noqa: BLE001
        raise HTTPException(status_code=502, detail=f"screener failed: {e}")
