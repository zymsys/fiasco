# Repository Guidelines

## Project structure

- The shared screen's browser is the game server. It may be a TV or a laptop; say "shared screen" in player-facing text (code still calls it `tv`). `game.js` owns the table state and game rules. Validate player actions in `act()` and expose seat-specific information through `view()`. Keep a player’s hand private when changing the shared screen's view.
- `table.js` keeps the host's tables and answers phone requests (join, act, claim a rejoin code). `library.js` parses Markdown decks and holds the built-in and imported decks. These modules run in the browser and in Node tests, so use Web APIs such as `crypto`, not `node:` modules.
- `relay.js` forwards sealed messages between one shared screen and its phones and stores nothing. `worker.js` runs it in a Cloudflare Durable Object for the hosted site; `server.js` runs it for offline play on a local network and serves the built app.
- `public/` holds the page, styles, manifest, and service worker. `public/app.js` renders the shared and phone screens. `client/` holds the browser side of hosting (`host.js`), joining (`guest.js`), the sealed relay connection (`channel.js`), the PDF converter, and the in-app help page (`help.js`, at `#help`). When you change deck rules in `parseDeck()` or player-facing steps, update the help page and the README to match.
- `scripts/build.js` bundles everything into `dist/` and builds the decks in `decks/` into the app. Keep only original, distributable decks there. Their posters and backdrops live in `decks/art/`. `scripts/make-art.js` renders them from `scripts/art-briefs.json` with a local FLUX.2 klein model (Apache 2.0) through `draw-things-cli`; the art carries no lettering, because the app sets titles in type. Purchased PDFs and imported decks stay in the host's browser and out of version control.

## Development commands

Use Node.js 22.13 or newer. Run these commands from the repository root.

- `npm ci` installs the dependencies pinned in `package-lock.json`.
- `npm start` builds the app and serves it for offline play. Open `http://localhost:4263` for the shared screen. Phones use the printed LAN address. Use separate browser profiles to test multiple seats on one computer.
- `npm run build`, then `HOSTED=1 node server.js`, previews the hosted behavior: sealed messages and the offline cache. `npx wrangler@4 dev` runs the Cloudflare Worker locally.
- `npm run deploy` builds and deploys to Cloudflare. It needs `npx wrangler@4 login` first.

## Coding style

Use ES modules, two-space indentation, single-quoted strings, and semicolons. Use camelCase for functions and variables and PascalCase for classes such as `Tables` and `RelayLink`. Match nearby formatting when editing existing files. The repository has no configured formatter or lint command.

## Testing

Run `npm test` for the full Node.js test suite, or `node --test test/game.test.js` for game rules alone. Place tests in `test/<module>.test.js`, use `node:assert/strict`, and name cases for observable behavior. Import `test/decks.js` to load the built-in decks. Exercise rule changes through player actions and check the resulting views. Relay tests use in-memory sockets; `test/server.test.js` runs the local server over real WebSockets. There is no configured coverage threshold.

## Commits and pull requests

Use a short imperative commit subject, such as “Add card-back character names and an early Tilt option.” In a pull request, describe the player-visible change and how you verified it. Link a relevant issue or playtest note when available. For a UI change, include a screenshot of the affected shared-screen or phone view when it helps reviewers assess the result.
