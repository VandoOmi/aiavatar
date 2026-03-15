"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Search,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
} from "lucide-react";

interface MarketItem {
  typeId: number;
  typeName: string;
  sellPrice: number;
  buyPrice: number;
  margin: number;
  sellOrders: number;
  buyOrders: number;
  sellVolume: number;
  buyVolume: number;
  totalVolume: number;
}

function formatIsk(value: number): string {
  if (value >= 1_000_000_000) return `${(value / 1_000_000_000).toFixed(2)}B`;
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(2)}M`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(2)}K`;
  return value.toFixed(2);
}

type SortKey = "volume" | "name" | "sellPrice" | "buyPrice" | "margin";

export default function MarketPage() {
  const router = useRouter();
  const [items, setItems] = useState<MarketItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState<SortKey>("volume");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [total, setTotal] = useState(0);

  const fetchMarket = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        sortBy,
        limit: "50",
      });
      if (search) params.set("search", search);

      const res = await fetch(`/api/market?${params}`);
      if (res.ok) {
        const data = await res.json();
        setItems(data.items);
        setTotalPages(data.totalPages);
        setTotal(data.total);
      }
    } catch {}
    setLoading(false);
  }, [page, sortBy, search]);

  useEffect(() => {
    fetchMarket();
  }, [fetchMarket]);

  const handleSearch = () => {
    setPage(1);
    fetchMarket();
  };

  const changeSort = (key: SortKey) => {
    setSortBy(key);
    setPage(1);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Marktübersicht</h1>
        <p className="text-muted-foreground">
          {total > 0
            ? `${total.toLocaleString("de-DE")} Items mit aktiven Orders`
            : "Lade Marktdaten..."}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="flex flex-1 items-center gap-2 min-w-[250px]">
          <Search className="h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Item suchen..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSearch()}
            className="max-w-sm"
          />
          <Button variant="outline" size="sm" onClick={handleSearch}>
            Suchen
          </Button>
        </div>

        <Select value={sortBy} onValueChange={(v) => changeSort(v as SortKey)}>
          <SelectTrigger className="w-[180px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="volume">Volumen</SelectItem>
            <SelectItem value="name">Name</SelectItem>
            <SelectItem value="sellPrice">Sell-Preis</SelectItem>
            <SelectItem value="buyPrice">Buy-Preis</SelectItem>
            <SelectItem value="margin">Marge</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-12">
          <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
          <span className="text-muted-foreground">Lade Marktdaten...</span>
        </div>
      ) : items.length === 0 ? (
        <div className="flex items-center justify-center rounded-lg border border-dashed p-12">
          <p className="text-muted-foreground">
            {search
              ? "Keine Items gefunden. Versuch einen anderen Suchbegriff."
              : "Noch keine Markt-Orders in der Datenbank. Klick auf dem Dashboard 'Markt-Orders sammeln'."}
          </p>
        </div>
      ) : (
        <>
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[300px]">
                    <Button variant="ghost" size="sm" className="-ml-3 h-8" onClick={() => changeSort("name")}>
                      Item <ArrowUpDown className="ml-1 h-3 w-3" />
                    </Button>
                  </TableHead>
                  <TableHead>
                    <Button variant="ghost" size="sm" className="-ml-3 h-8" onClick={() => changeSort("sellPrice")}>
                      Sell <ArrowUpDown className="ml-1 h-3 w-3" />
                    </Button>
                  </TableHead>
                  <TableHead>
                    <Button variant="ghost" size="sm" className="-ml-3 h-8" onClick={() => changeSort("buyPrice")}>
                      Buy <ArrowUpDown className="ml-1 h-3 w-3" />
                    </Button>
                  </TableHead>
                  <TableHead>
                    <Button variant="ghost" size="sm" className="-ml-3 h-8" onClick={() => changeSort("margin")}>
                      Marge <ArrowUpDown className="ml-1 h-3 w-3" />
                    </Button>
                  </TableHead>
                  <TableHead>
                    <Button variant="ghost" size="sm" className="-ml-3 h-8" onClick={() => changeSort("volume")}>
                      Volumen <ArrowUpDown className="ml-1 h-3 w-3" />
                    </Button>
                  </TableHead>
                  <TableHead>Orders</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((item) => (
                  <TableRow
                    key={item.typeId}
                    className="cursor-pointer hover:bg-muted/50"
                    onClick={() => router.push(`/market/${item.typeId}`)}
                  >
                    <TableCell className="font-medium">
                      {item.typeName}
                    </TableCell>
                    <TableCell className="font-mono text-red-400">
                      {formatIsk(item.sellPrice)} ISK
                    </TableCell>
                    <TableCell className="font-mono text-green-400">
                      {formatIsk(item.buyPrice)} ISK
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          item.margin > 20
                            ? "default"
                            : item.margin > 5
                            ? "secondary"
                            : "outline"
                        }
                        className={
                          item.margin > 20
                            ? "bg-green-600 hover:bg-green-700"
                            : ""
                        }
                      >
                        {item.margin.toFixed(1)}%
                      </Badge>
                    </TableCell>
                    <TableCell className="font-mono">
                      {item.totalVolume.toLocaleString("de-DE")}
                    </TableCell>
                    <TableCell className="text-muted-foreground text-sm">
                      {item.sellOrders}S / {item.buyOrders}B
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">
              Seite {page} von {totalPages} ({total.toLocaleString("de-DE")} Items)
            </p>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage(page - 1)}
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => setPage(page + 1)}
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
