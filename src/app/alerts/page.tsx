"use client";

import { useEffect, useState, useCallback } from "react";
import { useSession } from "next-auth/react";
import {
  Bell,
  BellRing,
  Plus,
  Trash2,
  Power,
  PowerOff,
  Search,
  CheckCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
  DialogClose,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

interface PriceAlert {
  id: number;
  typeId: number | null;
  typeName: string;
  regionId: number | null;
  regionName: string | null;
  condition: string;
  targetValue: number;
  isActive: boolean;
  lastTriggered: string | null;
  createdAt: string;
}

interface Notification {
  id: number;
  message: string;
  price: number;
  averagePrice: number;
  read: boolean;
  createdAt: string;
}

interface TypeResult {
  typeId: number;
  name: string;
}

interface Region {
  regionId: number;
  name: string;
}

const CONDITIONS = [
  { value: "sell_below", label: "Verkaufspreis unter", unit: "ISK" },
  { value: "sell_above", label: "Verkaufspreis über", unit: "ISK" },
  { value: "buy_below", label: "Kaufpreis unter", unit: "ISK" },
  { value: "buy_above", label: "Kaufpreis über", unit: "ISK" },
  { value: "margin_above", label: "Marge über", unit: "%" },
];

const HUB_REGIONS: Region[] = [
  { regionId: 10000002, name: "The Forge (Jita)" },
  { regionId: 10000043, name: "Domain (Amarr)" },
  { regionId: 10000030, name: "Heimatar (Rens)" },
  { regionId: 10000032, name: "Sinq Laison (Dodixie)" },
  { regionId: 10000042, name: "Metropolis (Hek)" },
];

function conditionLabel(condition: string): string {
  return CONDITIONS.find((c) => c.value === condition)?.label ?? condition;
}

function conditionUnit(condition: string): string {
  return CONDITIONS.find((c) => c.value === condition)?.unit ?? "";
}

function formatIsk(value: number): string {
  if (value >= 1_000_000_000) return `${(value / 1_000_000_000).toFixed(2)} Mrd`;
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(2)} Mio`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(1)}k`;
  return value.toLocaleString("de-DE", { maximumFractionDigits: 2 });
}

