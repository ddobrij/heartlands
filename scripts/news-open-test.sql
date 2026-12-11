-- The Town Crier (a system hero without a wallet) and the open-test welcome news.
-- Already applied to the database on 2026-12-09. Run again safely: ON CONFLICT DO NOTHING.

INSERT INTO "Player" (id, "walletAddress") VALUES ('system-town-crier', 'system:town-crier') ON CONFLICT DO NOTHING;
INSERT INTO "Character" (id, "playerId", name, "nameKey", alignment, "updatedAt", "maxHp", hp, "maxMana", mana, "maxStamina", stamina, strength, agility, attack, defense, knowledge, energy, "mailMode")
VALUES ('system-town-crier-hero', 'system-town-crier', 'TownCrier', 'towncrier', 'NEUTRAL', now() - interval '1 day', 50, 50, 40, 40, 60, 60, 25, 10, 25, 10, 10, 10, 'none')
ON CONFLICT DO NOTHING;
INSERT INTO "ForumTopic" (id, section, title, "authorId") VALUES ('news-open-test', 'news', 'Welcome to the open test!', 'system-town-crier-hero') ON CONFLICT DO NOTHING;
INSERT INTO "ForumPost" (id, "topicId", "authorId", text) VALUES ('news-open-test-1', 'news-open-test', 'system-town-crier-hero',
'Hear ye, heroes! The gates of Hearthmere are open for the first testers.

What you can do already:
- fight street animals and wild monsters, gain levels and spend stat points;
- dig gold at Copperpenny Diggings and ore at Fivecoin Mine, or dig for treasure in the open;
- forge your own weapon, armor or shield at the Weaponsmith''s Forge, with your name on it;
- tame a wild monster that walks and fights beside you;
- drink and chat in The Copper Kettle, keep gold in the bank, trade at Market Row, send parcels and gold;
- follow the newcomer''s guide: eight tasks with gold rewards.

What comes next is in What''s ahead: crafts and trade, classes and duels, clans and castles, dungeons and raid bosses.

This is a test. Balance will change, and something may break. If it does, write in the forum section Help & Questions: what you did, what you expected and what happened. Ideas go to the Ideas section.

See you on the road!')
ON CONFLICT DO NOTHING;
