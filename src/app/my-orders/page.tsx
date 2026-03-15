"use client";

import { useSession } from "next-auth/react";
import { useEffect, useState, useCallback } from "react";
import { redirect } from "next/navigation";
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
import { Input } from "@/components/ui/input";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  ArrowUpDown,
  RefreshCw,
  Search,
  ShoppingCart,
  TrendingDown,
  TrendingUp,
} from "lucide-react";

interface Order {
  orderId: number;
  typeId: number;
  typeName: string;
  regionId: number;
  locationId: string;
  locationName: string;
  price: number;
  volumeRemain: number;
  volumeTotal: number;
  isBuyOrder: boolean;
  issued: string;
  duration: number;
  minVolume: number;
  range: string;
  state: string;
}

type SortKey = "typeName" | "price" | "volumeRemain" | "issued";

function formatIsk(value: number): string {
  if (value >= 1_000_000_000) {
    return `${(value / 1_000_000_000).toFixed(2)}B ISK`;
  }
  if (value >= 1_000_000) {
    return `${(value / 1_000_000).toFixed(2)}M ISK`;
  }
  if (value >= 1_000) {
    return `${(value / 1_000).toFixed(2)}K ISK`;
  }
  return `${value.toFixed(2)} ISK`;
}

function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString("de-DE", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function daysRemaining(issued: string, duration: number): number {
  const issuedDate = new Date(issued);
  const expiryDate = new Date(
    issuedDate.getTime() + duration * 24 * 60 * 60 * 1000
  );
  const now = new Date();
  return Math.max(0, Math.ceil((expiryDate.getTime() - now.getTime()) / (24 * 60 * 60 * 1000)));
}

export default function MyOrdersPage() {
  const { data: session, status } = useSession();
  const [orders, setOrders] = useState<{
    active: Order[];
    history: Order[];
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("typeName");
  const [sortAsc, setSortAsc] = useState(true);

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/esi/my-orders");
      if (!res.ok) {
        throw new Error(
          res.status === 401
            ? "Nicht eingeloggt"
            : "Fehler beim Laden der Orders"
        );
      }
      const data = await res.json();
      setOrders(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unbekannter Fehler");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (session) {
      fetchOrders();
    }
  }, [session, fetchOrders]);

  if (status === "loading") {
    return (
      <div className="flex items-center justify-center py-12">
        <p className="text-muted-foreground">Lade...</p>
      </div>
    );
  }

  if (!session) {
    redirect("/login");
  }

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortAsc(!sortAsc);
    } else {
      setSortKey(key);
      setSortAsc(true);
    }
  };

  const filterAndSort = (orderList: Order[]) => {
    let filtered = orderList;
    if (search) {
      const q = search.toLowerCase();
      filtered = filtered.filter(
        (o) =>
          o.typeName.toLowerCase().includes(q) ||
          o.locationName.toLowerCase().includes(q)
      );
    }
    return [...filtered].sort((a, b) => {
      let cmp = 0;
      switch (sortKey) {
        case "typeName":
          cmp = a.typeName.localeCompare(b.typeName);
          break;
        case "price":
          cmp = a.price - b.price;
          break;
        case "volumeRemain":
          cmp = a.volumeRemain - b.volumeRemain;
          break;
        case "issued":
          cmp =
            new Date(a.issued).getTime() - new Date(b.issued).getTime();
          break;
      }
      return sortAsc ? cmp : -cmp;
    });
  };

  const buyOrders = orders?.active.filter((o) => o.isBuyOrder) ?? [];
  const sellOrders = orders?.active.filter((o) => !o.isBuyOrder) ?? [];
  const totalBuyValue = buyOrders.reduce(
    (sum, o) => sum + o.price * o.volumeRemain,
    0
  );
  const totalSellValue = sellOrders.reduce(
    (sum, o) => sum + o.price * o.volumeRemain,
    0
  );

  const SortButton = ({
    label,
    sortKeyValue,
  }: {
    label: string;
    sortKeyValue: SortKey;
  }) => (
    <Button
      variant="ghost"
      size="sm"
      className="-ml-3 h-8"
      onClick={() => toggleSort(sortKeyValue)}
    >
      {label}
      <ArrowUpDown className="ml-1 h-3 w-3" />
    </Button>
  );

  const OrderTable = ({ orderList }: { orderList: Order[] }) => {
    const sorted = filterAndSort(orderList);
    if (sorted.length === 0) {
      return (
        <div className="flex items-center justify-center py-8">
          <p className="text-muted-foreground">
            {search ? "Keine Orders gefunden" : "Keine Orders vorhanden"}
          </p>
        </div>
      );
    }

    return (
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>
              <SortButton label="Item" sortKeyValue="typeName" />
            </TableHead>
            <TableHead>Typ</TableHead>
            <TableHead>
              <SortButton label="Preis" sortKeyValue="price" />
            </TableHead>
            <TableHead>
              <SortButton label="Menge" sortKeyValue="volumeRemain" />
            </TableHead>
            <TableHead>Station</TableHead>
            <TableHead>
              <SortButton label="Erstellt" sortKeyValue="issued" />
            </TableHead>
            <TableHead>Verbleibend</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {sorted.map((order) => (
            <TableRow key={order.orderId}>
              <TableCell className="font-medium">{order.typeName}</TableCell>
              <TableCell>
                {order.isBuyOrder ? (
                  <Badge
                    variant="default"
                    className="bg-green-600 hover:bg-green-700"
                  >
                    <TrendingDown className="mr-1 h-3 w-3" />
                    Buy
                  </Badge>
                ) : (
                  <Badge
                    variant="default"
                    className="bg-red-600 hover:bg-red-700"
                  >
                    <TrendingUp className="mr-1 h-3 w-3" />
                    Sell
                  </Badge>
                )}
              </TableCell>
              <TableCell className="font-mono">
                {formatIsk(order.price)}
              </TableCell>
              <TableCell>
                {order.volumeRemain.toLocaleString("de-DE")} /{" "}
                {order.volumeTotal.toLocaleString("de-DE")}
              </TableCell>
              <TableCell className="max-w-[200px] truncate">
                {order.locationName}
              </TableCell>
              <TableCell>{formatDate(order.issued)}</TableCell>
              <TableCell>
                <Badge variant="outline">
                  {daysRemaining(order.issued, order.duration)}d
                </Badge>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Meine Orders</h1>
          <p className="text-muted-foreground">
            Deine aktiven und historischen Markt-Orders aus EVE Online.
          </p>
        </div>
        <Button
          onClick={fetchOrders}
          disabled={loading}
          variant="outline"
          size="sm"
        >
          <RefreshCw
            className={`mr-2 h-4 w-4 ${loading ? "animate-spin" : ""}`}
          />
          Aktualisieren
        </Button>
      </div>

      {error && (
        <Card className="border-destructive">
          <CardContent className="pt-6">
            <p className="text-sm text-destructive">{error}</p>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Aktive Orders</CardDescription>
            <CardTitle className="text-2xl">
              {orders?.active.length ?? "—"}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Buy-Aufträge Wert</CardDescription>
            <CardTitle className="text-2xl text-green-500">
              {orders ? formatIsk(totalBuyValue) : "—"}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Sell-Aufträge Wert</CardDescription>
            <CardTitle className="text-2xl text-red-500">
              {orders ? formatIsk(totalSellValue) : "—"}
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      <div className="flex items-center gap-2">
        <Search className="h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Orders suchen (Item-Name oder Station)..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="max-w-sm"
        />
      </div>

      {loading && !orders ? (
        <div className="flex items-center justify-center py-12">
          <div className="flex items-center gap-2 text-muted-foreground">
            <RefreshCw className="h-4 w-4 animate-spin" />
            <span>Lade Orders von EVE Online...</span>
          </div>
        </div>
      ) : (
        <Tabs defaultValue="all">
          <TabsList>
            <TabsTrigger value="all">
              <ShoppingCart className="mr-1 h-3.5 w-3.5" />
              Alle ({orders?.active.length ?? 0})
            </TabsTrigger>
            <TabsTrigger value="sell">
              <TrendingUp className="mr-1 h-3.5 w-3.5" />
              Sell ({sellOrders.length})
            </TabsTrigger>
            <TabsTrigger value="buy">
              <TrendingDown className="mr-1 h-3.5 w-3.5" />
              Buy ({buyOrders.length})
            </TabsTrigger>
            <TabsTrigger value="history">
              History ({orders?.history.length ?? 0})
            </TabsTrigger>
          </TabsList>

          <TabsContent value="all">
            <OrderTable orderList={orders?.active ?? []} />
          </TabsContent>

          <TabsContent value="sell">
            <OrderTable orderList={sellOrders} />
          </TabsContent>

          <TabsContent value="buy">
            <OrderTable orderList={buyOrders} />
          </TabsContent>

          <TabsContent value="history">
            <OrderTable orderList={orders?.history ?? []} />
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
}
