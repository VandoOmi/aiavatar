import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

const ESI_BASE = "https://esi.evetech.net";

export async function POST() {
  try {
    // Find typeIds in orders that don't have a matching Type record
    const allOrderTypeIds = await prisma.marketOrder.groupBy({
      by: ["typeId"],
    });
    const orderTypeIds = new Set(allOrderTypeIds.map((o) => o.typeId));

    const existingTypes = await prisma.type.findMany({
      select: { typeId: true },
    });
    const existingTypeIds = new Set(existingTypes.map((t) => t.typeId));

    const missingTypeIds = [...orderTypeIds].filter(
      (id) => !existingTypeIds.has(id)
    );

    if (missingTypeIds.length === 0) {
      return NextResponse.json({ resolved: 0, message: "All types already known." });
    }

    console.log(`[ResolveTypes] Resolving ${missingTypeIds.length} missing type names...`);

    // Use ESI POST /v1/universe/names/ (up to 1000 IDs per call)
    let resolved = 0;
    const batchSize = 1000;

    for (let i = 0; i < missingTypeIds.length; i += batchSize) {
      const batch = missingTypeIds.slice(i, i + batchSize);
      try {
        const res = await fetch(`${ESI_BASE}/v3/universe/names/`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(batch),
        });

        if (!res.ok) {
          // Some IDs might be invalid; try smaller batches
          for (const typeId of batch) {
            try {
              const single = await fetch(
                `${ESI_BASE}/v3/universe/types/${typeId}/`
              );
              if (!single.ok) continue;
              const data = await single.json();
              await prisma.type.create({
                data: {
                  typeId,
                  name: data.name,
                  groupId: data.group_id ?? null,
                  marketGroupId: data.market_group_id ?? null,
                  volume: data.volume ?? null,
                },
              }).catch(() => {});
              resolved++;
            } catch {
              continue;
            }
          }
          continue;
        }

        const names: { id: number; name: string; category: string }[] =
          await res.json();

        // Bulk create types from names
        for (const entry of names) {
          await prisma.type.create({
            data: {
              typeId: entry.id,
              name: entry.name,
            },
          }).catch(() => {});
          resolved++;
        }
      } catch (err) {
        console.error(`[ResolveTypes] Batch error:`, err);
      }

      if (i % 5000 === 0 && i > 0) {
        console.log(`[ResolveTypes] Progress: ${i}/${missingTypeIds.length}`);
      }
    }

    console.log(`[ResolveTypes] Done: ${resolved} types resolved.`);
    return NextResponse.json({
      resolved,
      total: missingTypeIds.length,
      message: `${resolved} type names resolved from ESI.`,
    });
  } catch (error) {
    console.error("[ResolveTypes] Error:", error);
    return NextResponse.json(
      { error: "Failed to resolve types", details: String(error) },
      { status: 500 }
    );
  }
}
