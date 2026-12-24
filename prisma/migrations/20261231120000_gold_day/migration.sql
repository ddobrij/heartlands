-- Gold per day for the whole game: earned from it, spent into it, passed between heroes.
CREATE TABLE "GoldDay" (
    "day" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "gold" INTEGER NOT NULL DEFAULT 0,
    "times" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "GoldDay_pkey" PRIMARY KEY ("day","kind","source")
);
