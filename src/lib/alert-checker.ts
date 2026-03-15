import { prisma } from "@/lib/db";
import { libsqlClient } from "@/lib/db";

interface MarketPrice {
  typeId: number;
  regionId: number | null;
  sellPrice: number;
  buyPrice: number;
  margin: number;
}

function conditionLabel(condition: string): string {
  switch (condition) {
    case "sell_below": return "Verkaufspreis unter";
    case "sell_above": return "Verkaufspreis über";
    case "buy_below": return "Kaufpreis unter";
    case "buy_above": return "Kaufpreis über";
    case "margin_above": return "Marge über";
    default: return condition;
  }
}

function formatIsk(value: number): string {
  return value.toLocaleString("de-DE", { maximumFractionDigits: 2 });
}

function isTriggered(condition: string, targetValue: number, market: MarketPrice): boolean {
  switch (condition) {
    case "sell_below": return market.sellPrice > 0 && market.sellPrice < targetValue;
    case "sell_above": return market.sellPrice > 0 && market.sellPrice > targetValue;
    case "buy_below": return market.buyPrice > 0 && market.buyPrice < targetValue;
    case "buy_above": return market.buyPrice > 0 && market.buyPrice > targetValue;
    case "margin_above": return market.margin > targetValue;
    default: return false;
  }
}

function buildMessage(
  alert: { typeName: string; regionName: string | null; condition: string; targetValue: number },
  market: MarketPrice & { typeName?: string }
): string {
  const unit = alert.condition === "margin_above" ? "%" : " ISK";
  const currentValue = alert.condition === "margin_above"
    ? market.margin
    : alert.condition.startsWith("sell_") ? market.sellPrice : market.buyPrice;

  const itemName = market.typeName || alert.typeName || "Unbekannt";
  return `${itemName}${alert.regionName ? ` (${alert.regionName})` : ""}: ${conditionLabel(alert.condition)} ${formatIsk(alert.targetValue)}${unit} — aktuell: ${formatIsk(currentValue)}${unit}`;
}

