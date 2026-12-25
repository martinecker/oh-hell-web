# Oh Hell

The trick-taking card game (also known as Up and Down the River, or something close to Wizard) in the browser, in 3D. For 3 or 4 players: alone against the AI, pass and play on one device, or online with an invitation link. The AI fills the empty seats.

Rendered with three.js on WebGPU, falling back to WebGL 2 where WebGPU is missing. Card art, table, room and sounds are all generated in code, so there are no asset files apart from the fonts. Nine card decks come with it: Infernal Deco, Belle Époque, Brass & Steam, Neon Orbit, Celestial, Edo Woodblock, Country Store, Twin Suns and Aviary.

![The table on a desktop screen](shots/desktop-play.png)

| Bidding on a phone | Playing on a phone | Setting the rules |
| --- | --- | --- |
| <img src="shots/phone-bidding.png" width="250" alt="Bid panel on a phone, with the other bids and the trump suit"> | <img src="shots/phone-play.png" width="250" alt="A trick on a phone, zoomed in on the played cards"> | <img src="shots/phone-rules.png" width="250" alt="Rule settings on the title screen"> |

The nine decks:

![Infernal Deco, Belle Époque, Brass & Steam, Neon Orbit, Celestial and Edo Woodblock](shots/decks-1.png)
![Country Store, Twin Suns and Aviary](shots/decks-2.png)

## Running it

    npm install
    npm run dev        # development server, also reachable from a phone on the same network
    npm run build      # type check and build into dist/
    npm start          # serve the build, online tables included
    npm run preview    # serve the build without online tables

WebGPU only works on secure pages: `localhost` or HTTPS. A phone opening the plain `http://` network address gets the WebGL 2 fallback.

## Playing online

"Play online" on the title screen opens a table and gives a link to send around. Whoever has the link can sit down, without an account. The server deals, checks every move and plays the AI seats, and each browser only ever gets its own cards.

- A dropped connection is restored by itself. After 25 seconds the AI covers for the missing player until they are back.
- Leaving during a game keeps the seat. The title screen offers the way back.
- Late guests can take over from an AI player.
- The next round is dealt once everybody connected is done with the scores.

Both `npm run dev` and `npm start` include the server. Opened as `localhost`, it puts this computer's network address into invitations, so they work for devices in the same network. `npm start` reads `PORT` (8080), `PUBLIC_URL` (address for invitations) and `DATA_DIR` (where running games survive a restart).

To put it on the internet, see [deploy/README.md](deploy/README.md).

## Checking it

    npm test           # rules, full simulated games, AI
    npm run e2e        # plays whole games in Edge through real clicks and taps; needs a running server
    npm run e2e:online # two browsers play each other through an invitation; needs a running server

`e2e` takes setups as arguments (`desktop`, `phone`, `landscape`, `passplay`) and reads `URL`, `CHANNEL`, `ROUNDS`, `SPEED`, `SHOTS` and `QUERY` from the environment. Both leave screenshots in `shots/runs/`, which git ignores. The pictures in `shots/` itself are picked by hand.

Query parameters: `?webgl` forces the fallback renderer, `?seed=1` fixes the deal, `?speed=5` speeds the game up, `?debug` exposes `window.ohHell`.

## House rules

- Rounds go from 1 to 10 cards each, with a 54 card deck.
- Jokers can be played at any time and beat everything. The second joker in a trick beats the first. A led joker counts as trump, so players holding trump must play it.
- The bids may not add up to the number of tricks, which limits the last bidder, the dealer.
- Making a bid scores 10 plus 4 per trick. Missing by one scores 0. Every trick beyond that costs 5.

These are the defaults. The title screen has settings for the number and order of the rounds, the dealer rule, the jokers (none, which of two wins, what a led one asks for) and the scoring, with presets for common variants. They live in `src/engine/rules.ts` and `src/engine/scoring.ts`.

The house rules left these open, so they are choices:

| Question | Choice |
| --- | --- |
| How is trump chosen? | The next card after the deal is turned up |
| A joker is turned up | It is burned and another card is turned up (option: no trump this round) |
| After the 10 card round | The game ends (option: go back down to 1) |
| Can't follow suit | Play anything, no duty to trump |
| A joker is led in a round without trump (only possible with the "no trump" option above) | There is no trump suit to follow, so everyone may play anything. In every other round a led joker counts as trump and must be followed |
| Holding only a joker when trump is led | Never forced, a joker is always optional |
| First dealer | Random, then clockwise. The player to the dealer's left bids and leads first. The deck lies on that side too |

## How it fits together

- `src/engine`: the rules as pure functions over plain JSON state. `viewFor` gives what one seat may know.
- `src/ai`: decides from such a view only, by sampling the unseen cards. Runs in a worker.
- `src/host`: `GameHost` is the seam for online play. `LocalHost` runs the engine in the tab, `NetHost` in `src/net` delivers the same updates from the game server.
- `src/net`: the messages between browser and server, and the browser's side of the connection.
- `src/server`: the game server. `rooms.ts` holds the tables and knows nothing about sockets, `online.ts` connects them, `files.ts` hands out the built game.
- `src/director.ts`: shows a host's updates one by one and asks for input.
- `src/render`: the table, cards, camera and post-processing.
- `src/render/decks`: one file per card style. A new deck needs a `face`, a `back`, a font and its lists of metallic and glowing colours, plus a line in `index.ts`. With a `cut` its cards bulge like a barrel.
- `src/ui`: name plates, bidding, menus.
