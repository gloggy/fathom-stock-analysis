"""/api/admin routes — maintenance actions (single-user app)."""
from fastapi import APIRouter

from .. import cache

router = APIRouter(prefix="/api/admin", tags=["admin"])


@router.post("/clear-cache")
def clear_cache():
    """Clear cached market data (quotes/financials/etc). User data is untouched."""
    removed = cache.clear()
    return {"cleared": removed}
