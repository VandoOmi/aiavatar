"use client";

import { useSession } from "next-auth/react";
import { redirect } from "next/navigation";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { User } from "lucide-react";

export default function ProfilePage() {
  const { data: session, status } = useSession();

  if (status === "loading") {
    return (
      <div className="flex items-center justify-center py-12">
        <p className="text-muted-foreground">Lade Profil...</p>
      </div>
    );
  }

  if (!session) {
    redirect("/login");
  }

  const characterId = session.characterId ?? 0;
  const characterName = session.characterName ?? session.user?.name ?? "Unbekannt";

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">Profil</h1>

      <Card className="max-w-lg">
        <CardHeader>
          <div className="flex items-center gap-4">
            <Avatar className="h-16 w-16">
              <AvatarImage
                src={`https://images.evetech.net/characters/${characterId}/portrait?size=128`}
                alt={characterName}
              />
              <AvatarFallback>
                <User className="h-8 w-8" />
              </AvatarFallback>
            </Avatar>
            <div>
              <CardTitle className="text-xl">{characterName}</CardTitle>
              <CardDescription>Character ID: {characterId}</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm text-muted-foreground">Status</span>
            <Badge variant="default">Eingeloggt</Badge>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm text-muted-foreground">Scopes</span>
            <div className="flex flex-wrap gap-1">
              <Badge variant="secondary" className="text-xs">
                Markets
              </Badge>
              <Badge variant="secondary" className="text-xs">
                Wallet
              </Badge>
              <Badge variant="secondary" className="text-xs">
                Assets
              </Badge>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
