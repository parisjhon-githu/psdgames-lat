from datetime import datetime, timedelta
import json
import os
from pathlib import Path
import threading
from typing import Dict, List, Optional
from fastapi import HTTPException

from .auth import hash_password, issue_token, verify_password
from .tiers import compute_tier_for_trades

DEFAULT_STATE_PATH = Path(__file__).resolve().parent / "data" / "market_state.json"


class MarketStore:
    """Almacén con persistencia atómica en JSON (ideal para Railway Volume) y listo para migrar a PostgreSQL."""

    def __init__(self, state_path: Optional[Path] = None) -> None:
        env_path = (os.getenv("MARKET_STATE_FILE") or "").strip()
        self.state_path = Path(env_path) if env_path else (state_path or DEFAULT_STATE_PATH)
        self._lock = threading.RLock()

        self.users: Dict[int, dict] = {}
        self.email_index: Dict[str, int] = {}
        self.listings: Dict[int, dict] = {}
        self.orders: Dict[int, dict] = {}
        self.logs: List[dict] = []
        self._user_seq = 1
        self._listing_seq = 1
        self._order_seq = 1

        if not self._load_from_disk():
            self._seed_demo_data()
            self._save_to_disk()

    def _load_from_disk(self) -> bool:
        if not self.state_path.exists():
            return False
        try:
            raw = json.loads(self.state_path.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError):
            return False

        users_raw = raw.get("users") or {}
        listings_raw = raw.get("listings") or {}
        orders_raw = raw.get("orders") or {}

        self.users = {int(k): v for k, v in users_raw.items()}
        self.email_index = {
            (u.get("email") or "").strip().lower(): int(uid)
            for uid, u in self.users.items()
            if u.get("email")
        }
        self.listings = {int(k): v for k, v in listings_raw.items()}
        self.orders = {int(k): v for k, v in orders_raw.items()}
        self.logs = list(raw.get("logs") or [])

        seqs = raw.get("sequences") or {}
        self._user_seq = max(int(seqs.get("user", 1)), (max(self.users.keys()) + 1) if self.users else 1)
        self._listing_seq = max(int(seqs.get("listing", 1)), (max(self.listings.keys()) + 1) if self.listings else 1)
        self._order_seq = max(int(seqs.get("order", 1)), (max(self.orders.keys()) + 1) if self.orders else 1)
        return True

    def _save_to_disk(self) -> None:
        payload = {
            "sequences": {
                "user": self._user_seq,
                "listing": self._listing_seq,
                "order": self._order_seq,
            },
            "users": {str(k): v for k, v in self.users.items()},
            "listings": {str(k): v for k, v in self.listings.items()},
            "orders": {str(k): v for k, v in self.orders.items()},
            "logs": self.logs[-500:],
        }
        self.state_path.parent.mkdir(parents=True, exist_ok=True)
        tmp_path = self.state_path.with_suffix(f"{self.state_path.suffix}.tmp")
        tmp_path.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
        os.replace(tmp_path, self.state_path)

    def _seed_demo_data(self) -> None:
        admin = self.register_user("admin_psd", "admin@psdgames.lat", "AdminPass123!", role="admin", persist=False)
        mm = self.register_user("mm_jhon", "mm@psdgames.lat", "MmPass123!", role="mm", persist=False)
        seller = self.register_user("trader_demo", "trader@psdgames.lat", "TraderPass123!", role="user", persist=False)
        seller["completed_trades"] = 5
        seller.update(compute_tier_for_trades(5, "verified"))

        self.create_listing(
            seller_id=seller["id"],
            title="Cuenta PSN USA — Nivel 220 + 40 juegos",
            category="account",
            platform="PSN",
            price_usdt=120.0,
            description="Traspaso asistido por middleman. Riesgo de recall por parte del editor no cubierto tras cierre.",
            risk_acknowledged=True,
            image_urls=[],
            persist=False,
        )
        self.create_listing(
            seller_id=mm["id"],
            title="Servicio Middleman VIP / Coins coordinados",
            category="service",
            platform="Roblox",
            price_usdt=35.0,
            description="Coordinación de intercambio seguro con registro de comprobante USDT o Bs.",
            risk_acknowledged=True,
            image_urls=[],
            persist=False,
        )
        self.logs.append({"action": "seed", "actor_id": admin["id"], "details": "Datos iniciales cargados"})

    def register_user(
        self,
        username: str,
        email: str,
        password: str,
        role: str = "user",
        persist: bool = True,
    ) -> dict:
        with self._lock:
            email_norm = email.strip().lower()
            if email_norm in self.email_index:
                raise HTTPException(status_code=409, detail="El correo ya está registrado")
            tier = compute_tier_for_trades(0, "free")
            user = {
                "id": self._user_seq,
                "username": username.strip(),
                "email": email_norm,
                "password_hash": hash_password(password),
                "role": role,
                "completed_trades": 0,
                "reputation_score": 0.0,
                "membership_plan": "free",
                "membership_expires_at": None,
                "is_banned": False,
                "ban_reason": None,
                "created_at": datetime.utcnow().isoformat(),
                **tier,
            }
            self._user_seq += 1
            self.users[user["id"]] = user
            self.email_index[email_norm] = user["id"]
            if persist:
                self._save_to_disk()
            return user

    def authenticate(self, email: str, password: str) -> dict:
        with self._lock:
            uid = self.email_index.get(email.strip().lower())
            user = self.users.get(uid) if uid else None
            if not user or not verify_password(password, user["password_hash"]):
                raise HTTPException(status_code=401, detail="Credenciales inválidas")
            if user["is_banned"]:
                raise HTTPException(
                    status_code=403,
                    detail=f"Usuario suspendido: {user.get('ban_reason') or 'Política del marketplace'}",
                )
            token = issue_token(user["id"], user["role"])
            return {"token": token, "user": self.public_user(user)}

    def public_user(self, user: dict) -> dict:
        return {k: v for k, v in user.items() if k != "password_hash"}

    def create_listing(
        self,
        seller_id: int,
        title: str,
        category: str,
        platform: str,
        price_usdt: float,
        description: str,
        risk_acknowledged: bool,
        image_urls: Optional[List[str]] = None,
        persist: bool = True,
    ) -> dict:
        with self._lock:
            seller = self.users.get(seller_id)
            if not seller or seller["is_banned"]:
                raise HTTPException(status_code=403, detail="Cuenta no habilitada para publicar")
            if not risk_acknowledged:
                raise HTTPException(status_code=400, detail="Debes aceptar el aviso de riesgos de cuentas/servicios")
            if float(price_usdt) > float(seller["max_listing_usd"]):
                raise HTTPException(
                    status_code=400,
                    detail=f"Tu límite actual es ${seller['max_listing_usd']:.2f} USDT. Sube de reputación o membresía.",
                )
            clean_images: List[str] = []
            for raw in image_urls or []:
                u = (raw or "").strip()
                if u.startswith(("https://", "http://", "/market/static/", "/static/", "/api/market/media/")):
                    clean_images.append(u[:500])

            listing = {
                "id": self._listing_seq,
                "seller_id": seller_id,
                "seller_username": seller["username"],
                "seller_tier": seller["tier_level"],
                "tier_level": seller["tier_level"],
                "title": title.strip(),
                "category": category,
                "platform": platform.strip(),
                "price_usdt": round(float(price_usdt), 2),
                "description": description.strip(),
                "image_urls": clean_images[:6],
                "status": "active",
                "created_at": datetime.utcnow().isoformat(),
            }
            self._listing_seq += 1
            self.listings[listing["id"]] = listing
            if persist:
                self._save_to_disk()
            return listing

    def create_escrow_order(
        self,
        buyer_id: int,
        listing_id: int,
        payment_method: str,
        proof_reference: Optional[str],
    ) -> dict:
        with self._lock:
            buyer = self.users.get(buyer_id)
            if not buyer or buyer["is_banned"]:
                raise HTTPException(status_code=403, detail="Comprador no habilitado")
            listing = self.listings.get(listing_id)
            if not listing or listing["status"] != "active":
                raise HTTPException(status_code=404, detail="Publicación no disponible")
            if listing["seller_id"] == buyer_id:
                raise HTTPException(status_code=400, detail="No puedes abrir middleman en tu propia publicación")

            seller = self.users[listing["seller_id"]]
            fee_pct = float(seller["fee_pct"])
            amount = float(listing["price_usdt"])
            fee = round(amount * fee_pct, 2)

            order = {
                "id": self._order_seq,
                "listing_id": listing_id,
                "listing_title": listing["title"],
                "buyer_id": buyer_id,
                "buyer_username": buyer["username"],
                "seller_id": seller["id"],
                "seller_username": seller["username"],
                "middleman_id": None,
                "amount_usdt": amount,
                "fee_pct": fee_pct,
                "fee_amount": fee,
                "payment_method": payment_method,
                "proof_reference": proof_reference or "",
                "status": "pending_mm",
                "notes": "",
                "created_at": datetime.utcnow().isoformat(),
            }
            self._order_seq += 1
            self.orders[order["id"]] = order
            self._save_to_disk()
            return order

    def assign_middleman(self, order_id: int, mm_id: int) -> dict:
        with self._lock:
            order = self.orders.get(order_id)
            if not order:
                raise HTTPException(status_code=404, detail="Orden no encontrada")
            if mm_id in (order["buyer_id"], order["seller_id"]):
                raise HTTPException(status_code=403, detail="No puedes actuar como middleman en una orden donde participas")
            order["middleman_id"] = mm_id
            order["status"] = "holding"
            self.logs.append({"action": "assign_mm", "actor_id": mm_id, "details": f"Orden #{order_id} en custodia"})
            self._save_to_disk()
            return order

    def open_dispute(self, order_id: int, actor_id: int, reason: str) -> dict:
        with self._lock:
            order = self.orders.get(order_id)
            if not order:
                raise HTTPException(status_code=404, detail="Orden no encontrada")
            if actor_id not in (order["buyer_id"], order["seller_id"]):
                raise HTTPException(status_code=403, detail="Solo comprador o vendedor pueden abrir disputa")
            order["status"] = "disputed"
            order["notes"] = reason.strip()
            self.logs.append({"action": "open_dispute", "actor_id": actor_id, "details": f"Orden #{order_id}: {reason}"})
            self._save_to_disk()
            return order

    def resolve_order(self, order_id: int, actor_id: int, decision: str, notes: Optional[str]) -> dict:
        with self._lock:
            order = self.orders.get(order_id)
            if not order:
                raise HTTPException(status_code=404, detail="Orden no encontrada")
            if actor_id in (order["buyer_id"], order["seller_id"]):
                raise HTTPException(status_code=403, detail="No puedes resolver una orden donde participas")
            order["status"] = decision
            if notes:
                order["notes"] = notes.strip()

            if decision == "released":
                listing = self.listings.get(order["listing_id"])
                if listing:
                    listing["status"] = "sold"
                for uid in (order["buyer_id"], order["seller_id"]):
                    u = self.users.get(uid)
                    if u:
                        u["completed_trades"] += 1
                        u["reputation_score"] = round(min(5.0, u["reputation_score"] + 0.25), 2)
                        u.update(compute_tier_for_trades(u["completed_trades"], u["membership_plan"]))

            self.logs.append({"action": f"resolve_{decision}", "actor_id": actor_id, "details": f"Orden #{order_id}"})
            self._save_to_disk()
            return order

    def set_ban(self, actor_id: int, target_user_id: int, ban: bool, reason: Optional[str]) -> dict:
        with self._lock:
            user = self.users.get(target_user_id)
            if not user:
                raise HTTPException(status_code=404, detail="Usuario no encontrado")
            user["is_banned"] = ban
            user["ban_reason"] = reason if ban else None
            if ban:
                for listing in self.listings.values():
                    if listing["seller_id"] == target_user_id and listing["status"] == "active":
                        listing["status"] = "removed"
            self.logs.append({
                "action": "ban" if ban else "unban",
                "actor_id": actor_id,
                "target_user_id": target_user_id,
                "details": reason or "",
            })
            self._save_to_disk()
            return self.public_user(user)

    def set_membership(self, actor_id: int, target_user_id: int, plan: str, days: int) -> dict:
        with self._lock:
            user = self.users.get(target_user_id)
            if not user:
                raise HTTPException(status_code=404, detail="Usuario no encontrado")
            user["membership_plan"] = plan
            user["membership_expires_at"] = (datetime.utcnow() + timedelta(days=days)).isoformat()
            user.update(compute_tier_for_trades(user["completed_trades"], plan))
            self.logs.append({
                "action": "membership",
                "actor_id": actor_id,
                "target_user_id": target_user_id,
                "details": f"{plan} ({days}d)",
            })
            self._save_to_disk()
            return self.public_user(user)

    def set_role(self, actor_id: int, target_user_id: int, role: str) -> dict:
        with self._lock:
            user = self.users.get(target_user_id)
            if not user:
                raise HTTPException(status_code=404, detail="Usuario no encontrado")
            old_role = user.get("role", "user")
            user["role"] = role
            self.logs.append({
                "action": "role_update",
                "actor_id": actor_id,
                "target_user_id": target_user_id,
                "details": f"{old_role} -> {role}",
            })
            self._save_to_disk()
            return self.public_user(user)


market_store = MarketStore()
