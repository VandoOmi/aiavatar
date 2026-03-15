import "next-auth";

declare module "next-auth" {
  interface Session {
    accessToken?: string;
    characterId?: number;
    characterName?: string;
    user: {
      id?: string;
      name?: string | null;
      email?: string | null;
      image?: string | null;
    };
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    accessToken?: string;
    refreshToken?: string;
    accessTokenExpires?: number;
    characterId?: number;
    characterName?: string;
    error?: string;
  }
}
