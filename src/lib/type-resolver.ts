import { prisma } from "@/lib/db";
import { esiClient } from "@/lib/esi-client";

// In-memory cache for type names (hot path)
const nameCache = new Map<number, string>();

interface EsiNameEntry {
  id: number;
  name: string;
  category: string;
}

export async function resolveTypeNames(
  typeIds: number[]
): Promise<Map<number, string>> {
  const result = new Map<number, string>();
  const uncachedIds: number[] = [];

  // Check in-memory cache first
  for (const id of typeIds) {
    const cached = nameCache.get(id);
    if (cached) {
      result.set(id, cached);
    } else {
      uncachedIds.push(id);
    }
  }

  if (uncachedIds.length === 0) return result;

  // Check database
  const dbTypes = await prisma.type.findMany({
    where: { typeId: { in: uncachedIds } },
    select: { typeId: true, name: true },
  });

  const stillMissing: number[] = [];
  for (const t of dbTypes) {
    result.set(t.typeId, t.name);
    nameCache.set(t.typeId, t.name);
  }

  const dbTypeIds = new Set(dbTypes.map((t) => t.typeId));
  for (const id of uncachedIds) {
    if (!dbTypeIds.has(id)) {
      stillMissing.push(id);
    }
  }

  if (stillMissing.length === 0) return result;

  // Fetch from ESI in batches of 1000 (POST /universe/names/ limit)
  for (let i = 0; i < stillMissing.length; i += 1000) {
    const batch = stillMissing.slice(i, i + 1000);
    try {
      const response = await fetch(
        "https://esi.evetech.net/v3/universe/names/",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(batch),
        }
      );

      if (!response.ok) continue;

      const names = (await response.json()) as EsiNameEntry[];
      for (const entry of names) {
        result.set(entry.id, entry.name);
        nameCache.set(entry.id, entry.name);

        // Save to DB for persistence
        await prisma.type
          .upsert({
            where: { typeId: entry.id },
            update: { name: entry.name },
            create: { typeId: entry.id, name: entry.name },
          })
          .catch(() => {});
      }
    } catch {
      // Silently fail — names will show as IDs
    }
  }

  return result;
}

export async function resolveLocationNames(
  locationIds: bigint[]
): Promise<Map<string, string>> {
  const result = new Map<string, string>();

  const stationIds = locationIds
    .filter((id) => id < BigInt(100_000_000))
    .map(Number);

  if (stationIds.length > 0) {
    const stations = await prisma.station.findMany({
      where: { stationId: { in: stationIds } },
      select: { stationId: true, name: true },
    });
    for (const s of stations) {
      result.set(String(s.stationId), s.name);
    }

    // Fetch unknown stations from ESI
    const knownIds = new Set(stations.map((s) => s.stationId));
    for (const id of stationIds) {
      if (knownIds.has(id)) continue;
      try {
        const { data } = await esiClient.get<{ name: string; system_id: number }>(
          `/v2/universe/stations/${id}/`
        );
        result.set(String(id), data.name);
        await prisma.station
          .upsert({
            where: { stationId: id },
            update: { name: data.name },
            create: {
              stationId: id,
              name: data.name,
              systemId: data.system_id,
              regionId: 0,
            },
          })
          .catch(() => {});
      } catch {
        result.set(String(id), `Station #${id}`);
      }
    }
  }

  // Structures (>= 100_000_000) need auth — show ID for now
  for (const id of locationIds) {
    if (id >= BigInt(100_000_000) && !result.has(String(id))) {
      result.set(String(id), `Structure #${id}`);
    }
  }

  return result;
}
