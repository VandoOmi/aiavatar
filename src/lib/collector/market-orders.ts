import { prisma } from "@/lib/db";
import { esiClient, EsiError } from "@/lib/esi-client";
import { libsqlClient } from "@/lib/db";

interface EsiMarketOrder {
  order_id: number;
  type_id: number;
  system_id: number;
  location_id: number;
  price: number;
  volume_remain: number;
  volume_total: number;
  is_buy_order: boolean;
  issued: string;
  duration: number;
  min_volume: number;
  range: string;
}

// ── Collect orders for a single region ────────────────────────

export async function collectRegionOrders(regionId: number): Promise<number> {
  try {
    const orders = await esiClient.getAllPages<EsiMarketOrder>(
      `/v1/markets/${regionId}/orders/`,
      { params: { order_type: "all" }, useEtagCache: false }
    );

    if (orders.length === 0) return 0;

    // Delete old orders for this region
    await prisma.marketOrder.deleteMany({ where: { regionId } });

    // Use raw SQL batch inserts for much faster writes with SQLite
    const batchSize = 500;
    for (let i = 0; i < orders.length; i += batchSize) {
      const batch = orders.slice(i, i + batchSize);
      const placeholders = batch
        .map(() => "(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
        .join(", ");
      const values = batch.flatMap((o) => [
        BigInt(o.order_id),
        o.type_id,
        regionId,
        BigInt(o.location_id),
        o.system_id,
        o.price,
        o.volume_remain,
        o.volume_total,
        o.is_buy_order ? 1 : 0,
        new Date(o.issued).toISOString(),
        o.duration,
        o.min_volume,
        o.range,
      ]);

      await libsqlClient.execute({
        sql: `INSERT OR IGNORE INTO MarketOrder (orderId, typeId, regionId, locationId, systemId, price, volumeRemain, volumeTotal, isBuyOrder, issued, duration, minVolume, range) VALUES ${placeholders}`,
        args: values,
      });
    }

    return orders.length;
  } catch (error) {
    if (error instanceof EsiError && error.status === 304) {
      return 0; // Not modified
    }
    console.error(`[Collector] Error for region ${regionId}:`, error);
    return 0;
  }
}

// ── Collect orders for all regions ────────────────────────────

export async function collectAllRegions(): Promise<{
  totalOrders: number;
  regionsProcessed: number;
  errors: number;
}> {
  const regions = await prisma.region.findMany({
    select: { regionId: true, name: true },
    orderBy: { regionId: "asc" },
  });

  if (regions.length === 0) {
    console.warn("[Collector] No regions in DB. Run import first.");
    return { totalOrders: 0, regionsProcessed: 0, errors: 0 };
  }

  // Prioritize major trade hubs
  const hubRegionIds = new Set([
    10000002, // The Forge (Jita)
    10000043, // Domain (Amarr)
    10000032, // Sinq Laison (Dodixie)
    10000030, // Heimatar (Rens)
    10000042, // Metropolis (Hek)
  ]);

  const sorted = [
    ...regions.filter((r) => hubRegionIds.has(r.regionId)),
    ...regions.filter((r) => !hubRegionIds.has(r.regionId)),
  ];

  let totalOrders = 0;
  let processed = 0;
  let errors = 0;
  const start = Date.now();

  for (const region of sorted) {
    try {
      const count = await collectRegionOrders(region.regionId);
      totalOrders += count;
      processed++;

      if (count > 0) {
        console.log(
          `[Collector] ${region.name} (${region.regionId}): ${count} orders`
        );
      }

      // Delay between regions to respect rate limits
      await new Promise((r) => setTimeout(r, 200));
    } catch (error) {
      console.error(`[Collector] Failed ${region.name}:`, error);
      errors++;
    }
  }

  const elapsed = ((Date.now() - start) / 1000).toFixed(1);
  console.log(
    `[Collector] Done in ${elapsed}s — ${totalOrders} orders across ${processed} regions, ${errors} errors`
  );

  return { totalOrders, regionsProcessed: processed, errors };
}

// ── Collect orders for hub regions only (quick mode) ──────────

export async function collectHubRegions(): Promise<{
  totalOrders: number;
  regionsProcessed: number;
}> {
  const hubRegionIds = [
    10000002, // The Forge (Jita)
    10000043, // Domain (Amarr)
    10000032, // Sinq Laison (Dodixie)
    10000030, // Heimatar (Rens)
    10000042, // Metropolis (Hek)
  ];

  let totalOrders = 0;
  let processed = 0;
  const start = Date.now();

  for (const regionId of hubRegionIds) {
    const region = await prisma.region.findUnique({
      where: { regionId },
    });
    const name = region?.name ?? `Region ${regionId}`;

    const count = await collectRegionOrders(regionId);
    totalOrders += count;
    processed++;

    console.log(`[Collector] ${name}: ${count} orders`);
    await new Promise((r) => setTimeout(r, 200));
  }

  const elapsed = ((Date.now() - start) / 1000).toFixed(1);
  console.log(
    `[Collector] Hub collection done in ${elapsed}s — ${totalOrders} orders from ${processed} hubs`
  );

  return { totalOrders, regionsProcessed: processed };
}
