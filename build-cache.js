const { createClient } = require("@libsql/client");
const c = createClient({ url: "file:dev.db" });

(async () => {
  console.log("Building MarketSummary cache...");
  const start = Date.now();

  await c.execute("DELETE FROM MarketSummary");

  await c.execute(`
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
    GROUP BY mo.typeId
  `);

  const cnt = await c.execute("SELECT COUNT(*) as cnt FROM MarketSummary");
  const elapsed = ((Date.now() - start) / 1000).toFixed(1);
  console.log(`Done: ${cnt.rows[0].cnt} items in ${elapsed}s`);
})().catch((e) => console.error(e));
