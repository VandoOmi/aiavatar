"use client";

import { useEffect, useState, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  ShoppingCart,
  TrendingUp,
  Bell,
  DollarSign,
  Download,
  RefreshCw,
  Database,
  Globe,
} from "lucide-react";

interface Stats {
  orders: number;
  regions: number;
  types: number;
  prices: number;
}

export default function DashboardPage() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [importing, setImporting] = useState(false);
  const [collecting, setCollecting] = useState(false);
  const [resolving, setResolving] = useState(false);
  const [importResult, setImportResult] = useState<string | null>(null);
  const [collectResult, setCollectResult] = useState<string | null>(null);
  const [resolveResult, setResolveResult] = useState<string | null>(null);

  const fetchStats = useCallback(async () => {
    try {
      const res = await fetch("/api/stats");
      if (res.ok) setStats(await res.json());
    } catch {}
  }, []);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  const runImport = async () => {
    setImporting(true);
    setImportResult(null);
    try {
      const res = await fetch("/api/import", { method: "POST" });
      const data = await res.json();
      if (data.success) {
        setImportResult(
          `${data.regions} Regionen, ${data.stations} Stationen, ${data.prices} Preise importiert`
        );
        fetchStats();
      } else {
        setImportResult(`Fehler: ${data.error}`);
      }
    } catch (e) {
      setImportResult(`Fehler: ${e}`);
    } finally {
      setImporting(false);
    }
  };

  const HUB_REGIONS = [
    { id: 10000002, name: "The Forge (Jita)" },
    { id: 10000043, name: "Domain (Amarr)" },
    { id: 10000032, name: "Sinq Laison (Dodixie)" },
    { id: 10000030, name: "Heimatar (Rens)" },
    { id: 10000042, name: "Metropolis (Hek)" },
  ];

  const runCollect = async (mode: "hubs" | "all") => {
    setCollecting(true);
    setCollectResult(null);

    if (mode === "hubs") {
      let totalOrders = 0;
      for (let i = 0; i < HUB_REGIONS.length; i++) {
        const hub = HUB_REGIONS[i];
        setCollectResult(`Sammle ${hub.name}... (${i + 1}/${HUB_REGIONS.length})`);
        try {
          const res = await fetch(`/api/collect?regionId=${hub.id}`, { method: "POST" });
          const data = await res.json();
          if (data.success) totalOrders += data.totalOrders;
        } catch {}
      }
      // Auto-rebuild cache after all hubs collected, then check alerts
      setCollectResult("Baue Cache auf & prüfe Alarme...");
      await fetch("/api/cache/rebuild", { method: "POST" }).catch(() => {});
      await fetch("/api/alerts/check", { method: "POST" }).catch(() => {});
      setCollectResult(
        `${totalOrders.toLocaleString("de-DE")} Orders aus ${HUB_REGIONS.length} Hubs geladen ✓`
      );
      fetchStats();
      setCollecting(false);
      return;
    }

    try {
      const res = await fetch(`/api/collect?mode=all`, { method: "POST" });
      const data = await res.json();
      if (data.success) {
        setCollectResult(
          `${data.totalOrders.toLocaleString("de-DE")} Orders aus ${data.regionsProcessed} Regionen geladen`
        );
        fetchStats();
      } else {
        setCollectResult(`Fehler: ${data.error}`);
      }
    } catch (e) {
      setCollectResult(`Fehler: ${e}`);
    } finally {
      setCollecting(false);
    }
  };

  const runResolveTypes = async () => {
    setResolving(true);
    setResolveResult(null);
    try {
      const res = await fetch("/api/import/resolve-types", { method: "POST" });
      const data = await res.json();
      // Rebuild cache so names appear in market overview
      await fetch("/api/cache/rebuild", { method: "POST" }).catch(() => {});
      setResolveResult(data.message ?? `${data.resolved} Typen aufgelöst`);
      fetchStats();
    } catch (e) {
      setResolveResult(`Fehler: ${e}`);
    } finally {
      setResolving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Dashboard</h1>
        <p className="text-muted-foreground">
          Willkommen bei EVE TradeHub — dein Markt-Monitor für New Eden.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Markt-Orders in DB
            </CardTitle>
            <ShoppingCart className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {stats?.orders.toLocaleString("de-DE") ?? "—"}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Regionen</CardTitle>
            <Globe className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {stats?.regions ?? "—"}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Item-Typen</CardTitle>
            <Database className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {stats?.types.toLocaleString("de-DE") ?? "—"}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Globale Preise
            </CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {stats?.prices.toLocaleString("de-DE") ?? "—"}
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Download className="h-5 w-5" />
              Stammdaten importieren
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Importiert Regionen, Stationen und globale Marktpreise aus der EVE
              ESI API.
            </p>
            <Button
              onClick={runImport}
              disabled={importing}
              className="w-full"
            >
              {importing ? (
                <>
                  <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                  Importiere...
                </>
              ) : (
                <>
                  <Download className="mr-2 h-4 w-4" />
                  Stammdaten importieren
                </>
              )}
            </Button>
            {importResult && (
              <Badge variant="secondary" className="text-xs">
                {importResult}
              </Badge>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <TrendingUp className="h-5 w-5" />
              Markt-Orders sammeln
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Sammelt aktuelle Markt-Orders aus den EVE-Regionen.
            </p>
            <div className="flex gap-2">
              <Button
                onClick={() => runCollect("hubs")}
                disabled={collecting}
                className="flex-1"
              >
                {collecting ? (
                  <>
                    <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                    Sammle...
                  </>
                ) : (
                  <>
                    <TrendingUp className="mr-2 h-4 w-4" />
                    Top-5 Hubs
                  </>
                )}
              </Button>
              <Button
                onClick={() => runCollect("all")}
                disabled={collecting}
                variant="outline"
                className="flex-1"
              >
                <Bell className="mr-2 h-4 w-4" />
                Alle Regionen
              </Button>
            </div>
            {collectResult && (
              <Badge variant="secondary" className="text-xs">
                {collectResult}
              </Badge>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Database className="h-5 w-5" />
              Typ-Namen auflösen
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Löst fehlende Item-Namen aus ESI auf (nach Order-Sammlung).
            </p>
            <Button
              onClick={runResolveTypes}
              disabled={resolving}
              className="w-full"
            >
              {resolving ? (
                <>
                  <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                  Löse auf...
                </>
              ) : (
                <>
                  <Globe className="mr-2 h-4 w-4" />
                  Namen auflösen
                </>
              )}
            </Button>
            {resolveResult && (
              <Badge variant="secondary" className="text-xs">
                {resolveResult}
              </Badge>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
