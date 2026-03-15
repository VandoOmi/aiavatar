import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";

// GET /api/alerts — Liste aller Alarme des eingeloggten Users
export async function GET() {
  const session = await auth();
  if (!session?.characterId) {
    return NextResponse.json({ error: "Nicht eingeloggt" }, { status: 401 });
  }

  const user = await prisma.user.findUnique({
    where: { characterId: Number(session.characterId) },
  });
  if (!user) {
    return NextResponse.json({ error: "User nicht gefunden" }, { status: 404 });
  }

  const alerts = await prisma.priceAlert.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json(alerts);
}

// POST /api/alerts — Neuen Alarm erstellen
export async function POST(request: Request) {
  const session = await auth();
  if (!session?.characterId) {
    return NextResponse.json({ error: "Nicht eingeloggt" }, { status: 401 });
  }

  const user = await prisma.user.findUnique({
    where: { characterId: Number(session.characterId) },
  });
  if (!user) {
    return NextResponse.json({ error: "User nicht gefunden" }, { status: 404 });
  }

  const body = await request.json();
  const { typeId, typeName, regionId, regionName, condition, targetValue } = body;

  // Validation
  const validConditions = ["sell_below", "sell_above", "buy_below", "buy_above", "margin_above"];
  if (!condition || targetValue == null) {
    return NextResponse.json({ error: "condition und targetValue sind erforderlich" }, { status: 400 });
  }
  if (!validConditions.includes(condition)) {
    return NextResponse.json({ error: `Ungültige Bedingung. Erlaubt: ${validConditions.join(", ")}` }, { status: 400 });
  }
  if (typeof targetValue !== "number" || targetValue <= 0) {
    return NextResponse.json({ error: "targetValue muss eine positive Zahl sein" }, { status: 400 });
  }

  const alert = await prisma.priceAlert.create({
    data: {
      userId: user.id,
      typeId: typeId ? Number(typeId) : null,
      typeName: String(typeName || (typeId ? "" : "Alle Gegenstände")),
      regionId: regionId ? Number(regionId) : null,
      regionName: regionName ? String(regionName) : null,
      condition: String(condition),
      targetValue: Number(targetValue),
    },
  });

  return NextResponse.json(alert, { status: 201 });
}
