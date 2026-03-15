import { NextResponse } from "next/server";
import { rebuildMarketSummary } from "@/lib/market-cache";

export async function POST() {
  try {
    const count = await rebuildMarketSummary();
    return NextResponse.json({
      success: true,
      items: count,
      message: `${count} Items im Cache aktualisiert.`,
    });
  } catch (error) {
    console.error("[CacheRebuild] Error:", error);
    return NextResponse.json(
      { error: "Cache rebuild failed", details: String(error) },
      { status: 500 }
    );
  }
}
