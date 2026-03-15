"use client";

import { signIn } from "next-auth/react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function LoginPage() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <CardTitle className="text-2xl">EVE TradeHub</CardTitle>
          <CardDescription>
            Logge dich mit deinem EVE Online Account ein, um deine Orders und
            Marktdaten zu sehen.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <Button
            size="lg"
            className="w-full"
            onClick={() => signIn("eveonline", { callbackUrl: "/" })}
          >
            Mit EVE Online einloggen
          </Button>
          <p className="text-center text-xs text-muted-foreground">
            Du wirst zu login.eveonline.com weitergeleitet. Wir erhalten nur
            Lesezugriff auf deine Markt-Orders, Wallet und Assets.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
