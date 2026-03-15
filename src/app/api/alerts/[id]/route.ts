import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";

// PATCH /api/alerts/[id] — Alarm aktualisieren (z.B. aktiv/inaktiv)
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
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

  const { id } = await params;
  const alertId = parseInt(id);

  // Verify ownership
  const existing = await prisma.priceAlert.findFirst({
    where: { id: alertId, userId: user.id },
  });
  if (!existing) {
    return NextResponse.json({ error: "Alarm nicht gefunden" }, { status: 404 });
  }

  const body = await request.json();
  const updateData: Record<string, unknown> = {};
  if (body.isActive !== undefined) updateData.isActive = Boolean(body.isActive);
  if (body.targetValue !== undefined) updateData.targetValue = Number(body.targetValue);
  if (body.condition !== undefined) updateData.condition = String(body.condition);

  const alert = await prisma.priceAlert.update({
    where: { id: alertId },
    data: updateData,
  });

  return NextResponse.json(alert);
}

// DELETE /api/alerts/[id] — Alarm löschen
export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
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

  const { id } = await params;
  const alertId = parseInt(id);

  // Verify ownership
  const existing = await prisma.priceAlert.findFirst({
    where: { id: alertId, userId: user.id },
  });
  if (!existing) {
    return NextResponse.json({ error: "Alarm nicht gefunden" }, { status: 404 });
  }

  await prisma.priceAlert.delete({ where: { id: alertId } });

  return NextResponse.json({ success: true });
}
