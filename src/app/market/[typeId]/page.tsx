"use client";

import { useEffect, useState, use } from "react";
import Link from "next/link";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ArrowLeft, RefreshCw, ChevronRight } from "lucide-react";

interface RegionData {
  regionId: number;
  regionName: string;
  sellPrice: number;
  sellAvg: number;
  buyPrice: number;
  buyAvg: number;
  sellOrders: number;
  buyOrders: number;
  sellVolume: number;
  buyVolume: number;
  margin: number;
}

interface OrderData {
  orderId: string;
  regionId: number;
  locationId: string;
  price: number;
  volumeRemain: number;
  volumeTotal: number;
  issued: string;
  duration: number;
  range: string;
}

interface RegionOrderData {
  orderId: string;
  locationId: string;
  locationName: string;
  price: number;
  volumeRemain: number;
  volumeTotal: number;
  issued: string;
  duration: number;
  minVolume: number;
  range: string;
}

interface RegionDetail {
  typeName: string;
  regionName: string;
  sellOrders: RegionOrderData[];
  buyOrders: RegionOrderData[];
}

interface ItemDetail {
  typeId: number;
  typeName: string;
  globalPrice: { averagePrice: number; adjustedPrice: number } | null;
  regions: RegionData[];
  topSellOrders: OrderData[];
  topBuyOrders: OrderData[];
}

function formatIsk(value: number): string {
  if (value === 0) return "—";
  if (value >= 1_000_000_000) return `${(value / 1_000_000_000).toFixed(2)}B`;
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(2)}M`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(2)}K`;
  return value.toFixed(2);
}

