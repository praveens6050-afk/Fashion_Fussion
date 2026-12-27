import { DurableObject } from "cloudflare:workers";

const SHIPROCKET_AUTH_URL = "https://apiv2.shiprocket.in/v1/external/auth/login";
const TOKEN_TTL_MS = 7 * 60 * 60 * 1000 + 50 * 60 * 1000;

async function credentialFingerprint(email, password) {
  const bytes = new TextEncoder().encode(email + "\u0000" + password);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (value) => value.toString(16).padStart(2, "0")).join("");
}

export class ShiprocketAuth extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.pending = null;
    ctx.storage.sql.exec(`
      CREATE TABLE IF NOT EXISTS shiprocket_auth (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        token TEXT NOT NULL,
        expires_at INTEGER NOT NULL,
        credential_fingerprint TEXT NOT NULL
      )
    `);
  }

  async getToken(email, password) {
    const normalizedEmail = String(email || "").trim();
    const normalizedPassword = String(password || "").trim();
    if (!normalizedEmail || !normalizedPassword) {
      throw new Error("Shiprocket API credentials are not configured");
    }

    const fingerprint = await credentialFingerprint(normalizedEmail, normalizedPassword);
    if (this.pending) {
      if (this.pending.fingerprint === fingerprint) return this.pending.promise;
      await this.pending.promise.catch(() => {});
      return this.getToken(normalizedEmail, normalizedPassword);
    }

    const promise = this.loadOrLogin(normalizedEmail, normalizedPassword, fingerprint);
    this.pending = { fingerprint, promise };
    try {
      return await promise;
    } finally {
      if (this.pending?.promise === promise) this.pending = null;
    }
  }

  async loadOrLogin(email, password, fingerprint) {
    const cached = this.ctx.storage.sql
      .exec("SELECT token, expires_at, credential_fingerprint FROM shiprocket_auth WHERE id = 1")
      .toArray()[0];

    if (
      cached &&
      cached.credential_fingerprint === fingerprint &&
      Number(cached.expires_at) > Date.now()
    ) {
      return cached.token;
    }

    const response = await fetch(SHIPROCKET_AUTH_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data?.token) {
      const error = new Error(data?.message || "Shiprocket authentication failed");
      error.status = 502;
      throw error;
    }

    const expiresAt = Date.now() + TOKEN_TTL_MS;
    this.ctx.storage.sql.exec(
      `INSERT INTO shiprocket_auth (id, token, expires_at, credential_fingerprint)
       VALUES (1, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         token = excluded.token,
         expires_at = excluded.expires_at,
         credential_fingerprint = excluded.credential_fingerprint`,
      data.token,
      expiresAt,
      fingerprint,
    );
    return data.token;
  }

  async invalidateToken(token) {
    this.ctx.storage.sql.exec(
      "DELETE FROM shiprocket_auth WHERE id = 1 AND token = ?",
      String(token || ""),
    );
    return true;
  }
}

export default {
  async fetch() {
    return new Response("Not found", { status: 404 });
  },
};
