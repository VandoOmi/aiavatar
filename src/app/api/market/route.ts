import { NextResponse } from "next/server";
import { libsqlClient } from "@/lib/db";

const SORT_MAP: Record<string, string> = {
  volume: "totalVolume DESC",
  name: "typeName ASC",
  sellPrice: "sellPrice DESC",
  buyPrice: "buyPrice DESC",
  margin: "margin DESC",
};

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const search = searchParams.get("search") ?? "";
  const sortBy = searchParams.get("sortBy") ?? "volume";
  const page = parseInt(searchParams.get("page") ?? "1");
  const limit = Math.min(parseInt(searchParams.get("limit") ?? "50"), 200);
  const offset = (page - 1) * limit;

  try {
    const conditions: string[] = [];
    const args: (string | number)[] = [];

    if (search) {
      conditions.push("typeName LIKE ?");
      args.push(`%${search}%`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
    const orderBy = SORT_MAP[sortBy] ?? "totalVolume DESC";

    const countResult = await libsqlClient.execute({
      sql: `SELECT COUNT(*) as total FROM MarketSummary ${whereClause}`,
      args,
    });
    const total = Number(countResult.rows[0].total);

    if (total === 0) {
      return NextResponse.json({ items: [], total: 0, page, totalPages: 0 });
    }

    const dataResult = await libsqlClient.execute({
      sql: `SELECT * FROM MarketSummary ${whereClause} ORDER BY ${orderBy} LIMIT ? OFFSET ?`,
      args: [...args, limit, offset],
    });

    const items = dataResult.rows.map((r) => ({
      typeId: Number(r.typeId),
      typeName: String(r.typeName),
      sellPrice: Number(r.sellPrice),
      buyPrice: Number(r.buyPrice),
      margin: Number(r.margin),
      sellOrders: Number(r.sellOrders),
      buyOrders: Number(r.buyOrders),
      sellVolume: Number(r.sellVolume),
      buyVolume: Number(r.buyVolume),
      totalVolume: Number(r.totalVolume),
    }));

    const totalPages = Math.ceil(total / limit);
    const res = NextResponse.json({ items, total, page, totalPages });
    res.headers.set("Cache-Control", "public, max-age=60, stale-while-revalidate=300");
    return res;
  } catch (error) {
    console.error("[Market] Error:", error);
    return NextResponse.json(
      { items: [], total: 0, page: 1, totalPages: 0 },
      { status: 500 }
    );
  }
}
