import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ typeId: string }> }
) {
  const { typeId: typeIdStr } = await params;
  const typeId = parseInt(typeIdStr);
  if (isNaN(typeId)) {
    return NextResponse.json({ error: "Invalid typeId" }, { status: 400 });
  }

  try {
    // Get type info
    const type = await prisma.type.findUnique({ where: { typeId } });
    const typeName = type?.name ?? `Type #${typeId}`;

    // Get all orders for this type, grouped by region
    const sellByRegion = await prisma.marketOrder.groupBy({
      by: ["regionId"],
      where: { typeId, isBuyOrder: false },
      _min: { price: true },
      _avg: { price: true },
      _count: { orderId: true },
      _sum: { volumeRemain: true },
    });

    const buyByRegion = await prisma.marketOrder.groupBy({
      by: ["regionId"],
      where: { typeId, isBuyOrder: true },
      _max: { price: true },
      _avg: { price: true },
      _count: { orderId: true },
      _sum: { volumeRemain: true },
    });

    // Get region names
    const regionIds = [
      ...new Set([
        ...sellByRegion.map((s) => s.regionId),
        ...buyByRegion.map((b) => b.regionId),
      ]),
    ];
    const regions = await prisma.region.findMany({
      where: { regionId: { in: regionIds } },
      select: { regionId: true, name: true },
    });
    const regionMap = new Map(regions.map((r) => [r.regionId, r.name]));

    // Merge sell and buy per region
    const buyMap = new Map(
      buyByRegion.map((b) => [
        b.regionId,
        {
          buyPrice: b._max.price ?? 0,
          buyAvg: b._avg.price ?? 0,
          buyOrders: b._count.orderId,
          buyVolume: b._sum.volumeRemain ?? 0,
        },
      ])
    );

    const regionDataMap = new Map<
      number,
      {
        regionId: number;
        regionName: string;
        sellPrice: number;
        sellAvg: number;
        buyPrice: number;
        buyAvg: number;
        sellOrders: number;
        buyOrders: number;
        sellVolume: number;
        buyVolume: number;
        margin: number;
      }
    >();

    for (const s of sellByRegion) {
      const buy = buyMap.get(s.regionId);
      const sellPrice = s._min.price ?? 0;
      const buyPrice = buy?.buyPrice ?? 0;
      const margin =
        sellPrice > 0 ? ((sellPrice - buyPrice) / sellPrice) * 100 : 0;
      regionDataMap.set(s.regionId, {
        regionId: s.regionId,
        regionName: regionMap.get(s.regionId) ?? `Region #${s.regionId}`,
        sellPrice,
        sellAvg: s._avg.price ?? 0,
        buyPrice,
        buyAvg: buy?.buyAvg ?? 0,
        sellOrders: s._count.orderId,
        buyOrders: buy?.buyOrders ?? 0,
        sellVolume: s._sum.volumeRemain ?? 0,
        buyVolume: buy?.buyVolume ?? 0,
        margin: Math.round(margin * 100) / 100,
      });
    }

    // Add buy-only regions
    for (const b of buyByRegion) {
      if (!regionDataMap.has(b.regionId)) {
        regionDataMap.set(b.regionId, {
          regionId: b.regionId,
          regionName: regionMap.get(b.regionId) ?? `Region #${b.regionId}`,
          sellPrice: 0,
          sellAvg: 0,
          buyPrice: b._max.price ?? 0,
          buyAvg: b._avg.price ?? 0,
          sellOrders: 0,
          buyOrders: b._count.orderId,
          sellVolume: 0,
          buyVolume: b._sum.volumeRemain ?? 0,
          margin: 0,
        });
      }
    }

    const regionData = [...regionDataMap.values()].sort(
      (a, b) => b.sellVolume + b.buyVolume - (a.sellVolume + a.buyVolume)
    );

    // Get individual orders for this type (top sell + top buy)
    const topSellOrders = await prisma.marketOrder.findMany({
      where: { typeId, isBuyOrder: false },
      orderBy: { price: "asc" },
      take: 20,
    });

    const topBuyOrders = await prisma.marketOrder.findMany({
      where: { typeId, isBuyOrder: true },
      orderBy: { price: "desc" },
      take: 20,
    });

    // Get global price if available
    const globalPrice = await prisma.globalPrice.findUnique({
      where: { typeId },
    });

    return NextResponse.json({
      typeId,
      typeName,
      globalPrice: globalPrice
        ? {
            averagePrice: globalPrice.averagePrice,
            adjustedPrice: globalPrice.adjustedPrice,
          }
        : null,
      regions: regionData,
      topSellOrders: topSellOrders.map((o) => ({
        ...o,
        orderId: o.orderId.toString(),
        locationId: o.locationId.toString(),
      })),
      topBuyOrders: topBuyOrders.map((o) => ({
        ...o,
        orderId: o.orderId.toString(),
        locationId: o.locationId.toString(),
      })),
    }, {
      headers: { "Cache-Control": "public, max-age=30, stale-while-revalidate=120" },
    });
  } catch (error) {
    console.error("[MarketDetail] Error:", error);
    return NextResponse.json(
      { error: "Failed to load item details" },
      { status: 500 }
    );
  }
}
