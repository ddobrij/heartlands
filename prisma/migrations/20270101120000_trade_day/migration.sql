-- Deals between heroes that counted for the Trading skill: one row per pair of heroes and day (UTC).
CREATE TABLE "TradeDay" (
    "day" TEXT NOT NULL,
    "heroA" TEXT NOT NULL,
    "heroB" TEXT NOT NULL,

    CONSTRAINT "TradeDay_pkey" PRIMARY KEY ("day","heroA","heroB")
);
