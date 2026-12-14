// What the indexer keeps: one row per successful transaction that moved native coin, and how far
// it has read. SQLite through Node's built-in driver, so there is nothing to install.
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export interface CoinTransfer {
  hash: string;
  blockNumber: number;
  /** Position in the block, to order transfers within one block. */
  txIndex: number;
  /** Block time, unix seconds. */
  timestamp: number;
  from: string;
  to: string;
  /** Wei, decimal string. */
  value: string;
}

export interface Progress {
  /** The next block to read. */
  next: number;
  /** Hash of block next - 1, to notice when the chain under it changed. null right after a rewind. */
  lastHash: string | null;
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS coin_transfers (
  hash TEXT PRIMARY KEY,
  block INTEGER NOT NULL,
  tx_index INTEGER NOT NULL,
  time INTEGER NOT NULL,
  from_addr TEXT NOT NULL,
  to_addr TEXT NOT NULL,
  value TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS coin_transfers_to ON coin_transfers (to_addr, block DESC, tx_index DESC);
CREATE INDEX IF NOT EXISTS coin_transfers_block ON coin_transfers (block);
`;

/** How long a write waits for another connection's write lock before failing. */
export const BUSY_TIMEOUT_MS = 5000;

export class Store {
  private readonly db: DatabaseSync;

  /**
   * `path` is a file (its folder is created) or ':memory:'. Only this process writes to it
   * (see lock.ts). WAL lets other connections read while it writes; if one holds a write lock
   * (say, someone editing with the sqlite3 shell), writes here wait `busyTimeoutMs` and then fail.
   */
  constructor(path: string, busyTimeoutMs = BUSY_TIMEOUT_MS) {
    if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
    this.db = new DatabaseSync(path);
    this.db.exec(`PRAGMA busy_timeout = ${Math.trunc(busyTimeoutMs)}; PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL;`);
    this.db.exec(SCHEMA);
  }

  close(): void {
    this.db.close();
  }

  private getMeta(key: string): string | null {
    const row = this.db.prepare('SELECT value FROM meta WHERE key = ?').get(key) as { value: string } | undefined;
    return row?.value ?? null;
  }

  private setMeta(key: string, value: string | null): void {
    if (value === null) this.db.prepare('DELETE FROM meta WHERE key = ?').run(key);
    else this.db.prepare('INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value').run(key, value);
  }

  /** The chain this file belongs to; set on first use so one file never mixes two chains. */
  claimChain(chainId: number): void {
    const stored = this.getMeta('chainId');
    if (stored === null) this.setMeta('chainId', String(chainId));
    else if (Number(stored) !== chainId) throw new Error(`database holds chain ${stored}, not ${chainId}`);
  }

  progress(): Progress | null {
    const next = this.getMeta('next');
    return next === null ? null : { next: Number(next), lastHash: this.getMeta('lastHash') };
  }

  /** The last block fully read, or null before the first one. */
  indexedBlock(): number | null {
    const p = this.progress();
    return p === null || p.next === 0 ? null : p.next - 1;
  }

  /** Saves the transfers of a block range and the new position together. */
  commit(transfers: readonly CoinTransfer[], progress: Progress): void {
    const insert = this.db.prepare(
      `INSERT OR REPLACE INTO coin_transfers (hash, block, tx_index, time, from_addr, to_addr, value)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    );
    this.db.exec('BEGIN');
    try {
      for (const t of transfers) {
        insert.run(t.hash, t.blockNumber, t.txIndex, t.timestamp, t.from.toLowerCase(), t.to.toLowerCase(), t.value);
      }
      this.setMeta('next', String(progress.next));
      this.setMeta('lastHash', progress.lastHash);
      this.db.exec('COMMIT');
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }
  }

  /** Forgets block `from` and everything after it, to read them again. */
  rewind(from: number): void {
    this.db.exec('BEGIN');
    try {
      this.db.prepare('DELETE FROM coin_transfers WHERE block >= ?').run(from);
      this.setMeta('next', String(from));
      this.setMeta('lastHash', null);
      this.db.exec('COMMIT');
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }
  }

  /** Newest first. `to` in any letter case. */
  receivedBy(to: string, limit: number): CoinTransfer[] {
    const rows = this.db
      .prepare(
        `SELECT hash, block, tx_index, time, from_addr, to_addr, value FROM coin_transfers
         WHERE to_addr = ? ORDER BY block DESC, tx_index DESC LIMIT ?`,
      )
      .all(to.toLowerCase(), limit) as {
      hash: string;
      block: number;
      tx_index: number;
      time: number;
      from_addr: string;
      to_addr: string;
      value: string;
    }[];
    return rows.map((r) => ({
      hash: r.hash,
      blockNumber: r.block,
      txIndex: r.tx_index,
      timestamp: r.time,
      from: r.from_addr,
      to: r.to_addr,
      value: r.value,
    }));
  }
}
