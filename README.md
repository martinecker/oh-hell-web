# Oh Hell

The trick-taking card game (also known as Up and Down the River, or something close to Wizard) in the browser, in 3D. For 3 or 4 players: alone against the AI, or pass and play on one device with AI filling the empty seats.

Rendered with three.js on WebGPU, falling back to WebGL 2 where WebGPU is missing. Card art, table, room and sounds are all generated in code, so there are no asset files apart from the fonts. Nine card decks come with it: Infernal Deco, Belle Époque, Brass & Steam, Neon Orbit, Celestial, Edo Woodblock, Country Store, Twin Suns and Aviary.

## Running it

    npm install
    npm run dev        # development server, also reachable from a phone on the same network
    npm run build      # type check and build into dist/
    npm run preview    # serve the build

WebGPU only works on secure pages: `localhost` or HTTPS. A phone opening the plain `http://` network address gets the WebGL 2 fallback.

## Checking it

    npm test           # rules, full simulated games, AI
    npm run e2e        # plays whole games in Edge through real clicks and taps; needs a running server

`e2e` takes setups as arguments (`desktop`, `phone`, `landscape`, `passplay`) and reads `URL`, `CHANNEL`, `ROUNDS`, `SPEED`, `SHOTS` and `QUERY` from the environment. It leaves screenshots in `shots/`.

Query parameters: `?webgl` forces the fallback renderer, `?seed=1` fixes the deal, `?speed=5` speeds the game up, `?debug` exposes `window.ohHell`.

## House rules

- Rounds go from 1 to 10 cards each, with a 54 card deck.
- Jokers can be played at any time and beat everything. The second joker in a trick beats the first. A led joker counts as trump, so players holding trump must play it.
- The bids may not add up to the number of tricks, which limits the last bidder, the dealer.
- Making a bid scores 10 plus 4 per trick. Missing by one scores 0. Every trick beyond that costs 5.

The house rules left these open, so they are choices. All of them live in `src/engine/rules.ts`:

| Question | Choice |
| --- | --- |
| How is trump chosen? | The next card after the deal is turned up |
| A joker is turned up | It is burned and another card is turned up (option: no trump this round) |
| After the 10 card round | The game ends (option: go back down to 1) |
| Can't follow suit | Play anything, no duty to trump |
| Joker led without trump | Everyone may play anything |
| Holding only a joker when trump is led | Never forced, a joker is always optional |
| First dealer | Random, then clockwise. The player to the dealer's left bids and leads first. The deck lies on that side too |

## How it fits together

- `src/engine`: the rules as pure functions over plain JSON state. `viewFor` gives what one seat may know.
- `src/ai`: decides from such a view only, by sampling the unseen cards. Runs in a worker.
- `src/host`: `GameHost` is the seam for online play. `LocalHost` runs the engine in the tab; a network host would deliver the same updates from a server.
- `src/director.ts`: shows a host's updates one by one and asks for input.
- `src/render`: the table, cards, camera and post-processing.
- `src/render/decks`: one file per card style. A new deck needs a `face`, a `back`, a font and its lists of metallic and glowing colours, plus a line in `index.ts`. With a `cut` its cards bulge like a barrel.
- `src/ui`: name plates, bidding, menus.
