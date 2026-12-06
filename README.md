# Fiasco Screening Room

An unofficial, self-hosted companion for the card edition of Fiasco by Jason Morningstar and Bully Pulpit Games. The host computer runs the game, a TV shows the public table, and three to five players use their own browsers. Each phone receives its own hand.

## Get started

Install Node.js 22.13 or newer. From a clone of this repository run:

```sh
npm ci
npm start
```

The original **Last Broadcast** playset and **Studio Engine** are ready to deal. The Engine supplies the Outcome, Tilt and Aftermath cards and can be paired with any playset.

## Import a purchased deck

Open the TV lobby at **http://localhost:4263** on the host computer. Expand **Import decks** and choose one or more PDFs. The converter supports the 2019 English, 14-page print-and-play card sheets. It has been tested with Poppleton Mall, Dragon Slayers, Tales from Suburbia and the Fiasco Engine. Choose the card PDFs, leaving the rulebook, tuckboxes, reference cards and board aside. Import individual decks in any order. A player with host controls can choose the imported playset and Engine before dealing.

Conversion runs on the host computer. Each deck becomes an editable Markdown file under `.local/decks/`. Reimporting an identical deck keeps the existing copy. If the contents differ under the same title, the importer reports a conflict and preserves the edited copy. Restart the server to pick up manual file edits or command-line imports.

The command-line importer accepts files or a bundle directory:

```sh
npm run import -- "/path/to/Fiasco"
npm run import -- "/path/to/my-playset.md"
```

## Write a playset

Copy [Last Broadcast](decks/last-broadcast.md), change the `#` title, and write one card per bullet. Use the four section headings shown in that file. A Relationship can be as simple as this:

```md
## Relationships
- Two rival magicians who hired the same assistant
```

For a table of up to five players, include at least five Relationships, two Needs, one Object, one Location, and one additional Object or Location. Larger decks give players more choices. Import your Markdown file through **Import decks**. To share a playset you wrote, share that single file with another host.

To invent an Engine, copy [Studio Engine](decks/studio-engine.md). In each outcome section use `- value | prompt` and include at least ten cards valued 1–5 per sign. In each aftermath section use `- minimum | ending`, starting at zero with a distinct minimum for each ending. Choose your new Engine in the lobby.

## What belongs on GitHub

The public source includes the app, converter and two original sample decks in `decks/`. Imports, the old JSON library, game saves and seat credentials stay under the ignored `.local/` folder. PDFs are ignored too. Put only material you intend to share in `decks/`. Before publishing, use `git status --short --untracked-files=all` to inspect the files.

## Play on the couch

Run `npm start` in this directory and open **http://localhost:4263** on the host computer. Move that browser window onto the TV and choose **Full screen**. Each player scans the code on the same Wi-Fi. Join in your preferred seating order. The first person to join gets the host controls on their phone and can deal once everyone has joined.

Reloading the TV’s table URL resumes that game. A player can refresh or reopen the join link in the same browser to reclaim their seat. The host saves each change in `.local/rooms.json`. Keep that file private. Opening the root URL creates a fresh table.

## How play works

- Place one Relationship between each neighboring pair, including the last and first seats. On your turn, pick a card and then a pair, or pass. Attach one detail to each Relationship. The app offers placements that keep the required mix of Needs, Objects and Locations possible.
- Name characters, then begin scenes. The spotlight player chooses Establish or Resolve. Establish collects the other players’ votes. All must vote, and on a tie they can change their votes after discussing. Resolve lets the spotlight player choose directly. Draw the outcome, act out the rest of the scene, then tap **End scene**.
- A round means one scene per player. The host can finish after any full round. For standard play, continue after rounds one, two and three, choose the Tilt between rounds two and three, and finish after round four. Extra rounds use fresh shuffled outcome piles when the current supply runs out. Altering the number of rounds changes the distribution of Aftermath scores.
- At the Tilt, players tied for the strongest total of a color agree on the choice. If nobody has a net score of that color, everyone may choose together from the available cards of that color. If none were drawn, that color is skipped.
- During Judgment, each player can pass a facedown outcome to another player or keep their cards. Read the resulting endings in the displayed order. If all lower Aftermath results for a color are exhausted, the app reuses zero.
- Anyone can tap **Let’s Not** to pause play. Resume together when ready.

## Network setup

If the host has multiple networks and the QR code selects the wrong address, set `JOIN_ORIGIN` to the reachable origin, for example `JOIN_ORIGIN=http://192.168.1.20:4263 npm start`. The default setup serves the local network. For a remote group, the join origin must already be reachable by the players, for example over a shared private network.
