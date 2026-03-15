import { NextResponse } from "next/server";
import { libsqlClient } from "@/lib/db";

// GET /api/types/search?q=veldspar — Typen-Suche für Autocomplete
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const query = searchParams.get("q")?.trim();

  if (!query || query.length < 2) {
    return NextResponse.json([]);
  }

  const result = await libsqlClient.execute({
    sql: `SELECT typeId, name FROM Type WHERE name LIKE ? ORDER BY name LIMIT 20`,
    args: [`%${query}%`],
  });

  const types = result.rows.map((row) => ({
    typeId: Number(row.typeId),
    name: String(row.name),
  }));

  return NextResponse.json(types);
}
