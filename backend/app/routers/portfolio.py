"""/api/portfolio routes -- per-user positions with live P/L."""
from fastapi import APIRouter, HTTPException, status
from pydantic import BaseModel
from sqlalchemy import select

from .. import models
from ..deps import CurrentUser, DbSession
from ..services import stock

router = APIRouter(prefix="/api/portfolio", tags=["portfolio"])


class AddBody(BaseModel):
    symbol: str
    shares: float
    avg_cost: float
    note: str | None = None


class UpdateBody(BaseModel):
    shares: float | None = None
    avg_cost: float | None = None
    note: str | None = None


def _row(p: models.Position) -> dict:
    return {
        "id": p.id,
        "symbol": p.symbol,
        "shares": p.shares,
        "avg_cost": p.avg_cost,
        "opened_at": p.opened_at.timestamp() if p.opened_at else None,
        "note": p.note,
    }


def _portfolio(db, user_id: int) -> dict:
    positions = []
    total_cost = 0.0
    total_value = 0.0
    rows = db.execute(
        select(models.Position)
        .where(models.Position.user_id == user_id)
        .order_by(models.Position.opened_at)
    ).scalars().all()
    for p in rows:
        d = _row(p)
        price = name = None
        try:
            price = stock.quote(p.symbol).get("price")
            name = stock.profile(p.symbol).get("name")
        except Exception:  # noqa: BLE001
            pass
        cost = p.shares * p.avg_cost
        value = (p.shares * price) if price is not None else None
        gain = (value - cost) if value is not None else None
        gain_pct = (gain / cost * 100) if (gain is not None and cost) else None
        total_cost += cost
        if value is not None:
            total_value += value
        positions.append(
            {**d, "name": name, "price": price, "cost_basis": cost,
             "market_value": value, "gain": gain, "gain_pct": gain_pct}
        )
    total_gain = total_value - total_cost
    totals = {
        "cost_basis": total_cost,
        "market_value": total_value,
        "gain": total_gain,
        "gain_pct": (total_gain / total_cost * 100) if total_cost else None,
    }
    return {"positions": positions, "totals": totals}


def _own_or_404(db, user_id: int, pos_id: int) -> models.Position:
    p = db.get(models.Position, pos_id)
    if p is None or p.user_id != user_id:
        # Same status for "not yours" and "not exists" -- never leak existence.
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Position not found.")
    return p


@router.get("")
def get_portfolio(user: CurrentUser, db: DbSession):
    return _portfolio(db, user.id)


@router.post("")
def add(body: AddBody, user: CurrentUser, db: DbSession):
    sym = body.symbol.strip().upper()
    if not sym or body.shares <= 0 or body.avg_cost < 0:
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST,
            "symbol, positive shares and avg_cost required",
        )
    db.add(models.Position(
        user_id=user.id, symbol=sym, shares=body.shares,
        avg_cost=body.avg_cost, note=body.note,
    ))
    db.commit()
    return _portfolio(db, user.id)


@router.patch("/{pos_id}")
def update(pos_id: int, body: UpdateBody, user: CurrentUser, db: DbSession):
    p = _own_or_404(db, user.id, pos_id)
    if body.shares is not None:
        p.shares = body.shares
    if body.avg_cost is not None:
        p.avg_cost = body.avg_cost
    if body.note is not None:
        p.note = body.note
    db.add(p)
    db.commit()
    return _portfolio(db, user.id)


@router.delete("/{pos_id}")
def remove(pos_id: int, user: CurrentUser, db: DbSession):
    p = _own_or_404(db, user.id, pos_id)
    db.delete(p)
    db.commit()
    return _portfolio(db, user.id)
