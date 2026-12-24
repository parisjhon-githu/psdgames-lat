from pathlib import Path
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import HTMLResponse

from .auth import extract_bearer_user
from .models import (
    BanRequest,
    DisputeResolution,
    EscrowCreate,
    ListingCreate,
    LoginRequest,
    MembershipUpdate,
    RegisterRequest,
)
from .service import market_store

BASE_DIR = Path(__file__).resolve().parent
TEMPLATES_DIR = BASE_DIR / "templates"

router = APIRouter(prefix="/market", tags=["marketplace"])


def _require_staff(auth_user: dict) -> dict:
    if auth_user.get("role") not in {"mm", "mod", "admin"}:
        raise HTTPException(status_code=403, detail="Se requiere rol de intermediario o administrador")
    return auth_user


@router.get("", response_class=HTMLResponse)
@router.get("/", response_class=HTMLResponse)
def market_home() -> HTMLResponse:
    html_path = TEMPLATES_DIR / "index.html"
    return HTMLResponse(html_path.read_text(encoding="utf-8"))


@router.post("/auth/register")
def register(payload: RegisterRequest) -> dict:
    user = market_store.register_user(payload.username, payload.email, payload.password, role="user")
    return market_store.authenticate(payload.email, payload.password)


@router.post("/auth/login")
def login(payload: LoginRequest) -> dict:
    return market_store.authenticate(payload.email, payload.password)


@router.get("/me")
def me(auth_user: dict = Depends(extract_bearer_user)) -> dict:
    user = market_store.users.get(auth_user["uid"])
    if not user:
        raise HTTPException(status_code=404, detail="Usuario no encontrado")
    return market_store.public_user(user)


@router.get("/listings")
def list_listings(category: Optional[str] = Query(default=None)) -> dict:
    items = [l for l in market_store.listings.values() if l["status"] == "active"]
    if category:
        items = [l for l in items if l["category"] == category]
    return {"items": items, "total": len(items)}


@router.post("/listings")
def create_listing(payload: ListingCreate, auth_user: dict = Depends(extract_bearer_user)) -> dict:
    return market_store.create_listing(
        seller_id=auth_user["uid"],
        title=payload.title,
        category=payload.category,
        platform=payload.platform,
        price_usdt=payload.price_usdt,
        description=payload.description,
        risk_acknowledged=payload.risk_acknowledged,
    )


@router.get("/escrow/orders")
def list_orders(auth_user: dict = Depends(extract_bearer_user)) -> dict:
    uid = auth_user["uid"]
    if auth_user.get("role") in {"mm", "mod", "admin"}:
        orders = list(market_store.orders.values())
    else:
        orders = [o for o in market_store.orders.values() if o["buyer_id"] == uid or o["seller_id"] == uid]
    return {"items": orders}


@router.post("/escrow/orders")
def create_order(payload: EscrowCreate, auth_user: dict = Depends(extract_bearer_user)) -> dict:
    return market_store.create_escrow_order(
        buyer_id=auth_user["uid"],
        listing_id=payload.listing_id,
        payment_method=payload.payment_method,
        proof_reference=payload.proof_reference,
    )


@router.post("/escrow/orders/{order_id}/claim")
def claim_order(order_id: int, auth_user: dict = Depends(extract_bearer_user)) -> dict:
    _require_staff(auth_user)
    return market_store.assign_middleman(order_id, auth_user["uid"])


@router.post("/escrow/orders/{order_id}/dispute")
def dispute_order(order_id: int, reason: str = Query(min_length=5), auth_user: dict = Depends(extract_bearer_user)) -> dict:
    return market_store.open_dispute(order_id, auth_user["uid"], reason)


@router.post("/escrow/orders/{order_id}/resolve")
def resolve_order(order_id: int, payload: DisputeResolution, auth_user: dict = Depends(extract_bearer_user)) -> dict:
    _require_staff(auth_user)
    return market_store.resolve_order(order_id, auth_user["uid"], payload.decision, payload.notes)


@router.get("/admin/overview")
def admin_overview(auth_user: dict = Depends(extract_bearer_user)) -> dict:
    _require_staff(auth_user)
    return {
        "users": [market_store.public_user(u) for u in market_store.users.values()],
        "orders": list(market_store.orders.values()),
        "logs": market_store.logs[-50:],
    }


@router.post("/admin/ban")
def admin_ban(payload: BanRequest, auth_user: dict = Depends(extract_bearer_user)) -> dict:
    _require_staff(auth_user)
    return market_store.set_ban(auth_user["uid"], payload.user_id, payload.ban, payload.reason)


@router.post("/admin/membership")
def admin_membership(payload: MembershipUpdate, auth_user: dict = Depends(extract_bearer_user)) -> dict:
    _require_staff(auth_user)
    return market_store.set_membership(auth_user["uid"], payload.user_id, payload.plan, payload.days)
