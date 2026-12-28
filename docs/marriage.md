# Marriage – Nepali Card Game

Page: `apps/marriage/`. Server: `workers/marriage/` (Cloudflare Worker with Durable Objects, free plan).

## Plan
| Part | Where | Notes |
|---|---|---|
| Rules, scoring, validation | `apps/marriage/engine/rules.mjs`, `cards.mjs` | No page or network code. Independent of both cricket engines. |
| Computer players | `engine/ai.mjs` | Sees only its own hand and the public cards. |
| Table: seats, clock, rounds, matches | `engine/room.mjs` | The same class runs on the server (online) and in the page (practice). |
| Real-time server | `workers/marriage/src/index.js` | One `Room` object per table, one `Player` object per signed-in account for match history. |
| Page | `app.mjs`, `board.mjs`, `marriage.css` | `words.mjs` has every text in English and Nepali. |
| Sound, voice | `sound.mjs`, `lines.mjs`, `voice.mjs` | Voice is WebRTC between the browsers. |

Why Durable Objects: a table needs one place that decides the order of moves. A Room object handles one message at a time, sleeps between messages, and SQLite-backed objects are in the free plan. The accounts database is only read, to recognise a signed-in player. Rooms that play for credits also move them, see `credits.md`.

## Rules and choices
Sources: [pagat.com](https://www.pagat.com/rummy/marriage.html), [Wikipedia](https://en.wikipedia.org/wiki/Marriage_(card_game)), [Bhoos](https://bhoos.com/blog/learn-to-play-the-best-marriage-card-game), [Game Rules](https://gamerules.com/rules/nepali-marriage/). They disagree on details, so those are room settings. Where no source settles a point:
- A set is always three cards.
- Dhoos is paid by the player who throws a Maal card to the next player when that player has already seen the Maal.
- “Better” doubles every point of the round when the winner finishes with Dublee.
- The Home table has Tiplu 3 and 8; the Classic table has 3 and 7.

## Fair play
- The server shuffles with `crypto.getRandomValues`, holds the deck, checks every move and sends each player only their own hand. The Tiplu goes only to players who have seen it.
- Each move carries the turn number, so a repeated or late message is refused.
- A room code only lets someone ask for a free chair. A random secret kept in the browser is what returns a player to their chair.
- Viewers use a different random key. Their copy has no room code, chat or hidden cards, and waits on the server for the chosen delay (at least 30 seconds when a player shares their own cards).

## Limits
- Free plan: 100,000 Durable Object requests and 13,000 GB-s a day, shared by the account. When used up, online rooms stop until 00:00 UTC; practice still works.
- Voice has no relay (TURN) server because that costs money. Some mobile networks block direct voice.
- An empty room is deleted after 20 minutes, a room with players after 3 idle hours.

## Tests
`cd workers/marriage && npm test` for rules and rooms. `online/play.mjs` plays whole matches against a running server; its first lines show how. The workflow `marriage.yml` runs both, and deploys from `main`.

## Art and audio
- `art/cards.webp`: card faces from [@letele/playing-cards](https://www.npmjs.com/package/@letele/playing-cards), design by Adrian Kennard, CC0 1.0. Back, Man and Superman cards drawn for this site.
- `audio/ne/`: original lines spoken by the Piper voice `ne_NP-chitwan-medium` (CC0 data). Hindi and English use the voices of the visitor's device.
