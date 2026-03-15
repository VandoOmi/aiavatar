import NextAuth from "next-auth";
import type { NextAuthConfig } from "next-auth";
import type { JWT } from "next-auth/jwt";
import { prisma } from "@/lib/db";

const EVE_SSO_SCOPES = [
  "esi-markets.read_character_orders.v1",
  "esi-wallet.read_character_wallet.v1",
  "esi-assets.read_assets.v1",
].join(" ");

export const authConfig: NextAuthConfig = {
  providers: [
    {
      id: "eveonline",
      name: "EVE Online",
      type: "oauth",
      checks: ["state"],
      authorization: {
        url: "https://login.eveonline.com/v2/oauth/authorize",
        params: {
          scope: EVE_SSO_SCOPES,
          response_type: "code",
        },
      },
      token: "https://login.eveonline.com/v2/oauth/token",
      userinfo: {
        url: "https://esi.evetech.net/verify/",
        async request({ tokens }: { tokens: { access_token?: string } }) {
          // Decode the JWT access token to get character info
          const payload = JSON.parse(
            Buffer.from(tokens.access_token!.split(".")[1], "base64").toString()
          );
          return {
            sub: payload.sub,
            name: payload.name,
            characterId: parseInt(payload.sub.split(":").pop()!),
          };
        },
      },
      clientId: process.env.EVE_CLIENT_ID,
      clientSecret: process.env.EVE_CLIENT_SECRET,
      profile(profile) {
        const characterId =
          profile.characterId ??
          parseInt(String(profile.sub).split(":").pop()!);
        return {
          id: String(characterId),
          name: profile.name,
          characterId,
        };
      },
    },
  ],
  callbacks: {
    async jwt({ token, account, profile }) {
      if (account && profile) {
        const profileAny = profile as Record<string, unknown>;
        const characterId =
          (profileAny.characterId as number | undefined) ??
          parseInt(String(profile.sub).split(":").pop()!);

        token.accessToken = account.access_token;
        token.refreshToken = account.refresh_token;
        token.accessTokenExpires = account.expires_at
          ? account.expires_at * 1000
          : Date.now() + 20 * 60 * 1000;
        token.characterId = characterId;
        token.characterName = profile.name ?? undefined;

        // Save/update user in database
        await prisma.user.upsert({
          where: { characterId },
          update: {
            characterName: profile.name ?? "",
            accessToken: account.access_token ?? "",
            refreshToken: account.refresh_token ?? "",
            tokenExpiry: new Date(token.accessTokenExpires ?? Date.now()),
          },
          create: {
            characterId,
            characterName: profile.name ?? "",
            accessToken: account.access_token ?? "",
            refreshToken: account.refresh_token ?? "",
            tokenExpiry: new Date(token.accessTokenExpires ?? Date.now()),
          },
        });

        return token;
      }

      // Return token if not expired
      if (Date.now() < (token.accessTokenExpires ?? 0)) {
        return token;
      }

      // Token expired — refresh it
      return refreshAccessToken(token);
    },
    async session({ session, token }) {
      return {
        ...session,
        accessToken: token.accessToken,
        characterId: token.characterId,
        characterName: token.characterName,
        user: {
          ...session.user,
          id: String(token.characterId),
          name: token.characterName ?? session.user?.name,
        },
      };
    },
  },
  pages: {
    signIn: "/login",
  },
  session: { strategy: "jwt" },
};

async function refreshAccessToken(token: JWT): Promise<JWT> {
  try {
    const params = new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: token.refreshToken ?? "",
    });

    const basicAuth = Buffer.from(
      `${process.env.EVE_CLIENT_ID}:${process.env.EVE_CLIENT_SECRET}`
    ).toString("base64");

    const response = await fetch(
      "https://login.eveonline.com/v2/oauth/token",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          Authorization: `Basic ${basicAuth}`,
        },
        body: params.toString(),
      }
    );

    const refreshedTokens = await response.json();

    if (!response.ok) {
      throw new Error(
        refreshedTokens.error ?? "Failed to refresh access token"
      );
    }

    const newExpiry = refreshedTokens.expires_in
      ? Date.now() + refreshedTokens.expires_in * 1000
      : Date.now() + 20 * 60 * 1000;

    // Update tokens in database
    await prisma.user.update({
      where: { characterId: token.characterId ?? 0 },
      data: {
        accessToken: refreshedTokens.access_token,
        refreshToken: refreshedTokens.refresh_token ?? (token.refreshToken ?? ""),
        tokenExpiry: new Date(newExpiry),
      },
    });

    return {
      ...token,
      accessToken: refreshedTokens.access_token,
      refreshToken: refreshedTokens.refresh_token ?? token.refreshToken,
      accessTokenExpires: newExpiry,
    };
  } catch (error) {
    console.error("Error refreshing access token:", error);
    return { ...token, error: "RefreshAccessTokenError" };
  }
}

export const { handlers, signIn, signOut, auth } = NextAuth(authConfig);