export async function checkAlerts(): Promise<number> {
  // Get all active alerts
  const alerts = await prisma.priceAlert.findMany({
    where: { isActive: true },
  });

  if (alerts.length === 0) return 0;

  // Separate item-specific vs global alerts
  const itemAlerts = alerts.filter((a) => a.typeId != null);
  const globalAlerts = alerts.filter((a) => a.typeId == null);

  // Collect unique typeIds for item-specific alerts
  const typeIds = [...new Set(itemAlerts.map((a) => a.typeId!))];

  // Fetch current market prices per type+region from MarketOrder
  const marketData = new Map<string, MarketPrice>();

  for (const typeId of typeIds) {
    const rows = await libsqlClient.execute({
      sql: `
        SELECT 
          typeId,
          regionId,
          MIN(CASE WHEN isBuyOrder = 0 THEN price END) as sellPrice,
          MAX(CASE WHEN isBuyOrder = 1 THEN price END) as buyPrice
        FROM MarketOrder
        WHERE typeId = ?
        GROUP BY typeId, regionId
      `,
      args: [typeId],
    });

    for (const row of rows.rows) {
      const regionId = Number(row.regionId);
      const sellPrice = Number(row.sellPrice ?? 0);
      const buyPrice = Number(row.buyPrice ?? 0);
      const margin = sellPrice > 0 && buyPrice > 0
        ? ((sellPrice - buyPrice) / sellPrice) * 100
        : 0;

      marketData.set(`${typeId}-${regionId}`, { typeId, regionId, sellPrice, buyPrice, margin });

      const allKey = `${typeId}-all`;
      const existing = marketData.get(allKey);
      if (!existing) {
        marketData.set(allKey, { typeId, regionId: null, sellPrice, buyPrice, margin });
      } else {
        const newSell = sellPrice > 0
          ? (existing.sellPrice > 0 ? Math.min(existing.sellPrice, sellPrice) : sellPrice)
          : existing.sellPrice;
        const newBuy = Math.max(existing.buyPrice, buyPrice);
        const newMargin = newSell > 0 && newBuy > 0 ? ((newSell - newBuy) / newSell) * 100 : 0;
        marketData.set(allKey, { typeId, regionId: null, sellPrice: newSell, buyPrice: newBuy, margin: newMargin });
      }
    }
  }

  let notificationCount = 0;
  const now = new Date();

  // Check item-specific alerts
  for (const alert of itemAlerts) {
    const key = alert.regionId ? `${alert.typeId}-${alert.regionId}` : `${alert.typeId}-all`;
    const market = marketData.get(key);

    if (!market) continue;

    if (alert.lastTriggered && now.getTime() - alert.lastTriggered.getTime() < 30 * 60 * 1000) {
      continue;
    }

    if (isTriggered(alert.condition, alert.targetValue, market)) {
      const message = buildMessage(alert, market);
      const currentPrice = alert.condition.startsWith("sell_") ? market.sellPrice : market.buyPrice;

      await prisma.alertNotification.create({
        data: {
          alertId: alert.id,
          userId: alert.userId,
          price: currentPrice,
          averagePrice: alert.targetValue,
          message,
        },
      });

      await prisma.priceAlert.update({
        where: { id: alert.id },
        data: { lastTriggered: now },
      });

      notificationCount++;
    }
  }

  // Check global alerts (typeId=null) — scan MarketSummary for matches
  for (const alert of globalAlerts) {
    if (alert.lastTriggered && now.getTime() - alert.lastTriggered.getTime() < 30 * 60 * 1000) {
      continue;
    }

    // Build WHERE clause for MarketSummary based on condition
    let sql: string;
    const args: (string | number)[] = [];

    switch (alert.condition) {
      case "sell_below":
        sql = `SELECT typeId, typeName, sellPrice as price, buyPrice, 
               CASE WHEN sellPrice > 0 AND buyPrice > 0 THEN ((sellPrice - buyPrice) / sellPrice) * 100 ELSE 0 END as margin
               FROM MarketSummary WHERE sellPrice > 0 AND sellPrice < ? ORDER BY sellPrice ASC LIMIT 10`;
        args.push(alert.targetValue);
        break;
      case "sell_above":
        sql = `SELECT typeId, typeName, sellPrice as price, buyPrice,
               CASE WHEN sellPrice > 0 AND buyPrice > 0 THEN ((sellPrice - buyPrice) / sellPrice) * 100 ELSE 0 END as margin
               FROM MarketSummary WHERE sellPrice > ? ORDER BY sellPrice DESC LIMIT 10`;
        args.push(alert.targetValue);
        break;
      case "buy_below":
        sql = `SELECT typeId, typeName, sellPrice, buyPrice as price,
               CASE WHEN sellPrice > 0 AND buyPrice > 0 THEN ((sellPrice - buyPrice) / sellPrice) * 100 ELSE 0 END as margin
               FROM MarketSummary WHERE buyPrice > 0 AND buyPrice < ? ORDER BY buyPrice ASC LIMIT 10`;
        args.push(alert.targetValue);
        break;
      case "buy_above":
        sql = `SELECT typeId, typeName, sellPrice, buyPrice as price,
               CASE WHEN sellPrice > 0 AND buyPrice > 0 THEN ((sellPrice - buyPrice) / sellPrice) * 100 ELSE 0 END as margin
               FROM MarketSummary WHERE buyPrice > ? ORDER BY buyPrice DESC LIMIT 10`;
        args.push(alert.targetValue);
        break;
      case "margin_above":
        sql = `SELECT typeId, typeName, sellPrice, buyPrice,
               CASE WHEN sellPrice > 0 AND buyPrice > 0 THEN ((sellPrice - buyPrice) / sellPrice) * 100 ELSE 0 END as margin
               FROM MarketSummary WHERE sellPrice > 0 AND buyPrice > 0 
               AND ((sellPrice - buyPrice) / sellPrice) * 100 > ? ORDER BY margin DESC LIMIT 10`;
        args.push(alert.targetValue);
        break;
      default:
        continue;
    }

    const rows = await libsqlClient.execute({ sql, args });

    if (rows.rows.length > 0) {
      // Create one notification summarizing all matching items
      const matchCount = rows.rows.length;
      const topItems = rows.rows.slice(0, 5).map((r) => {
        const name = String(r.typeName || `Type ${r.typeId}`);
        if (alert.condition === "margin_above") {
          return `${name} (${Number(r.margin).toFixed(1)}%)`;
        }
        const price = Number(r.price ?? r.sellPrice ?? r.buyPrice ?? 0);
        return `${name} (${formatIsk(price)} ISK)`;
      });

      const message = `${conditionLabel(alert.condition)} ${alert.condition === "margin_above" ? alert.targetValue + "%" : formatIsk(alert.targetValue) + " ISK"}: ${matchCount}+ Treffer — ${topItems.join(", ")}`;

      const topPrice = Number(rows.rows[0].price ?? rows.rows[0].sellPrice ?? 0);

      await prisma.alertNotification.create({
        data: {
          alertId: alert.id,
          userId: alert.userId,
          price: topPrice,
          averagePrice: alert.targetValue,
          message,
        },
      });

      await prisma.priceAlert.update({
        where: { id: alert.id },
        data: { lastTriggered: now },
      });

      notificationCount++;
    }
  }

  console.log(`[Alerts] Checked ${alerts.length} alerts (${itemAlerts.length} item, ${globalAlerts.length} global), created ${notificationCount} notifications`);
  return notificationCount;
}