function formatIskFull(value: number): string {
  if (value === 0) return "—";
  return value.toLocaleString("de-DE", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function expiryDate(issued: string, duration: number): string {
  const d = new Date(issued);
  d.setDate(d.getDate() + duration);
  return d.toLocaleDateString("de-DE");
}

export default function ItemDetailPage({
  params,
}: {
  params: Promise<{ typeId: string }>;
}) {
  const { typeId } = use(params);
  const [data, setData] = useState<ItemDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedRegion, setSelectedRegion] = useState<RegionDetail | null>(null);
  const [loadingRegion, setLoadingRegion] = useState(false);

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        const res = await fetch(`/api/market/${typeId}`);
        if (res.ok) setData(await res.json());
      } catch {}
      setLoading(false);
    }
    load();
  }, [typeId]);

  const openRegion = async (regionId: number) => {
    setLoadingRegion(true);
    try {
      const res = await fetch(`/api/market/${typeId}/${regionId}`);
      if (res.ok) setSelectedRegion(await res.json());
    } catch {}
    setLoadingRegion(false);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
        <span className="text-muted-foreground">Lade Itemdaten...</span>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="space-y-4">
        <Link href="/market">
          <Button variant="ghost" size="sm">
            <ArrowLeft className="mr-2 h-4 w-4" /> Zurück
          </Button>
        </Link>
        <p className="text-muted-foreground">Item nicht gefunden.</p>
      </div>
    );
  }

  const bestSell = data.regions.reduce(
    (min, r) =>
      r.sellPrice > 0 && (min === 0 || r.sellPrice < min) ? r.sellPrice : min,
    0
  );
  const bestBuy = data.regions.reduce(
    (max, r) => (r.buyPrice > max ? r.buyPrice : max),
    0
  );

  // Region detail view
  if (selectedRegion) {
    return (
      <div className="space-y-6">
        <div>
          <Button
            variant="ghost"
            size="sm"
            className="mb-2 -ml-3"
            onClick={() => setSelectedRegion(null)}
          >
            <ArrowLeft className="mr-2 h-4 w-4" /> {data.typeName}
          </Button>
          <h1 className="text-3xl font-bold">{selectedRegion.regionName}</h1>
          <p className="text-muted-foreground">
            {selectedRegion.sellOrders.length} Sell / {selectedRegion.buyOrders.length} Buy Orders
          </p>
        </div>

        <Tabs defaultValue="sell">
          <TabsList>
            <TabsTrigger value="sell">
              Verkaufsangebote ({selectedRegion.sellOrders.length})
            </TabsTrigger>
            <TabsTrigger value="buy">
              Kaufgesuche ({selectedRegion.buyOrders.length})
            </TabsTrigger>
          </TabsList>

          <TabsContent value="sell">
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Preis</TableHead>
                    <TableHead>Menge</TableHead>
                    <TableHead className="w-[300px]">Station</TableHead>
                    <TableHead>Reichweite</TableHead>
                    <TableHead>Eingestellt</TableHead>
                    <TableHead>Läuft ab</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {selectedRegion.sellOrders.map((o) => (
                    <TableRow key={o.orderId}>
                      <TableCell className="font-mono text-red-400">
                        {formatIskFull(o.price)} ISK
                      </TableCell>
                      <TableCell className="font-mono">
                        {o.volumeRemain.toLocaleString("de-DE")} / {o.volumeTotal.toLocaleString("de-DE")}
                      </TableCell>
                      <TableCell className="text-sm">{o.locationName}</TableCell>
                      <TableCell className="text-muted-foreground">{o.range}</TableCell>
                      <TableCell className="text-muted-foreground">
                        {new Date(o.issued).toLocaleDateString("de-DE")}
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {expiryDate(o.issued, o.duration)}
                      </TableCell>
                    </TableRow>
                  ))}
                  {selectedRegion.sellOrders.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center text-muted-foreground">
                        Keine Sell-Orders in dieser Region
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          </TabsContent>

          <TabsContent value="buy">
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Preis</TableHead>
                    <TableHead>Menge</TableHead>
                    <TableHead className="w-[300px]">Station</TableHead>
                    <TableHead>Reichweite</TableHead>
                    <TableHead>Min. Vol.</TableHead>
                    <TableHead>Eingestellt</TableHead>
                    <TableHead>Läuft ab</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {selectedRegion.buyOrders.map((o) => (
                    <TableRow key={o.orderId}>
                      <TableCell className="font-mono text-green-400">
                        {formatIskFull(o.price)} ISK
                      </TableCell>
                      <TableCell className="font-mono">
                        {o.volumeRemain.toLocaleString("de-DE")} / {o.volumeTotal.toLocaleString("de-DE")}
                      </TableCell>
                      <TableCell className="text-sm">{o.locationName}</TableCell>
                      <TableCell className="text-muted-foreground">{o.range}</TableCell>
                      <TableCell className="font-mono">{o.minVolume}</TableCell>
                      <TableCell className="text-muted-foreground">
                        {new Date(o.issued).toLocaleDateString("de-DE")}
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {expiryDate(o.issued, o.duration)}
                      </TableCell>
                    </TableRow>
                  ))}
                  {selectedRegion.buyOrders.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={7} className="text-center text-muted-foreground">
                        Keine Buy-Orders in dieser Region
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <Link href="/market">
            <Button variant="ghost" size="sm" className="mb-2 -ml-3">
              <ArrowLeft className="mr-2 h-4 w-4" /> Marktübersicht
            </Button>
          </Link>
          <h1 className="text-3xl font-bold">{data.typeName}</h1>
          <p className="text-muted-foreground">
            Verfügbar in {data.regions.length} Region
            {data.regions.length !== 1 ? "en" : ""}
          </p>
        </div>
      </div>

      {/* Summary cards */}
      <div className="grid gap-4 md:grid-cols-4">
        <div className="rounded-lg border p-4">
          <p className="text-sm text-muted-foreground">Bester Sell-Preis</p>
          <p className="text-2xl font-bold font-mono text-red-400">
            {formatIskFull(bestSell)} ISK
          </p>
        </div>
        <div className="rounded-lg border p-4">
          <p className="text-sm text-muted-foreground">Bester Buy-Preis</p>
          <p className="text-2xl font-bold font-mono text-green-400">
            {formatIskFull(bestBuy)} ISK
          </p>
        </div>
        <div className="rounded-lg border p-4">
          <p className="text-sm text-muted-foreground">Marge (Best)</p>
          <p className="text-2xl font-bold">
            {bestSell > 0
              ? (((bestSell - bestBuy) / bestSell) * 100).toFixed(1)
              : "—"}
            %
          </p>
        </div>
        {data.globalPrice && (
          <div className="rounded-lg border p-4">
            <p className="text-sm text-muted-foreground">Durchschnittspreis</p>
            <p className="text-2xl font-bold font-mono">
              {formatIskFull(data.globalPrice.averagePrice)} ISK
            </p>
          </div>
        )}
      </div>

      <Tabs defaultValue="regions">
        <TabsList>
          <TabsTrigger value="regions">
            Regionen ({data.regions.length})
          </TabsTrigger>
          <TabsTrigger value="sell">
            Sell Orders ({data.topSellOrders.length})
          </TabsTrigger>
          <TabsTrigger value="buy">
            Buy Orders ({data.topBuyOrders.length})
          </TabsTrigger>
        </TabsList>

        {/* Region comparison */}
        <TabsContent value="regions">
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[200px]">Region</TableHead>
                  <TableHead>Min Sell</TableHead>
                  <TableHead>Ø Sell</TableHead>
                  <TableHead>Max Buy</TableHead>
                  <TableHead>Ø Buy</TableHead>
                  <TableHead>Marge</TableHead>
                  <TableHead>Sell Vol.</TableHead>
                  <TableHead>Buy Vol.</TableHead>
                  <TableHead>Orders</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loadingRegion && (
                  <TableRow>
                    <TableCell colSpan={9} className="text-center py-4">
                      <RefreshCw className="inline mr-2 h-4 w-4 animate-spin" />
                      Lade Orders...
                    </TableCell>
                  </TableRow>
                )}
                {data.regions.map((r) => (
                  <TableRow
                    key={r.regionId}
                    className="cursor-pointer hover:bg-muted/50"
                    onClick={() => openRegion(r.regionId)}
                  >
                    <TableCell className="font-medium">
                      <span className="flex items-center gap-1">
                        {r.regionName}
                        <ChevronRight className="h-3 w-3 text-muted-foreground" />
                      </span>
                    </TableCell>
                    <TableCell className="font-mono text-red-400">
                      {formatIsk(r.sellPrice)}
                    </TableCell>
                    <TableCell className="font-mono text-red-400/70">
                      {formatIsk(r.sellAvg)}
                    </TableCell>
                    <TableCell className="font-mono text-green-400">
                      {formatIsk(r.buyPrice)}
                    </TableCell>
                    <TableCell className="font-mono text-green-400/70">
                      {formatIsk(r.buyAvg)}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          r.margin > 20
                            ? "default"
                            : r.margin > 5
                            ? "secondary"
                            : "outline"
                        }
                        className={
                          r.margin > 20
                            ? "bg-green-600 hover:bg-green-700"
                            : ""
                        }
                      >
                        {r.margin.toFixed(1)}%
                      </Badge>
                    </TableCell>
                    <TableCell className="font-mono">
                      {r.sellVolume.toLocaleString("de-DE")}
                    </TableCell>
                    <TableCell className="font-mono">
                      {r.buyVolume.toLocaleString("de-DE")}
                    </TableCell>
                    <TableCell className="text-muted-foreground text-sm">
                      {r.sellOrders}S / {r.buyOrders}B
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </TabsContent>

        {/* Top sell orders */}
        <TabsContent value="sell">
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Preis</TableHead>
                  <TableHead>Menge</TableHead>
                  <TableHead>Region</TableHead>
                  <TableHead>Reichweite</TableHead>
                  <TableHead>Eingestellt</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.topSellOrders.map((o) => {
                  const region = data.regions.find(
                    (r) => r.regionId === o.regionId
                  );
                  return (
                    <TableRow key={o.orderId}>
                      <TableCell className="font-mono text-red-400">
                        {formatIskFull(o.price)} ISK
                      </TableCell>
                      <TableCell className="font-mono">
                        {o.volumeRemain.toLocaleString("de-DE")} /{" "}
                        {o.volumeTotal.toLocaleString("de-DE")}
                      </TableCell>
                      <TableCell>
                        {region?.regionName ?? `Region #${o.regionId}`}
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {o.range}
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {new Date(o.issued).toLocaleDateString("de-DE")}
                      </TableCell>
                    </TableRow>
                  );
                })}
                {data.topSellOrders.length === 0 && (
                  <TableRow>
                    <TableCell
                      colSpan={5}
                      className="text-center text-muted-foreground"
                    >
                      Keine Sell-Orders
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </TabsContent>

        {/* Top buy orders */}
        <TabsContent value="buy">
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Preis</TableHead>
                  <TableHead>Menge</TableHead>
                  <TableHead>Region</TableHead>
                  <TableHead>Reichweite</TableHead>
                  <TableHead>Eingestellt</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.topBuyOrders.map((o) => {
                  const region = data.regions.find(
                    (r) => r.regionId === o.regionId
                  );
                  return (
                    <TableRow key={o.orderId}>
                      <TableCell className="font-mono text-green-400">
                        {formatIskFull(o.price)} ISK
                      </TableCell>
                      <TableCell className="font-mono">
                        {o.volumeRemain.toLocaleString("de-DE")} /{" "}
                        {o.volumeTotal.toLocaleString("de-DE")}
                      </TableCell>
                      <TableCell>
                        {region?.regionName ?? `Region #${o.regionId}`}
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {o.range}
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {new Date(o.issued).toLocaleDateString("de-DE")}
                      </TableCell>
                    </TableRow>
                  );
                })}
                {data.topBuyOrders.length === 0 && (
                  <TableRow>
                    <TableCell
                      colSpan={5}
                      className="text-center text-muted-foreground"
                    >
                      Keine Buy-Orders
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