export default function AlertsPage() {
  const { data: session } = useSession();
  const [alerts, setAlerts] = useState<PriceAlert[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);

  // New alert form state
  const [typeSearch, setTypeSearch] = useState("");
  const [typeResults, setTypeResults] = useState<TypeResult[]>([]);
  const [selectedType, setSelectedType] = useState<TypeResult | null>(null);
  const [selectedRegion, setSelectedRegion] = useState<string>("all");
  const [condition, setCondition] = useState<string>("sell_below");
  const [targetValue, setTargetValue] = useState<string>("");
  const [saving, setSaving] = useState(false);

  const fetchAlerts = useCallback(async () => {
    try {
      const res = await fetch("/api/alerts");
      if (res.ok) {
        const data = await res.json();
        setAlerts(data);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchNotifications = useCallback(async () => {
    try {
      const res = await fetch("/api/notifications");
      if (res.ok) {
        const data = await res.json();
        setNotifications(data.notifications);
        setUnreadCount(data.unreadCount);
      }
    } catch { /* ignore */ }
  }, []);

  useEffect(() => {
    if (session) {
      fetchAlerts();
      fetchNotifications();
    } else {
      setLoading(false);
    }
  }, [session, fetchAlerts, fetchNotifications]);

  async function markAllRead() {
    await fetch("/api/notifications", { method: "PATCH" });
    fetchNotifications();
  }

  // Type search with debounce
  useEffect(() => {
    if (typeSearch.length < 2) {
      setTypeResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      const res = await fetch(`/api/types/search?q=${encodeURIComponent(typeSearch)}`);
      if (res.ok) {
        setTypeResults(await res.json());
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [typeSearch]);

  async function handleCreate() {
    if (!targetValue) return;
    setSaving(true);
    try {
      const region = selectedRegion !== "all"
        ? HUB_REGIONS.find((r) => String(r.regionId) === selectedRegion)
        : null;

      const res = await fetch("/api/alerts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          typeId: selectedType?.typeId ?? null,
          typeName: selectedType?.name ?? null,
          regionId: region?.regionId ?? null,
          regionName: region?.name ?? null,
          condition,
          targetValue: parseFloat(targetValue),
        }),
      });

      if (res.ok) {
        setDialogOpen(false);
        resetForm();
        fetchAlerts();
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleToggle(alert: PriceAlert) {
    await fetch(`/api/alerts/${alert.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !alert.isActive }),
    });
    fetchAlerts();
  }

  async function handleDelete(id: number) {
    await fetch(`/api/alerts/${id}`, { method: "DELETE" });
    fetchAlerts();
  }

  function resetForm() {
    setTypeSearch("");
    setTypeResults([]);
    setSelectedType(null);
    setSelectedRegion("all");
    setCondition("sell_below");
    setTargetValue("");
  }

  if (!session) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Card className="max-w-md">
          <CardContent className="pt-6 text-center">
            <Bell className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
            <p className="text-lg font-medium">Bitte einloggen</p>
            <p className="text-sm text-muted-foreground mt-1">
              Um Preis-Alarme zu konfigurieren, musst du mit EVE Online eingeloggt sein.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Preis-Alarme</h1>
          <p className="text-muted-foreground">
            Konfiguriere eigene Alarme für Marktpreise
          </p>
        </div>
        <Dialog open={dialogOpen} onOpenChange={(open) => { setDialogOpen(open); if (!open) resetForm(); }}>
          <DialogTrigger render={<Button />}>
            <Plus className="h-4 w-4 mr-2" />
            Neuer Alarm
          </DialogTrigger>
          <DialogContent className="sm:max-w-[500px]">
            <DialogHeader>
              <DialogTitle>Neuen Alarm erstellen</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-4">
              {/* Type search */}
              <div className="space-y-2">
                <label className="text-sm font-medium">Gegenstand (optional)</label>
                {selectedType ? (
                  <div className="flex items-center gap-2">
                    <Badge variant="secondary" className="text-sm py-1 px-3">
                      {selectedType.name}
                    </Badge>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => { setSelectedType(null); setTypeSearch(""); }}
                    >
                      Ändern
                    </Button>
                  </div>
                ) : (
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder="Leer lassen für alle Gegenstände..."
                      value={typeSearch}
                      onChange={(e) => setTypeSearch(e.target.value)}
                      className="pl-9"
                    />
                    {typeResults.length > 0 && (
                      <div className="absolute z-50 top-full mt-1 w-full bg-popover border rounded-md shadow-lg max-h-48 overflow-auto">
                        {typeResults.map((t) => (
                          <button
                            key={t.typeId}
                            className="w-full text-left px-3 py-2 hover:bg-accent text-sm"
                            onClick={() => {
                              setSelectedType(t);
                              setTypeResults([]);
                              setTypeSearch("");
                            }}
                          >
                            {t.name}
                          </button>
                        ))}
                      </div>
                    )}
                    <p className="text-xs text-muted-foreground mt-1">Leer lassen = Alarm für alle Gegenstände</p>
                  </div>
                )}
              </div>

              {/* Region */}
              <div className="space-y-2">
                <label className="text-sm font-medium">Region (optional)</label>
                <Select value={selectedRegion} onValueChange={(v) => v && setSelectedRegion(v)}>
                  <SelectTrigger>
                    <SelectValue placeholder="Alle Regionen" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Alle Regionen</SelectItem>
                    {HUB_REGIONS.map((r) => (
                      <SelectItem key={r.regionId} value={String(r.regionId)}>
                        {r.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Condition */}
              <div className="space-y-2">
                <label className="text-sm font-medium">Bedingung</label>
                <Select value={condition} onValueChange={(v) => v && setCondition(v)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CONDITIONS.map((c) => (
                      <SelectItem key={c.value} value={c.value}>
                        {c.label} ({c.unit})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Target value */}
              <div className="space-y-2">
                <label className="text-sm font-medium">
                  Schwellenwert ({conditionUnit(condition)})
                </label>
                <Input
                  type="number"
                  step="any"
                  min="0"
                  placeholder={condition === "margin_above" ? "z.B. 15" : "z.B. 1000000"}
                  value={targetValue}
                  onChange={(e) => setTargetValue(e.target.value)}
                />
              </div>
            </div>
            <DialogFooter>
              <DialogClose render={<Button variant="outline" />}>
                Abbrechen
              </DialogClose>
              <Button
                onClick={handleCreate}
                disabled={!targetValue || saving}
              >
                {saving ? "Speichern..." : "Alarm erstellen"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {/* Alert list */}
      {loading ? (
        <Card>
          <CardContent className="py-8 text-center text-muted-foreground">
            Laden...
          </CardContent>
        </Card>
      ) : alerts.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Bell className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
            <p className="text-lg font-medium">Keine Alarme konfiguriert</p>
            <p className="text-sm text-muted-foreground mt-1">
              Erstelle deinen ersten Alarm, um bei Preisänderungen benachrichtigt zu werden.
            </p>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Deine Alarme ({alerts.length})</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Gegenstand</TableHead>
                  <TableHead>Region</TableHead>
                  <TableHead>Bedingung</TableHead>
                  <TableHead className="text-right">Schwellenwert</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Zuletzt ausgelöst</TableHead>
                  <TableHead className="text-right">Aktionen</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {alerts.map((alert) => (
                  <TableRow key={alert.id} className={!alert.isActive ? "opacity-50" : ""}>
                    <TableCell className="font-medium">{alert.typeName || "Alle Gegenstände"}</TableCell>
                    <TableCell>{alert.regionName ?? "Alle"}</TableCell>
                    <TableCell>{conditionLabel(alert.condition)}</TableCell>
                    <TableCell className="text-right font-mono">
                      {alert.condition === "margin_above"
                        ? `${alert.targetValue}%`
                        : `${formatIsk(alert.targetValue)} ISK`}
                    </TableCell>
                    <TableCell>
                      <Badge variant={alert.isActive ? "default" : "secondary"}>
                        {alert.isActive ? "Aktiv" : "Pausiert"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {alert.lastTriggered
                        ? new Date(alert.lastTriggered).toLocaleString("de-DE")
                        : "Nie"}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleToggle(alert)}
                          title={alert.isActive ? "Pausieren" : "Aktivieren"}
                        >
                          {alert.isActive ? (
                            <PowerOff className="h-4 w-4" />
                          ) : (
                            <Power className="h-4 w-4" />
                          )}
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDelete(alert.id)}
                          title="Löschen"
                          className="text-destructive hover:text-destructive"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* Notifications section */}
      {notifications.length > 0 && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <BellRing className="h-5 w-5" />
              Benachrichtigungen
              {unreadCount > 0 && (
                <Badge variant="destructive">{unreadCount} ungelesen</Badge>
              )}
            </CardTitle>
            {unreadCount > 0 && (
              <Button variant="outline" size="sm" onClick={markAllRead}>
                <CheckCheck className="h-4 w-4 mr-2" />
                Alle als gelesen markieren
              </Button>
            )}
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {notifications.map((n) => (
                <div
                  key={n.id}
                  className={`flex items-start gap-3 rounded-lg border p-3 ${!n.read ? "bg-muted/50 border-primary/20" : ""}`}
                >
                  <Bell className={`h-4 w-4 mt-0.5 shrink-0 ${!n.read ? "text-primary" : "text-muted-foreground"}`} />
                  <div className="flex-1 min-w-0">
                    <p className={`text-sm ${!n.read ? "font-medium" : ""}`}>{n.message}</p>
                    <p className="text-xs text-muted-foreground mt-1">
                      {new Date(n.createdAt).toLocaleString("de-DE")}
                    </p>
                  </div>
                  {!n.read && (
                    <span className="h-2 w-2 rounded-full bg-primary shrink-0 mt-1.5" />
                  )}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
