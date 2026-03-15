import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET() {
  try {
    const [
      orderCount,
      regionCount,
      typeCount,
      priceCount,
    ] = await Promise.all([
      prisma.marketOrder.count(),
      prisma.region.count(),
      prisma.type.count(),
      prisma.globalPrice.count(),
    ]);

    return NextResponse.json({
      orders: orderCount,
      regions: regionCount,
      types: typeCount,
      prices: priceCount,
    });
  } catch (error) {
    console.error("[Stats] Error:", error);
    return NextResponse.json(
      { orders: 0, regions: 0, types: 0, prices: 0 },
      { status: 500 }
    );
  }
}
