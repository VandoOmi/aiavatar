import { PrismaClient } from "@/generated/prisma/client";
import { PrismaLibSql } from "@prisma/adapter-libsql";
import { createClient } from "@libsql/client";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient;
  libsqlClient: ReturnType<typeof createClient>;
};

export const libsqlClient =
  globalForPrisma.libsqlClient ?? createClient({ url: "file:dev.db" });

function createPrismaClient() {
  const adapter = new PrismaLibSql({ url: "file:dev.db" });
  return new PrismaClient({ adapter });
}

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
  globalForPrisma.libsqlClient = libsqlClient;
}
