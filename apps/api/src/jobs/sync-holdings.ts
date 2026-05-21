import { db, schema } from "@marketpulse/db";
import { and, eq } from "drizzle-orm";
import { decryptCredentials, getAdapter, type BrokerCredentials, type BrokerId } from "../brokers/index.js";

export type HoldingsSyncSummary = {
  connectionsConsidered: number;
  syncedOk: number;
  syncedFailed: number;
  totalHoldings: number;
};

export async function syncAllHoldings(): Promise<HoldingsSyncSummary> {
  const connections = await db
    .select()
    .from(schema.brokerConnections)
    .where(eq(schema.brokerConnections.connectionStatus, "active"));

  let ok = 0;
  let failed = 0;
  let total = 0;

  for (const conn of connections) {
    try {
      const adapter = getAdapter(conn.broker as BrokerId);
      const creds = decryptCredentials<BrokerCredentials>(conn.encryptedCredentials);
      const holdings = await adapter.fetchHoldings(creds);
      total += holdings.length;

      await db
        .delete(schema.brokerHoldingsCache)
        .where(
          and(
            eq(schema.brokerHoldingsCache.userId, conn.userId),
            eq(schema.brokerHoldingsCache.broker, conn.broker),
          ),
        );
      if (holdings.length > 0) {
        await db.insert(schema.brokerHoldingsCache).values(
          holdings.map((h) => ({
            userId: conn.userId,
            broker: conn.broker,
            symbol: h.symbol,
            quantity: h.quantity,
            avgPrice: h.avgPrice ?? null,
            currentPrice: h.currentPrice ?? null,
          })),
        );
      }
      await db
        .update(schema.brokerConnections)
        .set({ lastSyncedAt: new Date(), lastError: null, updatedAt: new Date() })
        .where(eq(schema.brokerConnections.id, conn.id));
      ok++;
    } catch (err) {
      failed++;
      const msg = err instanceof Error ? err.message : String(err);
      await db
        .update(schema.brokerConnections)
        .set({ connectionStatus: "error", lastError: msg, updatedAt: new Date() })
        .where(eq(schema.brokerConnections.id, conn.id));
    }
  }

  return { connectionsConsidered: connections.length, syncedOk: ok, syncedFailed: failed, totalHoldings: total };
}
