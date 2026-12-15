-- A sleeping monster: its chance to wake each turn.
ALTER TABLE "Fight" ADD COLUMN "sleep" INTEGER NOT NULL DEFAULT 0;
