-- Stamina no longer comes back by itself. Save what each hero regained so far
-- (1 point every 30 s since staminaUpdatedAt, up to the maximum) before the switch.
UPDATE "Character"
SET "stamina" = LEAST("maxStamina", "stamina" + FLOOR(EXTRACT(EPOCH FROM (NOW() - "staminaUpdatedAt")) / 30)::int),
    "staminaUpdatedAt" = NOW()
WHERE "stamina" < "maxStamina";
