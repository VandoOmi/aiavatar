import { libsqlClient } from "@/lib/db";

/**
 * Rebuild the MarketSummary table from current MarketOrder data.
 * This pre-computes all aggregations so the market overview is instant.
 */
export async function rebuildMarketSummary(): Promise<number> {
  const start = Date.now();
  console.log("[Cache] Rebuilding MarketSummary...");

  // Drop and rebuild in one transaction for consistency
  await libsqlClient.executeMultiple(`
    DELETE FROM MarketSummary;

    INSERT INTO MarketSummary (typeId, typeName, sellPrice, buyPrice, margin, sellOrders, buyOrders, sellVolume, buyVolume, totalVolume, regionCount, updatedAt)
    SELECT
      mo.typeId,
      COALESCE(t.name, 'Type #' || mo.typeId),
      COALESCE(MIN(CASE WHEN mo.isBuyOrder = 0 THEN mo.price END), 0),
      COALESCE(MAX(CASE WHEN mo.isBuyOrder = 1 THEN mo.price END), 0),
      CASE
        WHEN MIN(CASE WHEN mo.isBuyOrder = 0 THEN mo.price END) > 0
        THEN ROUND(
          (MIN(CASE WHEN mo.isBuyOrder = 0 THEN mo.price END) - COALESCE(MAX(CASE WHEN mo.isBuyOrder = 1 THEN mo.price END), 0))
          / MIN(CASE WHEN mo.isBuyOrder = 0 THEN mo.price END) * 100, 2)
        ELSE 0
      END,
      COALESCE(SUM(CASE WHEN mo.isBuyOrder = 0 THEN 1 ELSE 0 END), 0),
      COALESCE(SUM(CASE WHEN mo.isBuyOrder = 1 THEN 1 ELSE 0 END), 0),
      COALESCE(SUM(CASE WHEN mo.isBuyOrder = 0 THEN mo.volumeRemain ELSE 0 END), 0),
      COALESCE(SUM(CASE WHEN mo.isBuyOrder = 1 THEN mo.volumeRemain ELSE 0 END), 0),
      COALESCE(SUM(mo.volumeRemain), 0),
      COUNT(DISTINCT mo.regionId),
      datetime('now')
    FROM MarketOrder mo
    LEFT JOIN Type t ON t.typeId = mo.typeId
    GROUP BY mo.typeId;
  `);

  const countResult = await libsqlClient.execute(
    "SELECT COUNT(*) as cnt FROM MarketSummary"
  );
  const count = Number(countResult.rows[0].cnt);

  const elapsed = ((Date.now() - start) / 1000).toFixed(1);
  console.log(`[Cache] MarketSummary rebuilt: ${count} items in ${elapsed}s`);

  return count;
}
