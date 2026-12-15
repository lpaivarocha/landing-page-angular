import type { DatabaseSync } from 'node:sqlite';

export class RevokedSessionsRepository {
  constructor(private readonly db: DatabaseSync) {}

  revoke(jti: string, expiresAt: number, nowSec: number = Math.floor(Date.now() / 1000)): void {
    const insertStmt = this.db.prepare(
      'INSERT OR IGNORE INTO revoked_sessions (jti, expires_at) VALUES (?, ?)',
    );
    insertStmt.run(jti, expiresAt);

    const purgeStmt = this.db.prepare('DELETE FROM revoked_sessions WHERE expires_at <= ?');
    purgeStmt.run(nowSec);
  }

  isRevoked(jti: string): boolean {
    const stmt = this.db.prepare('SELECT 1 FROM revoked_sessions WHERE jti = ?');
    return stmt.get(jti) !== undefined;
  }
}
