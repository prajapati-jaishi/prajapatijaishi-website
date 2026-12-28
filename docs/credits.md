# Player profile and play credits

One profile and one credit balance for every game: Marriage, Ludo and Chess today. Credits are for fun only. There is no payment and no cash-out, and none may be added without the owner asking for it.

| Part | Where |
|---|---|
| Balances and moves | `backend/central/credits.mjs`, tables in `migrations/apps/0004.sql` (praz-apps) |
| Profile and the owner's desk (API) | `backend/central/players.mjs`: `/v1/player`, `/v1/admin/credits` |
| Fees and prizes of one match | `backend/central/pot.mjs`, used by both game servers |
| Profile page, owner's desk | `/account/#player` and the banner on `/account/`, `/admin/#credits` |
| Balance shown in games | `js/player.mjs`, any `<a data-credits hidden>` |
| Online tables for Ludo and Chess | rules `apps/shared/table.mjs`, page `apps/shared/online.mjs`, server `workers/games` |

## Rules
- Every account gets 100 credits once, when its profile is first made (`WELCOME`).
- The owner buys credits into a stock, sells them to a player and can buy them back. No player can be sold more than the stock holds.
- At a table for credits every player puts in the same amount (`apps/shared/credits.mjs`) and the winner takes all of it. Equal winners share. A draw in chess gives everyone their credits back.
- Everyone must be signed in, with no computer players. Changing the amount clears everyone's "ready". Someone who leaves early loses their credits, and the last one left wins.
- Only a server decides who won, so games on one device never touch credits.

## Safety
- A credit is never made or lost in a game: every row in `credit_moves` takes from one account and gives to another, in one transaction, and no balance can go below zero.
- Every move has its own id, so a repeated request or a server that restarts pays once.
- A match whose room is forgotten after 3 idle hours, or that never started, gives the credits back.

## Adding a game
The game must be decided by a server. For a turn game, add it to `GAMES` in `apps/shared/table.mjs` and call `setupOnline()` in its page. Otherwise use `Pot` in its Worker, as `workers/marriage` does. Add its name to `account/player.mjs`.

## Going live
1. Apply `migrations/apps/0004.sql` to praz-apps.
2. Merge. GitHub deploys praz-marriage and praz-games; then run "Deploy Praz Central API".
3. Once only: add the Workers route `api.prajapatijaishi.com.np/games/*` to praz-games in Cloudflare (zone > Workers Routes).
