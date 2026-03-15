-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "characterId" INTEGER NOT NULL,
    "characterName" TEXT NOT NULL,
    "corporationId" INTEGER,
    "accessToken" TEXT NOT NULL,
    "refreshToken" TEXT NOT NULL,
    "tokenExpiry" DATETIME NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "Type" (
    "typeId" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "name" TEXT NOT NULL,
    "groupId" INTEGER,
    "marketGroupId" INTEGER,
    "volume" REAL,
    "iconUrl" TEXT
);

-- CreateTable
CREATE TABLE "Region" (
    "regionId" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "name" TEXT NOT NULL
);

-- CreateTable
CREATE TABLE "Station" (
    "stationId" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "name" TEXT NOT NULL,
    "systemId" INTEGER NOT NULL,
    "regionId" INTEGER NOT NULL
);

-- CreateTable
CREATE TABLE "MarketOrder" (
    "orderId" BIGINT NOT NULL PRIMARY KEY,
    "typeId" INTEGER NOT NULL,
    "regionId" INTEGER NOT NULL,
    "locationId" BIGINT NOT NULL,
    "systemId" INTEGER NOT NULL,
    "price" REAL NOT NULL,
    "volumeRemain" INTEGER NOT NULL,
    "volumeTotal" INTEGER NOT NULL,
    "isBuyOrder" BOOLEAN NOT NULL,
    "issued" DATETIME NOT NULL,
    "duration" INTEGER NOT NULL,
    "minVolume" INTEGER NOT NULL DEFAULT 1,
    "range" TEXT NOT NULL,
    "lastSeen" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "MarketHistory" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "typeId" INTEGER NOT NULL,
    "regionId" INTEGER NOT NULL,
    "date" DATETIME NOT NULL,
    "average" REAL NOT NULL,
    "highest" REAL NOT NULL,
    "lowest" REAL NOT NULL,
    "orderCount" INTEGER NOT NULL,
    "volume" BIGINT NOT NULL
);

-- CreateTable
CREATE TABLE "GlobalPrice" (
    "typeId" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "adjustedPrice" REAL,
    "averagePrice" REAL,
    "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "PriceAlert" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "userId" TEXT NOT NULL,
    "typeId" INTEGER NOT NULL,
    "regionId" INTEGER,
    "thresholdPercent" REAL NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "lastTriggered" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PriceAlert_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "AlertNotification" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "alertId" INTEGER NOT NULL,
    "userId" TEXT NOT NULL,
    "price" REAL NOT NULL,
    "averagePrice" REAL NOT NULL,
    "orderId" BIGINT,
    "message" TEXT NOT NULL,
    "read" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AlertNotification_alertId_fkey" FOREIGN KEY ("alertId") REFERENCES "PriceAlert" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "AlertNotification_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ETagCache" (
    "url" TEXT NOT NULL PRIMARY KEY,
    "etag" TEXT NOT NULL,
    "expiresAt" DATETIME NOT NULL,
    "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateIndex
CREATE UNIQUE INDEX "User_characterId_key" ON "User"("characterId");

-- CreateIndex
CREATE INDEX "Type_marketGroupId_idx" ON "Type"("marketGroupId");

-- CreateIndex
CREATE INDEX "Station_regionId_idx" ON "Station"("regionId");

-- CreateIndex
CREATE INDEX "MarketOrder_typeId_regionId_idx" ON "MarketOrder"("typeId", "regionId");

-- CreateIndex
CREATE INDEX "MarketOrder_locationId_idx" ON "MarketOrder"("locationId");

-- CreateIndex
CREATE INDEX "MarketOrder_isBuyOrder_typeId_idx" ON "MarketOrder"("isBuyOrder", "typeId");

-- CreateIndex
CREATE INDEX "MarketHistory_typeId_regionId_date_idx" ON "MarketHistory"("typeId", "regionId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "MarketHistory_typeId_regionId_date_key" ON "MarketHistory"("typeId", "regionId", "date");

-- CreateIndex
CREATE INDEX "PriceAlert_userId_isActive_idx" ON "PriceAlert"("userId", "isActive");

-- CreateIndex
CREATE INDEX "AlertNotification_userId_read_idx" ON "AlertNotification"("userId", "read");
