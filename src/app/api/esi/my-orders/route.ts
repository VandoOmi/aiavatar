import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { esiClient } from "@/lib/esi-client";
import { resolveTypeNames, resolveLocationNames } from "@/lib/type-resolver";

interface EsiOrder {
  order_id: number;
  type_id: number;
  region_id: number;
  location_id: number;
  system_id: number;
  price: number;
  volume_remain: number;
  volume_total: number;
  is_buy_order: boolean;
  issued: string;
  duration: number;
  min_volume: number;
  range: string;
  state?: string;
}

export async function GET() {
  const session = await auth();

  if (!session) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const characterId = session.characterId;
  const accessToken = session.accessToken;

  if (!characterId || !accessToken) {
    return NextResponse.json(
      { error: "Missing character data" },
      { status: 400 }
    );
  }

  try {
    // Fetch active orders (no ETag cache for character-specific data)
    const { data: activeOrders } = await esiClient.get<EsiOrder[]>(
      `/v2/characters/${characterId}/orders/`,
      { token: accessToken, useEtagCache: false }
    );

    // Fetch order history (paginated)
    let historyOrders: EsiOrder[] = [];
    try {
      historyOrders = await esiClient.getAllPages<EsiOrder>(
        `/v1/characters/${characterId}/orders/history/`,
        { token: accessToken, useEtagCache: false }
      );
    } catch {
      // History might fail if no history exists
    }

    // Collect unique type IDs and location IDs for name resolution
    const allOrders = [...activeOrders, ...historyOrders];
    const typeIds = [...new Set(allOrders.map((o) => o.type_id))];
    const locationIds = [
      ...new Set(allOrders.map((o) => BigInt(o.location_id))),
    ];

    const [typeNames, locationNames] = await Promise.all([
      resolveTypeNames(typeIds),
      resolveLocationNames(locationIds),
    ]);

    const enrichOrder = (order: EsiOrder, isActive: boolean) => ({
      orderId: order.order_id,
      typeId: order.type_id,
      typeName: typeNames.get(order.type_id) ?? `Type #${order.type_id}`,
      regionId: order.region_id,
      locationId: String(order.location_id),
      locationName:
        locationNames.get(String(order.location_id)) ??
        `Location #${order.location_id}`,
      price: order.price,
      volumeRemain: order.volume_remain,
      volumeTotal: order.volume_total,
      isBuyOrder: order.is_buy_order,
      issued: order.issued,
      duration: order.duration,
      minVolume: order.min_volume,
      range: order.range,
      state: isActive ? "active" : (order.state ?? "expired"),
    });

    return NextResponse.json({
      active: activeOrders.map((o) => enrichOrder(o, true)),
      history: historyOrders.map((o) => enrichOrder(o, false)),
    });
  } catch (error) {
    console.error("Failed to fetch orders:", error);
    return NextResponse.json(
      { error: "Failed to fetch orders from ESI" },
      { status: 500 }
    );
  }
}
