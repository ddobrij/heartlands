-- The experience table changed: level L now starts at (L(L+1)/2)^2.
-- Heroes who levelled on the old table keep their level; their experience
-- is raised to the start of that level so the bar and death work normally.
UPDATE "Character"
SET "xp" = ((level * (level + 1)) / 2) * ((level * (level + 1)) / 2)
WHERE level > 1
  AND "xp" < ((level * (level + 1)) / 2) * ((level * (level + 1)) / 2);
