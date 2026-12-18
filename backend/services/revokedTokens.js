import { createHash } from "node:crypto";
import pool from "../config/database.js";

const hashToken = (token) =>
  createHash("sha256").update(token).digest("hex");

export const initializeRevokedTokens = async () => {
  await pool.execute(
    `CREATE TABLE IF NOT EXISTS revoked_tokens (
       token_hash CHAR(64) NOT NULL,
       expires_at DATETIME NOT NULL,
       PRIMARY KEY (token_hash),
       INDEX idx_revoked_tokens_expires_at (expires_at)
     ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`
  );
  await pool.execute(
    "DELETE FROM revoked_tokens WHERE expires_at <= CURRENT_TIMESTAMP"
  );
};

export const isTokenRevoked = async (token) => {
  const [rows] = await pool.execute(
    `SELECT token_hash
     FROM revoked_tokens
     WHERE token_hash = ? AND expires_at > CURRENT_TIMESTAMP
     LIMIT 1`,
    [hashToken(token)]
  );
  return rows.length > 0;
};

export const revokeToken = async (token, expiresAt) => {
  await pool.execute(
    "DELETE FROM revoked_tokens WHERE expires_at <= CURRENT_TIMESTAMP"
  );
  await pool.execute(
    `INSERT INTO revoked_tokens (token_hash, expires_at)
     VALUES (?, FROM_UNIXTIME(?))
     ON DUPLICATE KEY UPDATE expires_at = VALUES(expires_at)`,
    [hashToken(token), expiresAt]
  );
};
