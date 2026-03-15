import { prisma } from "@/lib/db";
import { esiClient } from "@/lib/esi-client";

const ESI_BASE = "https://esi.evetech.net";

// ── Import all market-relevant types ──────────────────────────

async function importTypes() {
  console.log("[SDE] Importing types...");

  // Get all type IDs (paginated, 1000 per page)
  const firstPage = await fetch(`${ESI_BASE}/v1/universe/types/?page=1`);
  const totalPages = parseInt(firstPage.headers.get("x-pages") ?? "1");
  let allTypeIds: number[] = await firstPage.json();

  for (let page = 2; page <= totalPages; page++) {
    const res = await fetch(`${ESI_BASE}/v1/universe/types/?page=${page}`);
    if (res.ok) {
      const ids: number[] = await res.json();
      allTypeIds = allTypeIds.concat(ids);
    }
  }

  console.log(`[SDE] Found ${allTypeIds.length} total types. Filtering market types...`);

  // Fetch details in batches and filter by marketGroupId
  const batchSize = 20; // concurrent requests
  let imported = 0;

  for (let i = 0; i < allTypeIds.length; i += batchSize) {
    const batch = allTypeIds.slice(i, i + batchSize);
    const details = await Promise.all(
      batch.map(async (typeId) => {
        try {
          const res = await fetch(`${ESI_BASE}/v3/universe/types/${typeId}/`);
          if (!res.ok) return null;
          return await res.json();
        } catch {
          return null;
        }
      })
    );

    const marketTypes = details.filter(
      (d): d is NonNullable<typeof d> => d !== null && d.market_group_id != null
    );

    if (marketTypes.length > 0) {
      for (const t of marketTypes) {
        await prisma.type.upsert({
          where: { typeId: t.type_id },
          update: {
            name: t.name,
            groupId: t.group_id ?? null,
            marketGroupId: t.market_group_id ?? null,
            volume: t.volume ?? null,
          },
          create: {
            typeId: t.type_id,
            name: t.name,
            groupId: t.group_id ?? null,
            marketGroupId: t.market_group_id ?? null,
            volume: t.volume ?? null,
          },
        });
      }
      imported += marketTypes.length;
    }

    if (i % 500 === 0) {
      console.log(`[SDE] Progress: ${i}/${allTypeIds.length} checked, ${imported} market types imported`);
    }
  }

  console.log(`[SDE] Types import complete: ${imported} market types.`);
  return imported;
}

// ── Import all regions ────────────────────────────────────────

async function importRegions() {
  console.log("[SDE] Importing regions...");

  const res = await fetch(`${ESI_BASE}/v1/universe/regions/`);
  const regionIds: number[] = await res.json();

  let imported = 0;
  for (const regionId of regionIds) {
    try {
      const detailRes = await fetch(`${ESI_BASE}/v1/universe/regions/${regionId}/`);
      if (!detailRes.ok) continue;
      const detail = await detailRes.json();

      await prisma.region.upsert({
        where: { regionId },
        update: { name: detail.name },
        create: { regionId, name: detail.name },
      });
      imported++;
    } catch {
      continue;
    }
  }

  console.log(`[SDE] Regions import complete: ${imported} regions.`);
  return imported;
}

// ── Import major NPC stations ─────────────────────────────────

const MAJOR_STATION_IDS = [
  60003760, // Jita IV - Moon 4 - Caldari Navy Assembly Plant
  60008494, // Amarr VIII (Oris) - Emperor Family Academy
  60011866, // Dodixie IX - Moon 20 - Federation Navy Assembly Plant
  60004588, // Rens VI - Moon 8 - Brutor Tribe Treasury
  60005686, // Hek VIII - Moon 12 - Boundless Creation Factory
];

async function importStations() {
  console.log("[SDE] Importing major stations...");

  let imported = 0;
  for (const stationId of MAJOR_STATION_IDS) {
    try {
      const res = await fetch(`${ESI_BASE}/v2/universe/stations/${stationId}/`);
      if (!res.ok) continue;
      const detail = await res.json();

      await prisma.station.upsert({
        where: { stationId },
        update: { name: detail.name, systemId: detail.system_id, regionId: 0 },
        create: {
          stationId,
          name: detail.name,
          systemId: detail.system_id,
          regionId: 0, // Will be resolved later
        },
      });
      imported++;
    } catch {
      continue;
    }
  }

  console.log(`[SDE] Stations import complete: ${imported} stations.`);
  return imported;
}

// ── Import global market prices ───────────────────────────────

async function importGlobalPrices() {
  console.log("[SDE] Importing global prices...");

  const { data: prices } = await esiClient.get<
    Array<{ type_id: number; adjusted_price?: number; average_price?: number }>
  >("/v1/markets/prices/");

  console.log(`[SDE] Received ${prices.length} prices. Batch inserting...`);

  // Delete all and re-insert in batches (much faster than 14k individual upserts)
  await prisma.globalPrice.deleteMany();

  const batchSize = 200;
  let imported = 0;

  for (let i = 0; i < prices.length; i += batchSize) {
    const batch = prices.slice(i, i + batchSize);
    const creates = batch.map((p) => ({
      typeId: p.type_id,
      adjustedPrice: p.adjusted_price ?? null,
      averagePrice: p.average_price ?? null,
    }));

    // SQLite via LibSQL doesn't support createMany, so use individual creates in parallel
    await Promise.all(
      creates.map((data) =>
        prisma.globalPrice.create({ data }).catch(() => {})
      )
    );

    imported += batch.length;
    if (i % 2000 === 0) {
      console.log(`[SDE] Prices progress: ${imported}/${prices.length}`);
    }
  }

  console.log(`[SDE] Global prices import complete: ${imported} items.`);
  return imported;
}

// ── Full import ───────────────────────────────────────────────

export async function runFullImport() {
  const start = Date.now();
  console.log("[SDE] Starting full data import...");

  const regions = await importRegions();
  const stations = await importStations();
  const prices = await importGlobalPrices();

  // Types import is very slow (50k+ API calls), run it separately
  // const types = await importTypes();

  const elapsed = ((Date.now() - start) / 1000).toFixed(1);
  console.log(`[SDE] Full import done in ${elapsed}s — ${regions} regions, ${stations} stations, ${prices} prices`);

  return { regions, stations, prices };
}

export async function runTypesImport() {
  const start = Date.now();
  const types = await importTypes();
  const elapsed = ((Date.now() - start) / 1000).toFixed(1);
  console.log(`[SDE] Types import done in ${elapsed}s — ${types} types`);
  return types;
}

export { importRegions, importStations, importGlobalPrices, importTypes };
