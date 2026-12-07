# Repository Guidelines

## Project structure

- `game.js` owns the table state and game rules. Validate player actions in `act()` and expose seat-specific information through `view()`. Keep a player’s hand private when changing the shared TV view.
- `server.js` serves the HTTP API and saves rooms. `remote.js` manages temporary UPnP invites. The TV and phone interfaces share the HTML, CSS, and browser JavaScript in `public/`.
- `library.js` parses and installs Markdown decks. `scripts/` contains the CLI and PDF converter. Keep original, distributable decks in `decks/`. Purchased PDFs, imported decks, and saved rooms belong outside version control.

## Development commands

Use Node.js 22.13 or newer. Run these commands from the repository root.

- `npm ci` installs the dependencies pinned in `package-lock.json`.
- `npm start` runs the app directly from source. Open `http://localhost:4263` for the TV lobby and its player invite. Use separate browser profiles to test multiple seats.
- `npm run import -- "/path/to/playset.pdf"` imports a deck locally. Restart the server after a CLI import to reload the library.

## Coding style

Use ES modules for server code, two-space indentation, single-quoted strings, and semicolons. Use camelCase for functions and variables and PascalCase for classes such as `RemoteTables`. Match nearby formatting when editing existing files. The repository has no configured formatter or lint command.

## Testing

Run `npm test` for the full Node.js test suite, or `node --test test/game.test.js` for game rules alone. Place tests in `test/<module>.test.js`, use `node:assert/strict`, and name cases for observable behavior. Exercise rule changes through player actions and check the resulting views. For remote-play tests, use the existing fake router and clock. There is no configured coverage threshold.

## Commits and pull requests

Use a short imperative commit subject, such as “Add card-back character names and an early Tilt option.” In a pull request, describe the player-visible change and how you verified it. Link a relevant issue or playtest note when available. For a UI change, include a screenshot of the affected TV or phone view when it helps reviewers assess the result.
