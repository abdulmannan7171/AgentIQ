/**
 * JWT utilities — Kratos-compatible architecture.
 *
 * Access tokens: short-lived (15 min), signed with ACCESS_TOKEN_SECRET.
 * Refresh tokens: long-lived (30 days), opaque random strings stored hashed
 *   in user_sessions.  The raw token is only ever sent to the client.
 *
 * JWKS swap-in: replace signAccessToken / verifyAccessToken with a Ory Kratos
 *   JWKS validation call (jose library) when you plug in a real Kratos instance.
 */

import jwt from "jsonwebtoken";
import crypto from "crypto";

// ── Secrets ───────────────────────────────────────────────────────────────────
function requireEnv(key: string): string {
  const v = process.env[key];
  if (!v) throw new Error(`Missing required env var: ${key}`);
  return v;
}

function getAccessSecret(): string {
  return process.env["ACCESS_TOKEN_SECRET"] ?? "dev-access-secret-change-in-prod";
}
function getRefreshSecret(): string {
  return process.env["REFRESH_TOKEN_SECRET"] ?? "dev-refresh-secret-change-in-prod";
}

// ── Types ─────────────────────────────────────────────────────────────────────
export interface AccessTokenPayload {
  sub: string;       // user.id as string
  email: string;
  role: string;      // system_role
  iat?: number;
  exp?: number;
}

// ── Access token ──────────────────────────────────────────────────────────────
export function signAccessToken(payload: Omit<AccessTokenPayload, "iat" | "exp">): string {
  return jwt.sign(payload, getAccessSecret(), {
    expiresIn: "15m",
    algorithm: "HS256",
  });
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  return jwt.verify(token, getAccessSecret(), {
    algorithms: ["HS256"],
  }) as AccessTokenPayload;
}

// ── Refresh token ─────────────────────────────────────────────────────────────
/** Generate a cryptographically random opaque refresh token. */
export function generateRefreshToken(): string {
  return crypto.randomBytes(64).toString("hex");
}

/** Hash a refresh token for safe DB storage. */
export function hashRefreshToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

/** Verify a raw refresh token against a stored hash. */
export function verifyRefreshToken(raw: string, hash: string): boolean {
  return crypto.timingSafeEqual(
    Buffer.from(hashRefreshToken(raw), "hex"),
    Buffer.from(hash, "hex"),
  );
}

// ── Refresh token expiry ──────────────────────────────────────────────────────
export function refreshTokenExpiresAt(): Date {
  const d = new Date();
  d.setDate(d.getDate() + 30);
  return d;
}
