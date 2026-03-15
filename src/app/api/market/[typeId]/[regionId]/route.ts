import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

const ESI_BASE = "https://esi.evetech.net";

async function resolveLocationName(locationId: bigint): Promise<string> {
  const numId = Number(locationId);

  // Check cache first
  const station = await prisma.station.findUnique({
    where: { stationId: numId },
  });
  if (station) return station.name;

  // NPC stations have IDs 60000000-64000000
  if (numId >= 60000000 && numId < 64000000) {
    try {
      const res = await fetch(`${ESI_BASE}/v2/universe/stations/${numId}/`);
      if (res.ok) {
        const data = await res.json();
        await prisma.station
          .create({
            data: {
              stationId: numId,
              name: data.name,
              systemId: data.system_id,
              regionId: 0,
            },
          })
          .catch(() => {});
        return data.name;
      }
    } catch {}
  }

  // Player structures (IDs > 1000000000000) — would need auth token
  if (numId > 1000000000000) {
    return `Spielerstruktur ${numId}`;
  }

  return `Station ${numId}`;
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ typeId: string; regionId: string }> }
) {
  const { typeId: typeIdStr, regionId: regionIdStr } = await params;
  const typeId = parseInt(typeIdStr);
  const regionId = parseInt(regionIdStr);

  if (isNaN(typeId) || isNaN(regionId)) {
    return NextResponse.json({ error: "Invalid params" }, { status: 400 });
  }

  try {
    const type = await prisma.type.findUnique({ where: { typeId } });
    const region = await prisma.region.findUnique({ where: { regionId } });

    const sellOrders = await prisma.marketOrder.findMany({
      where: { typeId, regionId, isBuyOrder: false },
      orderBy: { price: "asc" },
    });

    const buyOrders = await prisma.marketOrder.findMany({
      where: { typeId, regionId, isBuyOrder: true },
      orderBy: { price: "desc" },
    });

    // Resolve unique location names
    const uniqueLocationIds = [
      ...new Set([
        ...sellOrders.map((o) => o.locationId),
        ...buyOrders.map((o) => o.locationId),
      ]),
    ];

    const locationNames = new Map<bigint, string>();
    // Batch-resolve known stations first
    const knownStations = await prisma.station.findMany({
      where: { stationId: { in: uniqueLocationIds.map(Number) } },
      select: { stationId: true, name: true },
    });
    for (const s of knownStations) {
      locationNames.set(BigInt(s.stationId), s.name);
    }
    // Resolve unknowns
    for (const lid of uniqueLocationIds) {
      if (!locationNames.has(lid)) {
        locationNames.set(lid, await resolveLocationName(lid));
      }
    }

    const mapOrder = (o: (typeof sellOrders)[number]) => ({
      orderId: o.orderId.toString(),
      locationId: o.locationId.toString(),
      locationName: locationNames.get(o.locationId) ?? `Station ${o.locationId}`,
      price: o.price,
      volumeRemain: o.volumeRemain,
      volumeTotal: o.volumeTotal,
      issued: o.issued.toISOString(),
      duration: o.duration,
      minVolume: o.minVolume,
      range: o.range,
    });

    return NextResponse.json({
      typeId,
      typeName: type?.name ?? `Type #${typeId}`,
      regionId,
      regionName: region?.name ?? `Region #${regionId}`,
      sellOrders: sellOrders.map(mapOrder),
      buyOrders: buyOrders.map(mapOrder),
    });
  } catch (error) {
    console.error("[RegionOrders] Error:", error);
    return NextResponse.json(
      { error: "Failed to load orders" },
      { status: 500 }
    );
  }
}
