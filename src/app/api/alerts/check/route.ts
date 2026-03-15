import { NextResponse } from "next/server";
import { checkAlerts } from "@/lib/alert-checker";

// POST /api/alerts/check — Run alert check against current market data
export async function POST() {
  try {
    const count = await checkAlerts();
    return NextResponse.json({ success: true, notificationsCreated: count });
  } catch (error) {
    console.error("[Alert Check] Error:", error);
    return NextResponse.json(
      { error: "Alert check failed", details: String(error) },
      { status: 500 }
    );
  }
}
