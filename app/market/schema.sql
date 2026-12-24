-- Esquema base para PSDGames.lat Marketplace (PostgreSQL)
CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    username VARCHAR(40) UNIQUE NOT NULL,
    email VARCHAR(120) UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    role VARCHAR(20) NOT NULL DEFAULT 'user', -- user | mm | mod | admin
    tier_level INTEGER NOT NULL DEFAULT 1,
    max_listing_usd NUMERIC(10, 2) NOT NULL DEFAULT 50.00,
    completed_trades INTEGER NOT NULL DEFAULT 0,
    reputation_score NUMERIC(5, 2) NOT NULL DEFAULT 0.00,
    membership_plan VARCHAR(20) NOT NULL DEFAULT 'free', -- free | verified | pro
    membership_expires_at TIMESTAMP NULL,
    is_banned BOOLEAN NOT NULL DEFAULT FALSE,
    ban_reason TEXT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS listings (
    id SERIAL PRIMARY KEY,
    seller_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title VARCHAR(140) NOT NULL,
    category VARCHAR(30) NOT NULL, -- account | coins | service | topup
    platform VARCHAR(30) NOT NULL, -- PSN | Xbox | Nintendo | Roblox | PC
    price_usdt NUMERIC(10, 2) NOT NULL,
    description TEXT NOT NULL,
    risk_acknowledged BOOLEAN NOT NULL DEFAULT TRUE,
    status VARCHAR(20) NOT NULL DEFAULT 'active', -- active | paused | sold | removed
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS escrow_orders (
    id SERIAL PRIMARY KEY,
    listing_id INTEGER NOT NULL REFERENCES listings(id),
    buyer_id INTEGER NOT NULL REFERENCES users(id),
    seller_id INTEGER NOT NULL REFERENCES users(id),
    middleman_id INTEGER NULL REFERENCES users(id),
    amount_usdt NUMERIC(10, 2) NOT NULL,
    fee_pct NUMERIC(5, 4) NOT NULL DEFAULT 0.0500,
    fee_amount NUMERIC(10, 2) NOT NULL,
    payment_method VARCHAR(20) NOT NULL DEFAULT 'USDT', -- USDT | BS
    proof_reference TEXT NULL,
    status VARCHAR(25) NOT NULL DEFAULT 'pending_mm', -- pending_mm | holding | disputed | released | refunded
    notes TEXT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS moderation_logs (
    id SERIAL PRIMARY KEY,
    actor_id INTEGER NOT NULL REFERENCES users(id),
    target_user_id INTEGER NULL REFERENCES users(id),
    action VARCHAR(40) NOT NULL, -- ban | unban | resolve_dispute | approve_tier | update_membership
    details TEXT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
);
