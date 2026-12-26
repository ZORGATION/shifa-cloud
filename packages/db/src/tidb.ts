import { connect } from '@tidbcloud/serverless';
import { drizzle } from 'drizzle-orm/tidb-serverless';
import * as schema from './schema';

export function isTiDBConfigured(): boolean {
  return Boolean(process.env.TIDB_DATABASE_URL && process.env.TIDB_DATABASE_URL.trim().length > 10);
}

let cachedClient: ReturnType<typeof connect> | null = null;

export function getTiDBConnection() {
  if (!isTiDBConfigured()) return null;
  if (!cachedClient) {
    cachedClient = connect({ url: process.env.TIDB_DATABASE_URL! });
  }
  return cachedClient;
}

export function getTiDBDrizzle() {
  const client = getTiDBConnection();
  if (!client) return null;
  return drizzle({ client, schema });
}

/**
 * Ensures the kv_snapshots table exists in TiDB Cloud Serverless so hybrid atomic sync
 * works immediately on a brand-new TiDB Starter cluster even before running drizzle-kit push.
 */
let snapshotTableEnsured = false;
export async function syncSnapshotToTiDB(key: string, payload: unknown): Promise<void> {
  const client = getTiDBConnection();
  if (!client) return;
  try {
    if (!snapshotTableEnsured) {
      await client.execute(`
        CREATE TABLE IF NOT EXISTS kv_snapshots (
          snapshot_key VARCHAR(120) PRIMARY KEY,
          payload_json JSON NOT NULL,
          updated_at VARCHAR(40) NOT NULL
        )
      `);
      snapshotTableEnsured = true;
    }
    const now = new Date().toISOString();
    await client.execute(
      `INSERT INTO kv_snapshots (snapshot_key, payload_json, updated_at)
       VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE payload_json = VALUES(payload_json), updated_at = VALUES(updated_at)`,
      [key, JSON.stringify(payload), now],
    );
  } catch (err) {
    console.error('[TiDB Serverless Sync Warning]:', err);
  }
}

export async function loadSnapshotFromTiDB<T>(key: string): Promise<T | null> {
  const client = getTiDBConnection();
  if (!client) return null;
  try {
    if (!snapshotTableEnsured) {
      await client.execute(`
        CREATE TABLE IF NOT EXISTS kv_snapshots (
          snapshot_key VARCHAR(120) PRIMARY KEY,
          payload_json JSON NOT NULL,
          updated_at VARCHAR(40) NOT NULL
        )
      `);
      snapshotTableEnsured = true;
    }
    const rows = (await client.execute(
      `SELECT payload_json FROM kv_snapshots WHERE snapshot_key = ? LIMIT 1`,
      [key],
    )) as Array<{ payload_json: string | T }>;
    if (!rows || rows.length === 0) return null;
    const raw = rows[0].payload_json;
    return typeof raw === 'string' ? (JSON.parse(raw) as T) : (raw as T);
  } catch {
    return null;
  }
}
