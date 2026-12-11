# Heartlands

A text RPG in the browser: explore an open world, fight monsters, gather and craft, trade, duel other heroes, join clans and storm castles.

**Play the open test:** https://dragons-game-omega.vercel.app

The full source code of the game is here, so anyone can check how it works.

- **The server decides everything.** Fights, loot, chances and prices are computed only on the server (`src/server/game/`). The browser sends what you want to do; it cannot change the result.
- **Sign-in with a wallet signature.** No passwords are stored. The server checks a signed one-time message (`src/server/auth/`).
- **No secrets in the code.** Database and session keys live only in the server's environment; `.env.example` shows what is needed.
- **Formulas are tested.** `tests/` checks combat, drops, crafting and the rest.

## Run it yourself

You need Node.js 20+ and a PostgreSQL database (for example a free one at Neon).

```bash
npm install
cp .env.example .env      # then fill in DATABASE_URL and SESSION_SECRET
npx prisma migrate deploy
npm run dev               # http://localhost:3000
npm test
```

## Where things are

| Folder | What is there |
| --- | --- |
| `src/app/` | game screens (React) |
| `src/app/api/` | server endpoints: sign-in, moves, fights, gathering |
| `src/server/game/` | all game rules, server only |
| `src/server/db/` | database access |
| `src/content/` | game data: monsters, places, items, spells |
| `prisma/` | database schema and migrations |
| `tests/` | automated checks of the formulas |

## License

[GNU AGPL-3.0](LICENSE). You may read, run and change the code. If you run a changed version as a public server, you must publish your changes under the same license.

Icons: game-icons.net authors, see `public/icons/CREDITS.txt` (CC BY 3.0).

---

## По-русски

Heartlands — текстовая RPG в браузере. Весь код игры открыт, чтобы каждый мог проверить, как она устроена: бой, добыча и шансы считаются только на сервере, пароли не хранятся (вход подписью кошелька), секретов в коде нет. Лицензия — AGPL-3.0.
