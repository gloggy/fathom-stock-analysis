"""/api/watchlist routes -- per-user, requires authentication."""
from fastapi import APIRouter, HTTPException, status
from pydantic import BaseModel
from sqlalchemy import select

from .. import models
from ..deps import CurrentUser, DbSession
from ..services import stock

router = APIRouter(prefix="/api/watchlist", tags=["watchlist"])


class AddBody(BaseModel):
    symbol: str


def _snapshot(symbols: list[str]) -> list[dict]:
    """Each watchlist row enriched with a name + live quote (best-effort)."""
    items = []
    for sym in symbols:
        item = {"symbol": sym, "name": None, "price": None, "change_pct": None,
                "currency": None, "website": None}
        try:
            prof = stock.profile(sym)
            item["name"] = prof.get("name")
            item["website"] = prof.get("website")
            q = stock.quote(sym)
            item["price"] = q.get("price")
            item["change_pct"] = q.get("change_pct")
            item["currency"] = q.get("currency")
        except Exception:  # noqa: BLE001 - keep the row even if quote fails
            pass
        items.append(item)
    return items


def _user_symbols(db, user_id: int) -> list[str]:
    rows = db.execute(
        select(models.WatchlistItem.symbol)
        .where(models.WatchlistItem.user_id == user_id)
        .order_by(models.WatchlistItem.added_at)
    ).scalars().all()
    return list(rows)


@router.get("")
def get_watchlist(user: CurrentUser, db: DbSession):
    return _snapshot(_user_symbols(db, user.id))


@router.post("")
def add(body: AddBody, user: CurrentUser, db: DbSession):
    sym = body.symbol.strip().upper()
    if not sym:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "symbol required")
    exists = (
        db.query(models.WatchlistItem)
        .filter_by(user_id=user.id, symbol=sym)
        .first()
    )
    if exists is None:
        db.add(models.WatchlistItem(user_id=user.id, symbol=sym))
        db.commit()
    return _snapshot(_user_symbols(db, user.id))


@router.delete("/{symbol}")
def remove(symbol: str, user: CurrentUser, db: DbSession):
    db.query(models.WatchlistItem).filter_by(
        user_id=user.id, symbol=symbol.upper()
    ).delete()
    db.commit()
    return _snapshot(_user_symbols(db, user.id))
