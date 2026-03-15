import { NextResponse } from "next/server";
import { runFullImport, runTypesImport } from "@/lib/sde-import";

export async function POST(request: Request) {
  const { searchParams } = new URL(request.url);
  const mode = searchParams.get("mode") ?? "quick";

  try {
    if (mode === "types") {
      const types = await runTypesImport();
      return NextResponse.json({ success: true, types });
    }

    const result = await runFullImport();
    return NextResponse.json({ success: true, ...result });
  } catch (error) {
    console.error("[Import] Error:", error);
    return NextResponse.json(
      { error: "Import failed", details: String(error) },
      { status: 500 }
    );
  }
}

export async function GET() {
  return NextResponse.json({
    usage: "POST /api/import — Quick import (regions, stations, prices)",
    modes: {
      quick: "POST /api/import — Regions + Stations + Global Prices",
      types: "POST /api/import?mode=types — All market types (slow, ~30min)",
    },
  });
}
