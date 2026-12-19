-- The mastery trial: how many blows the foe has landed (the second one kills).
ALTER TABLE "Fight" ADD COLUMN "trialBlows" INTEGER NOT NULL DEFAULT 0;
