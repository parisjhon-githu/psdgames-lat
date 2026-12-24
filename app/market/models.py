content = '''from datetime import datetime
from typing import Optional
from pydantic import BaseModel, Field, EmailStr


class RegisterRequest(BaseModel):
    username: str = Field(min_length=3, max_length=40)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class ListingCreate(BaseModel):
    title: str = Field(min_length=4, max_length=140)
    category: str = Field(pattern="^(account|coins|service|topup)$")
    platform: str = Field(min_length=2, max_length=30)
    price_usdt: float = Field(gt=0, le=10000)
    description: str = Field(min_length=10, max_length=2000)
    image_urls: list[str] = Field(default_factory=list, max_length=6)
    risk_acknowledged: bool = True


class EscrowCreate(BaseModel):
    listing_id: int
    payment_method: str = Field(default="USDT", pattern="^(USDT|BS)$")
    proof_reference: Optional[str] = Field(default=None, max_length=240)


class DisputeResolution(BaseModel):
    decision: str = Field(pattern="^(released|refunded)$")
    notes: Optional[str] = Field(default=None, max_length=1000)


class BanRequest(BaseModel):
    user_id: int
    ban: bool = True
    reason: Optional[str] = Field(default=None, max_length=500)


class MembershipUpdate(BaseModel):
    user_id: int
    plan: str = Field(pattern="^(free|verified|pro)$")
    days: int = Field(default=30, ge=1, le=365)


class RoleUpdate(BaseModel):
    user_id: int
    role: str = Field(pattern="^(user|mm|mod|admin)$")


class UserProfile(BaseModel):
    id: int
    username: str
    role: str
    tier_level: int
    max_listing_usd: float
    completed_trades: int
    reputation_score: float
    membership_plan: str
    membership_expires_at: Optional[datetime] = None
    is_banned: bool
'''

with open("models.py", "w", encoding="utf-8") as f:
    f.write(content)

with open("models.py", "r", encoding="utf-8") as f:
    txt = f.read()

for cls in ["RegisterRequest", "LoginRequest", "ListingCreate", "EscrowCreate", "DisputeResolution", "BanRequest", "MembershipUpdate", "RoleUpdate", "UserProfile"]:
    assert f"class {cls}" in txt, f"Missing {cls}"

print("Verified all classes in models.py, bytes:", len(txt))