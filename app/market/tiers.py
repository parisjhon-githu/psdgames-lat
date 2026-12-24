TIERS = {
    1: {"name": "Newbie", "max_usd": 50.0, "min_trades": 0, "fee_pct": 0.08},
    2: {"name": "Trader", "max_usd": 200.0, "min_trades": 3, "fee_pct": 0.06},
    3: {"name": "Trusted", "max_usd": 600.0, "min_trades": 10, "fee_pct": 0.05},
    4: {"name": "VIP", "max_usd": 2500.0, "min_trades": 25, "fee_pct": 0.035},
}


def compute_tier_for_trades(completed_trades: int, membership_plan: str = "free") -> dict:
    level = 1
    for lvl, cfg in sorted(TIERS.items()):
        if completed_trades >= cfg["min_trades"]:
            level = lvl

    if membership_plan == "verified" and level < 2:
        level = 2
    elif membership_plan == "pro" and level < 3:
        level = 3

    cfg = TIERS[level]
    return {
        "tier_level": level,
        "tier_name": cfg["name"],
        "max_listing_usd": cfg["max_usd"],
        "fee_pct": cfg["fee_pct"],
    }
