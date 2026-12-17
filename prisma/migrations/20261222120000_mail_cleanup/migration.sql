-- Mail cleanup: each side can delete a letter from their own mail.
ALTER TABLE "Message" ADD COLUMN "hiddenByTo" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Message" ADD COLUMN "hiddenByFrom" BOOLEAN NOT NULL DEFAULT false;
