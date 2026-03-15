import { NextResponse } from "next/server";
import {
  collectHubRegions,
  collectAllRegions,
  collectRegionOrders,
} from "@/lib/collector/market-orders";
import { prisma } from "@/lib/db";
import { rebuildMarketSummary } from "@/lib/market-cache";
import { checkAlerts } from "@/lib/alert-checker";

export const maxDuration = 300; // 5 minutes

export async function POST(request: Request) {
  const { searchParams } = new URL(request.url);
  const mode = searchParams.get("mode") ?? "hubs";
  const regionId = searchParams.get("regionId");

  try {
    // Single region mode — no cache rebuild (called per-hub from frontend)
    if (regionId) {
      const rid = parseInt(regionId);
      const region = await prisma.region.findUnique({ where: { regionId: rid } });
      const count = await collectRegionOrders(rid);
      return NextResponse.json({
        success: true,
        region: region?.name ?? `Region ${rid}`,
        totalOrders: count,
      });
    }

    if (mode === "all") {
      const result = await collectAllRegions();
      await rebuildMarketSummary();
      const alertCount = await checkAlerts();
      return NextResponse.json({ success: true, ...result, alertsTriggered: alertCount });
    }

    const result = await collectHubRegions();
    await rebuildMarketSummary();
    const alertCount = await checkAlerts();
    return NextResponse.json({ success: true, ...result, alertsTriggered: alertCount });
  } catch (error) {
    console.error("[Collect] Error:", error);
    return NextResponse.json(
      { error: "Collection failed", details: String(error) },
      { status: 500 }
    );
  }
}
